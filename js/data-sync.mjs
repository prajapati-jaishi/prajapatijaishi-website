// Account-scoped, memory-only client. No guest storage access.
const origin='https://api.prajapatijaishi.com.np';
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
export function createDataSync(fetcher=globalThis.fetch){
 let generation=0,owner=null,controller=new AbortController();
 function clear(){generation++;owner=null;controller.abort();controller=new AbortController();}
 async function request(path,method='GET',data){
  const g=generation;
  const res=await fetcher(origin+path,{method,credentials:'include',cache:'no-store',redirect:'error',signal:controller.signal,...(data===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});
  if(g!==generation)throw Error('Account changed');
  if(!res.ok){if(res.status===401||res.status===503)clear();throw Object.assign(Error('Account data request failed'),{status:res.status});}
  const value=await res.json();if(g!==generation)throw Error('Account changed');return value;
 }
 async function verify(expected){
  const me=await request('/v1/me');
  if(!validId(me?.user?.id)||me.user.id!==expected){clear();throw Error('Account changed');}
 }
 async function load(expected){
  clear();if(!validId(expected))throw Error('Invalid account');
  const g=generation;
  try{
   await verify(expected);
   const [p,m]=await Promise.all([request('/v1/portfolios'),request('/v1/matches')]);
   await verify(expected);
   if(g!==generation)throw Error('Account changed');
   if(!Array.isArray(p.portfolios)||!Array.isArray(m.matches))throw Error('Invalid account data');
   owner=expected;
   return {portfolios:p.portfolios,matches:m.matches};
  }catch(e){if(g===generation)clear();throw e;}
 }
 // Reads only in this phase. Mutations require server-side expected-owner binding.
 return Object.freeze({load,clear});
}
