import {deletionUI} from './deletion.mjs';
import {preferencesUI} from './preferences.mjs';
import {guestImportUI} from './guest-import.mjs';
import {playerUI} from './player.mjs';
import {investmentUI} from './investment.mjs';
import {createDataSync} from '../js/data-sync.mjs';
import {createAuthClient} from '../js/auth-client.mjs';
const GOOGLE_CLIENT_ID='979781249795-pauc6qdcqtfan8sbdvqkbh6b9ve9tc6f.apps.googleusercontent.com';
import {accountState} from './state.mjs';
const client=createAuthClient('https://api.prajapatijaishi.com.np');
const status=document.getElementById('status'),google=document.getElementById('google'),logout=document.getElementById('logout');
let busy=false, initialized=false;
const sync=createDataSync(),panel=document.getElementById('cloud-data'),cloudStatus=document.getElementById('cloud-status'),portfolios=document.getElementById('cloud-portfolios'),matches=document.getElementById('cloud-matches');
const investment=investmentUI(sync),guestImport=guestImportUI(sync),preferences=preferencesUI(sync),playerBox=playerUI();
let activeUser=null,viewGeneration=0;
const deletion=deletionUI(sync,()=>{clearData();logout.hidden=true;google.hidden=true;status.textContent='Account deletion accepted. Cloud records are queued for removal.';});
// Tells the message icon in the top bar, which only signed-in people see.
function session(signedIn){document.dispatchEvent(new CustomEvent('pj-session',{detail:signedIn}));}
function clearData(){adminLink(false);playerBox.clear();deletion.clear();preferences.clear();guestImport.clear();investment.clear();viewGeneration++;activeUser=null;sync.clear();panel.hidden=true;portfolios.replaceChildren();matches.replaceChildren();cloudStatus.textContent='';}
function list(target,items,format){target.replaceChildren();for(const item of items){const li=document.createElement('li');li.textContent=format(item);target.append(li);}if(!items.length){const li=document.createElement('li');li.textContent='No saved records.';target.append(li);}}
async function loadData(user){document.getElementById('registration-consent').hidden=true;document.getElementById('registration-agree').checked=false;clearData();if(!user||typeof user.id!=='string')return;activeUser=user;session(true);void playerBox.show(user.id);const g=viewGeneration;panel.hidden=false;cloudStatus.textContent='Loading saved data…';try{const data=await sync.load(user.id);if(g!==viewGeneration)return;list(portfolios,data.portfolios,p=>String(p.name??'Portfolio')+' — '+String(p.currency??''));list(matches,data.matches,m=>String(m.game_version??'Cricket')+' — '+String(m.status??''));investment.show(user.id,data.portfolios);guestImport.show(user.id);void preferences.show(user);void deletion.show(user.id);cloudStatus.textContent='Saved data loaded.';}catch(e){if(g!==viewGeneration)return;clearData();panel.hidden=false;cloudStatus.textContent='Saved data unavailable. Refresh your account to retry.';}}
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
logout.addEventListener('click',async()=>{if(busy)return;busy=true;clearData();logout.disabled=true;try{await client.logout();globalThis.google?.accounts?.id?.disableAutoSelect();showLogin();}catch(e){if(e.status===401)showLogin();else status.textContent='Sign-out could not be confirmed. Please retry.';}finally{busy=false;logout.disabled=false;}});
if(globalThis.google?.accounts?.id&&!initialized){globalThis.google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,callback:async response=>{if(await deletion.credential(response))return;if(!activeUser)await signIn(response);},auto_select:false});globalThis.google.accounts.id.renderButton(google,{theme:'outline',size:'large'});initialized=true;}
await refresh();setInterval(()=>{if(!document.hidden)refresh();},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
// Signed in or out in another tab.
window.addEventListener('storage',e=>{if(e.key!=='pj-signed-in')return;if(!e.newValue)clearData();refresh();});
