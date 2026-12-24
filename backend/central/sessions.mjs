// People stay signed in until they sign out. Each visit renews the 30 days, at most once a day, so only 30 days away ends a session.
const ttl=30*86400,renewAfter=86400;
const now=()=>Math.floor(Date.now()/1000);
export async function hashToken(token){
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)) throw Error('invalid session');
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function createSession(db,userId){
 const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
 const created=now(),expires=created+ttl;
 await db.prepare('INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)').bind(await hashToken(token),userId,created,expires).run();
 return {token,expires};
}
export async function readSession(db,token){
 const hash=await hashToken(token);
 return await db.prepare('SELECT user_id,expires_at FROM sessions WHERE token_hash=? AND expires_at>?').bind(hash,now()).first();
}
// Returns the new expiry when this call renewed the session, otherwise null.
export async function renewSession(db,token,expires){
 const next=now()+ttl;
 if(!Number.isFinite(expires)||expires>next-renewAfter)return null;
 const r=await db.prepare('UPDATE sessions SET expires_at=? WHERE token_hash=? AND expires_at=?').bind(next,await hashToken(token),expires).run();
 return r.meta?.changes===1?next:null;
}
export async function revokeSession(db,token){
 await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await hashToken(token)).run();
}
