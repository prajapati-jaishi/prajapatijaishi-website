import {validateCheckpoint} from '/js/cricket-checkpoint.mjs';
import {createAuthClient} from '/js/auth-client.mjs';
import {createDataSync} from '/js/data-sync.mjs';
import {cricketCloud} from '/js/cricket-cloud.mjs';
const root=document.getElementById('cloud-cricket'),version=root.dataset.version;
const cloud=cricketCloud(createDataSync(),version),auth=createAuthClient('https://api.prajapatijaishi.com.np');
const status=root.querySelector('p'),select=root.querySelector('select'),output=root.querySelector('textarea');
let generation=0,busy=false,selectedMatch=null;
function clear(){generation++;selectedMatch=null;cloud.clear();select.replaceChildren();output.value='';busy=false;status.textContent='Cloud disconnected. Guest gameplay is unchanged.';for(const b of root.querySelectorAll('button'))b.disabled=false;}
async function run(fn){if(busy)return;busy=true;const g=generation;for(const b of root.querySelectorAll('button'))b.disabled=true;try{await fn(g);if(g===generation)status.textContent='Done.';}catch(e){if(g===generation){if([401,412,503].includes(e.status))clear();status.textContent=e.status===409?'Save conflict. Reload the cloud checkpoint before retrying.':'Cloud operation unavailable. Check account and match.';}}finally{if(g===generation){busy=false;for(const b of root.querySelectorAll('button'))b.disabled=false;}}}
function history(rows){select.replaceChildren();for(const m of rows){const o=document.createElement('option');o.value=m.id;o.textContent=m.started_at+' — '+m.status+' (unverified)';o.disabled=m.status!=='started';select.append(o);}}
root.querySelector('[data-cloud="connect"]').onclick=()=>run(async g=>{selectedMatch=null;output.value='';const me=await auth.me();if(g!==generation)return;const rows=await cloud.connect(me.user.id);if(g===generation)history(rows);});
root.querySelector('[data-cloud="create"]').onclick=()=>run(async g=>{const x=validateCheckpoint(window.pjCricketCheckpoint());const id=await cloud.create({team:x.state.cfg.team,opp:x.state.cfg.opp},{overs:x.state.cfg.overs});if(g!==generation)return;await cloud.save(x);if(g===generation){const o=document.createElement('option');o.value=id;o.textContent='New saved match';select.append(o);select.value=id;selectedMatch=id;}});
root.querySelector('[data-cloud="load"]').onclick=()=>run(async g=>{selectedMatch=null;output.value='';const id=select.value;const x=await cloud.resume(id);if(g===generation){output.value='';if(x)output.value=JSON.stringify(validateCheckpoint(x));selectedMatch=id;}});
root.querySelector('[data-cloud="save"]').onclick=()=>run(async()=>{if(!selectedMatch||selectedMatch!==select.value)throw Error('Load selected match first');const x=validateCheckpoint(window.pjCricketCheckpoint());await cloud.save(x);});
root.querySelector('[data-cloud="finish"]').onclick=()=>run(async g=>{if(!selectedMatch||selectedMatch!==select.value)throw Error('Load selected match first');await cloud.finish('completed');selectedMatch=null;if(g===generation){select.replaceChildren();output.value='';}});
window.addEventListener('pagehide',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
