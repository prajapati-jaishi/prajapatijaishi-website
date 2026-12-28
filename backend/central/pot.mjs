import {takeFees,payPot} from './credits.mjs';
// The fees of the match a game room is playing. Kept in the room's own storage, so a room that restarts at any moment still pays or gives back.
// state: taking (fees are being collected), open (the match is on), paying (decided, not yet confirmed by the database).
export class Pot{
 constructor(storage,db,game){this.storage=storage;this.db=db;this.game=game;this.p=null;}
 async load(){this.p=await this.storage.get('pot')||null;}
 async set(p){this.p=p;if(p)await this.storage.put('pot',p);else await this.storage.delete('pot');}
 get open(){return this.p?.state==='open';}
 get waiting(){return !!this.p&&this.p.state!=='open';}
 async take(id,users,fee){
  if(this.p)await this.retry();
  if(this.p)return {ok:false,short:[]};
  await this.set({id,users,fee,state:'taking'});
  let r;try{r=await takeFees(this.db,{match:id,game:this.game,users,fee});}catch(e){console.error('credits not taken',e);await this.pay(users,'refund');return {ok:false,short:[]};}
  await this.set(r.ok?{...this.p,state:'open'}:null);
  return r;
 }
 async pay(users,kind){await this.set({...this.p,state:'paying',to:users,kind});await this.retry();}
 // Safe to call again and again until the database has answered.
 async retry(){
  if(!this.p||this.p.state==='open')return;
  const {id,users,to,kind}=this.p;
  try{await payPot(this.db,{match:id,game:this.game,users:to||users,kind:kind||'refund'});if(this.p?.id===id)await this.set(null);}catch(e){console.error('credits not paid yet',e);}
 }
}
