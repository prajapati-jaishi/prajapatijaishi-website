import {KEY,readRows,baseOf} from '../apps/prazinvest/holdings.mjs';
// Turns the NEPSE list saved on this device into dated purchases for one account portfolio.
const CHOICE='prazinvest-portfolio-v1'; // Which list the PrazInvest dashboard shows.
const text=n=>Number(n.toFixed(8)).toFixed(8).replace(/\.?0+$/,'');
export function toTransactions(list,date,have){
 const rows=[],moved=[],skipped=[];
 for(const r of list){
  const base=baseOf(r),row=(kind,q,p,f=0)=>({symbol:r.symbol,kind,quantity_decimal:text(q),unit_price_decimal:text(p),fee_decimal:text(f),currency:'NPR',trade_date:date});
  if(have.has(r.symbol))skipped.push([r.symbol,'already in this portfolio']);
  else if(base.buy===null)skipped.push([r.symbol,'needs a cost per share first']);
  else if(!/^[A-Z0-9][A-Z0-9-]*$/.test(r.symbol)||base.qty>=1e7||(r.actions||[]).some(a=>a.qty>=1e7)||text(base.buy)==='0'||text(base.qty)==='0')skipped.push([r.symbol,'cannot be added, so enter it by hand']);
  else{moved.push(r);rows.push(row('BUY',base.qty,base.buy),...(r.actions||[]).map(a=>row(a.kind,a.qty,a.kind==='BONUS'?0:a.price,a.fee)));}
 }
 return {rows,moved,skipped};
}
export function deviceHoldingsUI(sync,doc,{rows,done}){
 const box=doc.getElementById('device-holdings'),day=box.querySelector('[data-date]'),target=box.querySelector('[data-list]'),move=box.querySelector('[data-move]'),status=box.querySelector('[role=status]');
 let owner=null,portfolio=null,sent=null;
 const line=(name,note)=>{const li=doc.createElement('li'),small=doc.createElement('small');li.textContent=name;small.textContent=note;li.append(small);target.append(li);};
 const plan=()=>{let list=[];try{list=readRows(localStorage.getItem(KEY)).rows;}catch{}return toTransactions(list,day.value,new Set(rows().map(t=>t.symbol)));};
 function draw(){const p=plan();target.replaceChildren();for(const r of p.moved)line(r.symbol,r.qty.toLocaleString('en-IN')+' shares at NPR '+r.buy.toLocaleString('en-IN',{maximumFractionDigits:2})+' each'+(r.actions?.length?', with bonus or rights':''));for(const [name,why] of p.skipped)line(name,'Left out: '+why);move.disabled=!p.rows.length;box.hidden=portfolio?.market!=='NEPAL'||!(p.moved.length+p.skipped.length);}
 function clear(){owner=portfolio=sent=null;box.hidden=true;box.open=false;target.replaceChildren();status.textContent='';}
 function show(id,p){if(portfolio?.id!==p.id){status.textContent='';box.open=false;}owner=id;portfolio=p;const today=new Date(Date.now()+345*6e4).toISOString().slice(0,10);day.max=today;if(!day.value)day.value=today;draw();}
 move.addEventListener('click',async()=>{
  if(!owner||!day.value||day.value>day.max){status.textContent='Choose a purchase date that is not in the future.';return;}
  const p=plan();if(!p.rows.length){status.textContent='There is nothing left to add.';return;}if(p.rows.length>300){status.textContent='There are too many entries to add at once.';return;}
  const print=JSON.stringify([portfolio.id,p.rows]),id=portfolio.id,who=owner;if(sent?.print!==print)sent={print,key:crypto.randomUUID()}; // A retry after a lost answer cannot add them twice.
  move.disabled=true;status.textContent='Adding…';
  try{await sync.importTransactions(who,id,sent.key,p.rows);if(owner!==who||portfolio?.id!==id)return;sent=null;try{localStorage.setItem(CHOICE,id);}catch{}status.textContent=p.moved.length+(p.moved.length===1?' stock added.':' stocks added.')+' PrazInvest now shows this portfolio when you are signed in.';done();}
  catch{if(owner===who){status.textContent='The holdings could not be added. Nothing was changed, so you can try again.';move.disabled=false;}}
 });
 return {show,clear};
}
