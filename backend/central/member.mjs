import {readCookie} from './cookies.mjs';
import {readSession} from './sessions.mjs';
// Who is signed in, for the game servers: the same cookie and session table that the accounts server uses, read only.
export async function member(req,env){
 const token=readCookie(req.headers.get('Cookie'));if(!token||!env.USERS)return null;
 try{
  const s=await readSession(env.USERS,token);if(!s)return null;
  return await env.USERS.prepare('SELECT id,display_name FROM users WHERE id=?').bind(s.user_id).first();
 }catch{return null;}
}
