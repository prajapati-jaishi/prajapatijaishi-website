// Browser session client. Use a same-site HTTPS API origin, never workers.dev.
export function createAuthClient(apiOrigin,fetcher=globalThis.fetch){
 const url=new URL(apiOrigin);
 if(url.protocol!=='https:'||url.origin!==apiOrigin||!(url.hostname==='prajapatijaishi.com.np'||url.hostname.endsWith('.prajapatijaishi.com.np')))throw Error('Same-site HTTPS API required');
 async function request(path,method='GET',headers={}){
  const res=await fetcher(url.origin+path,{method,headers,credentials:'include',cache:'no-store',redirect:'error'});
  if(!res.ok)throw Object.assign(Error('Authentication request failed'),{status:res.status});
  return res.json();
 }
 return Object.freeze({login:(credential,consent=false)=>request('/v1/session','POST',{Authorization:'Bearer '+credential,...(consent===true?{'X-Registration-Consent':'v1'}:{})}),me:()=>request('/v1/me'),logout:()=>request('/v1/logout','POST')});
}
