import {createAuthClient} from '/js/auth-client.mjs';
const origin='https://api.prajapatijaishi.com.np',auth=createAuthClient(origin);
const root=document.getElementById('cloudWorkspace');
let owner=null,generation=0;
const el=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e};
async function api(path,method='GET',data){
 const id=owner,g=generation;if(!id)throw Error('Sign in required');
 const r=await fetch(origin+'/v1/market/'+path,{method,credentials:'include',cache:'no-store',redirect:'error',headers:{'X-Expected-Owner':id,...(method==='POST'?{'Content-Type':'application/json'}:{})},...(method==='POST'?{body:JSON.stringify(data)}:{})});
 if(g!==generation||id!==owner)throw Error('Account changed');
 if(r.status===401||r.status===412){if(method==='POST')await refresh();throw Error('Account changed')}
 if(!r.ok)throw Error('Cloud marketplace unavailable or request rejected');
 const payload=await r.json();
 if(g!==generation||id!==owner)throw Error('Account changed');
 return payload;
}
async function refresh(message=''){
 const g=++generation;owner=null;root.replaceChildren(el('h2','Private cloud workspace'),el('p','Checking session…'));
 try{const {user}=await auth.me();if(g!==generation)return;owner=user.id;
 const [profile,listings,offers,market]=await Promise.all(['profile','my-listings','my-offers','listings'].map(p=>api(p)));
 if(g!==generation)return;
 root.replaceChildren(el('h2','Private cloud workspace'));
 const status=el('p',message);root.append(status);
 const form=document.createElement('form');
 const fields=[['display_name','Seller name'],['title','Listing title'],['platform','Platform'],['country','Country'],['category','Category'],['audience','Audience'],['price','Price'],['currency','Currency']];
 for(const [name,label] of fields){const l=el('label',label);let input;if(name==='platform'||name==='currency'){input=document.createElement('select');for(const v of name==='platform'?['Website','Digital product','TikTok','YouTube']:['NPR','USD']){const o=el('option',v);o.value=v;input.append(o)}}else{input=document.createElement('input');input.required=true;input.maxLength=100;if(name==='audience'||name==='price'){input.type='number';input.min=name==='price'?'0.01':'0';input.step=name==='price'?'0.01':'1';input.value=name==='audience'?'0':'';}}input.name=name;l.append(input);form.append(l)}
 form.elements.display_name.value=profile.profile?.display_name||user.display_name||'';
 const consent=document.createElement('input');consent.type='checkbox';consent.required=true;const l=el('label','I will verify ownership and transfer permission before publication.');l.append(consent);form.append(l);
 const b=el('button','Save private cloud draft');b.className='primary';form.append(b);root.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(g!==generation||b.disabled)return;b.disabled=true;try{const x=Object.fromEntries(new FormData(form));const price=Number(x.price);if(!Number.isFinite(price)||price<=0||price>1000000)throw Error('Invalid price');await api('profile','POST',{display_name:x.display_name});if(g!==generation)return;await api('listings','POST',{title:x.title,platform:x.platform,country:x.country,category:x.category,audience:Number(x.audience),price_minor:Math.round(price*100),currency:x.currency});await refresh()}catch(err){status.textContent=err.message}finally{b.disabled=false}};
 root.append(el('h3','My cloud listings'));for(const x of listings.listings)root.append(el('p',x.title+' · '+x.currency+' '+(x.price_minor/100).toFixed(2)+' · '+x.status));
 const titles=new Map(market.listings.map(x=>[x.id,x.title]));
 root.append(el('h3','My cloud offers'));
 for(const x of offers.offers)root.append(el('p',(titles.get(x.listing_id)||'Unavailable listing')+' · '+x.currency+' '+(x.amount_minor/100).toFixed(2)+' · '+x.status));
 root.append(el('h3','Approved listings'),el('p','Offer drafts are private. Saving one does not contact the seller or make a payment.'));
 const mine=new Set(listings.listings.map(x=>x.id));
 const cards=document.createElement('div');
 cards.className='cards';
 root.append(cards);
 for(const item of market.listings){
  if(mine.has(item.id))continue;
  const draft=document.createElement('form');
  draft.style.minWidth='0';
  draft.style.overflowWrap='anywhere';
  const label=el('label','Your offer ('+item.currency+')');
  const input=document.createElement('input');
  Object.assign(input,{type:'number',min:'0.01',max:'1000000',step:'0.01',required:true,inputMode:'decimal'});
  input.style.minWidth='0';
  label.append(input);
  const save=el('button','Save offer draft');
  save.className='primary';
  const notice=el('p','');
  notice.setAttribute('role','status');
  draft.append(el('strong',item.title),el('p',item.platform+' · '+item.country+' · '+item.currency+' '+(item.price_minor/100).toFixed(2)),label,save,notice);
  cards.append(draft);
  draft.onsubmit=async event=>{
   event.preventDefault();
   if(g!==generation||save.disabled)return;
   if(!/^\d+(?:\.\d{1,2})?$/.test(input.value)||!input.checkValidity()){
    notice.textContent='Enter a positive amount with up to two decimal places.';
    return;
   }
   save.disabled=true;
   notice.textContent='Saving…';
   try{
    await api('offers','POST',{listing_id:item.id,amount_minor:Math.round(input.valueAsNumber*100),currency:item.currency});
    if(g===generation)await refresh('Offer saved to My cloud offers.');
   }catch{
    notice.textContent='Could not confirm the save. Check My cloud offers before trying again.';
   }finally{save.disabled=false}
  };
 }
 if(!cards.childElementCount)cards.append(el('p','No approved listings available for offers yet.'));
 }catch{if(g===generation)root.replaceChildren(el('h2','Private cloud workspace'),el('p',owner?'Cloud marketplace is not enabled or is temporarily unavailable.':'Sign in using your existing Account to access cloud drafts.'))}
}
function clearWorkspace(){
 generation++;
 owner=null;
 root.replaceChildren();
}
window.addEventListener('pagehide',clearWorkspace);
window.addEventListener('pageshow',event=>{if(event.persisted)refresh()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)clearWorkspace();
 else refresh();
});
refresh();
