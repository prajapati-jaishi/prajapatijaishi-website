import {id,exact,bad,body,change} from './owned-write.mjs';
// Site-wide messages: any signed-in account may read them, only the accounts in the ADMIN_USER_IDS secret may write them.
// Display names are chosen by the account holder, so they never decide who is an admin.
export function isAdmin(env,userId){
 return typeof env.ADMIN_USER_IDS==='string'&&typeof userId==='string'&&userId!==''&&env.ADMIN_USER_IDS.split(',').map(s=>s.trim()).includes(userId);
}
export async function listBroadcasts(env){
 const rows=await env.APPS.prepare('SELECT id,body,created_at FROM broadcasts ORDER BY created_at DESC,rowid DESC LIMIT 20').bind().all();
 return {broadcasts:rows.results};
}
export async function writeBroadcast(env,userId,path,req){
 if(path!=='/v1/broadcasts'&&path!=='/v1/broadcasts/delete')return null;
 if(!isAdmin(env,userId))return {status:403,data:{error:'forbidden'}};
 let x;try{x=await body(req);}catch{return bad();}
 if(path==='/v1/broadcasts/delete'){
  if(!exact(x,['id'])||!id(x.id))return bad();
  await change(env.APPS,'DELETE FROM broadcasts WHERE id=?',x.id);
  return {status:200,data:{ok:true}};
 }
 if(!exact(x,['id','body'])||!id(x.id)||typeof x.body!=='string')return bad();
 const text=x.body.trim();
 if(!text||[...text].length>1000)return bad();
 // The browser picks the id, so sending again after a lost reply cannot post the message twice.
 await change(env.APPS,'INSERT INTO broadcasts(id,body) VALUES(?,?) ON CONFLICT(id) DO NOTHING',x.id,text);
 return {status:201,data:{ok:true}};
}
