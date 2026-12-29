import {readShares,merge,compare,purchase,amount,lastPrices,LIMIT} from './share-list.mjs?v=4';
import {quotes,sectors,months} from '../apps/prazinvest/feed.mjs?v=2';
const CHOICE='prazinvest-portfolio-v1'; // Which list the PrazInvest dashboard shows.
// Builds a portfolio from the shares someone holds now. Nothing is sent before the person checks the list and presses Add.
export function shareListUI(sync,doc,{saved,done}){
 const box=doc.getElementById('share-list'),q=n=>box.querySelector('[data-'+n+']'),input=q('text'),file=q('file'),read=q('read'),status=q('status'),review=q('review'),list=q('rows'),day=q('date'),fill=q('fill'),go=q('go');
 const count=(n,one,many=one+'s')=>n.toLocaleString('en-IN')+' '+(n===1?one:many),make=(tag,text,parent)=>{const n=doc.createElement(tag);if(text)n.textContent=text;parent.append(n);return n;};
 const today=()=>new Date(Date.now()+345*6e4).toISOString().slice(0,10),num=s=>Number(s).toLocaleString('en-IN',{maximumFractionDigits:8});
 let owner=null,portfolio=null,draft=[],bad=[],listed=null,prices=null,sent=null,busy=false,job=0;
 function reset(){job++;draft=[];bad=[];sent=null;busy=false;input.value=file.value='';review.hidden=true;list.replaceChildren();}
 function clear(){reset();owner=portfolio=null;status.textContent='';box.hidden=true;box.open=false;}
 function show(id,p){if(portfolio?.id!==p.id)clear();owner=id;portfolio=p;box.hidden=p.market!=='NEPAL';day.max=today();if(!day.value)day.value=today();draw();}
 async function take(text){
  const j=job;status.textContent='Reading…';if(!listed)try{listed=await sectors();}catch{}if(j!==job)return;
  let r;try{r=readShares(text,listed);}catch(e){status.textContent=e.message;return;}
  const m=merge(draft,r.rows);if(!r.rows.length&&!r.bad.length){status.textContent='No shares found. Write one stock on each line, like NABIL 120.';return;}
  if(m.draft.length>LIMIT){status.textContent='This list has more than '+LIMIT+' stocks. Add them in smaller parts.';return;}
  draft=m.draft;bad=r.bad;if(draft.length)input.value='';file.value='';
  status.textContent=m.costs?count(m.costs,'cost')+' filled in.':m.extra&&!draft.length?'This list has costs but no share counts. Add your shares first.':draft.length?'Check the list, then add it.':'';draw();
 }
 read.addEventListener('click',()=>{if(!busy)void take(input.value);});
 file.addEventListener('change',async()=>{const f=file.files[0];if(!f||busy)return;const j=job;if(f.size>1e6||/\.(pdf|xlsx?)$/i.test(f.name)){status.textContent='Choose a CSV file, or copy the list and paste it above.';file.value='';return;}try{const t=await f.text();if(j===job)await take(t);}catch{status.textContent='This file could not be read.';}});
 const chosen=rows=>rows.filter(r=>r.add&&r.use);
 function draw(){
  fill.disabled=read.disabled=file.disabled=input.disabled=day.disabled=q('empty').disabled=busy;review.hidden=!draft.length&&!bad.length;if(review.hidden||!portfolio)return;
  const rows=compare(draft,saved(),portfolio.currency),pick=chosen(rows),missing=pick.filter(r=>!r.cost);list.replaceChildren();
  for(const r of rows){
   const mine=draft.find(d=>d.symbol===r.symbol),li=make('li','',list),label=make('label','',li),tick=make('input','',label);li.className='trade';label.className='check';tick.type='checkbox';tick.checked=!!(r.add&&r.use);tick.disabled=busy||!r.add;tick.addEventListener('change',()=>{mine.use=tick.checked;draw();});
   const name=make('span',r.symbol+' · '+num(r.qty)+(Number(r.qty)===1?' share':' shares'),label);
   const why={same:'Already in this portfolio',more:'You have '+num(r.held)+' here, so '+num(r.add)+' will be added. Enter what those cost.',fewer:'You have '+num(r.held)+' here. If you sold some, add the sale above.',stuck:'Fix this portfolio’s transactions first.',new:''}[r.state];
   make('small',[why,r.guess?'Latest price, not your cost':'',listed?.size&&!listed.has(r.symbol)?'Not on the NEPSE list, so check the symbol':''].filter(Boolean).join(' · '),name);
   if(r.add){const i=make('input','',li);i.className='price';i.inputMode='decimal';i.placeholder='Cost each';i.value=r.cost??'';i.disabled=busy;i.setAttribute('aria-label','Cost per share of '+r.symbol+', NPR');i.addEventListener('change',()=>{const v=amount(i.value);if(!v&&i.value.trim()){i.value=mine.cost??'';return;}if(v!==mine.cost)mine.guess=false;mine.cost=v;draw();});}
  }
  const note=q('bad');note.hidden=!bad.length;note.textContent='No share count could be read for '+bad.slice(0,8).join(', ')+(bad.length>8?' and '+(bad.length-8)+' more':'')+'. Type '+(bad.length===1?'it':'them')+' above, like NABIL 120.';
  fill.hidden=!missing.length;go.hidden=!draft.length;go.disabled=busy||!pick.length||!!missing.length;
  go.textContent=missing.length?'Fill in '+count(missing.length,'cost')+' first':pick.length?'Add '+count(pick.length,'stock'):'Nothing to add';
 }
 q('empty').addEventListener('click',()=>{if(busy)return;reset();status.textContent='';});
 fill.addEventListener('click',async()=>{
  if(busy)return;const j=job;busy=true;status.textContent='Looking up prices…';draw();
  // The live list only has stocks that traded today, so the last closing price fills the rest.
  if(!prices){const [old,live]=await Promise.all([months('ltp',3).catch(()=>[]),quotes().catch(()=>null)]);const all=lastPrices(old);for(const [s,x] of live?.quotes||[])all.set(s,x.price);if(all.size)prices=all;}
  if(j!==job)return;busy=false;let left=0;
  for(const r of chosen(compare(draft,saved(),portfolio.currency)))if(!r.cost){const p=prices?.get(r.symbol),mine=draft.find(d=>d.symbol===r.symbol);if(p){mine.cost=String(p);mine.guess=true;}else left++;}
  status.textContent=left?'No price was found for '+count(left,'stock')+'. Type the cost, or untick '+(left===1?'it':'them')+'.':'Filled in with the latest prices. Profit will count from today until you change them.';draw();
 });
 go.addEventListener('click',async()=>{
  if(busy||!owner)return;if(!day.value||day.value>today()){status.textContent='Choose a purchase date that is not in the future.';return;}
  const pick=chosen(compare(draft,saved(),portfolio.currency));if(!pick.length||pick.some(r=>!r.cost))return;
  const rows=pick.map(r=>purchase(r,day.value,portfolio.currency)),print=JSON.stringify([portfolio.id,rows]),who=owner,id=portfolio.id,j=job;if(sent?.print!==print)sent={print,key:crypto.randomUUID()}; // A retry after a lost answer cannot add them twice.
  busy=true;draw();status.textContent='Adding…';
  try{await sync.importTransactions(who,id,sent.key,rows);if(j!==job)return;reset();try{localStorage.setItem(CHOICE,id);}catch{}status.textContent=count(rows.length,'stock')+' added. PrazInvest now shows this portfolio when you are signed in.';done();}
  catch(e){if(j!==job)return;busy=false;status.textContent=e.status===409?'Not added. The portfolio may have changed on another device, or it is full. Open it again and retry.':'Not confirmed. Press Add to try again; nothing is added twice.';draw();}
 });
 return {show,clear,redraw:()=>{if(portfolio&&!busy)draw();}};
}
