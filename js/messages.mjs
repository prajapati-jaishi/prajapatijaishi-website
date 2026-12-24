// Message icon beside the Menu: signed-in people can read the site's messages, and an admin account can also send and delete them.
// The server decides who may read and who is an admin. This page only shows or hides the icon and the box.
const API='https://api.prajapatijaishi.com.np',SEEN='pj-messages-seen',CACHE='pj-messages';
const store={get(s,k){try{return s().getItem(k);}catch{return null;}},set(s,k,v){try{s().setItem(k,v);}catch{}}};
const local=()=>localStorage,tab=()=>sessionStorage;
const make=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
const when=s=>{const d=new Date(String(s).replace(' ','T')+'Z');return Number.isNaN(d.getTime())?'':d.toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true});};

let messages=[],owner=null,sendId=null;
const buttons=[];

function badge(){
 const seen=store.get(local,SEEN),at=messages.findIndex(m=>m.created_at+m.id===seen);
 // If the last message read was deleted, count only what was sent after it.
 const n=!seen?messages.length:at>=0?at:messages.filter(m=>m.created_at>seen.slice(0,19)).length;
 for(const b of buttons){const i=b.querySelector('i');i.hidden=!n;i.textContent=n>9?'9+':n;b.setAttribute('aria-label',n?'Messages, '+n+' new':'Messages');}
}
function markSeen(){if(messages.length)store.set(local,SEEN,messages[0].created_at+messages[0].id);badge();}

// Text only: a message can never add HTML to the page. Web addresses become links.
function withLinks(text){
 const p=make('p');
 for(const part of text.split(/(https?:\/\/[^\s<>"]*[^\s<>".,!?;:)'])/)){
  if(/^https?:\/\//.test(part))p.append(make('a',{href:part,target:'_blank',rel:'noopener noreferrer',textContent:part}));
  else p.append(part);
 }
 return p;
}

// Remembered for five minutes per tab, signed out (list: null) included, so most page views ask the server nothing.
const remember=list=>store.set(tab,CACHE,JSON.stringify({at:Date.now(),list}));
let turn=0;
function show(list){
 messages=list??[];
 for(const b of buttons)b.hidden=!list;
 if(list)badge();else{owner=null;form.hidden=true;text.value='';count.textContent='0 / 1000';sendId=null;render();if(panel.open)panel.close();}
}
async function load(fresh){
 const mine=++turn;
 if(!fresh){
  try{const c=JSON.parse(store.get(tab,CACHE));if(Date.now()-c.at<300000&&(c.list===null?!store.get(local,'pj-signed-in'):Array.isArray(c.list)))return show(c.list);}catch{}
 }
 const res=await fetch(API+'/v1/broadcasts',{credentials:'include',cache:'no-store'});
 const data=res.ok?await res.json():null;
 if(mine!==turn)return; // signed in or out meanwhile
 if(res.status===401){remember(null);return show(null);}
 if(!Array.isArray(data?.broadcasts))throw Error('messages unavailable');
 owner=data.admin===true?data.user:null;form.hidden=!owner;
 remember(data.broadcasts);show(data.broadcasts);
}

async function post(path,data){
 const res=await fetch(API+path,{method:'POST',credentials:'include',cache:'no-store',headers:{'Content-Type':'application/json','X-Expected-Owner':owner},body:JSON.stringify(data)});
 if(!res.ok)throw Object.assign(Error('write failed'),{status:res.status});
}
const problem=e=>[401,403,412].includes(e.status)?'Please sign in again with your admin account.':e.status===429?'Too many tries. Wait a minute and try again.':'That did not work. Check your connection and try again.';

const status=make('p',{className:'msg-status'}),list=make('ul',{className:'msg-list'});
status.setAttribute('role','status');
const text=make('textarea',{id:'msg-text',maxLength:1000,required:true,placeholder:'Write your message'});
const send=make('button',{type:'submit',textContent:'Send to everyone'}),count=make('span',{textContent:'0 / 1000'});
const form=make('form',{hidden:true},make('label',{htmlFor:'msg-text',textContent:'New message'}),text,make('div',{className:'msg-send'},count,send));
const close=make('button',{type:'button',className:'msg-close',textContent:'×'});
close.setAttribute('aria-label','Close messages');
const panel=make('dialog',{className:'msg-panel'},make('div',{className:'msg-head'},make('h2',{id:'msg-title',textContent:'Messages'}),close),form,status,list);
panel.setAttribute('aria-labelledby','msg-title');

function render(){
 list.replaceChildren(...messages.map(m=>{
  const foot=make('div',{className:'msg-foot'},make('time',{textContent:when(m.created_at)}));
  if(owner)foot.append(deleteButton(m));
  return make('li',{},withLinks(String(m.body)),foot);
 }));
}
// Two taps, so a message is not deleted by accident.
function deleteButton(m){
 const b=make('button',{type:'button',textContent:'Delete'});let sure=false;
 b.addEventListener('blur',()=>{if(!b.disabled){sure=false;b.textContent='Delete';}});
 b.addEventListener('click',async()=>{
  if(!sure){sure=true;b.textContent='Tap again to delete';return;}
  b.disabled=true;
  try{await post('/v1/broadcasts/delete',{id:m.id});messages=messages.filter(x=>x!==m);remember(messages);status.textContent='Message deleted.';render();badge();close.focus();}
  catch(e){b.disabled=false;sure=false;b.textContent='Delete';status.textContent=problem(e);}
 });
 return b;
}
async function open(){
 panel.showModal();render();status.textContent=messages.length?'':'Loading…';
 try{await load(true);render();status.textContent=messages.length?'':'No messages yet.';markSeen();}
 catch{status.textContent='Messages could not be loaded. Please try again later.';}
}
text.addEventListener('input',()=>{count.textContent=text.value.length+' / 1000';sendId=null;});
form.addEventListener('submit',async e=>{
 e.preventDefault();
 const body=text.value.trim();if(!body||send.disabled)return;
 send.disabled=true;text.readOnly=true;status.textContent='Sending…';
 try{
  await post('/v1/broadcasts',{id:sendId??=crypto.randomUUID(),body});
  sendId=null;text.value='';count.textContent='0 / 1000';
  status.textContent='Sent. Everyone who signs in can read it.';
  try{await load(true);render();markSeen();}catch{}
 }catch(e){status.textContent=problem(e);}
 finally{send.disabled=false;text.readOnly=false;}
});
close.addEventListener('click',()=>panel.close());
panel.addEventListener('click',e=>{if(e.target!==panel)return;const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();});

const bars=document.querySelectorAll('.sitebar > details, .topbar > details.menu');
if(bars.length){
 const css=make('link',{rel:'stylesheet',href:'/css/messages.css'});
 css.addEventListener('load',async()=>{
  for(const menu of bars){
   const b=make('button',{type:'button',className:'msg-btn',hidden:true});
   b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/></svg><i hidden></i>';
   b.setAttribute('aria-label','Messages');b.setAttribute('aria-haspopup','dialog');
   b.addEventListener('click',open);buttons.push(b);menu.before(b);
  }
  document.body.append(panel);
  document.addEventListener('pj-session',e=>{
   if(!e.detail){turn++;remember(null);show(null);}
   else if(buttons[0].hidden)load(true).catch(()=>{});
  });
  load(false).catch(()=>{}); // offline: no icon until the next page
 });
 document.head.append(css);
}
