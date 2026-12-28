import {id,exact,bad,body} from './owned-write.mjs';
import {isAdmin} from './broadcasts.mjs';
import {post,player,balance,readPlayer,playerHistory,cleanName} from './credits.mjs';
// The player profile shared by the games, and the owner's credit desk.
const MOST=1000000;
export async function playerData(env,user,full){
 const p=await readPlayer(env.APPS,user);
 return {user:user.id,player:p,...(full?await playerHistory(env.APPS,user.id):{})};
}
export async function writePlayer(env,user,path,req){
 if(path==='/v1/player'){
  let x;try{x=await body(req);}catch{return bad();}
  const name=cleanName(x?.name);
  if(!exact(x,['name','av'])||!name||!Number.isInteger(x.av)||x.av<0||x.av>11)return bad();
  await readPlayer(env.APPS,user);
  await env.APPS.prepare('UPDATE players SET name=?,av=? WHERE user_id=?').bind(name,x.av,user.id).run();
  return {status:200,data:{player:await readPlayer(env.APPS,user)}};
 }
 if(path!=='/v1/admin/credits')return null;
 if(!isAdmin(env,user.id))return {status:403,data:{error:'forbidden'}};
 let x;try{x=await body(req);}catch{return bad();}
 if(!exact(x,['id','action','code','amount','note'])||!id(x.id)||!['buy','sell','back'].includes(x.action)||typeof x.code!=='string'||typeof x.note!=='string'||x.note.length>100||!Number.isInteger(x.amount)||x.amount<1||x.amount>MOST)return bad();
 let to='stock',from='world';
 if(x.action!=='buy'){
  const p=await env.APPS.prepare('SELECT user_id FROM players WHERE code=?').bind(x.code).first();
  if(!p)return {status:404,data:{error:'no player'}};
  [from,to]=x.action==='sell'?['stock',player(p.user_id)]:[player(p.user_id),'stock'];
 }
 // The browser picks the id, so sending again after a lost reply cannot move the credits twice.
 const r=await post(env.APPS,[{id:'admin:'+x.id,from,to,amount:x.amount,kind:x.action,note:x.note.trim()}]);
 return r==='ok'?{status:200,data:{ok:true}}:{status:409,data:{error:r==='short'?'not enough credits':'already used'}};
}
export async function creditDesk(env,userId,url){
 if(!isAdmin(env,userId))return {status:403,data:{error:'forbidden'}};
 const q=(url.searchParams.get('q')||'').trim().slice(0,40),like='%'+q.replace(/[\\%_]/g,'\\$&')+'%',all=async(db,sql,...a)=>(await db.prepare(sql).bind(...a).all()).results;
 // Accounts are in another database: names found there are looked up by id here.
 const ids=q?(await all(env.USERS,"SELECT id FROM users WHERE display_name LIKE ? ESCAPE '\\' LIMIT 50",like)).map(u=>u.id):[];
 const [stock,bought,held,inPlay,players,moves]=await Promise.all([
  balance(env.APPS,'stock'),env.APPS.prepare("SELECT COALESCE(SUM(amount),0) AS n FROM credit_moves WHERE kind='buy'").bind().first(),
  all(env.APPS,"SELECT COALESCE(SUM(balance),0) AS n FROM credit_accounts WHERE id LIKE 'u:%'"),
  all(env.APPS,"SELECT COALESCE(SUM(balance),0) AS n FROM credit_accounts WHERE id LIKE 'pot:%'"),
  all(env.APPS,`SELECT p.user_id,p.code,p.name,p.av,COALESCE(a.balance,0) AS credits FROM players p LEFT JOIN credit_accounts a ON a.id='u:'||p.user_id WHERE p.name LIKE ? ESCAPE '\\' OR p.code=? OR p.user_id IN (${ids.map(()=>'?').join()||"''"}) ORDER BY credits DESC,p.created_at DESC LIMIT 50`,like,q.toUpperCase(),...ids),
  all(env.APPS,"SELECT m.kind,m.amount,m.note,m.created_at,p.name,p.code FROM credit_moves m LEFT JOIN players p ON 'u:'||p.user_id=CASE m.kind WHEN 'sell' THEN m.to_id ELSE m.from_id END WHERE m.kind IN ('buy','sell','back') ORDER BY m.created_at DESC,m.rowid DESC LIMIT 20")]);
 const names=players.length?new Map((await all(env.USERS,`SELECT id,display_name FROM users WHERE id IN (${players.map(()=>'?').join()})`,...players.map(p=>p.user_id))).map(u=>[u.id,u.display_name])):new Map();
 return {status:200,data:{stock,bought:bought.n,held:held[0].n,inPlay:inPlay[0].n,players:players.map(({user_id,...p})=>({...p,account:names.get(user_id)||''})),moves}};
}
