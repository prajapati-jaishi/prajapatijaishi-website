import {createAuthClient} from '../js/auth-client.mjs';
const GOOGLE_CLIENT_ID='979781249795-pauc6qdcqtfan8sbdvqkbh6b9ve9tc6f.apps.googleusercontent.com';
import {accountState} from './state.mjs';
const client=createAuthClient('https://api.prajapatijaishi.com.np');
const status=document.getElementById('status'),google=document.getElementById('google'),logout=document.getElementById('logout');
let busy=false, initialized=false;
function render(state){status.textContent=state.message;google.hidden=!state.login;logout.hidden=!state.logout;}
function showLogin(){
 if(!globalThis.google?.accounts?.id){render({message:'Google sign-in is unavailable. Guest access is still available.'});return;}
 if(!initialized){globalThis.google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,callback:signIn,auto_select:false});globalThis.google.accounts.id.renderButton(google,{theme:'outline',size:'large'});initialized=true;}
 render(accountState(401));
}
async function refresh(){if(busy)return;busy=true;try{const data=await client.me();render(accountState(200,data.user));}catch(e){if(e.status===401)showLogin();else render(accountState(e.status));}finally{busy=false;}}
async function signIn(response){if(busy||typeof response.credential!=='string')return;busy=true;google.hidden=true;status.textContent='Signing in…';try{const data=await client.login(response.credential);render(accountState(200,data.user));}catch(e){render({message:e.status===401?'Sign-in was not accepted. Only approved accounts are supported.':'Sign-in unavailable. Please try again later.',login:true});}finally{busy=false;}}
logout.addEventListener('click',async()=>{if(busy)return;busy=true;logout.disabled=true;try{await client.logout();globalThis.google?.accounts?.id?.disableAutoSelect();showLogin();}catch(e){if(e.status===401)showLogin();else status.textContent='Sign-out could not be confirmed. Please retry.';}finally{busy=false;logout.disabled=false;}});
await refresh();setInterval(refresh,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
