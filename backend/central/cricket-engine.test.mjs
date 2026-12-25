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
    get lastChild(){return {remove:()=>this.children.pop()}},prepend(n){this.children.unshift(n)},replaceChildren(...nodes){this.children=nodes},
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
    window.test={start:c=>startMatch(c),simOver:typeof simOver==='function'?simOver:null,setField,state:()=>S,resumeSaved,runup,finishBall,nextBall,finish,second:()=>startMatch(S.next2)};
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

// The 3D game also bowls, plays full matches and has no-balls, free hits, ratings and more grounds.
const base3d={team:'NEP',opp:'IND',batDiff:'hard',bowlDiff:'easy',diff:'hard',pitch:'dusty',weather:'dew',light:'dusk'};
const setups3d=[
  {...base3d,mode:'quick',overs:1,venue:'lakeside',role:'bat'},
  {...base3d,mode:'quick',overs:5,venue:'coastal',role:'bowl',oppScore:{r:200,w:2,b:30}},
  {...base3d,mode:'super',overs:1,venue:'desert',role:'bat'},
  ...['bat','bowl'].map(role=>({...base3d,mode:'match',overs:10,venue:'himalaya',role,full:true,first:true,inn:1}))
];
test('gully-cricket-3d reopens every supported mode at any point of play',()=>{
  const events=[{runs:0},{runs:1},{runs:2},{runs:3},{runs:4},{runs:6},{wide:true},{noBall:true,runs:0},{noBall:true,runs:1},
    {noBall:true,runs:6},{runout:true,runs:0,who:'str'},{runout:true,runs:1,who:'non'},{runout:true,noBall:true,runs:1,who:'str'},{out:'bowled'},{out:'caught'}];
  for(const setup of setups3d)for(let seed=0;seed<8;seed++){
    const g=game('gully-cricket-3d');
    let n=seed*7919+1;
    const random=k=>(n=n*48271%2147483647)%k;
    g.start(setup);
    for(let i=0;i<150 && g.state().state!=='end';i++){
      const s=g.state();
      // Change bowler, preset and dragged fielders as the bowling panel does.
      if(s.role==='bowl' && !random(4)){s.bw=s.bowlers[random(s.bowlers.length)];g.setField();}
      if(!random(9)){s.customField=s.fielders.slice(1).map(f=>({x:f.x/2,y:f.y/2,name:f.name}));g.setField();}
      if(!random(9)){s.customField=null;s.fieldPreset=['attacking','death'][random(2)];g.setField();}
      const e={...events[random(events.length)],text:'t',textNe:'t'};
      if(e.out)e.how=e.out==='caught'?'c †'+s.fielders[0].player+' b '+s.bw.short:'b '+s.bw.short;
      if(e.runout)e.fielder=s.fielders[1].player;
      g.finishBall(e);
      const done=s.runs>=s.target || s.wk>=s.L.wk || s.legal>=s.L.overs*6;
      if(!done){
        const x=g.read(),{runs,wk,legal,freeHit}=x.state;
        g.restore(x);
        const r=g.state();
        assert.deepEqual([r.runs,r.wk,r.legal,r.freeHit,r.role],[runs,wk,legal,freeHit??false,setup.role]);
        assert.equal(r.bw,r.bowlers[x.bw]);
      }
      g.nextBall();
      if(g.state().state!=='end'){g.runup();g.restore(g.read());}
      if(g.state().state!=='end' && !random(12)){g.simOver();if(g.read()){g.restore(g.read());g.nextBall();}}
    }
    if(setup.full && g.state().next2){
      g.second();
      const s=g.state();
      assert.equal(s.userTeam.code,'NEP');
      assert.notEqual(s.role,setup.role);
      g.restore(g.read());
      assert.equal(g.state().target,s.target);
    }
  }
});
test('gully-cricket-3d keeps finished matches and changed 3D details out',()=>{
  const g=game('gully-cricket-3d');
  g.start(setups3d[1]);
  g.finishBall({noBall:true,runs:4,text:'t',textNe:'t'});
  g.validate(g.read());
  for(const mutate of [s=>s.role='bat',s=>s.freeHit='yes',s=>s.reviews.bat=9,s=>s.bat[0].batR=101,s=>s.cfg.pitch='<b>',
    s=>s.cfg.venue='nowhere',s=>s.customField=[{x:900,y:0,name:'cover'}],s=>s.over[0][0]='6Nb',s=>s.userTeam.c1='red',
    s=>s.intent='x',s=>s.cfg.mode='nets',s=>s.runs=s.target,s=>s.L.boundary=1,s=>s.legal=30]){
    const x=g.read();mutate(x.state);
    assert.throws(()=>g.validate(x),String(mutate));
  }
});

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
