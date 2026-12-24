import {body,bad} from './owned-write.mjs';
import {isAdmin} from './broadcasts.mjs';
// Break time's shared channels and videos: only an admin account may change them. The lists live in the prazbot Worker,
// which accepts changes only over the private BREAKTIME service binding, never from the internet.
export async function writeBreakTime(env,userId,path,req){
 const list={'/v1/break-time/live':'/live','/v1/break-time/saved':'/saved'}[path];
 if(!list)return null;
 if(!isAdmin(env,userId))return {status:403,data:{error:'forbidden'}};
 let x;try{x=await body(req);}catch{return bad();}
 const res=await env.BREAKTIME.fetch('https://break-time'+list,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(x)});
 return {status:res.status,data:await res.json()};
}
