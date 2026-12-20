// Explicit account-bound checkpoint transport. Never touches guest storage.
export function cricketCloud(sync,version){
 if(!['normal','3d'].includes(version))throw Error('Invalid game version');
 let owner=null,match=null,rev=null,epoch=0,busy=false;
 function clear(){epoch++;owner=null;match=null;rev=null;busy=false;sync.clear();}
 async function run(fn){if(busy)throw Error('Request pending');busy=true;const g=epoch;try{return await fn(g);}catch(e){if(g===epoch&&[401,412,503].includes(e.status))clear();throw e;}finally{if(g===epoch)busy=false;}}
 function check(g){if(g!==epoch)throw Error('Account changed');}
 function bound(){if(!owner)throw Error('Sign in first');}
 async function connect(id){clear();return run(async g=>{const r=await sync.load(id);check(g);owner=id;return r.matches.filter(m=>m.game_version===version);});}
 async function create(teams,settings){bound();return run(async g=>{const r=await sync.createMatch(owner,{game_version:version,teams,settings});check(g);match=r.id;rev=null;return match;});}
 async function resume(id){bound();return run(async g=>{const rows=await sync.listMatches(owner);check(g);if(!rows.matches.some(m=>m.id===id&&m.game_version===version&&m.status==='started'))throw Error('Match unavailable');const r=await sync.readMatch(owner,id);check(g);if(r.save && (!Number.isSafeInteger(r.save.revision)||r.save.revision<0||r.save.revision>=2147483647||typeof r.save.state_json!=='string'||r.save.state_json.length>32768))throw Error('Invalid cloud save');
 const data=r.save?JSON.parse(r.save.state_json):null;match=id;rev=r.save?r.save.revision:null;return data;});}
 async function save(data){bound();if(!match)throw Error('Select a match');return run(async g=>{const r=await sync.saveMatch(owner,match,rev,data);check(g);rev=r.revision;return rev;});}
 async function finish(status){bound();if(!match)throw Error('Select a match');return run(async g=>{await sync.finishMatch(owner,match,status,rev);check(g);match=null;rev=null;});}
 return {connect,create,resume,save,finish,clear};
}
