import {face} from '../apps/marriage/faces.mjs';
import {creditIcon,amount} from '../js/player.mjs';
// The player profile on the account page: one name, face and credit balance for every game.
const API='https://api.prajapatijaishi.com.np',games={marriage:['Marriage','/apps/marriage/'],ludo:['Ludo','/apps/ludo/'],chess:['Chess','/apps/chess/']};
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
export function moveText(m){
 const g=games[m.game]?.[0]||'a game';
 return {welcome:'Welcome gift',sell:'From the site owner',back:'Returned to the site owner',fee:'Put into '+g,prize:'Won in '+g,draw:'Draw in '+g+', credits back',refund:g+' did not start, credits back'}[m.kind]||'';
}
const day=s=>{const d=new Date(String(s).replace(' ','T')+'Z');return Number.isNaN(d.getTime())?'':d.toLocaleDateString('en-US',{month:'short',day:'numeric'});};
export function playerUI(){
 const box=document.getElementById('player'),body=box.querySelector('[data-body]'),status=box.querySelector('[role=status]');let turn=0;
 async function call(owner,data){const r=await fetch(API+'/v1/player'+(data?'':'?history'),{method:data?'POST':'GET',credentials:'include',cache:'no-store',headers:{'X-Expected-Owner':owner,...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});if(!r.ok)throw Error('player');return r.json();}
 function draw(owner,d){
  const p=d.player,top=el('div','pl-top'),pic=el('span','pl-face'),who=el('div'),bal=el('div','pl-credits');let av=p.av;
  pic.innerHTML=face(av);who.append(el('strong','',p.name),el('span','','Player ID '),el('b','pl-code',p.code));bal.innerHTML=creditIcon;bal.append(el('strong','',amount(p.credits)),el('span','','credits'));top.append(pic,who,bal);
  const how=el('p','','Credits are only for fun and have no money value. '+(p.credits?'':'To get some, send your player ID to the site owner. ')+'Use them at a table with friends:'),links=el('div','quick-links');
  for(const [name,href] of Object.values(games)){const a=el('a','',name+' →');a.href=href;links.append(a);}
  const form=el('form','pl-form'),label=el('label','','Name in the games'),input=el('input'),faces=el('div','pl-faces'),save=el('button','','Save profile');input.maxLength=20;input.required=true;input.value=p.name;label.append(input);faces.setAttribute('role','group');faces.setAttribute('aria-label','Choose a face');
  for(let i=0;i<12;i++){const b=el('button');b.type='button';b.innerHTML=face(i);b.setAttribute('aria-label','Face '+(i+1));b.setAttribute('aria-pressed',String(i===av));b.onclick=()=>{av=i;pic.innerHTML=face(i);for(const x of faces.children)x.setAttribute('aria-pressed',String(x===b));};faces.append(b);}
  form.append(label,faces,save);
  form.onsubmit=async e=>{e.preventDefault();const mine=turn;save.disabled=true;try{const r=await call(owner,{name:input.value,av});if(mine!==turn)return;draw(owner,{...d,player:r.player});status.textContent='Profile saved.';}catch{if(mine===turn){save.disabled=false;status.textContent='The profile could not be saved. Please try again.';}}};
  const parts=[top,how,links,form];
  if(d.games.length){const t=el('ul','pl-list');for(const g of d.games){const li=el('li');li.append(el('span','',games[g.game]?.[0]||g.game),el('span','',amount(g.played)+(g.played===1?' credit game':' credit games')),el('b','',amount(g.won)+' won'));t.append(li);}parts.push(el('h3','','Results'),t);}
  const list=el('ul','pl-list');for(const m of d.moves){const li=el('li');li.append(el('span','',moveText(m)),el('span','',day(m.created_at)),el('b',m.amount>0?'up':'',(m.amount>0?'+':'−')+amount(Math.abs(m.amount))));list.append(li);}
  parts.push(el('h3','','Credit history'),d.moves.length?list:el('p','','Nothing yet.'));body.replaceChildren(...parts);
 }
 return {
  clear(){turn++;box.hidden=true;body.replaceChildren();status.textContent='';},
  async show(owner){const mine=++turn;box.hidden=false;status.textContent='Loading your profile…';try{const d=await call(owner);if(mine!==turn||d.user!==owner)return;draw(owner,d);status.textContent='';}catch{if(mine===turn)status.textContent='Your player profile could not be loaded. Refresh the page to try again.';}}
 };
}
