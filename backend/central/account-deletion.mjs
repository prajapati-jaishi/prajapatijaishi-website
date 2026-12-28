import {body,exact,change} from './owned-write.mjs';
// Feature remains disabled until the migration and production race tests are complete.
export async function pendingDeletion(env,owner){
 return !!await env.USERS.prepare('SELECT user_id FROM account_deletions WHERE user_id=?').bind(owner).first();
}
export async function requestDeletion(env,owner,req,verify,consume){
 let x;try{x=await body(req);}catch{return 400;}
 if(!exact(x,['confirmation','credential'])||x.confirmation!=='DELETE MY ACCOUNT'||typeof x.credential!=='string')return 400;
 let principal;try{principal=await verify(x.credential);}catch{return 401;}
 const account=await env.USERS.prepare('SELECT auth_subject FROM users WHERE id=? AND auth_issuer=?').bind(owner,'https://accounts.google.com').first();
 if(!account||account.auth_subject!==principal.sub||!Number.isFinite(principal.issued)||Math.floor(Date.now()/1000)-principal.issued>300)return 401;
 if(!await consume(x.credential,principal.expires))return 401;
 await change(env.USERS,"INSERT INTO account_deletions(user_id,not_before) VALUES(?,unixepoch()+3600) ON CONFLICT(user_id) DO NOTHING",owner);
 return 202;
}
async function remove(db,sql,owner){
 const r=await db.prepare(sql).bind(owner).run();if(r.success!==true)throw Error('deletion failed');
}
export async function processDeletions(env){
 const r=await env.USERS.prepare('SELECT user_id FROM account_deletions WHERE not_before<=unixepoch() ORDER BY not_before LIMIT 5').bind().all();
 if(!Array.isArray(r.results))throw Error('deletion queue unavailable');
 for(const {user_id:owner} of r.results){
  // Keep the durable queue until every database has acknowledged deletion.
  await remove(env.INVEST,'DELETE FROM portfolios WHERE user_id=?',owner);
  await remove(env.CRICKET,'DELETE FROM matches WHERE user_id=?',owner);
  await remove(env.APPS,'DELETE FROM app_records WHERE user_id=?',owner);
  // Credits go back to the owner's stock; the moves stay so the totals still add up, without saying whose they were.
  await env.APPS.batch(["UPDATE credit_accounts SET balance=balance+COALESCE((SELECT balance FROM credit_accounts WHERE id='u:'||?1),0) WHERE id='stock'","DELETE FROM credit_accounts WHERE id='u:'||?1","UPDATE credit_moves SET from_id='gone' WHERE from_id='u:'||?1","UPDATE credit_moves SET to_id='gone' WHERE to_id='u:'||?1","DELETE FROM players WHERE user_id=?1"].map(sql=>env.APPS.prepare(sql).bind(owner)));
  await remove(env.AUDIT,'DELETE FROM security_events WHERE user_id=?',owner);
  await remove(env.USERS,'DELETE FROM users WHERE id=?',owner);
  await remove(env.USERS,'DELETE FROM account_deletions WHERE user_id=?',owner);
 }
}
