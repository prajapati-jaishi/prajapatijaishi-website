// Play credits shared by every game. They are for fun only: nothing here takes or pays real money.
// Credits are never made or lost in a game. Each row of credit_moves takes an amount from one place and puts it in another:
//   world  outside the site; credits come in when the owner buys some and as the welcome gift, so its balance is minus all of those
//   stock  the owner's credits      u:<account id>  a player      pot:<match>  the fees of a match that is being played
// A batch is one database transaction and a balance may not go below zero, so a move happens completely or not at all.
export const player=id=>'u:'+id;
const row=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const rows=async(db,sql,...a)=>(await db.prepare(sql).bind(...a).all()).results;
// Returns 'ok', 'short' (someone has too few credits) or 'clash' (an id was already used for something else). Sending the same moves again is safe.
export async function post(db,moves){
 const work=[...new Set(moves.flatMap(m=>[m.from,m.to]))].map(id=>db.prepare('INSERT OR IGNORE INTO credit_accounts(id,balance) VALUES(?,0)').bind(id));
 for(const m of moves)work.push(
  db.prepare('INSERT INTO credit_moves(id,from_id,to_id,amount,kind,game,note) VALUES(?,?,?,?,?,?,?)').bind(m.id,m.from,m.to,m.amount,m.kind,m.game||'',m.note||''),
  db.prepare('UPDATE credit_accounts SET balance=balance-? WHERE id=?').bind(m.amount,m.from),
  db.prepare('UPDATE credit_accounts SET balance=balance+? WHERE id=?').bind(m.amount,m.to));
 try{await db.batch(work);return 'ok';}
 catch(e){
  const old=await row(db,'SELECT from_id,to_id,amount,kind FROM credit_moves WHERE id=?',moves[0].id);
  if(old)return old.from_id===moves[0].from&&old.to_id===moves[0].to&&old.amount===moves[0].amount&&old.kind===moves[0].kind?'ok':'clash';
  if(/CHECK constraint/i.test(String(e?.message)))return 'short';
  throw e;
 }
}
export const balance=async(db,id)=>(await row(db,'SELECT balance FROM credit_accounts WHERE id=?',id))?.balance??0;
// Takes the fee from everyone at the table, or from nobody. short lists the accounts that cannot pay.
export async function takeFees(db,{match,game,users,fee}){
 const r=await post(db,users.map(u=>({id:match+':in:'+u,from:player(u),to:'pot:'+match,amount:fee,kind:'fee',game})));
 if(r==='ok')return {ok:true};
 const short=[];for(const u of users)if(await balance(db,player(u))<fee)short.push(u);
 return {ok:false,short};
}
// Shares out all that is in the pot. An amount that cannot be split evenly gives its last credits to the first names. An empty pot was already paid.
export async function payPot(db,{match,game,users,kind}){
 const total=await balance(db,'pot:'+match);if(!total)return;
 const base=Math.floor(total/users.length),extra=total%users.length;
 const r=await post(db,users.map((u,i)=>({id:match+':out:'+u,from:'pot:'+match,to:player(u),amount:base+(i<extra?1:0),kind,game})).filter(m=>m.amount));
 if(r!=='ok'&&await balance(db,'pot:'+match))throw Error('pot not paid');
}
const LETTERS='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode=()=>Array.from(crypto.getRandomValues(new Uint32Array(6)),n=>LETTERS[n%LETTERS.length]).join('');
export const cleanName=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,20):'';
// The profile is made the first time a signed-in person opens a game or their account, with a gift that each account gets once.
export const WELCOME=100;
export async function readPlayer(db,user){
 const find=()=>row(db,'SELECT code,name,av FROM players WHERE user_id=?',user.id);
 let p=await find();
 if(!p)await post(db,[{id:'welcome:'+user.id,from:'world',to:player(user.id),amount:WELCOME,kind:'welcome'}]);
 for(let i=0;!p&&i<5;i++){await db.prepare('INSERT OR IGNORE INTO players(user_id,code,name,av) VALUES(?,?,?,?)').bind(user.id,newCode(),cleanName(user.display_name)||'Player',crypto.getRandomValues(new Uint8Array(1))[0]%12).run();p=await find();}
 if(!p)throw Error('no profile');
 return {...p,credits:await balance(db,player(user.id))};
}
export async function playerHistory(db,userId){
 const me=player(userId);
 const [moves,games]=await Promise.all([
  rows(db,"SELECT kind,game,CASE WHEN to_id=?1 THEN amount ELSE -amount END AS amount,created_at FROM credit_moves WHERE from_id=?1 OR to_id=?1 ORDER BY created_at DESC,rowid DESC LIMIT 30",me),
  rows(db,"SELECT game,SUM(kind='fee')-SUM(kind='refund') AS played,SUM(kind='prize') AS won FROM credit_moves WHERE (from_id=?1 OR to_id=?1) AND game<>'' GROUP BY game HAVING played>0 ORDER BY game",me)]);
 return {moves,games};
}
