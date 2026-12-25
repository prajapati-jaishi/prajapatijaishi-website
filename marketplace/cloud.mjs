// Listings, messages and orders kept in the signed-in account. The page stays honest when the server side is off.
import {createAuthClient} from '../js/auth-client.mjs';
const origin='https://api.prajapatijaishi.com.np',auth=createAuthClient(origin);
const root=document.getElementById('cloudWorkspace');
let owner=null,generation=0,drafts=()=>[],money=(n,c)=>c+' '+n.toFixed(2);
const el=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e};
async function api(path,method='GET',data){
 const id=owner,g=generation;if(!id)throw Error('Sign in required');
 const r=await fetch(origin+'/v1/market/'+path,{method,credentials:'include',cache:'no-store',redirect:'error',headers:{'X-Expected-Owner':id,...(method==='POST'?{'Content-Type':'application/json'}:{})},...(method==='POST'?{body:JSON.stringify(data)}:{})});
 if(g!==generation||id!==owner)throw Error('Account changed');
 if(r.status===401||r.status===412){if(method==='POST')await refresh();throw Error('Account changed')}
 if(!r.ok)throw Error('The account service is unavailable or refused the request.');
 const payload=await r.json();
 if(g!==generation||id!==owner)throw Error('Account changed');
 return payload;
}
async function refresh(message=''){
 const g=++generation;owner=null;root.replaceChildren(el('p','Checking session…'));
 try{const {user}=await auth.me();if(g!==generation)return;owner=user.id;
 const [profile,listings,offers,market]=await Promise.all(['profile','my-listings','my-offers','listings'].map(p=>api(p)));
 if(g!==generation)return;
 root.replaceChildren();
 const status=el('p',message);root.append(status);
 // Listings are written once, on the Sell page. This only copies a finished draft to the account.
 root.append(el('h3','Copy a draft to my account'));
 const mineLocal=drafts();
 if(!mineLocal.length){const p=el('p','Write a draft first. '),a=el('a','Open Sell');a.href='#sell';p.append(a);root.append(p)}
 else{
  const form=document.createElement('form'),pick=document.createElement('select'),name=document.createElement('input'),consent=document.createElement('input');
  for(const d of mineLocal){const o=el('option',d.title+' · '+money(d.price,d.currency));o.value=d.id;pick.append(o)}
  name.required=true;name.maxLength=100;name.value=profile.profile?.display_name||user.display_name||'';
  consent.type='checkbox';consent.required=true;
  const l1=el('label','Draft'),l2=el('label','Seller name'),l3=el('label',''),b=el('button','Copy to my account');
  l1.append(pick);l2.append(name);l3.className='check';l3.style.display='flex';l3.append(consent,'I own this and am allowed to transfer it.');b.className='primary';
  form.append(l1,l2,l3,b);root.append(form);
  form.onsubmit=async e=>{e.preventDefault();if(g!==generation||b.disabled)return;const x=mineLocal.find(d=>d.id===pick.value);if(!x||!name.value.trim())return;b.disabled=true;try{await api('profile','POST',{display_name:name.value.trim()});if(g!==generation)return;await api('listings','POST',{title:x.title,platform:x.platform,country:x.country,category:x.category,audience:x.audience,price_minor:Math.round(x.price*100),currency:x.currency});await refresh('Draft copied to your account.')}catch(err){status.textContent=err.message}finally{b.disabled=false}};
 }
 root.append(el('h3','My account listings'));for(const x of listings.listings)root.append(el('p',x.title+' · '+x.currency+' '+(x.price_minor/100).toFixed(2)+' · '+x.status));
 const titles=new Map(market.listings.map(x=>[x.id,x.title]));
 root.append(el('h3','My account offers'));
 for(const x of offers.offers)root.append(el('p',(titles.get(x.listing_id)||'Unavailable listing')+' · '+x.currency+' '+(x.amount_minor/100).toFixed(2)+' · '+x.status));
 root.append(el('h3','Approved listings'),el('p','Offer drafts are private. Saving one does not contact the seller or make a payment.'));
 const mine=new Set(listings.listings.map(x=>x.id));
 const cards=document.createElement('div');
 cards.className='cards';
 root.append(cards);
 for(const item of market.listings){
  if(mine.has(item.id))continue;
  const container=el('article','');
  const draft=document.createElement('form');
  draft.className='offer';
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
  container.append(draft);cards.append(container);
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
    if(g===generation)await refresh('Offer saved to My account offers.');
   }catch{
    notice.textContent='Could not confirm the save. Check My account offers before trying again.';
   }finally{save.disabled=false}
  };
 }
 if(!cards.childElementCount)cards.append(el('p','No approved listings available for offers yet.'));
 try{await addCommerce(g,cards,market.listings.filter(x=>!mine.has(x.id)))}
 catch{if(g===generation)root.append(el('p','Messaging and checkout are temporarily unavailable.'))}
 }catch{if(g===generation)root.replaceChildren(el('p',owner?'Account listings are not switched on yet. Your drafts, saved items and offers are safe in this browser.':'Sign in to check for listings saved in your account. Everything else on PrazMarket works without signing in.'))}
}
async function addCommerce(g,cards,availableItems){
 const activity=await api('activity');
 if(g!==generation)return;
 const {messages,orders,mode,chat,available}=activity;
 const section=el('section','');
 const note=el('p','');
 note.setAttribute('role','status');
 const button=(text,fn)=>{
  const b=el('button',text);b.type='button';
  b.onclick=async()=>{
   if(g!==generation||b.disabled)return;
   b.disabled=true;
   try{await fn()}catch{
    if(g===generation){
     note.textContent='Could not confirm the request. Refresh messages and orders before retrying.';
     note.scrollIntoView({block:'nearest'});
    }
   }finally{b.disabled=false}
  };
  return b;
 };
 const composer=target=>{
  const box=el('div',''),label=el('label','Message'),input=el('textarea','');
  input.maxLength=1000;input.rows=3;input.style.cssText='font:inherit;max-width:100%;min-width:0;padding:10px;border-radius:8px';
  input.placeholder='Keep passwords and payment details private.';
  label.append(input);
  const send=button('Send message',async()=>{
   if(!input.value.trim()){input.focus();return}
   await api('messages','POST',{...target,body:input.value.trim()});
   if(g===generation)await refresh('Message sent.');
  });
  box.append(label,send);
  return box;
 };
 section.append(el('h3','Messages and orders'),button('Refresh messages and orders',()=>refresh()),note);
 if(chat){
  const groups=new Map();
  for(const m of messages){
   if(!groups.has(m.thread_id))groups.set(m.thread_id,[]);
   groups.get(m.thread_id).push(m);
  }
  if(!groups.size)section.append(el('p','No messages yet. Start a conversation on an approved listing.'));
  for(const [id,rows] of groups){
   const card=el('details','');
   card.append(el('summary',rows[0].title+' · '+(rows[0].seller?'Buyer':'Seller')+' · '+id.slice(0,8)));
   for(const m of rows.reverse()){
    const line=el('p',(m.mine?'You':m.seller?'Buyer':'Seller')+' · '+m.sent_at+' UTC — '+m.body);
    line.style.overflowWrap='anywhere';card.append(line);
   }
   card.append(composer({thread_id:id}));section.append(card);
  }
 }
 section.append(el('h3','Order history'));
 if(!orders.length)section.append(el('p','No orders yet.'));
 const returned=new URL(location.href).searchParams.get('order');
 root.append(section);
 for(const order of orders){
  const card=el('article','');
  const label=el('p',order.state);
  card.append(el('strong',(order.mode==='sandbox'?'TEST · ':'')+(order.seller?'Sale · ':'Purchase · ')+order.title),
   el('p','NPR '+(order.amount/100).toFixed(2)+' · '+order.created_at+' UTC'),el('small',order.id),label);
  section.append(card);
  if(order.mode!==mode||!['pending','paid'].includes(order.state))continue;
  const verify=async()=>{
   const response=await api('verify','POST',{order_id:order.id});
   if(g!==generation)return;
   label.textContent=response.state;
   resume.replaceChildren();
   if(response.url&&response.state==='pending'&&!order.seller){
    resume.append(button('Continue Khalti checkout',()=>go(response.url)));
   }
  };
  const resume=el('div','');
  card.append(button('Check payment status',verify),resume);
  if(returned===order.id&&!order.seller){
   label.textContent='Checking payment with Khalti…';
   try{await verify()}catch{label.textContent='Unconfirmed. Check status again before paying.'}
   if(g!==generation)return;
   history.replaceState(null,'',location.pathname+'#account');
   card.scrollIntoView({block:'center'});
  }
 }
 function go(url){
  const u=new URL(url);
  if(u.origin!==(mode==='live'?'https://pay.khalti.com':'https://test-pay.khalti.com'))throw Error();
  location.assign(u.href);
 }
 if(g!==generation)return;
 for(const [i,item] of availableItems.entries()){
  const card=cards.children[i];
  if(chat)card.append(composer({listing_id:item.id}));
  if(!available.includes(item.id))continue;
  const price='NPR '+(item.price_minor/100).toFixed(2);
  const pay=button((mode==='live'?'Pay with Khalti · ':'Test checkout · ')+price,async()=>{
   if(!confirm((mode==='live'?'Continue to Khalti to pay PrazMarket ':'Sandbox only. Test amount ')+price+' for '+item.title+'? This is the listing price.'))return;
   const response=await api('checkout','POST',{listing_id:item.id,expected_amount:item.price_minor,mode});
   if(g===generation)go(response.url);
  });
  pay.className='primary';card.append(el('p','Direct merchant checkout. No escrow or automatic transfer.'),pay);
 }
}

function clearWorkspace(){
 generation++;
 owner=null;
 root.replaceChildren();
}
export function start(getDrafts,format){
 drafts=getDrafts;money=format;
 window.addEventListener('pagehide',clearWorkspace);
 window.addEventListener('pageshow',event=>{if(event.persisted)refresh()});
 window.addEventListener('hashchange',()=>{if(location.hash==='#account')refresh()});
 // Signing in or out from the menu shows here at once, so no account data stays on screen after sign-out.
 document.addEventListener('pj-session',e=>{if(Boolean(owner)!==Boolean(e.detail))refresh()});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)clearWorkspace();
  else refresh();
 });
 return refresh();
}
