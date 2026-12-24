import {reconstruct} from './cricket-engine-state.mjs';
import {createAuthClient} from './auth-client.mjs';
import {createDataSync} from './data-sync.mjs';
import {cricketCloud} from './cricket-cloud.mjs';

const root=document.getElementById('cloud-cricket');
const engine=window.pjCricketBridge(reconstruct);
const cloud=cricketCloud(createDataSync(),root.dataset.version);
const auth=createAuthClient('https://api.prajapatijaishi.com.np');
const status=root.querySelector('p'),select=root.querySelector('select');
const button=key=>root.querySelector('[data-cloud="'+key+'"]');
let generation=0,busy=false,selectedMatch=null,connected=false;

function controls(){
  select.disabled=busy;
  button('connect').disabled=busy || engine.active();
  button('create').disabled=busy || !connected || engine.active();
  button('load').disabled=busy || !connected || !select.value;
  const locked=busy || !engine.active() || !selectedMatch || selectedMatch!==select.value;
  button('save').disabled=locked;
  button('finish').disabled=locked;
}
function clear(){
  generation++;
  selectedMatch=null;
  connected=busy=false;
  cloud.clear();
  engine.leave();
  select.replaceChildren();
  status.textContent='Cloud disconnected. Guest gameplay is unchanged.';
  controls();
}
async function run(fn){
  if(busy)return;
  const g=generation;
  busy=true;
  controls();
  try{
    const message=await fn(g);
    if(g===generation)status.textContent=message;
  }catch(e){
    if(g!==generation)return;
    if([401,412,503].includes(e.status))clear();
    if(e.status===409){
      selectedMatch=null;
      status.textContent='Revision conflict. Restore the latest checkpoint before saving again.';
    }else status.textContent='Cloud operation failed. Check sign-in and match. Only supported checkpoints without photos can be restored.';
  }finally{
    if(g===generation){busy=false;controls();}
  }
}
function option(id,text,disabled=false){
  const o=document.createElement('option');
  o.value=id;o.textContent=text;o.disabled=disabled;select.append(o);
}
function snapshot(){
  const x=window.pjCricketCheckpoint();
  if(!x)throw Error('No checkpoint');
  // Never upload guest career totals. Bound commentary independently of match length.
  x.fours=x.state.fours;x.sixes=x.state.sixes;
  x.feed=x.feed.slice(0,10);
  // Shots only draw the wagon wheel. Short numbers keep long matches under the size limit.
  for(const p of x.state.shots){p.phi=Math.round(p.phi*10)/10;p.d=Math.round(p.d*10)/10;}
  engine.validate(x);
  return x;
}
function requireActive(){
  if(!engine.active() || !selectedMatch || selectedMatch!==select.value)throw Error('Restore first');
}
button('connect').onclick=()=>{
  if(busy || engine.active())return;
  clear();
  return run(async g=>{
    const me=await auth.me();
    if(g!==generation)return;
    const rows=await cloud.connect(me.user.id);
    if(g!==generation)return;
    connected=true;
    for(const m of rows)option(m.id,m.started_at+' — '+m.status+' (unverified)',m.status!=='started');
    return 'Connected. Guest play stays local until you choose Restore and play.';
  });
};
button('create').onclick=()=>run(async g=>{
  if(engine.active())throw Error('Already playing');
  const x=snapshot(),{team,opp,overs}=x.state.cfg;
  const id=await cloud.create({team,opp},{overs});
  if(g!==generation)return;
  await cloud.save(x);
  if(g!==generation)return;
  option(id,'New saved match');select.value=id;
  return 'Guest checkpoint copied. Select Restore and play to continue in cloud mode.';
});
button('load').onclick=()=>run(async g=>{
  const id=select.value;
  if(!confirm('Switch to this cloud checkpoint? Unsaved cloud play will be lost. Guest saves stay on this device.'))return 'Restore cancelled.';
  selectedMatch=null;
  const x=await cloud.resume(id);
  if(g!==generation || select.value!==id)return 'Selection changed. Restore again.';
  engine.restore(x);
  selectedMatch=id;
  return 'Playing cloud match. Save progress manually before leaving this page.';
});
button('save').onclick=()=>run(async()=>{
  requireActive();
  const revision=await cloud.save(snapshot());
  return 'Cloud checkpoint saved at revision '+revision+'.';
});
button('finish').onclick=()=>run(async g=>{
  requireActive();
  if(!confirm('Mark this match completed? You will no longer be able to resume it.'))return 'Completion cancelled.';
  await cloud.finish('completed');
  if(g===generation)clear();
});
button('disconnect').onclick=clear;
select.onchange=controls;
window.addEventListener('pj-cloud-exit',clear);
window.addEventListener('pagehide',clear);
// Another tab signed out. Only looking at another tab keeps the match open.
window.addEventListener('storage',e=>{if(e.key==='pj-signed-in' && !e.newValue)clear();});
controls();
