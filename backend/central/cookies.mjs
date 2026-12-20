const name='__Host-praz_session';
const attrs='; Path=/; Secure; HttpOnly; SameSite=Strict';
export function sessionCookie(token,expires){
 if(!/^[a-f0-9]{64}$/.test(token))throw Error('invalid session');
 return name+'='+token+attrs+'; Max-Age='+Math.max(0,Math.floor(expires-Date.now()/1000));
}
export function clearCookie(){return name+'='+attrs+'; Max-Age=0';}
export function readCookie(header){
 const values=(header||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'='));
 if(values.length!==1)return null;
 const token=values[0].slice(name.length+1);
 return /^[a-f0-9]{64}$/.test(token)?token:null;
}
