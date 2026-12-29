import {readTable} from '../js/table-file.mjs';
import {findColumns,dayFirst,toRows,markSame,plan,batches,closing,transaction,NAMES} from './import-rows.mjs';
import {sectors} from '../apps/prazinvest/feed.mjs?v=2';
const FEED='https://raw.githubusercontent.com/Shubhamnpk/yonepse/main/data/ltp/monthly/';
const VERBS={BUY:'Bought',SELL:'Sold',BONUS:'Bonus',RIGHTS:'Rights',CASH_DIVIDEND:'Dividend on'};
// Import transactions into one account portfolio: choose a file, check every row, then save. Nothing is sent before the person presses Import.
export function importUI(sync,doc,{saved,done}){
 const box=doc.getElementById('import-box'),q=n=>box.querySelector('[data-'+n+']'),file=q('file'),status=q('status'),columns=q('columns'),review=q('review'),list=q('rows'),more=q('more'),go=q('go'),fill=q('fill');
 const make=(tag,text,parent)=>{const n=doc.createElement(tag);if(text)n.textContent=text;parent?.append(n);return n;},count=(n,one,many=one+'s')=>n.toLocaleString('en-IN')+' '+(n===1?one:many);
 let owner=null,portfolio=null,table=null,found=null,data=null,shown=40,key='',print='',busy=false,job=0;
 const replace=()=>box.querySelector('[name=import-mode]:checked')?.value==='replace';
 function reset(){job++;table=found=data=null;key=print='';busy=false;file.value='';file.disabled=false;columns.hidden=review.hidden=true;list.replaceChildren();}
 function clear(){reset();owner=portfolio=null;status.textContent='';box.open=false;}
 function show(id,p){if(portfolio?.id!==p.id)clear();owner=id;portfolio=p;q('nepal').hidden=p.market!=='NEPAL';if(data)draw();}
 file.addEventListener('change',async()=>{
  const f=file.files[0];if(!f||!portfolio)return;const j=++job;data=null;columns.hidden=review.hidden=true;status.textContent='Reading the file…';
  try{const t=await readTable(f);if(j!==job)return;if(t.length<2)throw Error('This file has no rows to import.');table=t;found=findColumns(t);shown=40;key='';
   if(found.mero&&portfolio.market!=='NEPAL')throw Error('This is a Mero Share file. Open a Nepal portfolio to import it.');
   if(found.mero&&dates()==='ask')throw Error('It is not clear which number in the dates is the day. Download the CSV from Mero Share again without opening it in Excel.');
   if(found.mero||['symbol','date','kind','qty','price'].every(k=>k in found.map)&&dates()!=='ask')await build(j);else ask();
  }catch(e){if(j===job){status.textContent=e.message||'This file could not be read.';file.value='';}}
 });
 const dates=()=>{const list=table.slice(found.row+1).map(r=>r[found.map.date]);return dayFirst(list)===null&&list.some(s=>/^\s*\d{1,2}[/.-]\d{1,2}[/.-]\d{4}/.test(s??''))?'ask':'known';};
 // For files we do not recognise: which column is which.
 function ask(){
  const form=q('map');form.replaceChildren();const head=table[found.row];
  for(const k in NAMES){const label=make('label',NAMES[k]+(['kind','price','fee'].includes(k)?' (if the file has it)':''),form),s=make('select','',label);s.name=k;s.append(new Option('Not in the file',''),...head.map((h,i)=>new Option(h||'Column '+(i+1),i)));s.value=k in found.map?found.map[k]:'';}
  const label=make('label','Dates like 03/04/2026 mean',form),s=make('select','',label);s.name='first';s.append(new Option('Day first: 3 April','day'),new Option('Month first: March 4','month'));
  const guess='date' in found.map?dayFirst(table.slice(found.row+1).map(r=>r[found.map.date])):null;s.value=guess===false?'month':'day';
  const b=make('button','Continue',form);b.className='main';columns.hidden=false;status.textContent='Check which column is which.';
 }
 q('map').addEventListener('submit',e=>{e.preventDefault();const x=new FormData(e.currentTarget),map={};for(const k in NAMES)if(x.get(k)!=='')map[k]=+x.get(k);if(!['symbol','date','qty'].every(k=>k in map)){status.textContent='Choose the columns for the stock, the date and the shares.';return;}found={...found,map,mero:false};columns.hidden=true;void build(++job,x.get('first')==='day');});
 async function build(j,first=dayFirst(table.slice(found.row+1).map(r=>r[found.map.date]))){
  let types=new Map();if(found.mero)try{types=await sectors();}catch{}if(j!==job)return;
  const face=s=>{const t=types.get(s);return /debenture/i.test(t?.type||'')?1000:t?.face||100;};
  const today=new Date(Date.now()+345*6e4).toISOString().slice(0,10);data=toRows(table,found,{first,today,face});
  if(!data.rows.length){const p=data.problems[0];status.textContent='No transactions could be read.'+(p?' Line '+p.line+': '+p.why+'.':'');data=null;return;}
  if(data.rows.length>1000){status.textContent='This file has more than 1,000 transactions, which is the most one portfolio can hold.';data=null;return;}
  for(const r of box.querySelectorAll('[name=import-mode]'))r.checked=r.value==='add';data.extra=markSame(data.rows,saved());for(const r of data.rows)r.use=!r.same;status.textContent='';review.hidden=false;draw();
 }
 box.addEventListener('change',e=>{if(e.target.name==='import-mode'&&data){for(const r of data.rows)r.use=replace()||!r.same;draw();}});
 function draw(){
  const all=saved(),names=new Set(data.rows.map(r=>r.symbol)),kept=all.filter(t=>names.has(t.symbol)&&t.kind!=='CASH_DIVIDEND'),p=plan(data.rows,all,portfolio.currency,replace()),wrong=[...p.wrong.keys()];
  q('mode').hidden=!kept.length;q('replaced').textContent='Removes the '+count(kept.length,'transaction')+' this portfolio already has for the stocks in this file, and uses the file. Dividends you recorded stay. Choose this if you brought in holdings from this device earlier.';
  const same=data.rows.filter(r=>r.same).length,totals=q('totals');totals.replaceChildren();
  for(const [n,label] of [[p.chosen.length,'to import'],[p.missing.length,'need a price'],[replace()?0:same,'already there'],[data.problems.length,'could not be read']])if(n||label==='to import'){const d=make('div','',totals);make('strong',n.toLocaleString('en-IN'),d);make('small',label,d);}
  const notes=q('notes');notes.replaceChildren();const say=t=>{const li=make('li',t,notes);li.className='soft';},some=l=>l.slice(0,6).join(', ')+(l.length>6?' and '+(l.length-6)+' more':'');
  if(!found.mero&&!('kind' in found.map))say('The file does not say buy or sell, so every row is counted as a purchase.');
  if(wrong.length)say(some(wrong)+(wrong.length===1?' does':' do')+' not add up: more shares are sold than were held on that date, or the first purchase is missing. Untick '+(wrong.length===1?'it':'them')+', or import a file that covers all dates.');
  const twice=replace()?[]:[...new Set((data.extra||[]).filter(t=>t.kind!=='CASH_DIVIDEND'&&p.chosen.some(r=>r.symbol===t.symbol)).map(t=>t.symbol))];
  if(twice.length)say(some(twice)+' already '+(twice.length===1?'has':'have')+' other transactions here, so shares may be counted twice. Check the choice above.');
  const off=[...data.balances].filter(([s,b])=>p.held.has(s)&&data.rows.every(r=>r.symbol!==s||r.use)&&(replace()||!all.some(t=>t.symbol===s))&&!b.any.has(String(p.held.get(s)))).map(([s])=>s);
  if(off.length)say('The share count for '+some(off)+' does not match the balance in Mero Share.');else if(data.balances.size&&!wrong.length&&!twice.length&&p.held.size)say('Share counts match the balances in your Mero Share file.');
  for(const x of data.problems.slice(0,5))say('Line '+x.line+' ('+(x.symbol||'no stock').slice(0,20)+') was left out: '+x.why+'.');
  fill.hidden=portfolio.currency!=='NPR'||!data.rows.some(r=>r.use&&r.price===null);
  const rank=r=>r.use&&p.wrong.has(r.symbol)?0:r.use&&r.price===null?1:2,sorted=[...data.rows].sort((a,b)=>rank(a)-rank(b)||b.date.localeCompare(a.date));list.replaceChildren();
  for(const r of sorted.slice(0,shown)){
   const li=make('li','',list),label=make('label','',li),tick=make('input','',label),text=make('span',VERBS[r.kind]+' '+Number(r.qty).toLocaleString('en-IN',{maximumFractionDigits:8})+' '+r.symbol,label);li.className='trade';label.className='check';tick.type='checkbox';tick.checked=r.use;tick.disabled=busy;tick.addEventListener('change',()=>{r.use=tick.checked;draw();});
   make('small',[r.date,r.same&&!replace()?'already in this portfolio':'',r.note,r.guess?'estimated':'',Number(r.fee)?'fees '+r.fee:''].filter(Boolean).join(' · '),text);
   if(r.kind!=='BONUS'){const i=make('input','',li);i.className='price';i.inputMode='decimal';i.placeholder='Price';i.value=r.price??'';i.disabled=busy;i.setAttribute('aria-label','Price per share, '+text.firstChild.textContent+', '+r.date);
    i.addEventListener('change',()=>{const v=i.value.trim().replace(/,/g,'');if(v===''){r.price=null;r.guess=false;}else if(/^(0|[1-9]\d{0,8})(\.\d{1,8})?$/.test(v)&&Number(v)>0){if(r.price!==v)r.guess=false;r.price=v;}else{i.value=r.price??'';return;}draw();});}
  }
  more.hidden=sorted.length<=shown;go.disabled=busy||!p.chosen.length||!!p.wrong.size||!!p.missing.length;
  go.textContent=p.missing.length?'Fill in '+count(p.missing.length,'price')+' first':p.wrong.size?'Fix '+count(p.wrong.size,'stock')+' first':'Import '+count(p.chosen.length,'transaction');
 }
 more.addEventListener('click',()=>{shown+=100;draw();});
 fill.addEventListener('click',async()=>{
  if(busy||!data)return;const mine=data,j=job,want=mine.rows.filter(r=>r.use&&r.price===null),before=m=>{const d=new Date(m+'-01T00:00:00Z');d.setUTCDate(0);return d.toISOString().slice(0,7);};
  const months=[...new Set(want.flatMap(r=>[r.date.slice(0,7),before(r.date.slice(0,7))]))],files=new Map(),queue=[...months];busy=true;fill.disabled=true;draw();
  const work=async()=>{while(queue.length&&j===job){const m=queue.pop();try{const r=await fetch(FEED+m+'.json',{signal:AbortSignal.timeout(30000)});files.set(m,r.ok?await r.json():null);}catch{files.set(m,null);}if(j===job)status.textContent='Looking up closing prices, '+files.size+' of '+months.length+' months…';}};
  await Promise.all([work(),work(),work(),work()]);fill.disabled=false;if(j!==job)return;busy=false;let n=0;
  for(const r of want){const m=r.date.slice(0,7),price=closing([files.get(before(m)),files.get(m)],r.symbol,r.date);if(!price)continue;n++;r.price=String(price);r.guess=true;const F=globalThis.NEPSE;if(r.estimate&&F&&!r.note&&r.fee==='0'){const x=(r.kind==='SELL'?F.sell:F.buy)(Number(r.qty),price);r.fee=String(F.r2(x.commission+x.sebon+x.dp));}}
  status.textContent=n===want.length?'Prices filled in. They are closing prices, not what you paid or received, so change any you know.':n+' of '+want.length+' prices were found. Type the others, or untick them.';draw();
 });
 go.addEventListener('click',async()=>{
  if(busy||!data||!owner)return;const over=replace(),p=plan(data.rows,saved(),portfolio.currency,over);if(!p.chosen.length||p.wrong.size||p.missing.length)return;
  const parts=batches(p.chosen);if(!parts){status.textContent='One stock has more than 250 transactions. Untick some of them and import again.';return;}
  if(over&&!doc.defaultView.confirm('Replace what this portfolio has for the stocks in this file? This cannot be undone.'))return;
  const rows=parts.map(b=>b.map(r=>transaction(r,portfolio.currency))),now=JSON.stringify([portfolio.id,over,rows]);if(print!==now){print=now;key=crypto.randomUUID();} // The same import sent again is only counted once.
  const who=owner,id=portfolio.id,j=job;busy=true;file.disabled=true;draw();let sent=0;
  try{for(let i=0;i<rows.length;i++){status.textContent='Saving '+(i+1)+' of '+rows.length+'…';await sync.importTransactions(who,id,key+'-'+i,rows[i],over);sent+=rows[i].length;}
   if(j!==job)return;reset();status.textContent=count(sent,'transaction')+' imported.';done();}
  catch(e){if(j!==job)return;busy=false;file.disabled=false;status.textContent=(sent?sent+' of '+p.chosen.length+' transactions were saved. ':'Nothing was saved. ')+(e.status===409?'The portfolio may have changed on another device, or it would go over 1,000 transactions.':'The connection may have dropped.')+' Press Import to try again.';draw();}
 });
 return {show,clear,redraw:()=>{if(data&&!busy)draw();}};
}
