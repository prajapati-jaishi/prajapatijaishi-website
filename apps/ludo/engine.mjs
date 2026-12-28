// The rules of Ludo and the computer player. No page or network code: the page and the game server play by the same file.
export const COLORS=[
 {name:"Red",hex:"#e53935",start:0, yard:[0,0], home:[[7,1],[7,2],[7,3],[7,4],[7,5]]},
 {name:"Green",hex:"#43a047",start:13,yard:[0,9], home:[[1,7],[2,7],[3,7],[4,7],[5,7]]},
 {name:"Yellow",hex:"#f9a825",start:26,yard:[9,9], home:[[7,13],[7,12],[7,11],[7,10],[7,9]]},
 {name:"Blue",hex:"#1e88e5",start:39,yard:[9,0], home:[[13,7],[12,7],[11,7],[10,7],[9,7]]}
];
export const TRACK=[[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]];
export const SAFE=new Set([0,8,13,21,26,34,39,47]);
export const FINISH=56;
export function globalIndex(colorIdx,progress){return (COLORS[colorIdx].start+progress)%52}
export function cellOf(colorIdx,progress){
  if(progress<0)return null;
  if(progress<=50)return TRACK[globalIndex(colorIdx,progress)];
  if(progress<FINISH)return COLORS[colorIdx].home[progress-51];
  return [7,7];
}
export function opponentCountAt(state,pi,gIdx){
  let worst=0;
  state.players.forEach((p,qi)=>{if(qi===pi)return;let n=0;
    p.tokens.forEach(t=>{if(t>=0&&t<=50&&globalIndex(p.color,t)===gIdx)n++});
    worst=Math.max(worst,n)});
  return worst;
}
export function legalMoves(state,pi,dice){
  const p=state.players[pi],out=[];
  p.tokens.forEach((t,ti)=>{
    if(t===FINISH)return;
    if(t<0){if(dice===6)out.push(ti);return}
    if(t+dice>FINISH)return;
    for(let s=1;s<=dice;s++){
      const np=t+s;
      if(np<=50&&opponentCountAt(state,pi,globalIndex(p.color,np))>=2)return; // block
    }
    out.push(ti);
  });
  return out;
}
export function applyMovePure(state,pi,ti,dice){
  const p=state.players[pi];
  const from=p.tokens[ti];
  p.tokens[ti]=from<0?0:from+dice;
  let captured=0;
  const np=p.tokens[ti];
  if(np<=50){
    const g=globalIndex(p.color,np);
    if(!SAFE.has(g)){
      state.players.forEach((q,qi)=>{if(qi===pi)return;
        const here=q.tokens.map((t,i)=>[t,i]).filter(([t])=>t>=0&&t<=50&&globalIndex(q.color,t)===g);
        if(here.length===1){q.tokens[here[0][1]]=-1;captured++}});
    }
  }
  return {from,to:np,captured,finished:np===FINISH,exited:from<0};
}
export function aiChoose(state,pi,dice,moves){
  const p=state.players[pi];let best=moves[0],bestScore=-1e9;
  for(const ti of moves){
    const t=p.tokens[ti],np=t<0?0:t+dice;let s=Math.random()*6;
    if(t<0)s+=42;                                   // leave yard
    if(np===FINISH)s+=55;                           // finish token
    if(np>50&&np<FINISH)s+=26;                      // home column safe
    if(np<=50){
      const g=globalIndex(p.color,np);
      if(!SAFE.has(g)&&opponentCountAt(state,pi,g)===1)s+=60; // capture
      if(SAFE.has(g))s+=24;                         // land safe
      // danger: opponent 1-6 behind on open square
      if(!SAFE.has(g))state.players.forEach((q,qi)=>{if(qi!==pi)q.tokens.forEach(qt=>{
        if(qt>=0&&qt<=50){const d=(g-globalIndex(q.color,qt)+52)%52;if(d>=1&&d<=6)s-=17}})});
      // make a block
      if(p.tokens.some((ot,oi)=>oi!==ti&&ot>=0&&ot<=50&&globalIndex(p.color,ot)===g))s+=20;
    }
    s+=np*0.35;                                     // prefer advanced token
    if(s>bestScore){bestScore=s;best=ti}
  }
  return best;
}
export function progressPct(p){return Math.round(p.tokens.reduce((a,t)=>a+(t<0?0:t+1),0)/(57*4)*100)}
