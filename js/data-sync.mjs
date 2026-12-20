// Account-scoped, memory-only client. No guest storage access.
const origin='https://api.prajapatijaishi.com.np';
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const revision=x=>x===null||(Number.isSafeInteger(x)&&x>=0&&x<2147483647);
export function createDataSync(fetcher=globalThis.fetch){
 let generation=0,owner=null,controller=new AbortController();
 function clear(){generation++;owner=null;controller.abort();controller=new AbortController();}
 async function request(path,expected,method='GET',data){
  const g=generation;
  const res=await fetcher(origin+path,{method,credentials:'include',cache:'no-store',redirect:'error',signal:controller.signal,headers:{'X-Expected-Owner':expected,...(data===undefined?{}:{'Content-Type':'application/json'})},...(data===undefined?{}:{body:JSON.stringify(data)})});
  if(g!==generation)throw Error('Account changed');
  if(!res.ok){if([401,412,503].includes(res.status))clear();throw Object.assign(Error(res.status===409?'Record changed or unavailable':'Account data request failed'),{status:res.status});}
  const value=await res.json();if(g!==generation)throw Error('Account changed');return value;
 }
 async function verify(expected){
  const me=await request('/v1/me',expected);
  if(!validId(me?.user?.id)||me.user.id!==expected){clear();throw Error('Account changed');}
 }
 async function load(expected){
  clear();if(!validId(expected))throw Error('Invalid account');
  const g=generation;
  try{
   await verify(expected);
   const [p,m]=await Promise.all([request('/v1/portfolios',expected),request('/v1/matches',expected)]);
   await verify(expected);
   if(g!==generation)throw Error('Account changed');
   if(!Array.isArray(p.portfolios)||!Array.isArray(m.matches))throw Error('Invalid account data');
   owner=expected;
   return {portfolios:p.portfolios,matches:m.matches};
  }catch(e){if(g===generation)clear();throw e;}
 }
 function bound(expected){if(!owner||owner!==expected)throw Error('Account not loaded');}
 function appPath(app,record){if(!validId(app)||!validId(record))throw Error('Invalid record');return '/v1/apps/'+app+'/'+record;}
 function matchPath(match){if(!validId(match))throw Error('Invalid match');return '/v1/matches/'+match+'/save';}
 async function save(expected,path,rev,data){
  bound(expected);if(!revision(rev)||!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid save');
  const r=await request(path,expected,'POST',{revision:rev,data});
  if(r.revision!==(rev===null?0:rev+1))throw Error('Invalid save response');
  return r;
 }
 return Object.freeze({load,clear,readApp:async(expected,app,record)=>{bound(expected);return request(appPath(app,record),expected);},saveApp:async(expected,app,record,rev,data)=>save(expected,appPath(app,record),rev,data),readMatch:async(expected,match)=>{bound(expected);return request(matchPath(match),expected);},saveMatch:async(expected,match,rev,data)=>save(expected,matchPath(match),rev,data)});
}
