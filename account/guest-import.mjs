import {previewHoldings,importHoldings} from '../js/guest-import.mjs';
export function guestImportUI(sync,doc=document){
 const root=doc.getElementById('guest-import'),output=root.querySelector('[data-holdings]'),status=root.querySelector('[role=status]'),market=root.querySelector('select'),previewButton=root.querySelector('[data-preview]'),save=root.querySelector('[data-import]'),consent=root.querySelector('input'),earlier=root.querySelector('[data-earlier]');
 // One line for each holding.
 function draw(target,rows,none){target.replaceChildren();for(const h of rows){const li=doc.createElement('li'),small=doc.createElement('small');li.textContent=h.symbol;small.textContent=h.quantity+' at '+h.currency+' '+h.purchasePrice+' each';li.append(small);target.append(li);}if(!rows.length){const li=doc.createElement('li');li.className='soft';li.textContent=none;target.append(li);}}
 const archives=root.querySelector('[data-archives]'),archiveOutput=root.querySelector('[data-archive-output]');
 let owner=null,preview=null,generation=0,busy=false;
 function reset(){generation++;preview=null;busy=false;output.replaceChildren();status.textContent='';consent.checked=false;save.disabled=true;previewButton.disabled=false;}
 function clear(){archives.replaceChildren();earlier.hidden=true;archiveOutput.replaceChildren();reset();owner=null;root.hidden=true;}
 function show(id){clear();owner=id;root.hidden=false;}
 market.onchange=reset;
 consent.onchange=()=>{save.disabled=busy||!preview||!consent.checked;};
 previewButton.onclick=()=>{if(busy||!owner)return;reset();try{preview=previewHoldings(localStorage,market.value);draw(output,preview?.holdings??[],'No holdings found on this device.');}catch{status.textContent='The holdings on this device could not be read. Nothing was saved.';}};
 save.onclick=async()=>{if(busy||!owner||!preview||!consent.checked)return;busy=true;save.disabled=true;previewButton.disabled=true;const g=generation;try{const result=await importHoldings(sync,owner,preview,true);if(g===generation){status.textContent=result.duplicate?'This copy is already saved.':'Copy saved in your account.';preview=null;consent.checked=false;}}catch{if(g===generation)status.textContent='The copy could not be saved. Refresh the page and try again.';}finally{if(g===generation){busy=false;previewButton.disabled=false;save.disabled=!preview||!consent.checked;}}};
 root.querySelector('[data-list]').onclick=async()=>{if(!owner||busy)return;const g=generation;try{const r=await sync.listGuestHoldings(owner);if(g!==generation)return;archives.replaceChildren();archiveOutput.replaceChildren();earlier.hidden=!r.records.length;if(!r.records.length)draw(archiveOutput,[],'No earlier copies.');for(const row of r.records){const o=doc.createElement('option');o.value=row.record_id;o.textContent='Saved '+row.updated_at;archives.append(o);}}catch{if(g===generation)status.textContent='Earlier copies are unavailable.';}};
 root.querySelector('[data-open]').onclick=async()=>{if(!owner||!archives.value||busy)return;const g=generation;try{const r=await sync.readApp(owner,'guest-holdings',archives.value);if(g===generation)draw(archiveOutput,r.record?JSON.parse(r.record.data_json).holdings:[],'This copy is unavailable.');}catch{if(g===generation)status.textContent='This copy is unavailable.';}};
 return {show,clear,isBusy:()=>busy};
}
