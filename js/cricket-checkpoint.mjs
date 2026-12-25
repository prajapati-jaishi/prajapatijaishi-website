// Transport envelope validation only; not authorization to hydrate an engine.
export function validateCheckpoint(x){
 const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
 const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
 const fail=()=>{throw Error('Unsupported or unsafe checkpoint');};
 if(!plain(x)||Object.keys(x).filter(k=>k!=='savedAt').sort().join(',')!=='bw,feed,fours,lastBw,sixes,state,version'||('savedAt' in x&&!int(x.savedAt,0,1e14))||x.version!==1||!plain(x.state))fail();
 const s=x.state;
 if(!plain(s.cfg)||!Array.isArray(s.bat)||s.bat.length<2||s.bat.length>20||!Array.isArray(s.bowlers)||s.bowlers.length<1||s.bowlers.length>20||!int(x.bw,0,s.bowlers.length-1)||!int(x.lastBw,-1,s.bowlers.length-1)||!int(x.fours,0,100000000)||!int(x.sixes,0,100000000)||!Array.isArray(x.feed)||x.feed.length>60||!x.feed.every(t=>typeof t==='string'&&t.length<=2000))fail();
 if(!int(s.runs,0,100000)||!int(s.wk,0,20)||!int(s.legal,0,600)||!int(s.str,0,s.bat.length-1)||!int(s.non,0,s.bat.length-1)||s.str===s.non||!(s.target===null||int(s.target,1,100001)))fail();
 let count=0;
 function walk(v,depth){if(++count>12000||depth>20)fail();if(v===null||typeof v==='boolean')return;if(typeof v==='number'){if(!Number.isFinite(v)||Math.abs(v)>1e14)fail();return;}if(typeof v==='string'){if(v.length>2000||/[<>]/.test(v))fail();return;}if(Array.isArray(v)){if(v.length>2000)fail();for(const a of v)walk(a,depth+1);return;}if(!plain(v))fail();for(const [k,a] of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))fail();walk(a,depth+1);}}
 walk(x,0);if(new TextEncoder().encode(JSON.stringify(x)).length>32768)fail();return x;
}
