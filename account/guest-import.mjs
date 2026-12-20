import {previewHoldings,importHoldings} from '../js/guest-import.mjs';
export function guestImportUI(sync,doc=document){
 const root=doc.getElementById('guest-import'),output=root.querySelector('pre'),status=root.querySelector('[role=status]'),market=root.querySelector('select'),previewButton=root.querySelector('[data-preview]'),save=root.querySelector('[data-import]'),consent=root.querySelector('input');
 let owner=null,preview=null,generation=0,busy=false;
 function reset(){generation++;preview=null;busy=false;output.textContent='';status.textContent='';consent.checked=false;save.disabled=true;previewButton.disabled=false;}
 function clear(){reset();owner=null;root.hidden=true;}
 function show(id){clear();owner=id;root.hidden=false;}
 market.onchange=reset;
 consent.onchange=()=>{save.disabled=busy||!preview||!consent.checked;};
 previewButton.onclick=()=>{if(busy||!owner)return;reset();try{preview=previewHoldings(localStorage,market.value);output.textContent=preview?JSON.stringify(preview,null,2):'No guest holdings found.';}catch{status.textContent='Guest holdings could not be validated. Nothing uploaded.';}};
 save.onclick=async()=>{if(busy||!owner||!preview||!consent.checked)return;busy=true;save.disabled=true;previewButton.disabled=true;const g=generation;try{const result=await importHoldings(sync,owner,preview,true);if(g===generation){status.textContent=result.duplicate?'Identical snapshot already saved.':'Guest holdings snapshot saved. Original records unchanged.';preview=null;consent.checked=false;}}catch{if(g===generation)status.textContent='Import unavailable. Refresh account before retrying.';}finally{if(g===generation){busy=false;previewButton.disabled=false;save.disabled=!preview||!consent.checked;}}};
 return {show,clear,isBusy:()=>busy};
}
