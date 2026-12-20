// Call only after signature and claims verification.
export async function consumeGoogleToken(db,token,expires){
 const now=Math.floor(Date.now()/1000);
 if(!Number.isFinite(expires)||expires<=now)return false;
 const parts=token.split('.');
 if(parts.length!==3)return false;
 // Fingerprint the signed input, not the signature encoding.
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(parts[0]+'.'+parts[1]));
 const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 await db.prepare('DELETE FROM google_token_replays WHERE expires_at<=?').bind(now).run();
 const result=await db.prepare('INSERT INTO google_token_replays(token_hash,expires_at) VALUES(?,?) ON CONFLICT(token_hash) DO NOTHING').bind(hash,expires).run();
 if(result.success!==true||![0,1].includes(result.meta?.changes))throw Error('replay store unavailable');
 return result.meta.changes===1;
}
