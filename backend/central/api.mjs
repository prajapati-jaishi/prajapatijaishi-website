import {writeTransactions} from './transactions.mjs';
import {registrationAllowed,provisionUser,registrationLimit} from './registration.mjs';
import {pendingDeletion,requestDeletion,processDeletions} from './account-deletion.mjs';
import {isAdmin,listBroadcasts,writeBroadcast} from './broadcasts.mjs';
import {writeBreakTime} from './break-time.mjs';
import {playerData,writePlayer,creditDesk} from './players.mjs';
import {countVisit,siteStats} from './visits.mjs';
import { lifecycle,expireAudit } from './lifecycle.mjs';
import { extraWrite,auditWrite } from './extra-write.mjs';
import { ownedWrite } from './owned-write.mjs';
import { ownedDetail } from './owned-data.mjs';
import { createSession, readSession, renewSession, revokeSession } from './sessions.mjs';
import { sessionCookie, readCookie, clearCookie } from './cookies.mjs';
import { consumeGoogleToken } from './replay.mjs';
import { GOOGLE_CLIENT_ID } from './config.mjs';
// Private API foundation. Authentication uses Google-issued ID tokens.
const origin = 'https://prajapatijaishi.com.np';
const issuer = 'https://accounts.google.com';
const jwksUrl = 'https://www.googleapis.com/oauth2/v3/certs';
const decode = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
const parse = s => JSON.parse(new TextDecoder().decode(decode(s)));
let keys, expires=0;
export async function identity(token, audience) {
  if (!audience || !token || token.length>8192) throw Error('unauthorized');
  const parts=token.split('.');
  if(parts.length!==3) throw Error('unauthorized');
  const [h,p,s]=parts, header=parse(h), claims=parse(p);
  const now=Math.floor(Date.now()/1000);
  if(header.alg!=='RS256'||typeof header.kid!=='string'||
     ![issuer,'accounts.google.com'].includes(claims.iss)||
     claims.aud!==audience|| (claims.azp && claims.azp!==audience)||
     !Number.isFinite(claims.exp)||claims.exp<=now||
     !Number.isFinite(claims.iat)||claims.iat>now+60||claims.exp<=claims.iat||claims.exp-claims.iat>3600||
     (claims.nbf!==undefined&&(!Number.isFinite(claims.nbf)||claims.nbf>now))||
     typeof claims.sub!=='string'||!claims.sub||claims.sub.length>255) throw Error('unauthorized');
  if(!keys||Date.now()>expires){
    const res=await fetch(jwksUrl,{signal:AbortSignal.timeout(5000)});
    if(!res.ok) throw Error('unauthorized');
    keys=(await res.json()).keys;expires=Date.now()+300000;
  }
  const jwk=keys.find(k=>k.kid===header.kid&&k.kty==='RSA');
  if(!jwk) throw Error('unauthorized');
  const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(s),new TextEncoder().encode(h+'.'+p))) throw Error('unauthorized');
  return {issued:claims.iat,expires:claims.exp,sub:claims.sub,name:typeof claims.name==='string'?claims.name.slice(0,100):'Praz member'};
}
export default {async scheduled(event,env){await expireAudit(env);if(env.ENABLE_ACCOUNT_DELETION==='true')await processDeletions(env);},async fetch(req,env){
  const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'};
  if(req.headers.get('Origin')===origin) Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Credentials':'true','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type, X-Expected-Owner, X-Registration-Consent'});
  const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
  if(req.headers.has('Origin')&&req.headers.get('Origin')!==origin) return reply({error:'forbidden'},403);
  if(req.method==='OPTIONS') return new Response(null,{status:204,headers});
  const path=new URL(req.url).pathname;
  if(path==='/health'&&req.method==='GET') return reply({service:'praz-central',version:1});
  // Visit counting needs no account and reads no cookie. It only adds to daily totals.
  if(path==='/v1/visit'&&req.method==='POST'){
    if(req.headers.get('Origin')!==origin)return reply({error:'forbidden'},403);
    let status;try{status=await countVisit(env,req);}catch{status=503;}
    return status===204?new Response(null,{status,headers}):reply({error:'not counted'},status);
  }
  if(!GOOGLE_CLIENT_ID) return reply({error:'authentication not configured'},503);
  // Fail closed until authenticated integration and privacy tests are complete.
  const pilot=env.ENABLE_ACCOUNT_PILOT==='true';
  const privateEnabled=env.ENABLE_PRIVATE_API==='true';
  const approvedSubject=env.PILOT_GOOGLE_SUBJECT;
  if(pilot&&(!approvedSubject||typeof approvedSubject!=='string'||approvedSubject.length>255))return reply({error:'private API not enabled'},503);
  if(!privateEnabled&&!pilot)return reply({error:'private API not enabled'},503);
  if(pilot&&!(['/v1/session','/v1/me','/v1/logout'].includes(path)))return reply({error:'private API not enabled'},503);
  // Use Cloudflare-provided client IP, never caller-supplied forwarding headers.
  const ip=req.headers.get('CF-Connecting-IP');
  if(!ip || !env.AUTH_LIMITER) return reply({error:'service unavailable'},503);
  // Every page of a signed-in reader asks for messages and account data, so these reads get their own limiter.
  // On the sign-in allowance, moving between a few pages in a minute ran out and looked like being signed out.
  const cookie=readCookie(req.headers.get('Cookie'));
  const messages=path==='/v1/broadcasts'&&req.method==='GET';
  const limiter=messages?env.BROADCAST_LIMITER:cookie&&req.method==='GET'&&env.BROADCAST_LIMITER||env.AUTH_LIMITER;
  if(!limiter)return reply({error:'service unavailable'},503);
  try {
    const {success}=await limiter.limit({key:ip});
    if(!success){headers['Retry-After']='60';return reply({error:'too many requests'},429);}
  }catch{return reply({error:'service unavailable'},503);}
  const bearer=(req.headers.get('Authorization')||'').match(/^Bearer (.+)$/)?.[1];
  if(req.method==='POST'&&req.headers.get('Origin')!==origin)return reply({error:'forbidden'},403);
  if(path==='/v1/session'&&req.method==='POST'){
    // New accounts require explicit consent and independent feature gates.
    if(req.headers.get('Origin')!==origin) return reply({error:'forbidden'},403);
    let principal;
    try{principal=await identity(bearer,GOOGLE_CLIENT_ID)}catch{return reply({error:'unauthorized'},401)}
    if(pilot&&principal.sub!==approvedSubject)return reply({error:'unauthorized'},401);
    try{
      let user=await env.USERS.prepare('SELECT id,display_name,created_at FROM users WHERE auth_issuer=? AND auth_subject=?').bind(issuer,principal.sub).first();
      if(!user&&!registrationAllowed(env,req.headers.get('X-Registration-Consent')))return reply({error:'unauthorized'},401);
      if(!user){const limit=await registrationLimit(env,ip);if(limit!==200){if(limit===429)headers['Retry-After']='60';return reply({error:limit===429?'too many requests':'service unavailable'},limit);}}
      if(user&&env.ENABLE_ACCOUNT_DELETION==='true'&&await pendingDeletion(env,user.id))return reply({error:'unauthorized'},401);
      if(!await consumeGoogleToken(env.USERS,bearer,principal.expires))return reply({error:'unauthorized'},401);
      if(!user)user=await provisionUser(env.USERS,principal);
      if(env.ENABLE_ACCOUNT_DELETION==='true'&&await pendingDeletion(env,user.id))return reply({error:'unauthorized'},401);
      const session=await createSession(env.USERS,user.id);
      if(cookie)await revokeSession(env.USERS,cookie);
      headers['Set-Cookie']=sessionCookie(session.token,session.expires);
      return reply({expires:session.expires,user},201);
    }catch{return reply({error:'service unavailable'},503)}
  }
  if(cookie&&bearer)return reply({error:'unauthorized'},401);
  const token=cookie||bearer;
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return reply({error:'unauthorized'},401);
  try{
    const session=await readSession(env.USERS,token);
    if(!session){if(cookie)headers['Set-Cookie']=clearCookie();return reply({error:'unauthorized'},401);}
    if(pilot){
      const approved=await env.USERS.prepare('SELECT id FROM users WHERE auth_issuer=? AND auth_subject=?').bind(issuer,approvedSubject).first();
      if(!approved||approved.id!==session.user_id)return reply({error:'unauthorized'},401);
    }
    if(path==='/v1/logout'&&req.method==='POST'){
      await revokeSession(env.USERS,token);
      headers['Set-Cookie']=clearCookie();
      return reply({ok:true});
    }
    const user=await env.USERS.prepare('SELECT id,display_name,created_at FROM users WHERE id=?').bind(session.user_id).first();
    if(!user)return reply({error:'unauthorized'},401);
    if(path==='/v1/account/deletion-status'&&req.method==='GET'){
      if(req.headers.get('X-Expected-Owner')!==user.id)return reply({error:'account changed'},412);
      return reply({enabled:env.ENABLE_ACCOUNT_DELETION==='true'&&!pilot});
    }
    if(env.ENABLE_ACCOUNT_DELETION==='true'){
      if(await pendingDeletion(env,user.id))return reply({error:'unauthorized'},401);
      if(path==='/v1/account/delete'&&req.method==='POST'){
        if(cookie&&req.headers.get('X-Expected-Owner')!==user.id)return reply({error:'account changed'},412);
        const status=await requestDeletion(env,user.id,req,t=>identity(t,GOOGLE_CLIENT_ID),(t,e)=>consumeGoogleToken(env.USERS,t,e));
        if(status===202)headers['Set-Cookie']=clearCookie();
        return reply(status===202?{accepted:true}:{error:'deletion rejected'},status);
      }
    }
    // Renewal also sends the cookie again, because Safari keeps it for at most seven days after it was last set.
    if(cookie)try{const renewed=await renewSession(env.USERS,cookie,session.expires_at);if(renewed)headers['Set-Cookie']=sessionCookie(cookie,renewed);}catch{}
    // Signed-in readers only. The messages are the same for every account, so no owner check is needed.
    if(messages)return reply({...await listBroadcasts(env),user:user.id,...(isAdmin(env,user.id)?{admin:true}:{})});
    // Your own profile and credits, with the account they belong to, so games need one call and no owner check.
    if(path==='/v1/player'&&req.method==='GET')return reply(await playerData(env,user,new URL(req.url).searchParams.has('history')));
    const expected=req.headers.get('X-Expected-Owner');
    // Browser data calls must bind to the account shown in the UI. Bearer clients remain compatible.
    if((expected!==null&&expected!==user.id)||(cookie&&path!=='/v1/me'&&expected!==user.id))return reply({error:'account changed'},412);
    if(path==='/v1/me'&&req.method==='GET')return reply({user,...(isAdmin(env,user.id)?{admin:true}:{})});
    if(path==='/v1/admin/stats'&&req.method==='GET'){const r=await siteStats(env,user.id,new URL(req.url));return reply(r.data,r.status);}
    if(path==='/v1/admin/credits'&&req.method==='GET'){const r=await creditDesk(env,user.id,new URL(req.url));return reply(r.data,r.status);}
    if(path==='/v1/portfolios'&&req.method==='GET'){
      const rows=await env.INVEST.prepare('SELECT id,name,market,currency,created_at FROM portfolios WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();
      return reply({portfolios:rows.results});
    }
    if(path==='/v1/matches'&&req.method==='GET'){
      const rows=await env.CRICKET.prepare('SELECT id,game_version,started_at,finished_at,status,verification FROM matches WHERE user_id=? ORDER BY started_at DESC LIMIT 100').bind(user.id).all();
      return reply({matches:rows.results});
    }
    if(req.method==='POST'){const result=await writeBroadcast(env,user.id,path,req)??await writeBreakTime(env,user.id,path,req)??await writePlayer(env,user,path,req)??await ownedWrite(env,user.id,path,req)??await writeTransactions(env,user.id,path,req)??await extraWrite(env,user.id,path,req)??await lifecycle(env,user.id,path,req);if(result!==null){if(!await auditWrite(env,user.id,result.status))console.warn('write audit unavailable');return reply(result.data,result.status);}}
    if(req.method==='GET'){const detail=await ownedDetail(env,user.id,path);if(detail!==null)return reply(detail);}
    return reply({error:'not found'},404);
  }catch{return reply({error:'service unavailable'},503)}
}};
