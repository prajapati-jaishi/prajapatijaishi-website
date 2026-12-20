import {validateCheckpoint} from './cricket-checkpoint.mjs';

function check(ok) {
  if (!ok) throw Error('Invalid cricket checkpoint');
}
function integer(n,max,min=0) {
  check(Number.isSafeInteger(n) && n>=min && n<=max);
  return n;
}
function shape(obj,required,optional='') {
  const keys=required.split(' ').filter(Boolean);
  const allowed=new Set([...keys,...optional.split(' ').filter(Boolean)]);
  check(obj && Object.getPrototypeOf(obj)===Object.prototype &&
    keys.every(k=>Object.hasOwn(obj,k)) && Object.keys(obj).every(k=>allowed.has(k)));
}
function same(value,expected) {
  if (expected===null || typeof expected!=='object') return check(value===expected);
  if (Array.isArray(expected)) check(Array.isArray(value) && value.length===expected.length);
  else shape(value,Object.keys(expected).join(' '));
  for (const k of Object.keys(expected)) same(value[k],expected[k]);
}
function label(s,max=48) {
  check(typeof s==='string' && s.length<=max && /^[\p{L}\p{M}\p{N} .’'()-]+$/u.test(s));
  return s;
}
function player(p,i,stats='') {
  shape(p,'name l short skin num bowl '+stats);
  const {name,l,short,skin,num,bowl}=p;
  check(typeof skin==='string' && /^#[a-f\d]{6}$/i.test(skin));
  check(typeof num==='string' && /^[1-9]\d?$/.test(num));
  check(i<6 ? bowl===null : ['pace','leg','off'].includes(bowl));
  return {name:label(name),l:label(l),short:label(short),skin,num,bowl};
}
function score(o,balls,wickets) {
  shape(o,'r w b');
  const b=integer(o.b,balls);
  return {r:integer(o.r,6*b+120),w:integer(o.w,Math.min(b,wickets)),b};
}
function transient(s) {
  for (const k of ['ball','shot','card','swing','live']) check(s[k]===null);
  same(s.trail,[]); same(s.milestones,{});
  check(s.state==='runup' || (s.state==='wait' && !s.legal && !s.runs));
  if (s.state==='runup') check([650,1100].includes(s.ru) && s.stumpsHit===0 && s.phaseT>=0 && typeof s.phaseT==='number');
  else check(!('phaseT' in s || 'ru' in s || 'stumpsHit' in s));
  for (const k of ['phaseT','rdT','runT','fdur']) if (k in s) check(typeof s[k]==='number' && s[k]>=0);
  if ('hitPos' in s) {
    shape(s.hitPos,'x y z');
    for (const n of Object.values(s.hitPos)) check(Number.isFinite(n) && Math.abs(n)<=30);
  }
  if ('runK' in s) integer(s.runK,3,1);
  if ('safe' in s) integer(s.safe,3);
  if ('runWho' in s) check(['str','non'].includes(s.runWho));
  if ('runOut' in s) check(typeof s.runOut==='boolean');
  if ('lastQ' in s) check(s.lastQ===1);
  if ('lastContext' in s) check(['six','four','wicket','last1','last2','last3','last4','last5','last6'].includes(s.lastContext));
  for (const k of ['qt','qev']) if (k in s) check(s[k]==='');
}
function overLog(s,bw) {
  const classes=new Map([[1,''],[2,''],[3,''],[4,'b'],[6,'s'],['•',''],['Wd','x'],['W','w'],['RO','w'],['1W','w'],['2W','w']]);
  let wides=0,runs=0,wickets=0;
  check(Array.isArray(s.over) && s.over.length<=5+s.extras);
  const over=s.over.map(pair=>{
    check(Array.isArray(pair) && pair.length===2);
    const [t,c]=pair;
    check(classes.has(t) && classes.get(t)===c);
    if (t==='Wd') wides++;
    if (c==='w') wickets++;
    runs+=typeof t==='number'?t:t==='Wd'||t==='1W'?1:t==='2W'?2:0;
    return [t,c];
  });
  check(over.length-wides===s.legal%6 && wides<=s.extras && wickets<=s.wk &&
    runs===s.overRuns && runs<=bw.r && (s.legal>=6 || (runs===s.runs && wickets===s.wk && wides===s.extras)));
  return over;
}

// Only JSON from the selected match may enter here. Engine constants come
// from the running game. No clock, callback, photo or career data survives.
export function reconstruct(input,{TEAM,VIDX,mkL,awayKit,POS,DEEP,bdist}) {
  const x=validateCheckpoint(input),s=x.state;
  shape(s,'id cfg you opp oppK L li target oppScore runs wk legal extras fours sixes dots over shots state fielders ball shot lastOverNote bat str non next bowlers bw lastBw fieldNames milestones deepCount overRuns swing card trail live',
    'phaseT stumpsHit ru lastQ hitPos fdur rdT safe runK runT runOut runWho qev qt lastContext');
  integer(s.id,1e9);
  transient(s);
  shape(s.cfg,'mode team opp overs diff venue both inn','oppScore');
  const {mode,team,opp:other,overs,diff,venue,both,inn}=s.cfg;
  check(mode==='super'?overs===1:mode==='quick' && [2,5,10,20].includes(overs));
  check(['easy','normal','hard','expert'].includes(diff) && ['gully','club','stadium'].includes(venue));
  check(typeof both==='boolean' && (inn===1 || (both && inn===2)) && team!==other);
  function teamInfo(code,saved) {
    check(typeof code==='string' && Object.hasOwn(TEAM,code));
    const t={...TEAM[code],name:label(saved.name)};
    same(saved,t);
    return t;
  }
  const you=teamInfo(team,s.you),opp=teamInfo(other,s.opp),oppK=awayKit(you,opp);
  const L=mkL(venue,diff,overs,oppK),li=VIDX[venue],balls=overs*6;
  same(s.oppK,oppK); same(s.L,L); check(s.li===li);
  const cfg={mode,team,opp:other,overs,diff,venue,both,inn};
  const oppScore=score(s.oppScore,balls,L.wk),first=both && inn===1;
  if (first) same(oppScore,{r:0,w:0,b:0});
  else check(oppScore.b===balls || (both && oppScore.w===L.wk));
  if (inn===2) { same(s.cfg.oppScore,oppScore); cfg.oppScore={...oppScore}; }
  else check(s.cfg.oppScore==null);
  const target=first?Infinity:oppScore.r+1;
  check(s.target===(first?null:target) && s.runs<target);
  const legal=integer(s.legal,balls-1),wk=integer(s.wk,Math.min(legal,L.wk-1));
  const extras=integer(s.extras,120),runs=integer(s.runs,legal*6+extras,extras);
  const dots=integer(s.dots,legal-wk),next=wk+2;
  const {str,non}=s;
  check(s.next===next && str<next && non<next && s.lastOverNote===legal-legal%6);
  check(s.bat.length===11 && s.bowlers.length===5 && Array.isArray(s.fieldNames) && s.fieldNames.length===11);
  const bat=s.bat.map((p,i)=>{
    const base=player(p,i,'r b f4 f6 out in');
    const b=integer(p.b,legal),f4=integer(p.f4,b),f6=integer(p.f6,b-f4);
    const r=integer(p.r,4*f4+6*f6+3*(b-f4-f6),4*f4+6*f6);
    const active=i===str || i===non;
    check(p.in===(i<next) && (p.in || !b) && (p.out===null)===(active || !p.in));
    if (p.out!==null) {
      check(typeof p.out==='string' && p.out.length<=120 &&
        /^(?:(?:lbw )?b |c †?.+ b |run out \(.+\)$)/.test(p.out));
      label(p.out.replace('†',''),120);
    }
    return {...base,r,b,f4,f6,out:p.out,in:p.in};
  });
  const fieldNames=s.fieldNames.map((p,i)=>player(p,i));
  const bowlers=s.bowlers.map((p,i)=>{
    const base=player(p,i+6,'balls r w');
    same(base,fieldNames[i+6]);
    const n=integer(p.balls,legal);
    check(n%6===(i===x.bw?legal%6:0));
    return {...base,balls:n,r:integer(p.r,6*n+extras),w:integer(p.w,Math.min(wk,n))};
  });
  for (const squad of [bat,fieldNames]) {
    same(squad.slice(6).map(p=>p.bowl).sort(),['leg','off','pace','pace','pace']);
  }
  const bw=bowlers[x.bw];
  check(x.lastBw===x.bw && (legal>=6 || bw.bowl==='pace'));
  same(s.bw,bw); same(s.lastBw,bw);
  const sum=(list,key)=>list.reduce((n,p)=>n+p[key],0);
  check(sum(bat,'b')===legal && sum(bat,'r')+extras===runs && sum(bat,'f4')===s.fours &&
    sum(bat,'f6')===s.sixes && sum(bowlers,'balls')===legal && sum(bowlers,'r')===runs &&
    sum(bowlers,'w')===bat.filter(p=>p.out && !p.out.startsWith('run out')).length);
  const scoringBalls=legal-dots-sum(bowlers,'w')-s.fours-s.sixes;
  const runningRuns=runs-extras-4*s.fours-6*s.sixes;
  check(scoringBalls>=0 && runningRuns<=3*scoringBalls && runningRuns>=scoringBalls-wk+sum(bowlers,'w'));
  const over=overLog(s,bw);
  for (const [token,total] of [[4,s.fours],[6,s.sixes],['•',dots],['W',sum(bowlers,'w')]]) {
    const count=over.filter(([t])=>t===token).length;
    check(count<=total && (legal>=6 || count===total));
  }
  check(Array.isArray(s.shots) && s.shots.length<=legal);
  const shots=s.shots.map(p=>{
    shape(p,'phi d runs out');
    check(Number.isFinite(p.phi) && Math.abs(p.phi)<=360 && Number.isFinite(p.d) && p.d>=0 && p.d<=200 &&
      typeof p.out==='boolean' && [0,1,2,3,4,6].includes(p.runs));
    return {phi:p.phi,d:p.d,runs:p.runs,out:p.out};
  });
  const deepCount=integer(s.deepCount,DEEP.length);
  check(Array.isArray(s.fielders) && s.fielders.length===1+Math.min(L.nf,8+deepCount));
  const seen=new Set();
  const fielders=s.fielders.map((f,i)=>{
    shape(f,'k name phi d x y player skin num');
    const {k,phi,d}=f;
    check(typeof k==='string' && Object.hasOwn(POS,k) && !seen.has(k) && (k==='keeper')===(i===0));
    seen.add(k);
    const [angle,dist,name]=POS[k],rad=phi*(Math.PI/180);
    check(Number.isFinite(phi) && Number.isFinite(d) && f.name===name && Math.abs(phi-angle)<=(i?6:0) &&
      d>=Math.min(dist-(i?2:0),bdist(phi)-4)-1e-6 && d<=dist+(i?2:0));
    const px=d*Math.sin(rad),py=-10+d*Math.cos(rad);
    check(Number.isFinite(f.x) && Number.isFinite(f.y) && Math.abs(f.x-px)<1e-6 && Math.abs(f.y-py)<1e-6);
    const p=fieldNames.find(p=>p.short===f.player && p.skin===f.skin && p.num===f.num);
    check(p && p.name!==bw.name);
    return {k,name,phi,d,x:px,y:py,player:p.short,skin:p.skin,num:p.num};
  });
  check(fielders.filter(f=>DEEP.includes(f.k)).length===deepCount);
  return {cfg,you,opp,oppK,L,li,target,oppScore,runs,wk,legal,extras,fours:s.fours,sixes:s.sixes,dots,
    over,shots,state:'wait',fielders,ball:null,shot:null,lastOverNote:s.lastOverNote,bat,str,non,next,
    bowlers,bw,lastBw:bw,fieldNames,milestones:{},deepCount,overRuns:s.overRuns,swing:null,card:null,trail:[],live:null};
}
