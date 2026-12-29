import {deletionUI} from './deletion.mjs?v=2';
import {preferencesUI} from './preferences.mjs?v=3';
import {guestImportUI} from './guest-import.mjs?v=2';
import {playerUI} from './player.mjs?v=3';
import {investmentUI} from './investment.mjs?v=5';
import {createDataSync} from '../js/data-sync.mjs?v=2';
import {createAuthClient} from '../js/auth-client.mjs';
const GOOGLE_CLIENT_ID='979781249795-pauc6qdcqtfan8sbdvqkbh6b9ve9tc6f.apps.googleusercontent.com';
import {accountState} from './state.mjs?v=2';
const client=createAuthClient('https://api.prajapatijaishi.com.np');
const status=document.getElementById('status'),google=document.getElementById('google'),logout=document.getElementById('logout');
let busy=false, initialized=false;
const sync=createDataSync(),panel=document.getElementById('cloud-data'),myName=document.getElementById('me-name'),cloudStatus=document.getElementById('cloud-status'),portfolios=document.getElementById('cloud-portfolios'),matches=document.getElementById('cloud-matches');
const investment=investmentUI(sync),guestImport=guestImportUI(sync),preferences=preferencesUI(sync),playerBox=playerUI();
let activeUser=null,viewGeneration=0;
const deletion=deletionUI(sync,()=>{clearData();logout.hidden=true;google.hidden=true;status.textContent='Account deletion accepted. Cloud records are queued for removal.';});
// Tells the message icon in the top bar, which only signed-in people see.
function session(signedIn){document.dispatchEvent(new CustomEvent('pj-session',{detail:signedIn}));}
function clearData(){adminLink(false);myName.textContent='';playerBox.clear();deletion.clear();preferences.clear();guestImport.clear();investment.clear();viewGeneration++;activeUser=null;sync.clear();panel.hidden=true;portfolios.replaceChildren();matches.replaceChildren();cloudStatus.textContent='';}
// The newest five; format returns the name, the small text beside it and where it leads.
function list(target,items,none,format){target.replaceChildren();for(const item of items.slice(0,5)){const [name,note,href,open]=format(item),li=document.createElement('li'),a=document.createElement('a'),small=document.createElement('small');a.href=href;a.textContent=name;small.textContent=note;a.append(small);if(open)a.addEventListener('click',open);li.append(a);target.append(li);}if(!items.length){const li=document.createElement('li');li.className='soft';li.textContent=none;target.append(li);}}
const cricket={normal:['Gully Cricket','/apps/gully-cricket/'],'3d':['Gully Cricket 3D','/apps/gully-cricket-3d/']},progress={started:'Not finished',completed:'Finished',abandoned:'Stopped early'};
function matchRow(m){const [name,href]=cricket[m.game_version]??['Cricket','/apps/gully-cricket/'],d=new Date(m.started_at),day=Number.isNaN(d.getTime())?'':d.toLocaleDateString('en-US',{month:'short',day:'numeric'});return [name,[progress[m.status]??'',day].filter(Boolean).join(' · '),href];}
async function loadData(user){document.getElementById('registration-consent').hidden=true;document.getElementById('registration-agree').checked=false;clearData();if(!user||typeof user.id!=='string')return;activeUser=user;myName.textContent=user.display_name||'Praz member';session(true);void playerBox.show(user.id);const g=viewGeneration;panel.hidden=false;cloudStatus.textContent='Loading saved data…';try{const data=await sync.load(user.id);if(g!==viewGeneration)return;list(portfolios,data.portfolios,'No portfolios yet.',p=>[String(p.name??'Portfolio'),String(p.currency??''),'#investment',()=>investment.open(p.id)]);list(matches,data.matches,'No saved matches yet.',matchRow);investment.show(user.id,data.portfolios);guestImport.show(user.id);void preferences.show(user);void deletion.show(user.id);cloudStatus.textContent='';}catch(e){if(g!==viewGeneration)return;clearData();myName.textContent=user.display_name||'Praz member';panel.hidden=false;cloudStatus.textContent='Your saved data could not be loaded. Press Refresh to try again.';}}
document.getElementById('cloud-refresh').addEventListener('click',()=>refresh(true));
window.addEventListener('pagehide',clearData);
window.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
function render(state){if(!state.logout)clearData();status.textContent=state.message;google.hidden=!state.login;logout.hidden=!state.logout;}
function showLogin(){
 session(false);
 document.getElementById('registration-consent').hidden=false;
 if(!globalThis.google?.accounts?.id){render({message:'Google sign-in is unavailable. Guest access is still available.'});return;}
 if(!initialized){globalThis.google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,callback:async response=>{if(await deletion.credential(response))return; if(!activeUser)await signIn(response);},auto_select:false});globalThis.google.accounts.id.renderButton(google,{theme:'outline',size:'large'});initialized=true;}
 render(accountState(401));
}
// Coming back to the page keeps what is open; the data loads again only for another account, a lost connection or the Refresh button.
async function refresh(reload=false){if(busy||investment.isBusy()||guestImport.isBusy()||preferences.isBusy()||preferences.isDirty()||deletion.isBusy())return;busy=true;try{const data=await client.me();render(accountState(200,data.user));if(reload||activeUser?.id!==data.user.id||!sync.loaded?.(data.user.id))await loadData(data.user);adminLink(data.admin);}catch(e){if(e.status===401)showLogin();else if(!activeUser)render(accountState(e.status));}finally{busy=false;}}
// Only shows the way in; the server decides who may read the numbers.
function adminLink(admin){for(const id of ['admin-link','credits-link']){const link=document.getElementById(id);if(link)link.hidden=admin!==true;}}
async function signIn(response){if(busy||typeof response.credential!=='string')return;busy=true;google.hidden=true;status.textContent='Signing in…';try{const data=await client.login(response.credential,document.getElementById('registration-agree').checked);render(accountState(200,data.user));await loadData(data.user);void client.me().then(d=>{if(activeUser?.id===d.user.id)adminLink(d.admin)}).catch(()=>{});}catch(e){render({message:e.status===401?'Sign-in was not accepted. New accounts require consent and registration availability.':'Sign-in unavailable. Please try again later.',login:true});}finally{busy=false;}}
logout.addEventListener('click',async()=>{if(busy)return;busy=true;clearData();status.textContent='Signing out…';logout.disabled=true;let failed=false;try{await client.logout();globalThis.google?.accounts?.id?.disableAutoSelect();showLogin();}catch(e){if(e.status===401)showLogin();else failed=true;}finally{busy=false;logout.disabled=false;}
 // Still signed in: show the account again, with the reason.
 if(failed){await refresh();if(activeUser)cloudStatus.textContent='Sign-out could not be confirmed. Please try again.';else status.textContent='Sign-out could not be confirmed. Reload the page and try again.';}});
if(globalThis.google?.accounts?.id&&!initialized){globalThis.google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,callback:async response=>{if(await deletion.credential(response))return;if(!activeUser)await signIn(response);},auto_select:false});globalThis.google.accounts.id.renderButton(google,{theme:'outline',size:'large'});initialized=true;}
await refresh();setInterval(()=>{if(!document.hidden)refresh();},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
// Signed in or out in another tab.
window.addEventListener('storage',e=>{if(e.key!=='pj-signed-in')return;if(!e.newValue)clearData();refresh();});
