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
    const bowl=role==='bowl',stride=sin(step),lean=bowl?.11:0;
    const crouch=role==='keeper'?.28:bat?.1:0;
    const dy=Math.abs(stride)*.065-crouch;
    const at=(u,y,v)=>[x+u,y+dy,z+v];
    const skin=kit.skin||'#b2744f',shirt=kit.shirt;
    oval(x,.015,z,.38,.25,'#294739');
    for(const i of [-1,1]){
      const foot=[x+i*(bat?.215:.134),.095+Math.max(0,i*stride)*.25,z+i*stride*.38];
      const knee=[foot[0],.52+dy*.5,foot[2]-.13];
      tube(at(i*.094,.91,0),knee,.11,kit.pants,.087);
      tube(knee,foot,.088,kit.pants,.068);
      if(pads)tube(add(foot,[0,.06,.04]),add(knee,[0,.045,.045]),.08,white,.10);
      tube(foot,add(foot,[i*.042,0,-.18]),.086,white,.067);
    }
    tube(at(0,.86,0),at(0,1.03,0),.18,kit.pants,.16);
    tube(at(0,.99,0),at(0,1.45,lean),.177,shirt,.246,10);
    tube(at(0,1.29,lean*.7),at(0,1.335,lean*.8),.23,kit.trim,.236,10);
    tube(at(0,1.44,lean),at(0,1.61,lean),.094,skin);
    if(bat||role==='runner'){
      tube(at(0,1.595,lean),at(0,1.76,lean),.14,navy,.149,10);
      tube(at(0,1.695,lean),at(0,1.725,lean),.15,kit.trim,.15,10);
    }
    tube(at(0,1.55,lean),at(0,1.76,lean),.113,skin,.143,10);
    tube(at(0,1.72,lean),at(0,1.86,lean),.16,pads?navy:shirt,.105,10);
    tube(at(0,1.72,lean),at(0,1.75,lean+(bowl?.115:-.115)),.148,pads?navy:shirt);
    const swing=action*2.65;
    const grip=at(.26+side*.18*sin(swing),.98+.26*(1-cos(swing)),-.19);
    for(const i of [-1,1]){
      const shoulder=at(i*.219,1.41,lean);
      let hand=at(i*.31,.83,-i*stride*.43);
      if(bat)hand=add(grip,[0,i*.043,0]);
      if(catching)hand=at(i*.09,1.21,.22);
      if(bowl&&action>0){
        const t=i===1?action:Math.max(0,action-1.4);
        hand=at(i*.235,1.41-.73*cos(t),lean-.73*sin(t));
      }
      const elbow=add(mix(shoulder,hand,.5),[i*.076,bat?-.1:0,bat?.135:.032]);
      tube(shoulder,elbow,.094,shirt,.073);
      tube(elbow,hand,.066,skin,.046);
      tube(hand,add(hand,[0,.106,0]),pads?.079:.055,pads?white:skin);
    }
    if(bat||role==='runner'){
      const a=bat?grip:at(.34,.92,0);
      const dir=unit([.14+side*.65*sin(swing),-cos(swing),.34-1.1*sin(swing)]);
      const point=t=>add(a,mul(dir,t));
      tube(point(-.12),point(.29),.032,navy);
      tube(point(.22),point(.89),.055,'#ffdf9a',.083,5);
      tube(point(.34),point(.49),.075,'#d43f56',.076,5);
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
