import {isAdmin} from './broadcasts.mjs';
// Counts visits as daily totals only. No visitor is given an ID, and no address, browser or time of visit is stored.
// The browser remembers when it was last here and says how long ago that was. On its first view of a day it adds one
// person under the number of days since its last visit. Someone counts as new to a range of days when that gap reaches
// back past the start of the range, so unique visitors come out right for any range without knowing who anyone is.
const zone='America/Chicago',never=9999,dailyLimit=10000,aiLimit=10000,idle=1800;
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
export const dayOf=ms=>dayFormat.format(new Date(ms));
const shift=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const between=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
const known=[[/^(www|m|l|lm|web)?\.?(facebook\.com|fb\.com|messenger\.com)$/,'Facebook'],[/(^|\.)google(\.[a-z]{2,3}){1,2}$/,'Google'],[/(^|\.)bing\.com$/,'Bing'],[/(^|\.)duckduckgo\.com$/,'DuckDuckGo'],[/(^|\.)yahoo\.com$/,'Yahoo'],[/(^|\.)instagram\.com$/,'Instagram'],[/(^|\.)(x\.com|twitter\.com)$|^t\.co$/,'X (Twitter)'],[/(^|\.)linkedin\.com$|^lnkd\.in$/,'LinkedIn'],[/(^|\.)youtube\.com$|^youtu\.be$/,'YouTube'],[/(^|\.)tiktok\.com$/,'TikTok'],[/(^|\.)reddit\.com$/,'Reddit'],[/(^|\.)whatsapp\.com$/,'WhatsApp'],[/(^|\.)github\.com$/,'GitHub'],[/^watch\.prajapatijaishi\.com\.np$/,'Shared video links']];
export function sourceName(host){
 if(typeof host!=='string'||!host||/^(www\.)?prajapatijaishi\.com\.np$/.test(host))return 'Direct or shared link';
 const match=known.find(([pattern])=>pattern.test(host));if(match)return match[1];
 return host.length<=60&&/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)?host.replace(/^www\./,''):'Other';
}
const add='INSERT INTO traffic(day,kind,name,views,visits) VALUES(?,?,?,1,?) ON CONFLICT(day,kind,name) DO UPDATE SET views=views+1,visits=visits+excluded.visits';
// Public: called by every page. ago = seconds since this browser's last view, null on its first ever view, absent when the browser cannot remember.
export async function countVisit(env,req,now=Date.now()){
 const ip=req.headers.get('CF-Connecting-IP');
 if(!ip||!env.BROADCAST_LIMITER)return 503;
 if(!(await env.BROADCAST_LIMITER.limit({key:'visit:'+ip})).success)return 429;
 if(/bot|crawl|spider|slurp|headless|lighthouse|preview/i.test(req.headers.get('User-Agent')||''))return 204;
 if(Number(req.headers.get('Content-Length'))>500)return 400;
 let x;try{const text=await req.text();if(text.length>500)return 400;x=JSON.parse(text);}catch{return 400;}
 if(!x||typeof x.page!=='string'||x.page.length>80||!/^\/[a-z0-9\/_.-]*(#[a-z-]+)?$/.test(x.page))return 400;
 if(!(x.ago===undefined||x.ago===null||(Number.isFinite(x.ago)&&x.ago>=0)))return 400;
 const day=dayOf(now),total=await env.APPS.prepare("SELECT views FROM traffic WHERE day=? AND kind='all' AND name=''").bind(day).first();
 // Past this the day stops counting, so a flood of fake views cannot use up the free database allowance that sign-in needs.
 if(total&&total.views>=dailyLimit)return 204;
 const visit=x.ago===null||x.ago>idle?1:0,country=/^[A-Z]{2}$/.test(req.cf?.country||'')?req.cf.country:'XX';
 const rows=[['all',''],['page',x.page],['country',country]];
 if(visit)rows.push(['source',sourceName(x.from)]);
 const work=rows.map(([kind,name])=>env.APPS.prepare(add).bind(day,kind,name,visit));
 if(x.ago!==undefined){
  const gap=x.ago===null?never:x.ago>400*86400?never:between(dayOf(now-x.ago*1000),day);
  if(gap>0)work.push(env.APPS.prepare('INSERT INTO visitors(day,gap,people) VALUES(?,?,1) ON CONFLICT(day,gap) DO UPDATE SET people=people+1').bind(day,gap));
 }
 await env.APPS.batch(work);
 return 204;
}
let ai=null,aiUntil=0;
// Workers AI use against the free daily allowance, which resets at midnight UTC. Needs a read-only analytics token.
export async function aiUse(env,fetcher=fetch,now=Date.now()){
 if(!env.ANALYTICS_TOKEN||!env.CF_ACCOUNT_ID)return {connected:false};
 if(ai&&now<aiUntil)return ai;
 const today=new Date(now).toISOString().slice(0,10),start=shift(today,-13);
 try{
  const res=await fetcher('https://api.cloudflare.com/client/v4/graphql',{method:'POST',signal:AbortSignal.timeout(6000),headers:{Authorization:'Bearer '+env.ANALYTICS_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({query:'query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){ai:aiInferenceAdaptiveGroups(limit:50,filter:{date_geq:$d}){count sum{totalNeurons} dimensions{date}}}}}',variables:{a:env.CF_ACCOUNT_ID,d:start}})});
  const data=await res.json(),rows=data?.data?.viewer?.accounts?.[0]?.ai;
  if(!Array.isArray(rows))throw Error('no data');
  const days=Array.from({length:14},(_,i)=>{const day=shift(start,i),r=rows.find(r=>r.dimensions.date===day);return {day,used:Math.round(r?.sum.totalNeurons??0),requests:r?.count??0};});
  ai={connected:true,limit:aiLimit,used:days[13].used,requests:days[13].requests,resets:Date.parse(shift(today,1)),days};
  aiUntil=Math.min(now+60000,ai.resets);
  return ai;
 }catch{return {connected:true,error:true};}
}
export async function siteStats(env,userId,url,now=Date.now()){
 if(!isAdmin(env,userId))return {status:403,data:{error:'forbidden'}};
 const days=Number(url.searchParams.get('days')||30);
 if(![7,30,90].includes(days))return {status:400,data:{error:'invalid request'}};
 const today=dayOf(now),start=shift(today,1-days),db=env.APPS;
 const top=(kind,by)=>db.prepare(`SELECT name,SUM(views) AS views,SUM(visits) AS visits FROM traffic WHERE day>=? AND kind=? GROUP BY name HAVING SUM(${by})>0 ORDER BY ${by==='views'?'views':'visits'} DESC,name LIMIT 10`).bind(start,kind).all();
 const [totals,people,pages,countries,sources,since,use]=await Promise.all([
  db.prepare("SELECT day,views,visits FROM traffic WHERE day>=? AND kind='all' ORDER BY day").bind(start).all(),
  db.prepare('SELECT day,gap,people FROM visitors WHERE day>=?').bind(start).all(),
  top('page','views'),top('country','visits'),top('source','visits'),
  db.prepare('SELECT MIN(day) AS day FROM visitors').bind().first(),
  aiUse(env,fetch,now)]);
 const series=Array.from({length:days},(_,i)=>({day:shift(start,i),views:0,visits:0,people:0})),at=new Map(series.map(d=>[d.day,d]));
 let unique=0,fresh=0;
 for(const r of totals.results)if(at.has(r.day))Object.assign(at.get(r.day),{views:r.views,visits:r.visits});
 for(const r of people.results){
  if(!at.has(r.day))continue;
  at.get(r.day).people+=r.people;
  if(r.gap>between(start,r.day))unique+=r.people;
  if(r.gap===never)fresh+=r.people;
 }
 const sum=k=>series.reduce((n,d)=>n+d[k],0);
 return {status:200,data:{days,today,since:since?.day??null,series,totals:{people:unique,fresh,visits:sum('visits'),views:sum('views')},pages:pages.results,countries:countries.results,sources:sources.results,ai:use}};
}
