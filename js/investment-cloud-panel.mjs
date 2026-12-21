import {createAuthClient} from './auth-client.mjs';
import {createDataSync} from './data-sync.mjs';
export function marketPortfolios(rows,market){return rows.filter(p=>p&&p.market===market&&typeof p.name==='string'&&p.currency===(market==='NEPAL'?'NPR':'USD'));}
export function mountCloudPanel(root,{client=createAuthClient('https://api.prajapatijaishi.com.np'),sync=createDataSync(),doc=document,win=window}={}){
 const status=root.querySelector('[data-cloud-status]'),list=root.querySelector('[data-cloud-list]'),button=root.querySelector('[data-cloud-connect]');let epoch=0;
 function clear(){epoch++;sync.clear();list.replaceChildren();list.hidden=true;button.disabled=false;status.textContent='Connect to view saved account portfolios.';}
 async function load(){clear();const g=epoch;button.disabled=true;status.textContent='Loading…';try{const me=await client.me();if(g!==epoch||doc.hidden)return;const data=await sync.load(me.user.id);if(g!==epoch||doc.hidden)return;for(const p of marketPortfolios(data.portfolios,root.dataset.cloudMarket)){const li=doc.createElement('li');li.textContent=p.name+' — '+p.currency;list.append(li);}list.hidden=false;status.textContent=list.children.length?'Saved cloud portfolios loaded. Manage transactions in My account.':'No cloud portfolios for this market.';}catch(e){if(g!==epoch)return;clear();status.textContent=e.status===401?'Sign in to view cloud portfolios.':'Cloud portfolios unavailable. Try again.';}finally{if(g===epoch)button.disabled=false;}}
 button.addEventListener('click',load);win.addEventListener('pagehide',clear);doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clear();});return {clear,load};
}
if(typeof document!=='undefined')for(const root of document.querySelectorAll('[data-cloud-market]'))mountCloudPanel(root);
