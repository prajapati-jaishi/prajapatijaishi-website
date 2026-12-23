// Metres, y up. The striker's wicket is at z = 20.62.
function cricketGround(canvas) {
  const gl = canvas.getContext('webgl', {alpha:false, antialias:true});
  if (!gl) return null;
  const program=gl.createProgram();
  function shader(type,source) {
    const s=gl.createShader(type);
    gl.shaderSource(s,source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec3 pos, rgb;
    uniform vec3 eye, right, up, forward;
    varying vec3 tint;
    void main(){
      vec3 p=pos-eye;
      float d=dot(p,forward);
      gl_Position=vec4(dot(p,right)*1.75,dot(p,up)*3.11111,d*1.001-.20,d);
      tint=rgb;
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    varying vec3 tint;
    void main(){gl_FragColor=vec4(tint,1.);}
  `);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const uniforms=['eye','right','up','forward'].map(k=>gl.getUniformLocation(program,k));
  const attrs=['pos','rgb'].map(k=>gl.getAttribLocation(program,k));
  const fixed=gl.createBuffer(), live=gl.createBuffer();
  let data=new Float32Array(1200000), n=0, fixedCount=0, lastSky;
  const {sin,cos,PI}=Math, tau=2*PI;
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t];
  const sub=(a,b)=>add(a,mul(b,-1));
  const unit=a=>mul(a,1/(Math.hypot(...a)||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const sat=t=>Math.max(0,Math.min(1,t));
  const colors=new Map();
  function vertex(p,col,l=1){
    let c=colors.get(col);
    if(!c){const k=parseInt(col.slice(1),16);c=[(k>>16)/255,((k>>8)&255)/255,(k&255)/255];colors.set(col,c)}
    if(n+6>data.length)throw Error('Ground geometry overflow');
    data[n++]=p[0];data[n++]=p[1];data[n++]=p[2];
    data[n++]=c[0]*l;data[n++]=c[1]*l;data[n++]=c[2]*l;
  }
  function quad(a,b,c,d,col,l=1){
    vertex(a,col,l);vertex(b,col,l);vertex(c,col,l);
    vertex(c,col,l);vertex(d,col,l);vertex(a,col,l);
  }
  function rect(x,y,z,w,d,c){
    quad([x-w,y,z-d],[x+w,y,z-d],[x+w,y,z+d],[x-w,y,z+d],c);
  }
  function tube(a,b,r,col,r2=r,sides=7){
    const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.95?[0,0,1]:[0,1,0])),v=cross(axis,u);
    let p=add(a,mul(u,r)),q=add(b,mul(u,r2));
    for(let i=1;i<=sides;i++){
      const t=tau*i/sides,dir=add(mul(u,cos(t)),mul(v,sin(t)));
      const h=add(a,mul(dir,r)),j=add(b,mul(dir,r2));
      const l=.82+.17*dir[1]-.2*dir[0]+.12*dir[2];
      quad(p,q,j,h,col,l);
      vertex(a,col,.6);vertex(p,col,.6);vertex(h,col,.6);
      vertex(b,col,1.08);vertex(q,col,1.08);vertex(j,col,1.08);
      p=h;q=j;
    }
  }
  function oval(x,y,z,w,d,c){
    for(let i=0;i<14;i++){
      const t=i*tau/14,s=(i+1)*tau/14;
      vertex([x,y,z],c);vertex([x+w*cos(t),y,z+d*sin(t)],c);vertex([x+w*cos(s),y,z+d*sin(s)],c);
    }
  }

  // Realistic procedural player helpers: smooth ellipsoid body parts with
  // directional shading (sun from upper-left), no external model needed.
  function ellipsoid(c,rx,ry,rz,col,seg=8,rings=5){
    for(let j=0;j<rings;j++){
      const p0=PI*j/rings,p1=PI*(j+1)/rings;
      for(let i=0;i<seg;i++){
        const t0=tau*i/seg,t1=tau*(i+1)/seg;
        const pt=(p,t)=>[c[0]+rx*sin(p)*cos(t),c[1]+ry*cos(p),c[2]+rz*sin(p)*sin(t)];
        const a=pt(p0,t0),b=pt(p0,t1),d=pt(p1,t1),e=pt(p1,t0);
        const nrm=q=>unit([(q[0]-c[0])/(rx*rx),(q[1]-c[1])/(ry*ry),(q[2]-c[2])/(rz*rz)]);
        const shadePt=q=>{const nn=nrm(q);return .62+.38*Math.max(0,-nn[0]*.45+nn[1]*.75+nn[2]*.35)};
        vertex(a,col,shadePt(a));vertex(b,col,shadePt(b));vertex(d,col,shadePt(d));
        vertex(d,col,shadePt(d));vertex(e,col,shadePt(e));vertex(a,col,shadePt(a));
      }
    }
  }
  function limbReal(a,b,r1,r2,col){tube(a,b,r1,col,r2,7);ellipsoid(b,r2,r2,r2,col,8,5)}
  const white='#f4f6ff',navy='#132342',gold='#ffd153';
  function build(sky){
    n=0;
    const night=sky==='night',lane=sky==='dusk';
    let seed=73;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    const polar=(a,r,h)=>[sin(a)*r,h,10.5-cos(a)*r];
    for(let i=0;i<96;i++){
      const a=i*tau/96,b=(i+1)*tau/96;
      const band=(r,h,R,H,c)=>quad(polar(a,r,h),polar(b,r,h),polar(b,R,H),polar(a,R,H),c);
      const horizon=night?'#526dba':lane?'#ffb569':'#caf2ff';
      const top=night?'#070d31':lane?'#662976':'#3676cc';
      const A=polar(a,106,-1),B=polar(b,106,-1),C=polar(b,106,37),D=polar(a,106,37);
      for(const p of [A,B,C,C,D,A])vertex(p,p[1]>0?top:horizon);
      band(65,.012,65.32,.012,white);
      band(68,0,68,1.3,i%4<2?'#124a75':'#b22453');
      band(68,1.3,68,1.4,gold);
      if(lane){
        const h=4+rand()*11;
        band(75,0,75,h,['#704354','#453459','#663845'][i%3]);
        for(let j=2;j<h-1;j+=2.5)band(74.9,j,74.9,j+.52,rand()<.5?'#ffb561':navy);
      }else{
        const H=night?12:5;
        band(70,0,84,H,navy);
        band(84,H,84,H+1,'#243862');
        band(84,H+1,76,H+1.8,'#425982');
        band(76,H+1.8,76,H+2,white);
        for(let j=0;j<9;j++){
          const r=70+j*1.5,h=j*H/9;
          for(let k=0;k<6;k++){
            const t=a+(b-a)*k/6,s=t+.006;
            quad(polar(t,r,h+.2),polar(s,r,h+.2),polar(s,r,h+.68),polar(t,r,h+.68),
              [white,'#ee4966','#68baff',gold,'#4454af'][Math.floor(rand()*5)],.45+rand()*.55);
          }
        }
      }
    }
    if(night)for(let i=0;i<8;i++){
      const a=(i+.5)*tau/8;
      tube(polar(a,78,0),polar(a,78,20),.5,'#768cb0');
      for(let j=0;j<4;j++)for(let k=-4;k<=4;k++){
        const t=a+k*.013;
        quad(polar(t,77,18+j),polar(t+.011,77,18+j),polar(t+.011,77,18.83+j),polar(t,77,18.83+j),white);
      }
    }
    for(let i=-10;i<=10;i++)rect(i*8,0,10,4,85,i%2?'#358653':'#3b9359');
    rect(0,.007,10.31,1.62,11.8,'#cda46d');
    for(let i=0;i<950;i++)rect(rand()*3.2-1.6,.009,rand()*23-1.2,.008+rand()*.025,.014+rand()*.07,i%2?'#dfb982':'#bc945e');
    for(const z of [0,20.62]){
      const dz=z?-1:1;
      rect(0,.012,z,1.32,.024,white);
      rect(0,.012,z+dz*1.22,1.59,.028,white);
      for(const x of [-1.32,1.32])rect(x,.012,z,.022,1.24,white);
    }
    fixedCount=n/6;
    gl.bindBuffer(gl.ARRAY_BUFFER,fixed);
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,n),gl.STATIC_DRAW);
    lastSky=sky;
  }
  function draw(buffer,count){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    attrs.forEach((loc,i)=>{gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,i*12)});
    gl.drawArrays(gl.TRIANGLES,0,count);
  }
  function player(x,z,kit,role,step=0,action=0,side=1,catching=false){
    const bat=role==='bat',pads=bat||role==='runner'||role==='keeper';
    const bowl=role==='bowl',stride=sin(step),lean=bowl?.13:bat?.07:0;
    const crouch=role==='keeper'?.34:bat?.12:role==='field'?.06:0;
    const dy=Math.abs(stride)*.07-crouch;
    const at=(u,y,v)=>[x+u,y+dy,z+v];
    const skin=kit.skin||'#b2744f',shirt=kit.shirt,trim=kit.trim||white;
    const darkHair='#191008',shoe=white;
    // layered contact shadow
    oval(x,.012,z,.46,.30,'#223f31');oval(x,.014,z,.34,.21,'#1b3327');
    // ---- legs: thigh, shin, knee, shoe with toe/heel ----
    for(const i of [-1,1]){
      const lift=Math.max(0,i*stride);
      const foot=[x+i*(bat?.23:.145),.075+lift*.24,z+i*stride*.4-(bat?.03:0)];
      const knee=[foot[0]+i*.012,.54+dy*.45,foot[2]-.14];
      const hip=at(i*.098,.94,0);
      limbReal(hip,knee,.108,.082,kit.pants);                 // thigh (trousers)
      ellipsoid(knee,.082,.085,.082,kit.pants,8,5);           // knee
      if(pads){
        // batting pad: rounded front shell + knee roll + straps
        const shinTop=add(knee,[0,.10,.055]),shinBot=add(foot,[0,.10,.055]);
        tube(shinTop,shinBot,.096,white,.082,9);
        ellipsoid(add(knee,[0,.07,.06]),.105,.075,.075,white,9,6); // knee roll
        for(const t of [.28,.55,.82]){const q=mix(shinTop,shinBot,t);tube(add(q,[-.085,0,-.01]),add(q,[.085,0,-.01]),.018,'#c8ccd4',.018,5)}
        tube(knee,foot,.07,kit.pants,.058);                   // behind pad
      }else{
        limbReal(knee,foot,.078,.056,kit.pants);              // shin
        tube(add(foot,[0,.10,0]),add(foot,[0,.035,0]),.058,trim,.052,8); // sock
      }
      // shoe: sole, upper, toe cap, heel
      tube(add(foot,[0,-.035,.075]),add(foot,[0,-.035,-.185]),.062,'#2b2f36',.052,7);
      ellipsoid(add(foot,[0,.005,-.045]),.062,.052,.135,shoe,9,6);
      ellipsoid(add(foot,[0,-.012,-.165]),.055,.04,.06,trim,8,5);
    }
    // ---- hips / pelvis in trousers ----
    ellipsoid(at(0,.96,0),.185,.145,.125,kit.pants,11,7);
    tube(at(0,1.02,0),at(0,1.10,lean*.3),.165,kit.pants,.155,10); // waistband
    // ---- torso: tapered jersey, chest, shoulders, side panels, collar ----
    tube(at(0,1.06,lean*.3),at(0,1.34,lean*.75),.165,shirt,.205,12);
    ellipsoid(at(0,1.36,lean*.8),.215,.17,.135,shirt,12,8);   // chest
    ellipsoid(at(0,1.47,lean),.235,.095,.125,shirt,12,7);     // shoulders
    tube(at(0,1.22,lean*.55),at(0,1.27,lean*.6),.20,trim,.21,12); // chest stripe
    for(const i of [-1,1])ellipsoid(at(i*.20,1.46,lean),.085,.085,.085,shirt,9,6); // deltoids/sleeve caps
    tube(at(0,1.50,lean),at(0,1.555,lean),.085,trim,.075,10); // collar
    // ---- neck + head: skull, jaw, ears, nose, eyes/brows, hair/beard ----
    tube(at(0,1.50,lean),at(0,1.62,lean),.058,skin,.052,9);
    const head=at(0,1.70,lean),faceZ=bowl?1:-1; // bowler seen from behind-ish, batter faces bowler (-z)
    ellipsoid(head,.105,.128,.112,skin,12,9);                 // skull
    ellipsoid(add(head,[0,-.085,faceZ*.028]),.078,.07,.082,skin,10,7); // jaw/cheeks
    for(const i of [-1,1])ellipsoid(add(head,[i*.104,-.01,0]),.022,.036,.03,skin,7,5); // ears
    if(!bowl){
      ellipsoid(add(head,[0,-.025,faceZ*.108]),.026,.04,.032,skin,8,6); // nose
      for(const i of [-1,1]){
        ellipsoid(add(head,[i*.042,.018,faceZ*.102]),.016,.011,.012,'#17110d',7,5); // eyes
        tube(add(head,[i*.062,.045,faceZ*.098]),add(head,[i*.024,.052,faceZ*.104]),.008,darkHair,.008,5); // brows
      }
      tube(add(head,[-.03,-.095,faceZ*.082]),add(head,[.03,-.095,faceZ*.082]),.009,'#7a4636',.009,5); // mouth
      ellipsoid(add(head,[0,-.115,faceZ*.045]),.062,.045,.055,darkHair,9,6); // short beard
    }
    const helmet=pads,cap=role==='field';
    if(helmet){
      // helmet shell, peak, ear guards, steel grille
      ellipsoid(add(head,[0,.035,-faceZ*.012]),.128,.125,.135,kit.helmet||navy,12,8);
      ellipsoid(add(head,[0,-.015,faceZ*.125]),.115,.022,.07,kit.helmet||navy,10,5); // peak
      for(const i of [-1,1])ellipsoid(add(head,[i*.118,-.045,0]),.03,.065,.075,kit.helmet||navy,8,6);
      for(const yy of [-.035,-.075,-.115])tube(add(head,[-.088,yy,faceZ*.128]),add(head,[.088,yy,faceZ*.128]),.006,'#d7dce6',.006,5);
      for(const xx of [-.055,0,.055])tube(add(head,[xx,-.01,faceZ*.128]),add(head,[xx,-.14,faceZ*.115]),.006,'#d7dce6',.006,5);
      tube(add(head,[0,.145,-faceZ*.01]),add(head,[0,.16,-faceZ*.01]),.035,trim,.03,8); // top vent/badge
    }else if(cap){
      ellipsoid(add(head,[0,.055,-.01]),.117,.085,.12,trim===white?shirt:trim,11,7);
      ellipsoid(add(head,[0,.018,-.135]),.105,.018,.075,trim===white?shirt:trim,10,5); // brim toward batter
      ellipsoid(add(head,[0,.135,-.01]),.03,.02,.03,shirt,7,5);
      ellipsoid(add(head,[0,-.01,.085]),.095,.09,.045,darkHair,9,6); // hair back
    }else{
      // hair: top + back + sides, swept
      ellipsoid(add(head,[0,.062,.018]),.112,.082,.115,darkHair,11,7);
      ellipsoid(add(head,[0,-.005,.082]),.10,.10,.05,darkHair,10,7);
      for(const i of [-1,1])ellipsoid(add(head,[i*.098,.035,.01]),.035,.07,.085,darkHair,8,6);
    }
    // ---- arms: upper arm in sleeve, forearm skin, hands/gloves ----
    const swing=action*2.65;
    const grip=at(.26+side*.18*sin(swing),.98+.26*(1-cos(swing)),-.19);
    for(const i of [-1,1]){
      const shoulder=at(i*.225,1.45,lean);
      let hand=at(i*.315,.84,-i*stride*.43);
      if(bat)hand=add(grip,[0,i*.045,0]);
      if(role==='keeper')hand=at(i*.13,.72,-.30);
      if(catching)hand=at(i*.09,1.22,.22);
      if(bowl&&action>0){
        const t=i===1?action:Math.max(0,action-1.4);
        hand=at(i*.24,1.45-.74*cos(t),lean-.74*sin(t));
      }
      const elbow=add(mix(shoulder,hand,.48),[i*.085,bat?-.09:-.02,bat?.13:.03]);
      limbReal(shoulder,elbow,.082,.064,shirt);               // sleeved upper arm
      tube(mix(shoulder,elbow,.72),elbow,.07,trim,.064,8);    // sleeve cuff
      limbReal(elbow,hand,.058,.042,skin);                    // forearm
      if(pads){
        // batting/keeping glove: padded back, thumb, finger rolls
        ellipsoid(hand,.062,.075,.062,white,9,7);
        ellipsoid(add(hand,[-i*.045,-.03,-.02]),.032,.05,.04,white,8,6);
        for(let f=0;f<3;f++)tube(add(hand,[-.03+f*.03,-.055,-.035]),add(hand,[-.03+f*.03,-.105,-.045]),.016,white,.014,6);
        tube(add(hand,[0,.075,0]),add(hand,[0,.105,0]),.05,trim,.046,8); // wrist strap
      }else{
        ellipsoid(hand,.045,.058,.045,skin,8,6);              // hand
        for(let f=0;f<3;f++)tube(add(hand,[-.024+f*.024,-.045,0]),add(hand,[-.024+f*.024,-.085,0]),.011,skin,.009,5);
      }
    }
    // ---- bat: grip, shoulders, flat blade with edge/spine/sticker/toe ----
    if(bat||role==='runner'){
      const a=bat?grip:at(.34,.92,0);
      const dir=unit([.14+side*.65*sin(swing),-cos(swing),.34-1.1*sin(swing)]);
      const point=t=>add(a,mul(dir,t));
      tube(point(-.13),point(.30),.027,'#23262c',.03,8);      // rubber grip
      for(let t=-.08;t<.26;t+=.085)tube(point(t),point(t+.025),.032,trim,.032,8); // grip rings
      tube(point(.26),point(.38),.045,'#e8cf9e',.062,7);      // shoulders
      tube(point(.34),point(.94),.068,'#f0d9a4',.058,5);      // blade (flat-ish)
      tube(point(.40),point(.88),.072,shirt,.062,5);          // sticker band area
      tube(point(.52),point(.66),.076,trim,.072,5);
      tube(point(.88),point(.97),.06,'#d9bd82',.045,5);       // toe
    }
  }
  return function render(ctx,S,now,kit,ballPos,reduce,RUNMS){
    if(gl.isContextLost())throw Error('WebGL context lost');
    const sky=S.L.sky;
    if(lastSky!==sky)build(sky);
    n=0;
    const st=S.state,b=S.ball,s=S.shot;
    const field=['field','fieldhold','rundecide','running','result_f'].includes(st)&&s;
    const menu=st==='menu',running=st==='running';
    let eye=[1.12,2.83,26.5],focus=[0,.23,14],ball=null;
    let u=0,landing,runner=0;
    if(menu){
      const a=reduce?.34:.38*sin(now*.00018);
      eye=[sin(a)*14,3.6,10+cos(a)*18];focus=[0,1,10];
    }
    if(field){
      u=st==='field'?sat((now-S.phaseT)/S.fdur):1;
      const phi=s.phi*PI/180,dx=sin(phi),dz=-cos(phi);
      const air=s.kind==='air',d0=Math.min(s.endD*.4,28*(reduce?.12:.30)),d=d0+(s.endD-d0)*(air?u:1-(1-u)**2);
      const t=sat(d/Math.max(.01,s.out?s.endD:s.dist));
      const h=air?4*t*(1-t)*Math.min(23,s.dist*.33)+(s.out?1.2*t:0):.32*Math.abs(sin(14*u))*(1-u);
      landing=[dx*s.endD,s.out?1.2:.1,20.5+dz*s.endD];
      ball=[dx*d,.1+h,20.5+dz*d];
      const follow=reduce?s.endD*.5:d;
      focus=[dx*follow,reduce?4:h*.8,20.5+dz*follow];
      eye=add(focus,[-dx*14+dz*10,7+h*.14,-dz*14-dx*10]);
      if(reduce){eye=add(focus,[dz*(s.endD+12),16,-dx*(s.endD+12)])}
      if(running){
        const t=(now-S.runT)/RUNMS;
        const k=Math.min(S.runK-1,Math.floor(t)),p=Math.min(S.runOut&&k===S.runK-1?.82:1,t-k);
        runner=k%2?1-p:p;
        eye=[26,10,10.31];focus=[0,0,10.31];
        if(S.runOut)ball=mix(landing,[0,.55,(S.runWho==='non')===(S.runK%2===1)?20.62:0],sat((t-S.runK+1.4)/.6));
      }
    }else if(st==='ball'||(b&&!b.hit&&st==='result')){
      const z=b.v*(now-b.tStart)/1000;
      if(z<22.5){const p=ballPos(b,z);ball=[p.x,p.y+.075,z]}
    }else if(st==='hit'){
      const t=Math.min((now-S.phaseT)/1000,s.endD*.4/28),a=s.phi*PI/180;
      ball=[S.hitPos.x+28*t*sin(a),Math.max(.1,S.hitPos.y+(s.kind==='air'?14:2)*t-4.9*t*t),19.1-28*t*cos(a)];
    }
    const forward=unit(sub(focus,eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
    [eye,right,up,forward].forEach((v,i)=>gl.uniform3fv(uniforms[i],v));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(.045,.07,.19,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    draw(fixed,fixedCount);
    for(const z of [0,20.62]){
      const hit=z&&S.stumpsHit?sat((now-S.stumpsHit)/300):0;
      for(const i of [-1,0,1])tube([i*.105,.02,z],[i*.105+hit*i*.21,.73-hit*.57,z+hit*.67],.023,gold);
      if(!hit)tube([-.128,.75,z],[.128,.75,z],.022,white);
    }
    const opp=S.oppK||S.opp;
    for(const f of S.fielders){
      const chase=field&&s.fielder===f;
      const pt=chase?mix([f.x,0,10.5-f.y],landing,sat(u*1.1)):[f.x,0,10.5-f.y];
      if(!field&&f.k==='keeper')continue;
      player(pt[0],pt[2],kit(opp,f,'cap'),f.k==='keeper'?'keeper':'field',chase&&u<.91?u*20:0,0,1,chase&&s.out&&u>.8);
    }
    const run=st==='runup'?sat((now-S.phaseT)/S.ru):b?1:0;
    const follow=b?sat((now-b.tStart)/630):0;
    player(-.48-follow, -5.8+5.75*run+follow*2,kit(opp,S.bw,'none'),'bowl',run*19+follow*9,PI*sat((run-.68)/.32)+PI*follow);
    player(1.79,1.22+18.18*runner,kit(S.you,S.bat[S.non],'helmet'),'runner',running?runner*19:0);
    const swing=S.swing?sat((now-S.swing.t)/320):0;
    player(running?-1.79:-.44,19.4-18.18*runner,kit(S.you,S.bat[S.str],'helmet'),running?'runner':'bat',running?runner*19:0,swing,S.swing?.dir==='leg'?-1:1);
    if(ball)oval(ball[0],.018,ball[2],.113,.092,'#4e4937');
    gl.bindBuffer(gl.ARRAY_BUFFER,live);
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,n),gl.DYNAMIC_DRAW);draw(live,n/6);
    function project(p){
      const v=sub(p,eye),d=dot(v,forward);
      return [480+840*dot(v,right)/d,270-840*dot(v,up)/d,d];
    }
    ctx.clearRect(0,0,960,540);
    ctx.save();
    if(!field&&!menu){
      const [x,y]=project([0,0,19.1]);
      if(!S.swing){
        const [nx,ny]=project([-.44,1.06,19.6]);
        ctx.fillStyle=white;ctx.textAlign='center';ctx.font='bold 21px sans-serif';
        ctx.fillText(S.bat[S.str].num||'',nx,ny,39);
      }
      const ready=st==='ball'&&b.tHit-(now-b.tStart)<185;
      ctx.beginPath();ctx.ellipse(x,y,72,26,0,0,tau);
      ctx.strokeStyle=ready?'#66ffbf':gold;ctx.lineWidth=4;ctx.stroke();
      ctx.fillStyle=ready?'#66ffbf44':'#ffd15322';ctx.fill();
      if(st==='ball'){
        const p=sat((now-b.tStart)/b.tHit);
        ctx.fillStyle='#071833bd';ctx.fillRect(370,505,290,10);
        ctx.fillStyle=ready?'#66ffbf':gold;ctx.fillRect(370,505,290*p,10);
        ctx.fillStyle=white;ctx.fillRect(655,501,5,18);
      }
    }
    if(ball){
      const [x,y,d]=project(ball);
      if(d>.1){
        const r=Math.max(6,65/d);
        ctx.shadowBlur=14;ctx.shadowColor=white;ctx.fillStyle=sky==='night'?white:'#e21a48';
        ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();ctx.strokeStyle='#241633';ctx.lineWidth=1.4;ctx.stroke();
        ctx.beginPath();ctx.arc(x-r*.42,y,r*.92,-1.2,1.2);ctx.strokeStyle=sky==='night'?'#db244a':white;ctx.stroke();
      }
    }
    ctx.restore();
  }
}
