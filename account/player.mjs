import {face} from '../apps/marriage/faces.mjs';
import {creditIcon,amount} from '../js/player.mjs';
// The player profile on the account page: one name, face and credit balance for every game.
const API='https://api.prajapatijaishi.com.np',games={marriage:'Marriage',ludo:'Ludo',chess:'Chess'};
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
export function moveText(m){
 const g=games[m.game]||'a game';
 return {welcome:'Welcome gift',sell:'From the site owner',back:'Returned to the site owner',fee:'Put into '+g,prize:'Won in '+g,draw:'Draw in '+g+', credits back',refund:g+' did not start, credits back'}[m.kind]||'';
}
const day=s=>{const d=new Date(String(s).replace(' ','T')+'Z');return Number.isNaN(d.getTime())?'':d.toLocaleDateString('en-US',{month:'short',day:'numeric'});};
export function playerUI(){
 const box=document.getElementById('player'),body=box.querySelector('[data-body]'),status=box.querySelector('[role=status]');let turn=0;
 async function call(owner,data){const r=await fetch(API+'/v1/player'+(data?'':'?history'),{method:data?'POST':'GET',credentials:'include',cache:'no-store',headers:{'X-Expected-Owner':owner,...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});if(!r.ok)throw Error('player');return r.json();}
 // The banner above the tabs and the latest moves on the overview show the same profile.
 const $=id=>document.getElementById(id),pic=$('me-face'),code=$('me-id'),credits=$('me-credits'),copy=$('me-copy'),latest=$('latest-credits');
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(code.querySelector('b').textContent);copy.textContent='Copied';setTimeout(()=>{copy.textContent='Copy';},2000);}catch{getSelection().selectAllChildren(code.querySelector('b'));}};
 function moveRow(m){const li=el('li');li.append(el('span','',moveText(m)),el('span','',day(m.created_at)),el('b',m.amount>0?'up':'',(m.amount>0?'+':'−')+amount(Math.abs(m.amount))));return li;}
 function draw(owner,d){
  const p=d.player;let av=p.av;
  $('me-name').textContent=p.name;pic.innerHTML=face(av);code.querySelector('b').textContent=p.code;credits.innerHTML=creditIcon;credits.append(el('strong','',amount(p.credits)),el('span','','credits'));for(const n of [pic,code,credits])n.hidden=false;
  latest.hidden=!d.moves.length;latest.querySelector('ul').replaceChildren(...d.moves.slice(0,3).map(moveRow));
  const how=el('p','soft','Credits are only for fun and have no money value.'+(p.credits?'':' To get some, send your player ID to the site owner.'));
  const form=el('form','pl-form'),label=el('label','','Name in the games'),input=el('input'),faces=el('div','pl-faces'),save=el('button','','Save profile');input.maxLength=20;input.required=true;input.value=p.name;label.append(input);faces.setAttribute('role','group');faces.setAttribute('aria-label','Choose a face');
  for(let i=0;i<12;i++){const b=el('button');b.type='button';b.innerHTML=face(i);b.setAttribute('aria-label','Face '+(i+1));b.setAttribute('aria-pressed',String(i===av));b.onclick=()=>{av=i;pic.innerHTML=face(i);for(const x of faces.children)x.setAttribute('aria-pressed',String(x===b));};faces.append(b);}
  form.append(label,faces,save);
  form.onsubmit=async e=>{e.preventDefault();const mine=turn;save.disabled=true;try{const r=await call(owner,{name:input.value,av});if(mine!==turn)return;draw(owner,{...d,player:r.player});status.textContent='Profile saved.';}catch{if(mine===turn){save.disabled=false;status.textContent='The profile could not be saved. Please try again.';}}};
  save.className='main';
  const card=(title,...inside)=>{const c=el('section','card');c.append(el('h3','',title),...inside);return c;},cards=el('div','cards'),list=el('ul','pl-list'),results=el('ul','pl-list');
  for(const m of d.moves)list.append(moveRow(m));
  for(const g of d.games){const li=el('li');li.append(el('span','',games[g.game]||g.game),el('span','',amount(g.played)+(g.played===1?' game':' games')),el('b','',amount(g.won)+' won'));results.append(li);}
  cards.append(card('Name and face',form),card('Results',d.games.length?results:el('p','soft','No games for credits yet.')),card('Credit history',d.moves.length?list:el('p','soft','Nothing yet.'),how));body.replaceChildren(cards);
 }
 return {
  clear(){turn++;box.hidden=true;body.replaceChildren();status.textContent='';latest.hidden=true;latest.querySelector('ul').replaceChildren();for(const n of [pic,code,credits])n.hidden=true;pic.replaceChildren();credits.replaceChildren();code.querySelector('b').textContent='';},
  async show(owner){const mine=++turn;box.hidden=false;status.textContent='Loading your profile…';try{const d=await call(owner);if(mine!==turn||d.user!==owner)return;draw(owner,d);status.textContent='';}catch{if(mine===turn)status.textContent='Your player profile could not be loaded. Refresh the page to try again.';}}
 };
}
