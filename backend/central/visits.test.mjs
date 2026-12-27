import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import api from './api.mjs';
import {hashToken} from './sessions.mjs';
import {countVisit,siteStats,sourceName,dayOf,aiUse} from './visits.mjs';
const ORIGIN='https://prajapatijaishi.com.np',tokens={admin:'a'.repeat(64),member:'b'.repeat(64)};
const noon=day=>Date.parse(day+'T18:00:00Z'),DAY=86400;
function d1(...files){
 const db=new DatabaseSync(':memory:');for(const f of files)db.exec(readFileSync(new URL('./migrations/'+f,import.meta.url),'utf8'));
 return {db,batch:async work=>{for(const w of work)await w.run();},prepare:sql=>({bind:(...a)=>({first:async()=>db.prepare(sql).get(...a)??null,all:async()=>({results:db.prepare(sql).all(...a)}),run:async()=>({success:true,meta:{changes:Number(db.prepare(sql).run(...a).changes)}})})})};
}
const ok={limit:async()=>({success:true})};
const setup=(extra={})=>({ENABLE_PRIVATE_API:'true',AUTH_LIMITER:ok,BROADCAST_LIMITER:ok,ADMIN_USER_IDS:'admin',APPS:d1('apps/0001.sql','apps/0002.sql','apps/0003.sql'),...extra});
const hit=(data,{country='US',agent='Mozilla/5.0',origin=ORIGIN}={})=>{
 const r=new Request('https://api.test/v1/visit',{method:'POST',headers:{'CF-Connecting-IP':'192.0.2.1','User-Agent':agent,Origin:origin},body:typeof data==='string'?data:JSON.stringify(data)});
 Object.defineProperty(r,'cf',{value:{country}});return r;
};
const stats=async(env,days,now)=>(await siteStats(env,'admin',new URL('https://api.test/v1/admin/stats?days='+days),now)).data;

test('unique visitors are right for each range, however often someone returns',async()=>{
 const env=setup(),go=(day,ago,page='/')=>countVisit(env,hit({page,ago}),noon(day));
 await go('2026-12-01',null);              // A: first ever
 await go('2026-12-01',60,'/oracle/');      // A: same visit, second page
 await go('2026-12-10',9*DAY);             // A returns after 9 days
 await go('2026-12-10',3*3600);            // A again the same day: a new visit, not a new person
 await go('2026-12-12',null);              // B: first ever
 await go('2026-12-14',2*DAY);             // B returns
 const month=await stats(env,30,noon('2026-12-14')),week=await stats(env,7,noon('2026-12-14'));
 assert.deepEqual(month.totals,{people:2,fresh:2,visits:5,views:6});
 assert.deepEqual(week.totals,{people:2,fresh:1,visits:4,views:4}); // A was here before the week began but still counts once
 assert.equal(week.series.length,7);assert.equal(week.series[2].people,1);assert.equal(week.series.at(-1).day,'2026-12-14');
 assert.equal(month.since,'2026-12-01');
 assert.deepEqual(month.pages.map(p=>[p.name,p.views]),[['/',5],['/oracle/',1]]);
});
test('days follow the owner\'s clock in Chicago',()=>{
 assert.equal(dayOf(Date.parse('2026-12-27T05:59:00Z')),'2026-12-26');assert.equal(dayOf(Date.parse('2026-12-27T06:01:00Z')),'2026-12-27');
});
test('a browser that cannot remember adds a view only',async()=>{
 const env=setup();await countVisit(env,hit({page:'/'}),noon('2026-12-01'));
 assert.deepEqual((await stats(env,7,noon('2026-12-01'))).totals,{people:0,fresh:0,visits:0,views:1});
});
test('only totals are stored: no address, browser or time',async()=>{
 const env=setup();await countVisit(env,hit({page:'/',ago:null,from:'www.google.com.np'},{country:'NP'}),noon('2026-12-01'));
 const rows=[...env.APPS.db.prepare('SELECT * FROM traffic ORDER BY kind').all(),...env.APPS.db.prepare('SELECT * FROM visitors').all()].map(r=>({...r}));
 assert.deepEqual(rows,[['all',''],['country','NP'],['page','/'],['source','Google']].map(([kind,name])=>({day:'2026-12-01',kind,name,views:1,visits:1})).concat({day:'2026-12-01',gap:9999,people:1}));
});
test('bots, bad input, other sites and floods are not counted',async()=>{
 const env=setup(),now=noon('2026-12-01'),count=()=>env.APPS.db.prepare('SELECT COUNT(*) AS n FROM traffic').get().n;
 assert.equal(await countVisit(env,hit({page:'/',ago:null},{agent:'Googlebot/2.1'}),now),204);
 for(const bad of ['x',{page:'//<b>',ago:null},{page:'/A B',ago:null},{page:'/'+'a'.repeat(90),ago:null},{page:'/',ago:-5},{page:'/',ago:'1'},null,'"'+'x'.repeat(600)+'"'])assert.equal(await countVisit(env,hit(bad),now),400,JSON.stringify(bad));
 assert.equal((await api.fetch(hit({page:'/',ago:null},{origin:'https://evil.example'}),env)).status,403);
 assert.equal(await countVisit({...env,BROADCAST_LIMITER:{limit:async()=>({success:false})}},hit({page:'/',ago:null}),now),429);
 assert.equal(count(),0);
 env.APPS.db.prepare("INSERT INTO traffic VALUES('2026-12-01','all','',10000,1)").run();
 assert.equal(await countVisit(env,hit({page:'/',ago:null}),now),204);assert.equal(count(),1);
});
test('visits are counted without signing in; the numbers are for the admin only',async()=>{
 const USERS=d1('users/0001.sql','users/0002.sql','users/0003.sql','users/0004.sql','users/0005.sql'),env=setup({USERS}),now=Math.floor(Date.now()/1000);
 for(const [who,t] of Object.entries(tokens)){
  USERS.db.prepare('INSERT INTO users(id,auth_issuer,auth_subject,display_name) VALUES(?,?,?,?)').run(who,'g',who,'Prajapati Jaishi');
  USERS.db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(await hashToken(t),who,now-1,now+3600);
 }
 assert.equal((await api.fetch(hit({page:'/',ago:null}),env)).status,204);
 const get=(who,q='')=>api.fetch(new Request('https://api.test/v1/admin/stats'+q,{headers:{Origin:ORIGIN,'CF-Connecting-IP':'192.0.2.1',...(who?{Authorization:'Bearer '+tokens[who],'X-Expected-Owner':who}:{})}}),env);
 assert.equal((await get()).status,401);
 const refused=await get('member');assert.equal(refused.status,403);assert.deepEqual(await refused.json(),{error:'forbidden'});
 const seen=await get('admin','?days=7');assert.equal(seen.status,200);
 const data=await seen.json();assert.equal(data.totals.people,1);assert.deepEqual(data.ai,{connected:false});
 assert.equal((await get('admin','?days=8')).status,400);
});
test('sources get plain names',()=>{
 for(const [host,name] of [['','Direct or shared link'],['prajapatijaishi.com.np','Direct or shared link'],['watch.prajapatijaishi.com.np','Shared video links'],['www.google.com.np','Google'],['l.facebook.com','Facebook'],['t.co','X (Twitter)'],['www.example.org','example.org'],['<img>','Other'],['notgoogle.com','notgoogle.com']])assert.equal(sourceName(host),name,host);
});
test('AI use reads today against the free daily limit and survives an outage',async()=>{
 const now=Date.parse('2026-12-27T06:40:00Z'),env={ANALYTICS_TOKEN:'t',CF_ACCOUNT_ID:'acc'};
 assert.deepEqual(await aiUse(env,async()=>Response.json({data:null,errors:[{}]}),now),{connected:true,error:true});
 const use=await aiUse(env,async(u,o)=>{assert.equal(o.headers.Authorization,'Bearer t');return Response.json({data:{viewer:{accounts:[{ai:[{count:33,sum:{totalNeurons:5596.9},dimensions:{date:'2026-12-27'}}]}]}}});},now);
 assert.equal(use.used,5597);assert.equal(use.limit,10000);assert.equal(use.resets,Date.parse('2026-12-28T00:00:00Z'));assert.equal(use.days.length,14);
});
