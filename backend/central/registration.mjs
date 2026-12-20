const issuer='https://accounts.google.com';
export function registrationAllowed(env,consent){return env.ENABLE_PRIVATE_API==='true'&&env.ENABLE_ACCOUNT_PILOT!=='true'&&env.ENABLE_PUBLIC_REGISTRATION==='true'&&consent==='v1';}
export async function provisionUser(db,principal){
 const name=principal.name.replace(/[\x00-\x1f\x7f<>]/g,'').trim().slice(0,100)||'Praz member';
 const result=await db.prepare('INSERT INTO users(id,auth_issuer,auth_subject,display_name,consent_version,consent_at) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(auth_issuer,auth_subject) DO NOTHING').bind(crypto.randomUUID(),issuer,principal.sub,name,'v1').run();
 if(!result.success||![0,1].includes(result.meta?.changes))throw Error('registration failed');
 const user=await db.prepare('SELECT id,display_name,created_at FROM users WHERE auth_issuer=? AND auth_subject=?').bind(issuer,principal.sub).first();
 if(!user)throw Error('registration failed');
 return user;
}
export async function registrationLimit(env,ip){
 if(!env.REGISTRATION_LIMITER||!ip)return 503;
 try{return (await env.REGISTRATION_LIMITER.limit({key:ip})).success===true?200:429;}catch{return 503;}
}
