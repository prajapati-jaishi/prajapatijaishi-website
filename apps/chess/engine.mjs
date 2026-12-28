// The rules of chess and the computer player. No page or network code: the page and the game server play by the same file.
export const GLYPH={w:{k:'♔',q:'♕',r:'♖',b:'♗',n:'♘',p:'♙'},b:{k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'}};
export const VAL={p:100,n:320,b:330,r:500,q:900,k:20000};
export const PST={
p:[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
n:[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
b:[-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
r:[0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
q:[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,5,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
k:[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20]};
export const fileOf=i=>i&7, rankOf=i=>i>>3, sqName=i=>'abcdefgh'[fileOf(i)]+(8-rankOf(i));
export const colorOf=p=>p===p.toUpperCase()?'w':'b', typeOf=p=>p.toLowerCase(), opp=c=>c==='w'?'b':'w';
export function startState(){const b=new Array(64).fill(null);const back=['r','n','b','q','k','b','n','r'];
 for(let f=0;f<8;f++){b[f]=back[f];b[8+f]='p';b[48+f]='P';b[56+f]=back[f].toUpperCase();}
 return{board:b,turn:'w',castling:'KQkq',ep:-1,half:0,full:1};}
export function clone(s){return{board:s.board.slice(),turn:s.turn,castling:s.castling,ep:s.ep,half:s.half,full:s.full};}
export function kingSq(s,c){const k=c==='w'?'K':'k';return s.board.indexOf(k);}
export function attacked(s,i,by){const f=fileOf(i),r=rankOf(i),B=s.board;
 const pr=by==='w'?r+1:r-1; // pawn that attacks i sits one rank behind its march
 if(pr>=0&&pr<8)for(const df of[-1,1]){const pf=f+df;if(pf>=0&&pf<8&&B[pr*8+pf]===(by==='w'?'P':'p'))return true;}
 for(const[df,dr]of[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]){const nf=f+df,nr=r+dr;if(nf>=0&&nf<8&&nr>=0&&nr<8&&B[nr*8+nf]===(by==='w'?'N':'n'))return true;}
 for(let df=-1;df<=1;df++)for(let dr=-1;dr<=1;dr++){if(!df&&!dr)continue;const nf=f+df,nr=r+dr;if(nf>=0&&nf<8&&nr>=0&&nr<8&&B[nr*8+nf]===(by==='w'?'K':'k'))return true;}
 const rays=[[[1,0],[-1,0],[0,1],[0,-1],'rq'],[[1,1],[1,-1],[-1,1],[-1,-1],'bq']];
 for(const dirs of rays){const types=dirs[4];for(let d=0;d<4;d++){let nf=f,nr=r;while(true){nf+=dirs[d][0];nr+=dirs[d][1];if(nf<0||nf>7||nr<0||nr>7)break;const p=B[nr*8+nf];if(p){if(colorOf(p)===by&&types.includes(typeOf(p)))return true;break;}}}}
 return false;}
export function inCheck(s,c){return attacked(s,kingSq(s,c),opp(c));}
export function pseudoMoves(s){const B=s.board,c=s.turn,moves=[];
 const add=(from,to,extra)=>moves.push(Object.assign({from,to,piece:B[from],captured:B[to]||null},extra||{}));
 for(let i=0;i<64;i++){const p=B[i];if(!p||colorOf(p)!==c)continue;const t=typeOf(p),f=fileOf(i),r=rankOf(i);
  if(t==='p'){const dir=c==='w'?-8:8,startRank=c==='w'?6:1,promoRank=c==='w'?0:7;
   const one=i+dir;
   if(one>=0&&one<64&&!B[one]){if(rankOf(one)===promoRank)for(const pr of['q','r','b','n'])add(i,one,{promo:pr});else add(i,one);
    const two=i+2*dir;if(r===startRank&&!B[two])add(i,two,{double:true});}
   for(const df of[-1,1]){const nf=f+df;if(nf<0||nf>7)continue;const to=i+dir+df;if(to<0||to>63)continue;
    if(B[to]&&colorOf(B[to])!==c){if(rankOf(to)===promoRank)for(const pr of['q','r','b','n'])add(i,to,{promo:pr});else add(i,to);}
    else if(to===s.ep)add(i,to,{ep:true,captured:c==='w'?'p':'P'});}}
  else if(t==='n'||t==='k'){const ds=t==='n'?[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]:[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
   for(const[df,dr]of ds){const nf=f+df,nr=r+dr;if(nf<0||nf>7||nr<0||nr>7)continue;const to=nr*8+nf;if(!B[to]||colorOf(B[to])!==c)add(i,to);}
   if(t==='k'){const home=c==='w'?60:4;
    if(i===home&&!inCheck(s,c)){
     const K=c==='w'?'K':'k',Q=c==='w'?'Q':'q';
     if(s.castling.includes(K)&&!B[home+1]&&!B[home+2]&&B[home+3]===(c==='w'?'R':'r')&&!attacked(s,home+1,opp(c))&&!attacked(s,home+2,opp(c)))add(i,home+2,{castle:'K'});
     if(s.castling.includes(Q)&&!B[home-1]&&!B[home-2]&&!B[home-3]&&B[home-4]===(c==='w'?'R':'r')&&!attacked(s,home-1,opp(c))&&!attacked(s,home-2,opp(c)))add(i,home-2,{castle:'Q'});}}}
  else{let dirs=[];if(t==='b'||t==='q')dirs.push([1,1],[1,-1],[-1,1],[-1,-1]);if(t==='r'||t==='q')dirs.push([1,0],[-1,0],[0,1],[0,-1]);
   for(const[df,dr]of dirs){let nf=f,nr=r;while(true){nf+=df;nr+=dr;if(nf<0||nf>7||nr<0||nr>7)break;const to=nr*8+nf;
    if(!B[to])add(i,to);else{if(colorOf(B[to])!==c)add(i,to);break;}}}}}
 return moves;}
export function makeMove(s,m){const n=clone(s),B=n.board,c=s.turn;const piece=B[m.from];
 n.half=(typeOf(piece)==='p'||m.captured)?0:s.half+1;
 B[m.from]=null;
 if(m.ep)B[m.to+(c==='w'?8:-8)]=null;
 B[m.to]=m.promo?(c==='w'?m.promo.toUpperCase():m.promo):piece;
 if(m.castle){const home=c==='w'?60:4;if(m.castle==='K'){B[home+1]=B[home+3];B[home+3]=null;}else{B[home-1]=B[home-4];B[home-4]=null;}}
 let cast=s.castling;
 if(piece==='K')cast=cast.replace('K','').replace('Q','');
 if(piece==='k')cast=cast.replace('k','').replace('q','');
 const rookHome={63:'K',56:'Q',7:'k',0:'q'};
 if(rookHome[m.from])cast=cast.replace(rookHome[m.from],'');
 if(rookHome[m.to])cast=cast.replace(rookHome[m.to],'');
 n.castling=cast;n.ep=m.double?(m.from+m.to)/2:-1;
 if(c==='b')n.full=s.full+1;
 n.turn=opp(c);return n;}
export function legalMoves(s){return pseudoMoves(s).filter(m=>!inCheck(makeMove(s,m),s.turn));}
export function perft(s,d){if(d===0)return 1;let n=0;for(const m of legalMoves(s))n+=perft(makeMove(s,m),d-1);return n;}
export function posKey(s){return s.board.map(p=>p||'.').join('')+s.turn+s.castling+s.ep;}
export function evaluate(s){let score=0;for(let i=0;i<64;i++){const p=s.board[i];if(!p)continue;const t=typeOf(p);
 const pst=colorOf(p)==='w'?PST[t][i]:PST[t][(7-rankOf(i))*8+fileOf(i)];
 score+=(colorOf(p)==='w'?1:-1)*(VAL[t]+pst);}
 return s.turn==='w'?score:-score;}
export function orderMoves(ms){return ms.sort((a,b)=>((b.captured?VAL[typeOf(b.captured)]*10-VAL[typeOf(b.piece)]:0)+(b.promo?900:0))-((a.captured?VAL[typeOf(a.captured)]*10-VAL[typeOf(a.piece)]:0)+(a.promo?900:0)));}
export function search(s,depth,alpha,beta,ply){const ms=legalMoves(s);
 if(ms.length===0)return inCheck(s,s.turn)?-100000+ply:0;
 if(s.half>=100)return 0;
 if(depth===0)return evaluate(s);
 orderMoves(ms);let best=-Infinity;
 for(const m of ms){const sc=-search(makeMove(s,m),depth-1,-beta,-alpha,ply+1);
  if(sc>best)best=sc;if(best>alpha)alpha=best;if(alpha>=beta)break;}
 return best;}
export function bestMove(s,level){const ms=orderMoves(legalMoves(s));if(!ms.length)return null;
 const depth=[1,1,2,3,4][level]||2;let scored=[];
 for(const m of ms){let sc=-search(makeMove(s,m),depth-1,-Infinity,Infinity,1);
  if(level===1)sc+=(Math.random()*260-130); // easy: human-like mistakes
  if(level===2)sc+=(Math.random()*70-35);
  scored.push({m,sc});}
 scored.sort((a,b)=>b.sc-a.sc);
 if(level===1&&scored.length>3&&Math.random()<0.25)return scored[Math.floor(Math.random()*Math.min(4,scored.length))];
 return scored[0];}
export function san(s,m){if(m.castle)return finishSan(s,m,m.castle==='K'?'O-O':'O-O-O');
 const t=typeOf(m.piece);let out='';
 if(t==='p'){if(m.captured)out+='abcdefgh'[fileOf(m.from)]+'x';out+=sqName(m.to);if(m.promo)out+='='+m.promo.toUpperCase();}
 else{out+=t.toUpperCase();
  const others=legalMoves(s).filter(x=>x.to===m.to&&x.from!==m.from&&typeOf(x.piece)===t);
  if(others.length){const sameFile=others.some(x=>fileOf(x.from)===fileOf(m.from));
   out+=sameFile?String(8-rankOf(m.from)):'abcdefgh'[fileOf(m.from)];}
  if(m.captured)out+='x';out+=sqName(m.to);}
 return finishSan(s,m,out);}
export function finishSan(s,m,base){const n=makeMove(s,m);const ms=legalMoves(n);
 if(inCheck(n,n.turn))return base+(ms.length===0?'#':'+');
 return base;}
// How the game stands before the player to move: null while it goes on. seen counts each position by posKey().
export function verdict(s,seen={}){
 if(!legalMoves(s).length)return inCheck(s,s.turn)?{winner:opp(s.turn),why:'mate'}:{winner:null,why:'stalemate'};
 if(s.half>=100)return{winner:null,why:'fifty'};
 if((seen[posKey(s)]||0)>=3)return{winner:null,why:'repetition'};
 const pieces=s.board.filter(Boolean).map(typeOf);
 return pieces.every(t=>t==='k')||(pieces.length===3&&pieces.some(t=>t==='b'||t==='n'))?{winner:null,why:'material'}:null;}
