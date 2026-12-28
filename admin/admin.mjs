import {engagement,dailyCSV} from '../js/business-metrics.mjs';
import {mountDrafts} from '../js/editorial-drafts.mjs';
import {mountCredits} from './credits.mjs';
import {createAuthClient} from '../js/auth-client.mjs';
const API='https://api.prajapatijaishi.com.np',client=createAuthClient(API),$=id=>document.getElementById(id);
const measures={people:'Unique visitors',visits:'Visits',views:'Page views'};
const pageNames={'/':'Home','/404':'Page not found','/#breaktime':'Break Time','/#about':'About Me','/#career':'Career','/#contact':'Contact','/#hobbies':'Hobbies','/watch/':'Shared videos'};
const num=n=>n.toLocaleString('en-US'),people=n=>num(n)+(n===1?' person':' people');
const day=(d,o={month:'short',day:'numeric'})=>new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...o});
let user=null,days=30,measure='people',data=null,turn=0,drawDrafts=()=>{},credits=null,jumped=false;
function el(tag,props={},...kids){const n=document.createElement(tag);for(const [k,v] of Object.entries(props))if(k in n)n[k]=v;else n.setAttribute(k,v);n.append(...kids);return n;}
function svg(tag,attrs){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
// Round steps, whole numbers only, at most four gridlines above zero.
export function ticks(max){
 let step=1;for(let p=1;;p*=10){const s=[1,2,5].map(n=>n*p).find(s=>max<=s*4);if(s){step=s;break;}}
 const out=[];for(let v=0;v<Math.max(max,1)+step;v+=step){out.push(v);if(v>=max&&v>0)break;}
 return out;
}
function columns(box,rows,{value,label,height=220,limit}){
 box.replaceChildren();
 const width=Math.max(260,box.clientWidth),max=Math.max(...rows.map(value),limit??0),marks=ticks(max),top=marks.at(-1),left=8+num(top).length*8,floor=height-24,slot=(width-left)/rows.length,y=v=>floor-(floor-12)*v/top;
 const s=svg('svg',{viewBox:`0 0 ${width} ${height}`,height,role:'group','aria-label':'Daily chart'});
 for(const v of marks){s.append(svg('line',{class:'grid',x1:left,x2:width,y1:y(v),y2:y(v)}));const t=svg('text',{x:left-8,y:y(v)+4,'text-anchor':'end'});t.textContent=num(v);s.append(t);}
 const tip=el('div',{className:'tip',hidden:true}),every=Math.ceil(rows.length/Math.max(2,Math.floor((width-left)/80)));
 rows.forEach((r,i)=>{
  const v=value(r),x=left+slot*i,w=Math.max(1.5,Math.min(24,slot-2)),h=floor-y(v),rad=Math.min(4,w/2,h),bx=x+(slot-w)/2;
  if(v>0)s.append(svg('path',{class:'mark',d:`M${bx},${floor}v${-(h-rad)}q0,${-rad} ${rad},${-rad}h${w-2*rad}q${rad},0 ${rad},${rad}v${h-rad}z`}));
  if((rows.length-1-i)%every===0){const last=i===rows.length-1,t=svg('text',{x:last?width:x+slot/2,y:height-6,'text-anchor':last?'end':'middle'});t.textContent=day(r.day);if(last||x+slot/2>left+12)s.append(t);}
  const hit=svg('rect',{class:'hit',x,y:0,width:slot,height:floor,tabindex:-1,role:'img','aria-label':day(r.day)+', '+label(v,r)});
  const show=()=>{tip.replaceChildren(el('b',{textContent:label(v,r)}),el('br'),day(r.day,{weekday:'short',month:'short',day:'numeric'}));tip.hidden=false;const half=tip.offsetWidth/2,at=(x+slot/2)*box.clientWidth/width;tip.style.left=Math.min(Math.max(at,half),box.clientWidth-half)+'px';};
  hit.addEventListener('pointerenter',show);hit.addEventListener('focus',show);hit.addEventListener('pointerleave',()=>{tip.hidden=true;});hit.addEventListener('blur',()=>{tip.hidden=true;});
  s.append(hit);
 });
 if(limit)s.append(svg('line',{class:'limit',x1:left,x2:width,y1:y(limit),y2:y(limit)}));
 // One tab stop; the arrow keys move between days.
 const hits=[...s.querySelectorAll('.hit')];hits.at(-1).setAttribute('tabindex',0);
 s.addEventListener('keydown',e=>{const i=hits.indexOf(document.activeElement),n=hits[i+({ArrowLeft:-1,ArrowRight:1}[e.key]??NaN)];if(i<0||!n)return;e.preventDefault();hits[i].setAttribute('tabindex',-1);n.setAttribute('tabindex',0);n.focus();});
 box.append(s,tip);
}
function drawChart(){
 const today=data.series.at(-1);
 $('tiles').replaceChildren(...Object.entries(measures).map(([k,name])=>el('button',{type:'button','aria-pressed':String(k===measure),onclick:()=>{measure=k;drawChart();$('tiles').querySelector('[aria-pressed=true]').focus();}},el('span',{textContent:name}),el('b',{textContent:k==='people'&&!data.since?'–':num(data.totals[k])}),el('small',{textContent:num(today[k])+' today'}))));
 $('chart-title').textContent=measures[measure]+' per day';
 columns($('chart'),data.series,{value:r=>r[measure],label:v=>measure==='people'?people(v):num(v)+' '+(measure==='visits'?(v===1?'visit':'visits'):(v===1?'page view':'page views'))});
 const start=data.series[0].day,notes=[];
 if(measure==='people'){
  if(!data.since)notes.push('No one has been counted yet.');
  else{notes.push(`${num(data.totals.fresh)} of ${people(data.totals.people)} came for the first time.`);notes.push('Someone who comes on several days is in each of those days, but only once in the total.');}
 }
 if(data.since&&data.since>start)notes.push(measure==='people'?`Counting unique visitors began on ${day(data.since)}.`:`Before ${day(data.since)}, these are Cloudflare's rough numbers.`);
 $('note').textContent=notes.join(' ');
}
function rank(id,rows,key,name){
 const max=Math.max(1,...rows.map(r=>r[key]));
 $(id).replaceChildren(...(rows.length?rows.map(r=>{const bar=el('i');bar.style.width=100*r[key]/max+'%';return el('li',{},el('span',{textContent:name(r.name)}),el('b',{textContent:num(r[key])}),bar);}):[el('li',{},el('span',{textContent:'Nothing yet.'}))]));
}
export function pageName(p){return pageNames[p]??p.replace(/^\/apps\//,'').replace(/^\/#?|\/$/g,'').split('/').map(s=>s.replace(/-/g,' ').replace(/^./,c=>c.toUpperCase()).replace(/\b(rman|ipo|sip|emi|nepse|3d)\b/gi,w=>w.toUpperCase())).join(' › ');}
function countryName(c){if(c==='XX')return 'Unknown';try{return new Intl.DisplayNames(['en'],{type:'region'}).of(c);}catch{return c;}}
export function aiState(used,limit){const p=used/limit;return p>=1?['bad','⛔ Limit reached. AI features pause until the reset.']:p>=.9?['bad','⚠ Almost used up']:p>=.7?['warn','⚠ Getting close']:['','✓ Plenty left'];}
function drawAI(){
 const a=data.ai,box=$('ai');box.replaceChildren(el('h2',{textContent:'Free AI limit used today'}));
 if(!a.connected||a.error){box.append(el('p',{className:'note',textContent:a.connected?'Cloudflare did not answer. Press Refresh to try again.':'Not connected yet. It needs a read-only Cloudflare key.'}));return;}
 const pct=Math.round(100*a.used/a.limit),[tone,text]=aiState(a.used,a.limit),fill=el('i'),plot=el('div',{className:'plot'});
 fill.style.width=Math.min(100,pct)+'%';
 const reset=new Date(a.resets).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZoneName:'short'});
 box.append(el('p',{className:'ai-now'},el('b',{textContent:pct+'%'}),el('span',{textContent:`${num(a.used)} of ${num(a.limit)} units`}),el('span',{className:'state '+tone,textContent:text})),
  el('div',{className:'meter',role:'img','aria-label':pct+'% used'},fill),
  el('p',{className:'note',textContent:`Shared by PrazBot and AI Movie Maker. ${num(a.requests)} ${a.requests===1?'request':'requests'} so far. Resets at ${reset}.`}),
  el('p',{className:'sub',textContent:`Last 14 days. The dashed line is the daily limit of ${num(a.limit)}.`}),plot);
 box.lastChild.previousSibling.style.marginTop='20px';
 columns(plot,a.days,{value:r=>r.used,label:(v,r)=>`${num(v)} units, ${num(r.requests)} ${r.requests===1?'request':'requests'}`,height:170,limit:a.limit});
}
function draw(){
 drawChart();drawAI();
 const e=engagement(data);$('engagement').textContent=(e.returning===null?'Returning visitors unavailable for this full period.':num(e.returning)+' returning visitors'+(e.returnRate===null?'': ' ('+e.returnRate.toFixed(1)+'% of observed unique visitors)')+'.')+' '+(e.viewsPerVisit===null?'Views per visit unavailable.':e.viewsPerVisit.toFixed(2)+' page views per visit.')+' Counts are approximate and device-based.';
 rank('pages',data.pages,'views',pageName);rank('countries',data.countries,'visits',countryName);rank('sources',data.sources,'visits',s=>s);
 $('daily').replaceChildren(el('tr',{},...['Day','Unique','Visits','Views'].map(t=>el('th',{scope:'col',textContent:t}))),...data.series.toReversed().map(r=>el('tr',{},el('td',{textContent:day(r.day)}),...[r.people,r.visits,r.views].map(n=>el('td',{textContent:num(n)})))));
}
function closed(message,signIn=false){turn++;credits.clear();user=null;data=null;$('board').hidden=$('tools').hidden=true;$('signin').hidden=!signIn;$('status').hidden=false;$('status').textContent=message;}
async function load(){
 const mine=++turn;$('status').hidden=false;$('status').textContent='Loading…';
 try{
  const res=await fetch(API+'/v1/admin/stats?days='+days,{credentials:'include',cache:'no-store',redirect:'error',headers:{'X-Expected-Owner':user.id}});
  if(!res.ok)throw Object.assign(Error('stats'),{status:res.status});
  const next=await res.json();if(mine!==turn)return;
  data=next;$('board').hidden=$('tools').hidden=false;$('status').hidden=true;draw();drawDrafts();credits.load().then(()=>{if(!jumped&&location.hash==='#credits')$('credits').scrollIntoView();jumped=true;});
 }catch(e){
  if(mine!==turn)return;
  if([401,403,412].includes(e.status))return start();
  $('tools').hidden=false;$('status').textContent='The numbers could not be loaded. Press Refresh to try again.';
 }
}
async function start(){
 try{
  const me=await client.me();
  if(me.admin!==true)return closed('This page is only for the site owner.');
  user=me.user;$('signin').hidden=true;await load();
 }catch(e){closed(e.status===401?'Sign in with the owner account to see the numbers.':'Your account could not be checked. Please try again in a minute.',e.status===401);}
}
if(globalThis.document){
 drawDrafts=mountDrafts($('editorial'),()=>Boolean(user&&data));
 credits=mountCredits($('credits'),()=>user?.id||'');
 $('daily-export').onclick=()=>{if(!user||!data)return;const u=URL.createObjectURL(new Blob([dailyCSV(data.series)],{type:'text/csv'}));const a=el('a',{href:u,download:'site-daily-aggregate.csv'});a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
 for(const b of document.querySelectorAll('[data-days]'))b.addEventListener('click',()=>{days=Number(b.dataset.days);for(const o of document.querySelectorAll('[data-days]'))o.setAttribute('aria-pressed',String(o===b));if(user)load();});
 $('refresh').addEventListener('click',()=>user?load():start());
 try{$('own').checked=localStorage.getItem('pj-visits-off')==='1';}catch{}
 $('own').addEventListener('change',e=>{try{if(e.target.checked)localStorage.setItem('pj-visits-off','1');else localStorage.removeItem('pj-visits-off');}catch{e.target.checked=false;}});
 let width=innerWidth;addEventListener('resize',()=>{if(data&&innerWidth!==width){width=innerWidth;draw();}});
 document.addEventListener('pj-session',e=>{if(!e.detail)closed('Sign in with the owner account to see the numbers.',true);else if(!user)start();});
 await start();
}
