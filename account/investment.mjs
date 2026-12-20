// Isolated account-only investment interface; never reads guest storage.
export function investmentUI(sync,doc=document){
 const el=id=>doc.getElementById(id),root=el('investment'),select=el('portfolio-select'),detail=el('portfolio-detail'),status=el('investment-status');
 let owner=null,items=[],selected=null,generation=0,busy=false,pendingTrade=null;
 const controls=()=>root.querySelectorAll('button,input,select');
 function lock(value){for(const c of controls())c.disabled=value;}
 function clear(){generation++;owner=null;items=[];selected=null;pendingTrade=null;root.hidden=true;detail.hidden=true;select.replaceChildren();for(const id of ['portfolio-transactions','portfolio-watchlist','portfolio-snapshots'])el(id).replaceChildren();for(const f of root.querySelectorAll('form'))f.reset();status.textContent='';busy=false;lock(false);}
 function list(id,rows,format){const target=el(id);target.replaceChildren();for(const row of rows){const li=doc.createElement('li');li.textContent=format(row);target.append(li);}}
 function populate(rows){items=rows;select.replaceChildren();for(const p of rows){const option=doc.createElement('option');option.value=p.id;option.textContent=p.name+' ('+p.currency+')';select.append(option);}if(selected&&rows.some(p=>p.id===selected.id))select.value=selected.id;}
 function show(id,rows){clear();owner=id;populate(rows);root.hidden=false;}
 async function loadDetail(id,g){const p=items.find(x=>x.id===id);if(!p)throw Error('Select a portfolio');const data=await sync.readPortfolio(owner,id);if(g!==generation)return;selected=p;list('portfolio-transactions',data.transactions,t=>[t.trade_date,t.kind,t.symbol,t.quantity_decimal,'@',t.unit_price_decimal,t.currency,'fee',t.fee_decimal].join(' '));list('portfolio-watchlist',data.watchlist,w=>w.symbol);list('portfolio-snapshots',data.snapshots,s=>[s.as_of,s.value_decimal,s.currency].join(' '));detail.hidden=false;}
 async function run(fn){if(!owner||busy)return;const g=generation;busy=true;lock(true);status.textContent='Working…';try{await fn(g);if(g===generation)status.textContent='Done.';}catch(e){if(g!==generation)return;if([401,412,503].includes(e.status)){clear();return;}status.textContent=e.status===409?'Request rejected: record conflict, limit or insufficient holdings. Refresh before retrying.':'Request could not be confirmed. Refresh before retrying.';}finally{if(g===generation){busy=false;lock(false);}}}
 const values=form=>Object.fromEntries(new FormData(form));
 // Read form data before disabling controls.
 el('portfolio-create').addEventListener('submit',e=>{e.preventDefault();const x=values(e.currentTarget);run(async g=>{await sync.createPortfolio(owner,{name:x.name,market:x.market,currency:x.market==='NEPAL'?'NPR':'USD'});if(g!==generation)return;const r=await sync.listPortfolios(owner);if(g===generation)populate(r.portfolios);});});
 el('portfolio-open').addEventListener('click',()=>{const id=select.value;run(g=>loadDetail(id,g));});
 select.addEventListener('change',()=>{selected=null;detail.hidden=true;});
 el('portfolio-trade').addEventListener('submit',e=>{e.preventDefault();if(!selected)return;const x=values(e.currentTarget),id=selected.id;const data={...x,symbol:x.symbol.trim().toUpperCase(),currency:selected.currency};const fingerprint=JSON.stringify([id,data]);if(!pendingTrade||pendingTrade.fingerprint!==fingerprint)pendingTrade={fingerprint,id:crypto.randomUUID()};const import_id=pendingTrade.id;run(async g=>{await sync.recordTransaction(owner,id,{...data,import_id});if(g!==generation)return;pendingTrade=null;el('portfolio-trade').reset();await loadDetail(id,g);});});
 el('portfolio-watch').addEventListener('submit',e=>{e.preventDefault();if(!selected)return;const x=values(e.currentTarget),id=selected.id;run(async g=>{await (x.action==='add'?sync.addWatch:sync.removeWatch)(owner,id,x.symbol.trim().toUpperCase());if(g===generation)await loadDetail(id,g);});});
 return {show,clear,isBusy:()=>busy};
}
