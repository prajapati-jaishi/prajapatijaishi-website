import {validateHoldings,snapshotId} from '../../js/guest-import.mjs';
export const id=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(s);
export const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export const exact=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export const bad=()=>({status:400,data:{error:'invalid payload'}});
export const conflict=()=>({status:409,data:{error:'record unavailable or revision conflict'}});
export async function body(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))throw Error('content type');
 if(Number(req.headers.get('Content-Length'))>65536)throw Error('size');
 const reader=req.body?.getReader();if(!reader)throw Error('body');
 let size=0;const decoder=new TextDecoder('utf-8',{fatal:true});let text='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();throw Error('size');}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}finally{reader.releaseLock();}
 return JSON.parse(text);
}
export async function change(db,sql,...args){const r=await db.prepare(sql).bind(...args).run();if(r.success!==true||![0,1].includes(r.meta?.changes))throw Error('database unavailable');return r.meta.changes===1;}
const revision=x=>Number.isSafeInteger(x)&&x>=0&&x<2147483647;
export async function ownedWrite(env,owner,path,req){
 const p=path.split('/');
 const portfolio=path==='/v1/portfolios';
 const app=p.length===5&&p[2]==='apps'&&id(p[3])&&id(p[4]);
 const save=p.length===5&&p[2]==='matches'&&id(p[3])&&p[4]==='save';
 if(!portfolio&&!app&&!save)return null;
 let x;try{x=await body(req);}catch{return bad();}
 if(portfolio){
  if(!exact(x,['name','market','currency'])||typeof x.name!=='string'||!x.name.trim()||x.name.length>100||!['NEPAL','GLOBAL'].includes(x.market)||!['NPR','USD'].includes(x.currency)||(x.market==='NEPAL'&&x.currency!=='NPR'))return bad();
  const key=crypto.randomUUID();
  if(!await change(env.INVEST,'INSERT INTO portfolios(id,user_id,name,market,currency) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM portfolios WHERE user_id=?)<20',key,owner,x.name.trim(),x.market,x.currency,owner))return {status:409,data:{error:'quota reached'}};
  return {status:201,data:{id:key}};
 }
 if(!exact(x,['revision','data'])||!(x.revision===null||revision(x.revision))||!plain(x.data))return bad();
 const json=JSON.stringify(x.data);
 if(new TextEncoder().encode(json).length>32768)return bad();
 if(app){
  if(p[3]==='guest-holdings'){try{if(x.revision!==null||await snapshotId(validateHoldings(x.data))!==p[4])return bad();}catch{return bad();}}

  const ok=x.revision===null?await change(env.APPS,'INSERT INTO app_records(user_id,app_id,record_id,revision,data_json) SELECT ?,?,?,0,? WHERE (SELECT COUNT(*) FROM app_records WHERE user_id=?)<100 ON CONFLICT(user_id,app_id,record_id) DO NOTHING',owner,p[3],p[4],json,owner):await change(env.APPS,'UPDATE app_records SET data_json=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND app_id=? AND record_id=? AND revision=?',json,owner,p[3],p[4],x.revision);
  return ok?{status:x.revision===null?201:200,data:{revision:x.revision===null?0:x.revision+1}}:conflict();
 }
 const ok=x.revision===null?await change(env.CRICKET,'INSERT INTO saves(match_id,revision,state_json) SELECT id,0,? FROM matches WHERE id=? AND user_id=? AND status=\'started\' ON CONFLICT(match_id) DO NOTHING',json,p[3],owner):await change(env.CRICKET,'UPDATE saves SET state_json=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE match_id=? AND revision=? AND EXISTS(SELECT 1 FROM matches WHERE id=saves.match_id AND user_id=? AND status=\'started\')',json,p[3],x.revision,owner);
 return ok?{status:x.revision===null?201:200,data:{revision:x.revision===null?0:x.revision+1}}:conflict();
}
