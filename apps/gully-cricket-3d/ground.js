// Metres, y up. Real layout: 20.12m pitch, 3.05m wide, popping crease 1.22m,
// stumps 71cm, 30-yard (27.43m) circle, 65m boundary, sightscreens, tiers,
// floodlights, scoreboard, dugouts. Striker's wicket z=20.62, bowler's z=0.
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
    uniform float zoom;
    varying vec3 tint;
    void main(){
      vec3 p=pos-eye;
      float d=dot(p,forward);
      gl_Position=vec4(dot(p,right)*1.75*zoom,dot(p,up)*3.11111*zoom,d*1.001-.20,d);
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
  const zoomLoc=gl.getUniformLocation(program,'zoom');
  const attrs=['pos','rgb'].map(k=>gl.getAttribLocation(program,k));
  const fixed=gl.createBuffer(), live=gl.createBuffer();
  let data=new Float32Array(1800000), n=0, fixedCount=0, lastSky;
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
  function tube(a,b,r,col,r2=r,sides=6){sides=Math.min(sides,5);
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
  function ellipsoid(c,rx,ry,rz,col,seg=7,rings=4){seg=Math.min(seg,6);rings=Math.min(rings,3);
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
  function build(sky,venue='stadium',boundary=65,crowd='#ee4966'){
    n=0;
    const night=sky==='night',lane=sky==='dusk',club=sky==='day';
    const B=Math.max(52,Math.min(74,boundary||65)),O=B-65;
    let seed=73+[...String(venue)].reduce((a,c)=>a+c.charCodeAt(0)*17,0);
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    const CZ=10.31; // pitch centre; wickets z=0 and z=20.62 (20.12m + crease allowance in game coords)
    const polar=(a,r,h)=>[sin(a)*r,h,CZ-cos(a)*r];
    const SEG=96;
    const band=(a,b,r,h,R,H,c,l=1)=>quad(polar(a,r,h),polar(b,r,h),polar(b,R,H),polar(a,R,H),c,l);
    const panel=(a,r,y,w,h,c,l=1)=>{const m=polar(a,r,y),t=[cos(a),0,sin(a)];
      quad(add(m,add(mul(t,-w/2),[0,-h/2,0])),add(m,add(mul(t,w/2),[0,-h/2,0])),
           add(m,add(mul(t,w/2),[0,h/2,0])),add(m,add(mul(t,-w/2),[0,h/2,0])),c,l)};
    const box=(x,y,z,w,h,d,c,yaw=0)=>{
      const cs=cos(yaw),sn=sin(yaw),pt=(u,v,yy)=>[x+u*cs+v*sn,yy,z-u*sn+v*cs];
      const A=pt(-w/2,-d/2,y),B=pt(w/2,-d/2,y),C=pt(w/2,d/2,y),D=pt(-w/2,d/2,y);
      const A2=pt(-w/2,-d/2,y+h),B2=pt(w/2,-d/2,y+h),C2=pt(w/2,d/2,y+h),D2=pt(-w/2,d/2,y+h);
      quad(A,B,B2,A2,c);quad(B,C,C2,B2,c,.9);quad(C,D,D2,C2,c,.8);quad(D,A,A2,D2,c,.95);quad(A2,B2,C2,D2,c,1.08)};
    // sky gradient dome
    const skyCols=night?['#050a24','#0a173f','#17306e','#2a4a8f']:lane?['#3d2560','#7a3d6e','#d96a4e','#ffb569']:['#2f74d0','#5b9be0','#9fd0f5','#dff3ff'];
    for(let i=0;i<SEG;i++){const a=i*tau/SEG,b=(i+1)*tau/SEG;
      for(let j=0;j<4;j++)band(a,b,118,-2+j*13,118,11+j*13,skyCols[j]);
      if(night&&i%3===0)panel(a,117,34+rand()*12,.18,.18,white);
    }
    // outfield: concentric rings + radial mowing stripes, boundary r=65m
    const g1=night?'#2e7d3a':lane?'#5d7a2e':'#3f9e46',g2=night?'#276b32':lane?'#526c28':'#358a3c',g3=night?'#359047':lane?'#6a8a36':'#4cae52';
    for(let i=0;i<SEG;i++){const a=i*tau/SEG,b=(i+1)*tau/SEG;
      for(let j=0;j<7;j++){const r=j*B/7,R=(j+1)*B/7;
        band(a,b,r,.004+j*.0004,R,.004+j*.0004,(Math.floor(i/6)+j)%2?g1:g2);}
      band(a,b,B,0,B+3.2,0,night?'#1d4a28':'#2c6b34'); // run-off
    }
    // square of adjacent pitches + worn areas
    for(let i=-4;i<4;i++)rect(i*3.05+1.525,.006,CZ,1.52,12.4,i%2?'#7fae4e':'#86b455');
    for(let i=0;i<260;i++)rect(rand()*24-12,.007,CZ+rand()*24-12,.12+rand()*.5,.05+rand()*.22,i%2?'#a9b96a':'#6f9a48');
    // 30-yard circle: 27.43m semicircles round each wicket + straight joins
    const circleDash=(cx,cz,a0,a1)=>{for(let i=0;i<44;i++){if(i%2)continue;const a=a0+(a1-a0)*i/44,b=a0+(a1-a0)*(i+1)/44;
      quad([cx+27.43*sin(a),.011,cz-27.43*cos(a)],[cx+27.43*sin(b),.011,cz-27.43*cos(b)],
           [cx+27.65*sin(b),.011,cz-27.65*cos(b)],[cx+27.65*sin(a),.011,cz-27.65*cos(a)],white,.92)}};
    circleDash(0,0,-PI/2,PI/2);circleDash(0,20.62,PI/2,3*PI/2);
    for(const x of [-27.54,27.54])for(let z=0;z<20.62;z+=2.4)rect(x,.011,z+0.6,.11,.6,white);
    // pitch: 20.12m x 3.05m, creases to Law 6/7
    rect(0,.009,CZ,1.525,10.6,night?'#c9a86e':'#d9bc82');
    rect(0,.010,CZ,1.35,10.06,night?'#d8ba82':'#e6cb96');
    for(let i=0;i<700;i++)rect(rand()*2.9-1.45,.011,CZ+rand()*20.4-10.2,.008+rand()*.025,.014+rand()*.07,i%2?'#e8d0a0':'#bfa06e');
    for(const z of [0,20.62]){
      const dz=z?-1:1;
      rect(0,.013,z,1.32,.025,white);                    // bowling crease 2.64m
      rect(0,.013,z+dz*1.22,1.83,.03,white);             // popping crease 1.22m in front
      for(const x of [-1.32,1.32])rect(x,.013,z+dz*.61,.025,1.83,white); // return creases
      oval(0,.012,z-dz*1.9,.8,.55,'#b99a68');            // bowler footmarks
    }
    // boundary rope + cushion advertising boards
    const adCols=['#124a75','#b22453','#0e7a5f','#e07b24','#4454af','#7a2d8f'];
    for(let i=0;i<SEG;i++){const a=i*tau/SEG,b=(i+1)*tau/SEG;
      band(a,b,B-.18,.05,B+.18,.05,white);band(a,b,B,.02,B,.09,i%2?white:'#d33');
      band(a,b,B+2.6,0,67.6,1.05,adCols[Math.floor(i/4)%6]);
      band(a,b,B+2.6,1.05,67.6,1.14,gold);
      if(i%4===1)panel(a,B+2.55,.55,2.6,.16,white,.95);
      if(i%4===2)panel(a,B+2.55,.32,1.7,.11,white,.8);
    }
    // sightscreens beyond both boundaries, aligned with pitch
    for(const [z,c] of [[CZ-(B+2.8),night?'#101828':white],[CZ+(B+2.8),night?'#101828':white]]){
      box(0,0,z,15,5.2,.5,c);box(0,5.2,z,15.4,.35,.7,'#243862');
      for(const x of [-6,-3,0,3,6])box(x,0,z+(z<CZ?.32:-.32),.18,5.2,.1,'#8a94a6');
    }
    // stadium bowl: lower tier, walkway, upper tier, back wall, roof
    const tall={stadium:1,desert:1.15,himalaya:.75,lakeside:.55,coastal:.85,highland:.6}[venue]||1;const lowH=(lane?3.2:club?5.5:7.5)*tall,upH=(lane?0:club?4.5:8)*tall;
    const seatCols=[crowd,white,'#ee4966','#68baff',gold,'#7ee2a8','#f2a65a','#b8c4ff'];
    for(let i=0;i<SEG;i++){const a=i*tau/SEG,b=(i+1)*tau/SEG,aisle=i%12===0;
      if(lane){
        const h=4+rand()*11;
        band(a,b,76+O,0,76+O,h,['#704354','#453459','#663845'][i%3]);
        for(let j=2;j<h-1;j+=2.5)band(a,b,75.9+O,j,75.9+O,j+.52,rand()<.5?'#ffb561':navy);
        band(a,b,69.5+O,0,75+O,2.6,'#3d4a6b');
      }else{
        band(a,b,69.5+O,0,79.5+O,lowH,'#1c2c52');
        band(a,b,79.5+O,lowH,80.8+O,lowH+.7,'#31497c');           // walkway
        if(upH)band(a,b,80.8+O,lowH+.7,90+O,lowH+upH,'#16264a');
        band(a,b,90+O,lowH+upH,90+O,lowH+upH+2.2,'#243862');      // back wall
        if(night||club)band(a,b,82+O,lowH+upH+3.4,93+O,lowH+upH+4.6,'#2e4470'); // roof ring
        if(i%8===0)band(a,a+.004,82+O,lowH+upH,82+O,lowH+upH+3.4,'#768cb0');    // roof pillars
        band(a,b,69.5+O,0,69.5+O,1.1,'#0f1c3a');                  // front wall
        if(!aisle){
          const rows=club?11:15;
          for(let j=0;j<rows;j++){
            const upper=j>=8,t=upper?(j-8)/Math.max(1,rows-8):j/8;
            const r=(upper?81.5+t*7.5:70.5+t*8)+O,h=upper?lowH+1.1+t*(upH-1.2):.7+t*(lowH-.9);
            for(let k=0;k<3;k++){const t0=a+(b-a)*(k+rand()*.5)/3;
              panel(t0,r,h,.34,.42,seatCols[Math.floor(rand()*seatCols.length)],.5+rand()*.55);}
          }
        }else band(a,b,69.5+O,0,90+O,lowH+upH,'#3a4f7d',.7);     // stair aisle
      }
    }
    // scoreboard, pavilion, dugouts
    panel(2.35,88.5+O,13,17,8,'#0a1226');panel(2.35,88.4+O,15.6,15,.9,gold);
    for(let j=0;j<4;j++)for(let k=0;k<7;k++)panel(2.35+(k-3)*.021,88.4+O,13.6-j*1.15,1.25,.55,j===0?white:seatCols[(j+k)%7],.95);
    panel(-2.25,87+O,8,20,11,'#e8e2d2');panel(-2.25,86.8+O,10.5,17,2.2,'#7fb6d9');
    panel(-2.25,86.8+O,13.8,21,1,'#8a3b3b');
    for(const a of [1.28,-1.28]){
      panel(a,69.2+O,1.5,11,3,'#10203f');panel(a,68.6+O,3.15,11.6,.35,white);
      for(let k=-2;k<=2;k++)panel(a+k*.026,68.9+O,.85,1.1,1.1,seatCols[k+2],.9);
    }
    // floodlight pylons (lit at night/dusk)
    for(let i=0;i<4;i++){
      const a=(i+.5)*tau/4+ .35,base=polar(a,94+O,0),top=polar(a,94+O,night?34:29);
      tube(base,top,.55,'#768cb0',.38,7);
      tube(polar(a-.05,94+O,0),polar(a,94+O,12),.2,'#5a6d8f',.16,6);
      tube(polar(a+.05,94+O,0),polar(a,94+O,12),.2,'#5a6d8f',.16,6);
      panel(a,93.2+O,(night?34:29)+1.6,7.5,3.4,'#1a2745');
      for(let j=0;j<3;j++)for(let k=-3;k<=3;k++)
        panel(a+k*.0135,92.9+O,(night?34:29)+.7+j*1.05,.78,.78,night||lane?white:'#9fb2c8',night?1.25:.8);
    }
    if(club)for(let i=0;i<26;i++){const a=rand()*tau,r=96+O+rand()*8,p=polar(a,r,0);
      tube(p,add(p,[0,4+rand()*2,0]),.32,'#5a4230',.24,6);
      ellipsoid(add(p,[0,6.5+rand()*2,0]),2.6+rand()*1.4,2.2+rand(),2.6+rand()*1.4,'#2e6b34',7,4);}
    fixedCount=n/6;
    gl.bindBuffer(gl.ARRAY_BUFFER,fixed);
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,n),gl.STATIC_DRAW);
    lastSky=sky+'|'+venue+'|'+B;
  }
  function draw(buffer,count){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    attrs.forEach((loc,i)=>{gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,i*12)});
    gl.drawArrays(gl.TRIANGLES,0,count);
  }
  function player(x,z,kit,role,step=0,action=0,side=1,catching=false,opt={}){
    const bat=role==='bat',pads=bat||role==='runner'||role==='keeper';
    const bowl=role==='bowl',shotStride=sin(step);
    const face=opt.face||0,cf=cos(face),sf=sin(face);
    const lean=(bowl?.13:bat?.07:0)+(opt.lean||0);
    const crouch=(role==='keeper'?.34:bat?.06:role==='field'?.10:0)+(opt.crouch||0)-(opt.rise||0);
    const dy=Math.abs(shotStride)*.075-crouch+(opt.bob||0);
    const at=(u,y,v)=>[x+u*cf+v*sf,y+dy,z-u*sf+v*cf];
    const skin=kit.skin||'#b2744f',shirt=kit.shirt,trim=kit.trim||white;
    // Real batting model (RH): chest to cover (+u), front shoulder to bowler (-v),
    // feet ~0.48m apart either side of crease, head level, bat toe behind back foot.
    const shot=opt.shot||'drive',backShot=shot==='cut'||shot==='pull';
    const ph0=sat(action),down0=sat(ph0/.45),fol0=sat((ph0-.45)/.55);
    const footMove=Math.max(opt.prep||0,down0*down0*(3-2*down0));
    const lineShift=bat?Math.max(-.20,Math.min(.26,((opt.lineX||0)+.10)*.30))*footMove:0;
    const shift=bat?[(backShot?.02:.07)*footMove+lineShift,(backShot?.17:-.27)*footMove]:[0,0];
    const local=(u,v)=>[u*cf+v*sf,-u*sf+v*cf];
    const darkHair='#191008',shoe=white;
    // layered contact shadow
    oval(x+.22,.012,z+.14,.52,.30,'#223f31');oval(x+.15,.014,z+.09,.36,.21,'#1b3327');
    // ---- legs: thigh, shin, knee, shoe with toe/heel ----
    for(const i of [-1,1]){
      const lift=Math.max(0,i*footMove);
      let foot=at(i*.145,.075+lift*.26-dy,i*footMove*.44);
      let knee=at(i*.145,.54,i*footMove*.44-.16);
      let hip=at(i*.098,.94,0);
      if(bat){
        const trig=opt.trigger||0;
        // stance -> trigger (front press / back-and-across) -> shot footMove
        let F=[.10,-.24-.05*trig],B=[-.08+.05*trig,.24+.04*trig],fLift=0,bLift=.02*trig;
        if(backShot){F=[F[0]-.08*footMove,F[1]+.14*footMove];B=[B[0]+.18*footMove,B[1]+.18*footMove];fLift=.05*footMove}
        else{const tgt=shot==='defend'?[.12,-.58]:shot==='flick'?[.02,-.55]:[.16,-.68];
          F=[F[0]+(tgt[0]-F[0])*footMove,F[1]+(tgt[1]-F[1])*footMove];B=[B[0],B[1]+.06*footMove];bLift=.09*footMove}
        if(opt.leave){F=[F[0],F[1]-.08*opt.leave];fLift=Math.max(fLift,.10*opt.leave)}
        const P0=i>0?F:B,P=[P0[0]+lineShift,P0[1]];
        foot=at(P[0],.075+(i>0?fLift:bLift)-dy,P[1]);
        knee=i>0?at(P[0]+.10,.50,P[1]-.07):at(P[0]+.10,.52,P[1]+.01);
        hip=at(shift[0],.94,shift[1]-(i>0?.11:-.11));
      }else if(role==='keeper'){ // wide crouch, knees out, weight forward
        foot=at(i*.30,.075-dy,-.05);knee=at(i*.35,.46,-.22);hip=at(i*.12,.88,0);
      }else if(opt.ready){ // fielder ready: wide base, low hips
        foot=at(i*.28,.075-dy,-.02);knee=at(i*.30,.50,-.18);hip=at(i*.11,.90,0);
      }else if(bowl&&(opt.bowlPhase||0)>.55){ // delivery footMove: braced front leg, trailing back leg
        foot=i>0?at(.10,.075-dy,-.58):at(-.12,.16-dy,.52);
        knee=i>0?at(.10,.52,-.34):at(-.11,.58,.28);
        hip=i>0?at(.07,.94,-.08):at(-.08,.94,.08);
      }
      limbReal(hip,knee,.108,.082,kit.pants);                 // thigh (trousers)
      ellipsoid(knee,.082,.085,.082,kit.pants,8,5);           // knee
      if(pads){
        // batting pad: rounded front shell + knee roll + straps
        const pf=local(bat?.05:0,bat?-.045:-.055),shinTop=add(knee,[pf[0],.10,pf[1]]),shinBot=add(foot,[pf[0],.10,pf[1]]);
        tube(shinTop,shinBot,.096,white,.082,9);
        ellipsoid(add(knee,[pf[0],.07,pf[1]]),.105,.075,.075,white,9,6); // knee roll
        for(const t of [.28,.55,.82]){const q=mix(shinTop,shinBot,t);tube(add(q,[-.085,0,-.01]),add(q,[.085,0,-.01]),.018,'#c8ccd4',.018,5)}
        tube(knee,foot,.07,kit.pants,.058);                   // behind pad
      }else{
        limbReal(knee,foot,.078,.056,kit.pants);              // shin
        tube(add(foot,[0,.10,0]),add(foot,[0,.035,0]),.058,trim,.052,8); // sock
      }
      // shoe toe direction: batter's toes point to cover/point, front toe angled to bowler
      const toeL=bat?(i>0?[.82,-.52]:shot==='pull'&&footMove>.4?[.68,-.72]:[.98,.10]):[0,-1];
      const toe=local(toeL[0],toeL[1]),tv=[toe[0],0,toe[1]];
      tube(add(foot,add(mul(tv,-.075),[0,-.035,0])),add(foot,add(mul(tv,.185),[0,-.035,0])),.062,'#2b2f36',.052,7);
      ellipsoid(add(foot,add(mul(tv,.045),[0,.005,0])),.062,.052,.135,shoe,9,6);
      ellipsoid(add(foot,add(mul(tv,.165),[0,-.012,0])),.055,.04,.06,trim,8,5);
    }
    // ---- hips / pelvis in trousers ----
    const rotC={drive:.62,defend:.45,flick:.75,cut:.35,pull:.95}[shot]||.4;
    const rotF={drive:.78,defend:.52,flick:.92,cut:.55,pull:1.08}[shot]||.6;
    const rot=bat?(ph0>0?(ph0<.45?-.05+(rotC+.05)*down0:rotC+(rotF-rotC)*fol0):.12-.17*(opt.backlift||0)):0;
    const shY=bat?1.50-(backShot?.04:.10)*footMove:1.45,shZ=shift[1]-(bat?.12*footMove:0);
    const shF=bat?at(shift[0]+.23*sin(rot),shY,shZ-.23*cos(rot)):at(.225,1.45,lean);
    const shB=bat?at(shift[0]-.23*sin(rot),shY,shZ+.23*cos(rot)):at(-.225,1.45,lean);
    const rotAbs=Math.abs(sin(rot));
    ellipsoid(at(shift[0],1.00,shift[1]),bat?.125+.055*rotAbs:.185,.145,bat?.185-.055*rotAbs:.125,kit.pants,11,7);
    tube(at(shift[0],1.06,shift[1]),at(shift[0],1.14,shift[1]+lean*.3),.155,kit.pants,.15,10);
    tube(at(shift[0],1.10,shift[1]+lean*.3),at(shift[0],1.38,shift[1]+lean*.75),.155,shirt,.19,12);
    ellipsoid(at(shift[0],1.40,shift[1]+lean*.8),bat?.14+.075*rotAbs:.215,.17,bat?.24-.085*rotAbs:.135,shirt,12,8);
    ellipsoid(at(shift[0],1.51,shift[1]+lean),bat?.125+.09*rotAbs:.235,.095,bat?.24-.09*rotAbs:.125,shirt,12,7);
    tube(at(shift[0],1.26,shift[1]+lean*.55),at(shift[0],1.31,shift[1]+lean*.6),.19,trim,.20,12);
    ellipsoid(shF,.085,.085,.085,shirt,9,6);ellipsoid(shB,.085,.085,.085,shirt,9,6);
    tube(at(shift[0],1.54,shift[1]+lean),at(shift[0],1.595,shift[1]+lean),.085,trim,.075,10);
    // ---- neck + head: skull, jaw, ears, nose, eyes/brows, hair/beard ----
    tube(at(shift[0],1.54,shift[1]+lean),at(shift[0],1.66,shift[1]+lean),.058,skin,.052,9);
    const head=at(shift[0]+(bat?.05:0),1.74-(bat?.05*footMove:0),shift[1]+lean-(bat?.12:0)),faceZ=bowl?1:-1; // eyes level, head over front knee on shotStride // bowler seen from behind-ish, batter faces bowler (-z)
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
    const helmet=pads,cap=role==='field'||role==='umpire';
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
    const back=opt.backlift||0;
    // Swing phases: stance -> backlift -> downswing (contact at 45%) -> follow-through
    const ph=sat(action),down=sat(ph/.45),fol=sat((ph-.45)/.55);
    const easeIn=t=>t*t;
    const GC={drive:[.17,.98,-.34],defend:[.15,.94,-.30],flick:[.10,1.00,-.32],cut:[.36,1.20,-.14],pull:[.02,1.22,-.26]}[shot];
    const GF={drive:[.18,1.42,-.18],defend:[.15,.88,-.34],flick:[-.12,1.38,-.12],cut:[.36,1.30,.10],pull:[-.24,1.34,-.02]}[shot];
    const DC={drive:[.34,-.62,-.70],defend:[.30,-.86,-.42],flick:[-.18,-.55,-.82],cut:[.92,-.08,-.38],pull:[-.88,.02,-.47]}[shot];
    const DF={drive:[.08,.78,-.62],defend:[.02,-.82,-.57],flick:[-.58,.72,-.38],cut:[.72,.28,.63],pull:[-.68,.48,.55]}[shot];
    const gripStance=at(.12,1.02,-.02-(opt.tap||0)),gripBack=at(.11,1.08,-.03);
    const dirContact=unit(DC),dirFollow=unit(DF);
    let gripContact=at(GC[0],GC[1],GC[2]);
    if(bat&&opt.contact){ // solve hands so the sweet spot meets this ball's line/height
      const sweet=.48,miss=opt.miss?1:0;
      const gx=Math.max(-.05,Math.min(.42,(opt.contact[0]-x)-dirContact[0]*sweet-miss*.16));
      const gy=Math.max(.72,Math.min(1.28,opt.contact[1]-dirContact[1]*sweet));
      const gz=Math.max(-.58,Math.min(-.10,(opt.contact[2]-z)-dirContact[2]*sweet-miss*.08));
      gripContact=at(gx,gy,gz);
    }
    const gripFollow=at(GF[0],GF[1],GF[2]);
    const smoother=t=>{t=sat(t);return t*t*t*(t*(t*6-15)+10)};
    const downAccel=Math.pow(down,2.35); // downswing accelerates into contact
    const folEase=1-Math.pow(1-fol,3);   // follow-through decelerates, no snap
    let grip=mix(gripStance,gripBack,smoother(back));
    if(ph>0)grip=ph<.45?mix(gripBack,gripContact,downAccel):mix(gripContact,gripFollow,folEase);
    const dirStance=unit([-.02,-.90,.42]),dirBack=unit([.14,.60,.79]); // toe behind back foot -> up toward slip
    let batDir=mix(dirStance,dirBack,smoother(back));
    if(ph>0)batDir=ph<.45?mix(dirBack,dirContact,downAccel):mix(dirContact,dirFollow,folEase);
    // Bat face angle by shot: face to bowler in stance, opens/closes through contact, wrists roll in follow-through
    const faceStance=[0,0,-1],faceBack=unit([.34,.18,.92]);
    const faceContact={drive:unit([.16,-.05,-.99]),defend:unit([.02,-.38,-.92]),flick:unit([-.58,-.02,-.81]),
      cut:unit([.94,.10,-.33]),pull:unit([-.94,.12,-.32])}[shot]||faceStance;
    const faceFollow={drive:unit([.42,.30,-.86]),defend:unit([.02,-.38,-.92]),flick:unit([-.88,.34,-.32]),
      cut:unit([.72,.42,.55]),pull:unit([-.70,.45,.56])}[shot]||faceContact;
    let batFace=mix(faceStance,faceBack,smoother(back));
    if(ph>0)batFace=ph<.45?mix(faceBack,faceContact,downAccel):mix(faceContact,faceFollow,folEase);
    batFace=unit(batFace);
    const wristCock=bat?(ph>0?(ph<.45?Math.sin(down*Math.PI)*.5:fol*.8):back*.55):0;
    if(bat&&opt.leave&&ph===0){ // bat raised clear, hands up, ball through to keeper
      grip=mix(grip,at(.12,1.28,-.05),smoother(opt.leave));
      batDir=mix(batDir,unit([.12,.82,.55]),smoother(opt.leave));
      batFace=unit(mix(batFace,unit([.25,.1,-.96]),smoother(opt.leave)));
    }
    batDir=unit(batDir);
    for(const i of [-1,1]){
      const shoulder=bat?(i>0?shF:shB):at(i*.225,1.45,lean+(bowl?i*.10:0));
      let hand=at(i*.315,.84+Math.abs(shotStride)*.05,-i*shotStride*.46);
      if(opt.ready&&!step)hand=at(i*.27,.58,-.26);            // fielder ready: hands on knees
      if(bat)hand=add(grip,mul(batDir,i>0?-.02:.14)); // TWO hands: top hand, then bottom hand 16cm down the handle
      if(role==='runner')hand=i===1?at(.34,.92,0):at(-.315,.84,-i*shotStride*.46);
      if(role==='keeper')hand=at(i*.09,.50+(opt.rise||0)*.55,-.38); // gloves together, low
      if(catching)hand=at(i*.10,1.24,-.34);
      if(opt.celebrate)hand=at(i*.34,1.95,-.05);
      if(opt.signal&&i===1)hand=at(.42,1.78,0);
      if(opt.throw!==undefined&&i===1){const t=opt.throw;
        hand=at(.30,.95+Math.sin(t*PI)*.85,.28-t*.75);}        // wind up, release forward
      if(bowl&&action>0){
        const t=i===1?action:Math.max(0,action-1.4);
        hand=at(i*.24,1.45-.74*cos(t),lean-.74*sin(t));
      }
      let elbow=add(mix(shoulder,hand,.48),[i*.085,-.02,.03]);
      if(bat){ // two-bone IK (upper .31m, forearm .31m): arms stay connected and human-length
        const toHand=sub(hand,shoulder),dist=Math.max(.18,Math.min(.60,Math.hypot(...toHand)));
        const axis=unit(toHand),along=(.31*.31-.31*.31+dist*dist)/(2*dist);
        const hgt=Math.sqrt(Math.max(0,.31*.31-along*along));
        const poleRaw=i>0?[.78,.30+.28*Math.sin(ph*Math.PI),-.28]:[.28,-.78+.45*fol,.48-.30*fol]; // elbows: front leads, bottom tucks then rolls
        const pole=unit(sub(poleRaw,mul(axis,dot(poleRaw,axis))));
        elbow=add(add(shoulder,mul(axis,along)),mul(pole,hgt));
      }
      limbReal(shoulder,elbow,.082,.064,shirt);               // sleeved upper arm
      tube(mix(shoulder,elbow,.72),elbow,.07,trim,.064,8);    // sleeve cuff
      limbReal(elbow,hand,.058,.042,skin);                    // forearm
      if(pads){
        // batting/keeping glove: padded back, thumb, fingers wrapping the handle
        const gu=unit(cross(batDir,[0,1,0])),gv=cross(batDir,gu);
        const gc=bat?add(add(hand,mul(gu,i>0?.020:-.020)),mul(batFace,wristCock*.018)):hand;
        ellipsoid(gc,.055,.070,.055,white,9,7);
        if(bat&&i<0)ellipsoid(add(gc,mul(gu,-.040)),.028,.052,.040,trim,8,6); // bottom glove trim stripe
        ellipsoid(add(gc,[-i*.040,-.028,-.018]),.030,.048,.038,white,8,6); // thumb
        for(let f=0;f<3;f++){
          const c=bat?add(hand,mul(batDir,-.038+f*.038)):add(hand,[-.03+f*.03,-.055,-.035]);
          if(bat)tube(add(add(c,mul(gu,.052)),mul(gv,.016)),add(add(c,mul(gu,-.052)),mul(gv,.016)),.015,white,.013,6);
          else tube(c,add(c,[0,-.05,-.01]),.016,white,.014,6);
        }
        const wrist=add(hand,mul(sub(elbow,hand),.18));
        tube(hand,wrist,.048,trim,.044,8); // wrist strap toward forearm
      }else{
        ellipsoid(hand,.045,.058,.045,skin,8,6);              // hand
        for(let f=0;f<3;f++)tube(add(hand,[-.024+f*.024,-.045,0]),add(hand,[-.024+f*.024,-.085,0]),.011,skin,.009,5);
      }
    }
    // ---- bat: grip, shoulders, flat blade with edge/spine/sticker/toe ----
    if(bat||role==='runner'){
      const a=bat?grip:at(.34,.92,0);
      const dir=bat?batDir:unit([.14,-.85,.34]);
      const point=t=>add(a,mul(dir,t));
      tube(point(-.12),point(.30),.026,'#23262c',.029,8);      // rubber grip, both hands on it
      for(let t=-.08;t<.27;t+=.07)tube(point(t),point(t+.022),.031,trim,.031,8); // grip rings
      tube(point(.24),point(.35),.045,'#e8cf9e',.062,7);      // shoulders
      // flat blade: width axis across the face, thickness along face normal
      const faceN=bat?batFace:unit([0,0,-1]);
      let widthAx=cross(dir,faceN);if(Math.hypot(...widthAx)<.05)widthAx=[1,0,0];widthAx=unit(widthAx);
      const thickAx=unit(cross(widthAx,dir));
      const corner=(t,w,th)=>add(add(point(t),mul(widthAx,w)),mul(thickAx,th));
      const bladeSeg=(t0,t1,w0,w1,col,l=1)=>{
        quad(corner(t0,-w0,.026),corner(t0,w0,.026),corner(t1,w1,.026),corner(t1,-w1,.026),col,l); // face
        quad(corner(t0,w0,-.026),corner(t0,-w0,-.026),corner(t1,-w1,-.026),corner(t1,w1,-.026),'#e2c88f',.82); // back/spine
        quad(corner(t0,w0,.026),corner(t0,w0,-.026),corner(t1,w1,-.026),corner(t1,w1,.026),'#c9a86e',.9); // edge
        quad(corner(t0,-w0,-.026),corner(t0,-w0,.026),corner(t1,-w1,.026),corner(t1,-w1,-.026),'#c9a86e',.9);
      };
      bladeSeg(.30,.42,.052,.056,'#f0d9a4');
      bladeSeg(.42,.62,.056,.056,shirt);                       // sticker on the face
      bladeSeg(.62,.68,.056,.054,trim);
      bladeSeg(.68,.86,.054,.040,'#ecd3a0',.96);               // toe (total bat ~0.96m)
    }
  }
  let camEye=null,camFocus=null,camZoom=1,camT=0,trail=[],ballPhase=0;
  const sampleBall=(b,sec)=>{if(!b||!b.samples)return null;const a=b.samples;
    if(sec<=a[0].t)return a[0];for(let i=1;i<a.length;i++)if(a[i].t>=sec){const u=a[i-1],v=a[i],f=(sec-u.t)/Math.max(1e-6,v.t-u.t);
      return{x:u.x+(v.x-u.x)*f,y:u.y+(v.y-u.y)*f,z:u.z+(v.z-u.z)*f,phase:(u.phase||0)+((v.phase||0)-(u.phase||0))*f}}return a[a.length-1]};
  const sampleShot=(s2,sec)=>{if(!s2||!s2.phys)return null;const a=s2.phys.samples;
    if(sec<=0)return a[0];for(let i=1;i<a.length;i++)if(a[i].t>=sec){const u=a[i-1],v=a[i],f=(sec-u.t)/Math.max(1e-6,v.t-u.t);
      return{d:u.d+(v.d-u.d)*f,lat:u.lat+(v.lat-u.lat)*f,h:u.h+(v.h-u.h)*f,phase:(u.phase||0)+((v.phase||0)-(u.phase||0))*f}}return a[a.length-1]};
  const easeIO=t=>t<.5?2*t*t:1-((-2*t+2)**2)/2;
  const easeOut=t=>1-(1-t)**3;
  return function render(ctx,S,now,kit,ballPos,reduce,RUNMS){
    if(gl.isContextLost())throw Error('WebGL context lost');
    const sky=S.L.sky,venueKey=sky+'|'+(S.L.venue||'stadium')+'|'+(S.L.boundary||65);
    if(lastSky!==venueKey)build(sky,S.L.venue,S.L.boundary,S.L.crowd);
    n=0;
    const st=S.state,b=S.ball,s=S.shot;
    const field=['field','fieldhold','rundecide','running','result_f'].includes(st)&&s;
    const menu=st==='menu',running=st==='running';
    const shotDir=S.swing?S.swing.dir:s?s.dir:null;
    const shortBall=b&&(b.length==='bouncer'||b.length==='short');
    const shotName=!shotDir?(shortBall?'pull':b&&b.length==='yorker'?'defend':'drive')
      :shotDir==='leg'?(shortBall?'pull':'flick')
      :shotDir==='off'?(shortBall||(b&&b.length==='back')?'cut':'drive')
      :(b&&b.length==='yorker'?'defend':'drive');
    // broadcast camera: high behind keeper, slight off-centre like TV
    let eye=[5.0,2.8,28.6],focus=[-.1,.85,17.8],zoom=1.28,ball=null; // off-side broadcast: side-on stance readable
    let u=0,landing,runner=0,runP=0,runDir=1;
    if(menu){
      const a=reduce?.3:.42*sin(now*.00016);
      eye=[sin(a)*34,11+3*sin(now*.00011),10.31+cos(a)*38];focus=[0,1.2,10.31];zoom=1;
    }
    if(field){
      u=st==='field'?sat((now-S.phaseT)/S.fdur):1;
      const phi=s.phi*PI/180,dx=sin(phi),dz=-cos(phi);
      const air=s.kind==='air';
      const sm=sampleShot(s,u*(s.phys?s.phys.duration:1));
      const d=sm?sm.d:s.endD*easeOut(u),lat=sm?sm.lat:0;
      const h=sm?Math.max(0,sm.h-.036):0; // real carry, bounce and roll from physics
      if(sm)ballPhase=sm.phase||0;
      landing=[dx*s.endD,s.out?1.15:.1,20.5+dz*s.endD];
      ball=[dx*d+cos(phi)*lat,.075+h,20.5+dz*d-sin(phi)*lat];
      zoom=.95;
      const follow=reduce?s.endD*.5:d;
      focus=[dx*follow,reduce?4:Math.max(.6,h*.75),20.5+dz*follow];
      eye=add(focus,[-dx*16+dz*11,8.5+h*.16,-dz*16-dx*11]);
      if(reduce)eye=add(focus,[dz*(s.endD+14),18,-dx*(s.endD+14)]);
      if(running){
        const t=(now-S.runT)/RUNMS;
        const k=Math.min(S.runK-1,Math.floor(t)),p=Math.min(S.runOut&&k===S.runK-1?.84:1,t-k);
        runP=p;runDir=k%2?-1:1;
        runner=k%2?1-easeIO(p):easeIO(p);
        eye=[27,11,10.31];focus=[0,.4,10.31];zoom=1;
        if(S.runOut)ball=mix(landing,[0,.55,(S.runWho==='non')===(S.runK%2===1)?20.62:0],easeOut(sat((t-S.runK+1.35)/.65)));
      }
    }else if(st==='ball'||(b&&!b.hit&&st==='result')){
      const elapsed=(now-b.tStart)/1000,p=sampleBall(b,elapsed);
      const z=p?p.z:b.v*elapsed;
      if(p)ballPhase=p.phase||0;
      if(S.padHit&&elapsed>(b.tStumps||0)/1000){const t=elapsed-(b.tStumps||0)/1000;
        ball=[b.xf+Math.sign(b.xf||1)*t*.7,Math.max(.075,(b.yStumps||.4)-2.2*t*t),20.35+t*.8]} // thuds into pad, drops
      else if(S.stumpsHit&&elapsed>(b.tStumps||0)/1000){const t=elapsed-(b.tStumps||0)/1000;
        ball=[b.xf+t*2.4,Math.max(.075,(b.yStumps||.3)+t*1.1-4.9*t*t),20.62+t*3.2]} // deflects off stumps
      else if(p&&z<25.45)ball=[p.x,p.y+.04,z];
      else{const glove=[Math.max(-1.15,Math.min(1.15,b.keeperX??b.xf)),Math.max(.45,Math.min(1.25,b.keeperY??.7)),25.45];
        ball=p?mix([p.x,p.y+.04,p.z],glove,sat((elapsed-(b.tKeeper||0)/1000)/.18)):glove} // into keeper's gloves, no snap
      const bp=sat(elapsed/Math.max(.01,b.tHit/1000)),ez=easeIO(bp);
      focus=[ball?ball[0]*.25:0,.72,15.5+ez*2.3];
      eye=[5.0-ez*.8,2.8-ez*.35,28.6-ez*1.1];zoom=1.28+ez*.30;focus=[-.15,.85,17.8+ez*.7];
    }else if(st==='hit'&&s){
      const ht=(now-S.phaseT)/1000,a=s.phi*PI/180;
      const contact=b?[Math.max(-.95,Math.min(.75,b.xf)),Math.max(.16,Math.min(1.60,(b.yHit||.5)+.075)),b.zHit||19.1]:[-.16,.52,18.69];
      if(ht<.30){ // slow-mo approach into bat face, contact at swing 45%
        const k=easeIO(sat(ht/.30));
        ball=mix([S.hitPos.x,S.hitPos.y+.075,S.hitPos.z||19.1],contact,k);
      }else{
        const t=ht-.30,sm=sampleShot(s,t*.62); // physics launch, readable time scale
        if(sm){ballPhase=sm.phase||0;
          ball=[contact[0]+sm.d*sin(a)+sm.lat*cos(a),Math.max(.075,sm.h),contact[2]-sm.d*cos(a)+sm.lat*sin(a)];
        }else ball=contact;
      }
      focus=[ball[0]*.5,.8+ball[1]*.35,17.6];eye=[4.2,2.5,27.8];zoom=1.55;
    }
    if(st==='runup'){const rp=sat((now-S.phaseT)/S.ru),ez=easeIO(rp);
      eye=[5.0-ez*.5,2.8-ez*.2,28.6-ez*.7];focus=[-.1,.85,17.8+ez*.4];zoom=1.28+ez*.12;}
    // Phase 1 camera toggles (broadcast default preserves prior framing)
    const cam=S.cameraMode||'broadcast';
    if(!menu&&cam!=='broadcast'){
      if(cam==='top'){eye=[0,74,10.31];focus=[0,0,10.31];zoom=.52}
      else if(!field&&cam==='batter'){eye=[3.1,2.35,27.2];focus=[-.2,.9,18.6];zoom=1.42}
      else if(!field&&cam==='bowler'){eye=[-1.4,2.55,-7.5];focus=[0,.75,19.2];zoom=1.18}
      else if(!field&&cam==='helmet'){eye=[-.62,1.74,21.55];focus=[.1,.72,9.5];zoom=1.30}
    }
    // smooth camera (lag like a real broadcast pan), snap on menu
    const dt=Math.min(80,Math.max(1,now-camT||16));camT=now;
    if(!camEye||menu||reduce){camEye=eye;camFocus=focus;camZoom=zoom}
    else{const k=1-Math.exp(-dt/170);camEye=mix(camEye,eye,k);camFocus=mix(camFocus,focus,k);camZoom+=(zoom-camZoom)*k}
    eye=camEye;focus=camFocus;zoom=camZoom;
    gl.uniform1f(zoomLoc,zoom);
    const forward=unit(sub(focus,eye));let right=cross(forward,[0,1,0]);right=Math.hypot(...right)<.01?[1,0,0]:unit(right);const up=cross(right,forward);
    [eye,right,up,forward].forEach((v,i)=>gl.uniform3fv(uniforms[i],v));
    gl.viewport(0,0,canvas.width,canvas.height);
    const clear={night:[.02,.04,.12],dusk:[.16,.08,.22],day:[.35,.62,.9]}[sky]||[.045,.07,.19];
    gl.clearColor(clear[0],clear[1],clear[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    draw(fixed,fixedCount);
    // wickets: 71cm stumps, 22.9cm wide, two bails
    for(const z of [0,20.62]){
      const hit=z&&S.stumpsHit?easeOut(sat((now-S.stumpsHit)/320)):0;
      for(const i of [-1,0,1])tube([i*.076,.01,z],[i*.076+hit*i*.24,.71-hit*.55,z+hit*.75],.018,gold,.016,6);
      if(!hit)for(const i of [-1,1])tube([i*.076-.045,.725,z],[i*.076+.045,.725,z],.014,white,.014,5);
    }
    const opp=S.oppK||S.opp;
    const idle=reduce?0:sin(now*.0022);
    // fielders: walk in, set ready, chase with anticipation + deceleration, throw in
    for(const f of S.fielders){
      const chase=field&&s.fielder===f;
      let pt=[f.x,0,10.31-f.y],step=0,opt={};
      const toBat=Math.atan2(0-pt[0],19.4-pt[2]);
      opt.face=toBat+PI; // local forward is -z
      if(st==='runup'||st==='ball'){ // walk in a couple of metres, then set
        const w=st==='runup'?sat((now-S.phaseT)/S.ru):1;
        pt=mix(pt,[pt[0]*.94,0,pt[2]+(19.4-pt[2])*.035],easeIO(w));
        step=w<.75?w*7:0;opt.ready=w>=.75;opt.crouch=opt.ready?.07:0;
        opt.bob=opt.ready?idle*.012:0;
      }
      if(field&&ball){
        opt.face=Math.atan2(ball[0]-pt[0],ball[2]-pt[2])+PI;
        if(chase){
          const cu=easeIO(sat(u*1.12));
          pt=mix(pt,landing,cu);
          step=u<.9?u*26:0;opt.lean=u<.9?.16:0;
          if(u>=.9&&!s.out)opt.throw=sat((u-.9)/.1);
          if(s.out&&u>.78)opt.crouch=.05;
        }else if(f.k!=='keeper'){ // back up / converge toward ball
          pt=mix(pt,[ball[0],0,ball[2]],.10*easeOut(u));step=u<.7?u*10:0;
        }
      }
      if(f.k==='keeper'){
        const rise=st==='ball'?sat((now-b.tStart)/b.tHit):field?1:0;
        const lat=ball?Math.max(-1.15,Math.min(1.15,ball[0])):0;
        pt=[field?pt[0]:lat,0,field?pt[2]:25.85];
        opt={face:PI,rise:rise*.30,crouch:field?0:.02,bob:idle*.01};
        player(pt[0],pt[2],kit(opp,f,'helmet'),'keeper',0,0,1,field&&chase&&s.out&&u>.8,opt);
        continue;
      }
      player(pt[0],pt[2],kit(opp,f,'cap'),'field',step,0,1,chase&&s.out&&u>.8,opt);
    }
    // bowler: accelerating run-up from ~14m, gather, delivery shotStride, follow-through
    const run=st==='runup'?sat((now-S.phaseT)/S.ru):b?1:0;
    const follow=b?easeOut(sat((now-b.tStart)/700)):0;
    const rz=st==='runup'?-14+13.8*Math.pow(run,1.55) : 0; // accelerating run-up, fastest at crease
    const gather=st==='runup'?Math.exp(-((run-.86)**2)/.004)*.16:0;
    player(-.48-follow*.7,(st==='runup'?rz:-.2)+follow*3.4,kit(opp,S.bw,'none'),'bowl',
      (st==='runup'?run*30:0)+follow*7,PI*sat((run-.70)/.30)+PI*follow,1,false,
      {face:PI,lean:follow*.22,bob:gather,bowlPhase:sat((run-.70)/.30)});
    // non-striker: backs up as bowler delivers, then runs
    const back=st==='ball'?easeOut(sat((now-b.tStart)/500))*.85:0;
    player(running?1.65:-.95,running?1.22+18.18*runner:1.22+back,kit(S.you,S.bat[S.non],'helmet'),'runner',
      running?runP*24:0,0,1,false,{face:running?(runDir>0?PI:0):PI,lean:running?.18:0,
      crouch:running&&runP>.9?.12:0});
    // striker: guard tap, backlift, swing with follow-through hold
    const swing=S.swing?sat((now-S.swing.t)/620):0;
    const backlift=!S.swing&&(st==='runup'||st==='ball')?easeIO(st==='runup'?run:sat((now-b.tStart)/b.tHit))*.85:0;
    const tap=!S.swing&&st==='wait'&&!reduce?Math.max(0,sin(now*.006))*.05:0;
    const trigger=st==='runup'?easeIO(sat(run*1.4)):st==='ball'?1:0;
    const shotSide=S.swing?(S.swing.dir==='leg'?-1:S.swing.dir==='off'?1:0):0;
    player(running?-1.65:-.40,running?19.4-18.18*runner:19.55,kit(S.you,S.bat[S.str],'helmet'),
      running?'runner':'bat',running?runP*24:0,swing,shotSide,false,
      {face:running?(runDir>0?0:PI):0,backlift,tap,trigger,shot:shotName,prep:st==='ball'?.35*sat((now-b.tStart)/b.tHit):0,lean:running?.18:swing*.12,
       leave:!running&&!S.swing&&b&&(st==='ball'||st==='result')&&(b.wide||b.xf>.42||b.xf<-.38||b.length==='bouncer')?sat(((now-b.tStart)/Math.max(1,b.tHit)-.72)/.28):0,
       lineX:b?b.xf:0,contact:b?[b.xf,b.yHit,b.zHit]:null,miss:!!(S.swing&&S.swing.miss),
       crouch:running&&runP>.9?.12:0});
    // umpires: bowler's end + square leg, signals for boundary/wicket
    const umpKit={shirt:'#f2f2f2',trim:'#222',pants:'#22262e',skin:'#a06a44',helmet:'#222'};
    const signal=st==='result_f'&&s&&(s.runs>=4||s.out);
    player(1.35,-2.6,umpKit,'umpire',0,0,1,false,{face:PI,signal});
    player(19.5,19.4,umpKit,'umpire',0,0,1,false,{face:PI/2});
    // ball trail + shadow (shadow grows/fades with height)
    if(ball&&!reduce){trail.push(ball);if(trail.length>9)trail.shift();
      trail.forEach((p,i)=>{if(i)ellipsoid(p,.035,.035,.035,sky==='night'?white:'#e21a48',5,3)});
    }else trail=[];
    if(ball){const sh=Math.max(.35,1-ball[1]/26);
      oval(ball[0]+ball[1]*.18,.018,ball[2]+ball[1]*.1,.13/sh,.105/sh,sh>.7?'#3d4a33':'#55704c');}
    gl.bindBuffer(gl.ARRAY_BUFFER,live);
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,n),gl.DYNAMIC_DRAW);draw(live,n/6);
    function project(p){
      const v=sub(p,eye),d=dot(v,forward);
      return [480+840*zoom*dot(v,right)/d,270-840*zoom*dot(v,up)/d,d];
    }
    ctx.clearRect(0,0,960,540);
    ctx.save();
    if(!field&&!menu){
      const [x,y]=project([0,0,19.1]);
      if(!S.swing){
        const [nx,ny]=project([-.40,1.02,19.7]);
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
    if(st==='hit'&&now-S.phaseT>270&&now-S.phaseT<500&&!reduce){
      const [cx,cy]=project({drive:[-.16,.52,18.69],defend:[-.19,.27,18.94],flick:[-.48,.60,18.77],cut:[.45,1.09,19.11],pull:[-.88,1.19,19.03]}[shotName]||[-.16,.52,18.69]),k=(now-S.phaseT-270)/230;
      ctx.strokeStyle=`rgba(255,230,150,${1-k})`;ctx.lineWidth=3;
      for(let i=0;i<8;i++){const a=i*tau/8+.4;
        ctx.beginPath();ctx.moveTo(cx+cos(a)*8,cy+sin(a)*8);
        ctx.lineTo(cx+cos(a)*(18+34*k),cy+sin(a)*(18+34*k));ctx.stroke();}
    }
    if(ball){
      const [x,y,d]=project(ball);
      if(d>.1){
        const r=Math.max(6,65/d);
        ctx.shadowBlur=14;ctx.shadowColor=white;ctx.fillStyle=sky==='night'?white:'#e21a48';
        ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();ctx.strokeStyle='#241633';ctx.lineWidth=1.4;ctx.stroke();
        ctx.strokeStyle=sky==='night'?'#db244a':white;
        for(const off of [0,Math.PI]){const a0=ballPhase+off;
          ctx.beginPath();ctx.ellipse(x,y,r*.62,r*.92,a0,-1.15,1.15);ctx.stroke();
          ctx.beginPath();ctx.ellipse(x,y,r*.62,r*.92,a0,Math.PI-1.15,Math.PI+1.15);ctx.stroke();}
      }
    }
    ctx.restore();
  }
}
