import {id,exact,plain,bad,conflict,body,change} from './owned-write.mjs';
export async function lifecycle(env,owner,path,req){
 const p=path.split('/');
 const finish=p.length===5&&p[2]==='matches'&&id(p[3])&&p[4]==='finish';
 const remove=p.length===5&&p[2]==='portfolios'&&id(p[3])&&p[4]==='watchlist-remove';
 if(!finish&&!remove)return null;
 let x;try{x=await body(req);}catch{return bad();}
 if(finish){
  const checked=exact(x,['status','revision']) && Number.isSafeInteger(x.revision) && x.revision>=0;
  if((!checked && !exact(x,['status']))||!['completed','abandoned'].includes(x.status))return bad();
  const guard=checked?' AND EXISTS (SELECT 1 FROM saves WHERE match_id=matches.id AND revision=?)':'';
  const ok=await change(env.CRICKET,"UPDATE matches SET status=?,finished_at=?,verification='unverified' WHERE id=? AND user_id=? AND status='started' AND verification='unverified'"+guard,x.status,new Date().toISOString(),p[3],owner,...(checked?[x.revision]:[]));
  return ok?{status:200,data:{ok:true}}:conflict();
 }
 if(!exact(x,['symbol'])||typeof x.symbol!=='string'||!/^[A-Z0-9][A-Z0-9.-]{0,19}$/.test(x.symbol))return bad();
 const ok=await change(env.INVEST,'DELETE FROM watchlist WHERE portfolio_id=? AND symbol=? AND EXISTS(SELECT 1 FROM portfolios WHERE id=watchlist.portfolio_id AND user_id=?)',p[3],x.symbol,owner);
 return ok?{status:200,data:{ok:true}}:conflict();
}
export async function expireAudit(env){
 const r=await env.AUDIT.prepare("DELETE FROM security_events WHERE id IN (SELECT id FROM security_events WHERE occurred_at < datetime('now','-90 days') ORDER BY occurred_at LIMIT 1000)").bind().run();
 if(r.success!==true)throw Error('audit retention failed');
}
