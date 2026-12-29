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
 function portfolioPath(id){if(!validId(id))throw Error('Invalid portfolio');return '/v1/portfolios/'+id;}
 function transactionPath(id,tx){if(!validId(tx))throw Error('Invalid transaction');return portfolioPath(id)+'/transactions/'+tx;}
 async function portfolioRequest(expected,path,method='GET',data){bound(expected);return request(path,expected,method,data);}
 return Object.freeze({load,clear,loaded:expected=>owner!==null&&owner===expected,deletionStatus:expected=>portfolioRequest(expected,'/v1/account/deletion-status'),deleteAccount:(expected,credential)=>portfolioRequest(expected,'/v1/account/delete','POST',{confirmation:'DELETE MY ACCOUNT',credential}),readPreferences:expected=>portfolioRequest(expected,'/v1/preferences'),savePreferences:(expected,data)=>portfolioRequest(expected,'/v1/preferences','POST',{data}),listGuestHoldings:expected=>portfolioRequest(expected,'/v1/guest-holdings'),listMatches:expected=>portfolioRequest(expected,'/v1/matches'),createMatch:(expected,data)=>portfolioRequest(expected,'/v1/matches','POST',data),finishMatch:(expected,id,status,revision)=>{if(!validId(id))throw Error('Invalid match');return portfolioRequest(expected,'/v1/matches/'+id+'/finish','POST',{status,revision});},listPortfolios:expected=>portfolioRequest(expected,'/v1/portfolios'),createPortfolio:(expected,data)=>portfolioRequest(expected,'/v1/portfolios','POST',data),readPortfolio:async(expected,id)=>{const p=portfolioPath(id);const [t,w,s]=await Promise.all(['transactions','watchlist','snapshots'].map(k=>portfolioRequest(expected,p+'/'+k)));if(!Array.isArray(t.transactions)||!Array.isArray(w.watchlist)||!Array.isArray(s.snapshots))throw Error('Invalid portfolio data');return {...t,...w,...s};},recordTransaction:(expected,id,data)=>portfolioRequest(expected,portfolioPath(id)+'/transactions','POST',data),importTransactions:(expected,id,import_id,rows,replace=false)=>portfolioRequest(expected,portfolioPath(id)+'/import','POST',{import_id,rows,...(replace?{replace}:{})}),editTransaction:(expected,id,tx,before,after)=>portfolioRequest(expected,transactionPath(id,tx)+'/edit','POST',{before,after}),deleteTransaction:(expected,id,tx,before)=>portfolioRequest(expected,transactionPath(id,tx)+'/delete','POST',{before}),addWatch:(expected,id,symbol)=>portfolioRequest(expected,portfolioPath(id)+'/watchlist','POST',{symbol}),removeWatch:(expected,id,symbol)=>portfolioRequest(expected,portfolioPath(id)+'/watchlist-remove','POST',{symbol}),readApp:async(expected,app,record)=>{bound(expected);return request(appPath(app,record),expected);},saveApp:async(expected,app,record,rev,data)=>save(expected,appPath(app,record),rev,data),readMatch:async(expected,match)=>{bound(expected);return request(matchPath(match),expected);},saveMatch:async(expected,match,rev,data)=>save(expected,matchPath(match),rev,data)});
}
