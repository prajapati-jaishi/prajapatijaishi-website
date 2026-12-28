// The player profile shared by the games: name, face and play credits. Guests have none, and nothing is asked for them.
// Any <a data-credits hidden> on the page shows the balance and opens the profile.
const API='https://api.prajapatijaishi.com.np';
export const creditIcon='<svg class="credit" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#c98a12"/><circle cx="12" cy="12" r="9" fill="#ffd257"/><path d="M12 6.4l1.7 3.5 3.8.5-2.8 2.7.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.7 3.8-.5z" fill="#a86a08"/></svg>';
export const amount=n=>Number(n).toLocaleString('en-US');
let last=null;
export const signedIn=()=>{try{return !!localStorage.getItem('pj-signed-in');}catch{return false;}};
export async function loadPlayer(){
 if(!signedIn())last=null;
 else try{const r=await fetch(API+'/v1/player',{credentials:'include',cache:'no-store'});if(r.ok){const d=await r.json();last={id:d.user,...d.player};}else if(r.status===401)last=null;}catch{}
 for(const a of document.querySelectorAll('[data-credits]')){a.hidden=!last;if(last){a.href='/account/#player';a.innerHTML=creditIcon;a.append(amount(last.credits));a.setAttribute('aria-label',amount(last.credits)+' credits. Open my player profile');}}
 return last;
}
export const player=()=>last;
