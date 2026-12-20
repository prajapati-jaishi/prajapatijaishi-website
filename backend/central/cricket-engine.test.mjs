import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {reconstruct} from '../../js/cricket-engine-state.mjs';

const noop=()=>{};
function element(){
  return {textContent:'',children:[],style:{},classList:{toggle:noop,add:noop,remove:noop,contains:()=>false},
    getContext:()=>({}),setAttribute:noop,addEventListener:noop,scrollIntoView:noop,
    querySelector:element,querySelectorAll:()=>[],append(n){this.children.push(n)},
    prepend(n){this.children.unshift(n)},replaceChildren(...nodes){this.children=nodes},
    set innerHTML(html){this.children=html?[element(),element()]:[]}};
}
function game(dir,both=false,superOver=false){
  const html=readFileSync(new URL('../../apps/'+dir+'/index.html',import.meta.url),'utf8');
  const script=html.split('<script>')[1].split('</script>')[0];
  const elements={},storage=new Map(),writes=[],window={addEventListener:noop};
  const document={...element(),body:element(),createElement:element,getElementById:id=>elements[id]??=element()};
  // Execute the real save, restore, scoring and innings code without canvas or timers.
  runInNewContext(script.slice(0,script.lastIndexOf('setAir(R.aerial);setSnd();setLang();setStyle();size();'))+`
    buildBG=()=>{};R.muted=true;voiceOn=false;
    startMatch({mode:superOver?'super':'quick',team:'NEP',opp:'IND',overs:superOver?1:5,diff:superOver?'easy':'normal',venue:'stadium',both,inn:1});
    window.test={state:()=>S,resumeSaved,runup,finishBall,nextBall,finish,second:()=>startMatch(S.next2)};
  }`,{window,document,both,superOver,structuredClone,addEventListener:noop,performance,location:{},navigator:{},setTimeout:noop,requestAnimationFrame:noop,
    matchMedia:()=>({matches:false}),ResizeObserver:class{observe(){}},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>{writes.push(k);storage.set(k,v)},removeItem:k=>{writes.push(k);storage.delete(k)}}});
  writes.length=0;
  return {window,writes,...window.test,...window.pjCricketBridge(reconstruct),storage,elements,
    read:()=>JSON.parse(JSON.stringify(window.pjCricketCheckpoint()))};
}

for(const dir of ['gully-cricket','gully-cricket-3d']){
  test(dir+' reconstructs independent state and keeps guest storage through scoring, finish and exit',()=>{
    const g=game(dir),guest=new Map(g.storage),x=g.read();
    x.feed=['" onerror="example'];
    g.restore(x);
    const s=g.state();
    assert.equal(s.bw,s.bowlers[x.bw]);
    assert.equal(s.lastBw,s.bw);
    assert.equal(g.elements.feed.children[0].textContent,x.feed[0]);
    x.state.bat[0].r=100;
    assert.equal(s.bat[0].r,0);
    for(const event of [{wide:true},{runs:4},{runs:1},{runs:0},{runs:2},{out:'bowled',how:'b '+s.bw.short},{runs:6}]){
      g.finishBall({...event,text:'test',textNe:'test'});g.nextBall();g.runup();
      g.validate(g.read());
    }
    assert.equal(g.read().state.runs,14);
    g.restore(g.read());
    g.finish(false);
    assert.equal(g.read(),null);
    g.leave();
    assert.deepEqual(g.storage,guest);
    assert.deepEqual(g.writes,[]);
    assert.equal(g.read().state.runs,0);
  });
  test(dir+' supports Super Over run outs and preserves guest resume',()=>{
    const g=game(dir,false,true);
    g.restore(g.read());
    const fielder=g.state().fielders[1].player;
    g.finishBall({runout:true,runs:1,who:'non',fielder,text:'Run out',textNe:'Run out'});
    g.nextBall();g.runup();
    g.restore(g.read());
    assert.equal(g.state().wk,1);
    assert.equal(g.state().bw.w,0);
    g.leave();g.resumeSaved();
    assert.equal(g.state().wk,0);
    assert.equal(g.state().cfg.mode,'super');
    const key=[...g.storage.keys()].find(k=>k.includes('match'));
    const guest=g.read();
    guest.state.bat[0].face='x" onerror="alert(1)';
    g.storage.set(key,JSON.stringify(guest));
    assert.equal(g.read(),null);
  });
  test(dir+' restores both innings with the correct target',()=>{
    const g=game(dir,true);
    g.restore(g.read());
    assert.equal(g.state().target,Infinity);
    g.state().legal=30;g.state().runs=42;
    g.finish(false);g.second();
    g.restore(g.read());
    assert.equal(g.state().target,43);
    assert.equal(g.state().you.code,'IND');
  });
  test(dir+' rejects malformed saves before touching the running game',()=>{
    const g=game(dir),original=g.state(),guest=new Map(g.storage);
    for(const mutate of [
      s=>s.cfg.venue='constructor',s=>s.cfg.overs=99,s=>s.cfg.both=1,s=>s.you.name='" onload="x',
      s=>s.bat[0].face='x" onerror="x',s=>s.bat[0].short='<img>',s=>s.bat[0].r=1,
      s=>s.runs++,s=>s.wk++,s=>s.target++,s=>s.non=2,s=>s.bw.balls++,s=>s.fielders[0].x='0',
      s=>s.L.team='red',s=>s.over.push(['x','w']),s=>s.state='ball',s=>s.shot={},s=>s.extra=1,
      s=>s.fieldNames[0]=JSON.parse('{"__proto__":{}}'),s=>s.cfg.mode='tour'
    ]){
      const x=g.read();mutate(x.state);
      assert.throws(()=>g.restore(x),String(mutate));
      assert.equal(g.state(),original);assert.equal(g.active(),false);
    }
    assert.deepEqual(g.storage,guest);
    assert.deepEqual(g.writes,[]);
  });
}

// Drive the real panel handlers with a delayed transport and a selectable history.
for(const dir of ['gully-cricket','gully-cricket-3d']){
  test(dir+' panel binds saves to restored selection and discards late restores',async()=>{
    const g=game(dir),checkpoint=g.read(),buttons={},listeners={},select=element(),status=element();
    const root={dataset:{version:dir.endsWith('3d')?'3d':'normal'},querySelector:key=>{
      if(key==='p')return status;
      if(key==='select')return select;
      return buttons[key.split('"')[1]]??=element();
    }};
    let saves=0,conflict=false,late=false;
    const pending=Promise.withResolvers();
    const cloud={
      clear:noop,connect:async()=>['a','b'].map(id=>({id,status:'started'})),
      resume:async()=>late?pending.promise:structuredClone(checkpoint),
      save:async()=>{saves++;if(conflict)throw Object.assign(Error(),{status:409});return saves}
    };
    const panel=readFileSync(new URL('../../js/cricket-cloud-panel.mjs',import.meta.url),'utf8');
    runInNewContext(panel.replace(/^import .*$/gm,''),{
      document:{createElement:element,getElementById:()=>root,addEventListener:noop},
      window:{...g.window,addEventListener:(k,fn)=>listeners[k]=fn},
      createAuthClient:()=>({me:async()=>({user:{id:'user'}})}),createDataSync:noop,
      cricketCloud:()=>cloud,confirm:()=>true,reconstruct
    });
    await buttons.connect.onclick();
    select.value='a';
    await buttons.load.onclick();
    assert.equal(g.active(),true);
    select.value='b';select.onchange();
    assert.equal(buttons.save.disabled,true);
    await buttons.save.onclick();
    assert.equal(saves,0);
    select.value='a';select.onchange();
    await buttons.save.onclick();
    assert.equal(saves,1);
    conflict=true;
    await buttons.save.onclick();
    assert.match(status.textContent,/conflict/);
    assert.equal(buttons.finish.disabled,true);
    await buttons.save.onclick();
    assert.equal(saves,2);
    late=true;
    const load=buttons.load.onclick();
    listeners.pagehide();
    pending.resolve(checkpoint);
    await load;
    assert.equal(g.active(),false);
    assert.deepEqual(g.writes,[]);
  });
}
