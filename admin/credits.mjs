import {creditIcon,amount} from '../js/player.mjs';
// The owner's credit desk: buy credits into the stock, sell them to a player, buy them back. The server checks who asks and what is left.
const API='https://api.prajapatijaishi.com.np';
const el=(tag,props={},...kids)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(props))if(k in n)n[k]=v;else n.setAttribute(k,v);n.append(...kids);return n;};
const when=s=>new Date(String(s).replace(' ','T')+'Z').toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const said={403:'Only the site owner can do this.',404:'That player was not found.',409:'There are not enough credits for that.'};
export function mountCredits(box,owner){
 let turn=0,q='',open='';
 const head=el('h2',{textContent:'Player credits'}),note=el('p',{className:'sub',textContent:'Play credits for the games. They have no money value.'}),status=el('p',{className:'note',role:'status'}),sum=el('div',{className:'cd-sum'}),list=el('ul',{className:'cd-players'}),moves=el('ul',{className:'cd-moves'});
 const num=()=>el('input',{type:'number',inputMode:'numeric',min:1,max:1000000,step:1,required:true});
 async function ask(path,data){const r=await fetch(API+path,{method:data?'POST':'GET',credentials:'include',cache:'no-store',headers:{'X-Expected-Owner':owner(),...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});if(!r.ok)throw Object.assign(Error('credits'),{status:r.status});return r.json();}
 // One id for each filled-in form: pressing again after a lost answer cannot move the credits twice.
 async function act(form,button,action,code,done){
  const n=form.querySelector('input[type=number]');if(!form.reportValidity())return;const value=Number(n.value),text=form.querySelector('[data-note]')?.value||'',key=[action,code,value,text].join('|');
  if(form.dataset.key!==key){form.dataset.key=key;form.dataset.id=crypto.randomUUID();}
  for(const b of form.querySelectorAll('button'))b.disabled=true;
  try{await ask('/v1/admin/credits',{id:form.dataset.id,action,code,amount:value,note:text});form.dataset.key='';form.reset();await load();status.textContent=done(amount(value));}
  catch(e){status.textContent=said[e.status]||'No answer from the server. Press the button again; the credits will not move twice.';}
  finally{for(const b of form.querySelectorAll('button'))b.disabled=false;}
 }
 const buy=el('form',{className:'cd-form'},el('label',{},'Credits to buy',num())),buyGo=el('button',{className:'adm-btn main',textContent:'Buy credits'});buy.append(buyGo);buy.onsubmit=e=>{e.preventDefault();act(buy,buyGo,'buy','',n=>`You bought ${n} credits.`);};
 const find=el('form',{className:'cd-form'}),search=el('input',{type:'search',maxLength:40});find.append(el('label',{className:'wide'},'Find a player by name or player ID',search),el('button',{className:'adm-btn',textContent:'Find'}));find.onsubmit=e=>{e.preventDefault();q=search.value.trim();load();};
 function row(p){
  const li=el('li'),toggle=el('button',{type:'button',className:'adm-btn',textContent:'Sell or buy back','aria-expanded':String(open===p.code)});
  li.append(el('div',{className:'cd-row'},el('div',{className:'who'},el('b',{textContent:p.name}),el('small',{textContent:`${p.code}${p.account&&p.account!==p.name?' · '+p.account:''}`})),el('span',{className:'n',textContent:amount(p.credits)+(p.credits===1?' credit':' credits')}),toggle));
  const form=el('form',{className:'cd-form',hidden:open!==p.code}),text=el('input',{maxLength:100,'data-note':''}),sell=el('button',{className:'adm-btn main',textContent:'Sell to '+p.name}),back=el('button',{type:'button',className:'adm-btn',textContent:'Buy back'});
  form.append(el('label',{},'Credits',num()),el('label',{className:'wide'},'Note for yourself (optional)',text),sell,back);
  form.onsubmit=e=>{e.preventDefault();act(form,sell,'sell',p.code,n=>`${p.name} got ${n} credits.`);};back.onclick=()=>act(form,back,'back',p.code,n=>`You bought back ${n} credits from ${p.name}.`);
  toggle.onclick=()=>{open=open===p.code?'':p.code;for(const x of list.children){const on=x===li&&open===p.code;x.querySelector('form')?.toggleAttribute('hidden',!on);x.querySelector('[aria-expanded]')?.setAttribute('aria-expanded',String(on));}if(open)form.querySelector('input').focus();};
  li.append(form);return li;
 }
 async function load(){
  const mine=++turn;let d;try{d=await ask('/v1/admin/credits?q='+encodeURIComponent(q));}catch{if(mine===turn)status.textContent='The credits could not be loaded. Press Refresh to try again.';return;}
  if(mine!==turn)return;status.textContent='';
  sum.replaceChildren(...[['Your stock',d.stock],['With players',d.held],['In games now',d.inPlay]].map(([k,n])=>{const b=el('b');b.innerHTML=creditIcon;b.append(' '+amount(n));return el('div',{},el('span',{textContent:k}),b);}));
  list.replaceChildren(...(d.players.length?d.players.map(row):[el('li',{textContent:q?'No player with that name or ID.':'No players yet. Someone appears here once they are signed in and open a game or their account.'})]));
  moves.replaceChildren(...(d.moves.length?d.moves.map(m=>el('li',{},{buy:`You bought ${amount(m.amount)}`,sell:`Sold ${amount(m.amount)} to ${m.name||'a deleted player'}`,back:`Bought back ${amount(m.amount)} from ${m.name||'a deleted player'}`}[m.kind],el('small',{textContent:when(m.created_at)+(m.note?' · '+m.note:'')}))):[el('li',{textContent:'Nothing yet.'})]));
 }
 box.replaceChildren(head,note,sum,buy,status,el('h3',{textContent:'Players'}),find,list,el('details',{},el('summary',{textContent:'Show what was bought and sold'}),moves));
 return {load,clear(){turn++;q=open=search.value='';for(const n of [sum,list,moves])n.replaceChildren();status.textContent='';}};
}
