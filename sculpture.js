const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, n) => [a[0] * n, a[1] * n, a[2] * n];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
const lerp = (a,b,t) => a.map((x,i) => mix(x,b[i],t));
const rgb = (hex) => [0,2,4].map(i => parseInt(hex.slice(i,i+2),16)/255);
const turn = ([x,y,z], a) => [Math.cos(a)*x-Math.sin(a)*z,y,Math.sin(a)*x+Math.cos(a)*z];
const BARK=rgb('3b2e1d'), BRASS=rgb('d9a74a'), CHAMPAGNE=rgb('e0b15d'), CREAM=rgb('f1dfba');

function model() {
  const list = [];
  let seed=0x87b13429;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const range=(a,b)=>mix(a,b,random());
  const hexes=(...values)=>values.map(rgb);
  const choose=(values)=>values[Math.floor(range(0,values.length))];
  const greens=hexes('28614a','22513d','1a4f3e','246049','2c6847','366244','2f7351','497955');
  const brightGreens=hexes('4c8058','42764e','699666','397e59','5d8560');
  const ornaments=hexes('b42e43','9e273b','e5b868','e1a145','ded2ad','a2334e','ba5c34','d4a25d');
  const mat={fir:0,lacquer:1,metal:2,paper:3,glow:4,bark:5,star:6};
  const v=(p,n,c,f)=>list.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],f);
  function tri(a,b,c,col,m,n1,n2,n3) {
    const n = n1 || unit(cross(sub(b,a),sub(c,a)));
    v(a,n,col,m);v(b,n2||n,col,m);v(c,n3||n,col,m);
  }
  function tube(a,b,r1,r2,col,m,steps=6) {
    const y=unit(sub(b,a));
    const x=unit(cross(y,Math.abs(y[1])>.94?[1,0,0]:[0,1,0]));
    const z=cross(x,y);
    const radial=(i)=>add(mul(x,Math.cos(i*TAU/steps)),mul(z,Math.sin(i*TAU/steps)));
    for(let i=0;i<steps;i++){
      const n1=radial(i),n2=radial(i+1), a1=add(a,mul(n1,r1)),a2=add(a,mul(n2,r1)),b1=add(b,mul(n1,r2)),b2=add(b,mul(n2,r2));
      tri(a1,a2,b1,col,m,n1,n2,n1);tri(a2,b2,b1,col,m,n2,n2,n1);
    }
  }
  function sphere(p,r,col,m,segs=12,rings=8,ys=1) {
    function coord(i,j) {
      const a=i*TAU/segs,b=Math.PI*j/rings;
      return [Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b)];
    }
    const pos=(n)=>add(p,[n[0]*r,n[1]*r*ys,n[2]*r]);
    for(let j=0;j<rings;j++)for(let i=0;i<segs;i++){
      const a=coord(i,j),b=coord(i+1,j),c=coord(i+1,j+1),d=coord(i,j+1);
      if(j>0)tri(pos(a),pos(b),pos(c),col,m,a,b,c);
      if(j<rings-1)tri(pos(a),pos(c),pos(d),col,m,a,c,d);
    }
  }
  function needle(a,b,width,col) {
    const axis = unit(sub(b,a));
    const side = unit(cross(axis,[0,1,0]));
    const root=add(a,mul(axis,width*1.4));
    const n=unit(add([0,1,0],mul(side,range(-.8,.8))));
    tri(add(root,mul(side,width)),b,sub(root,mul(side,width)),col,mat.fir,n);
  }
  // Hundreds of boughs have secondary fan-shaped sprigs and individually cut needles.
  // The layers overlap rather than using a smooth transparent cone.
  tube([0,-2.68,0],[0,2.71,0],.145,.011,BARK,mat.bark,9);
  for(let k=0;k<20;k++) {
    const t=k/20;
    const layerY=mix(-2.11,2.37,t);
    const radius=2.06*Math.pow(1-t,.96)+.035;
    const count=Math.round(mix(24,8,t));
    const spin=k*2.399963;
    for(let j=0;j<count;j++) {
      const theta=j*TAU/count+spin+range(-.08,.08);
      const dir=[Math.cos(theta),0,Math.sin(theta)];
      const tangent=[-dir[2],0,dir[0]];
      const y=layerY+range(-.076,.08);
      const len=radius*range(.83,1.075);
      const start=add([0,y+range(-.015,.12),0],mul(dir,range(.025,.16)));
      const tip=add([0,y+range(-.14,.045),0],mul(dir,len));
      const arch=range(.105,.26)*(1-t*.73);
      const along=(q)=>add(lerp(start,tip,q),[0,Math.sin(q*Math.PI)*arch,0]);
      const baseColor=choose(greens);
      tube(start,along(.64),.018*(1-t*.5),.008,BARK,mat.bark,3);
      tube(along(.64),tip,.008,.002,baseColor,mat.fir,3);
      const sprigs=6;
      for(let i=0;i<sprigs;i++) {
        const q=.16+i*.134+range(-.035,.035);
        for(const side of [-1,1]) {
          const origin=along(q);
          const breadth=(.125+.175*(1-t))*Math.sin(q*Math.PI*.89)*range(.68,1.29);
          const lead=(.11+.34*(1-t))*(1-q*.5)*range(.69,1.28);
          const end=add(add(add(origin,mul(dir,lead)),mul(tangent,breadth*side)),[0,range(-.125,.095),0]);
          const rib=lerp(origin,end,.46);
          rib[1]+=range(.009,.057);
          const sprigAxis=unit(sub(end,origin)), normalSide=unit(cross([0,1,0],sprigAxis));
          const width=breadth*range(.19,.32)+.015;
          const left=add(rib,mul(normalSide,width)),right=sub(rib,mul(normalSide,width));
          const top=add(rib,[0,width*.63,0]);
          tri(origin,left,top,baseColor,mat.fir,[0,.85,.32]);
          tri(origin,top,right,baseColor,mat.fir,[0,.85,-.32]);
          tri(left,end,top,baseColor,mat.fir,[0,.85,.32]);
          tri(top,end,right,baseColor,mat.fir,[0,.85,-.32]);
          for(let n=0;n<6;n++) {
            const u=.17+n*.137;
            const at=lerp(origin,end,u);at[1]+=Math.sin(u*Math.PI)*.028;
            for(const fork of [-1,1]) {
              const needleLen=width*range(.68,1.52)*(1-.47*u);
              const needleTip=add(add(add(at,mul(normalSide,fork*needleLen)),mul(sprigAxis,needleLen*range(.5,1.4))),[0,range(-.03,.06),0]);
              needle(at,needleTip,range(.0028,.0058),random()<.19?choose(brightGreens):baseColor);
            }
          }
        }
      }
    }
  }
  for(let i=0;i<67;i++) {
    const t=(i+.4)/72;
    const a=i*2.399963+range(-.09,.09);
    const r=2.13*Math.pow(1-t,1.04)+.06;
    const y=mix(-2.02,2.40,t);
    const p=[r*Math.cos(a),y,r*Math.sin(a)];
    const size=range(.07,.132)*(1-.47*t)*(i%7===0?1.27:1);
    const c=choose(ornaments);
    sphere(p,size,c,i%4===1?mat.metal:mat.lacquer,14,9,range(.92,1.11));
    const top=add(p,[0,size*.94,0]),cap=add(top,[0,size*.29,0]);
    tube(top,cap,size*.34,size*.32,BRASS,mat.metal,8);
    tube(cap,add(cap,[size*.09,size*.39,0]),.007,.007,BRASS,mat.metal,4);
    if(i%11===6){
      const a0=add(p,[0,-size*.49,size*.8]),b0=add(p,[0,size*.49,size*.8]);
      tube(a0,b0,.009,.009,CREAM,mat.metal,4);
    }
  }
  // Six-armed little gold snowflakes and striped red candy canes.
  for(let i=0;i<13;i++) {
    const q=range(.05,.69), a=i*2.399963+.62;
    const r=2.17*Math.pow(1-q,1.07)+.1;
    const p=[r*Math.cos(a),mix(-2.04,2.4,q),r*Math.sin(a)];
    const orient=(point)=>add(p,turn(point,-a+Math.PI*.5));
    if(i%3) {
      const col=i%2?CREAM:CHAMPAGNE;
      for(let j=0;j<6;j++) {
        const th=j*TAU/6;
        const ray=(x,y)=>orient([x*Math.cos(th)-y*Math.sin(th),x*Math.sin(th)+y*Math.cos(th),0]);
        tube(p,ray(.153,0),.011,.006,col,mat.metal,5);
        for(const sign of [-1,1])tube(ray(.074,0),ray(.121,.042*sign),.008,.004,col,mat.metal,4);
      }
    }else{
      const red=rgb('c5364a');
      const path=(t)=> t<.57 ? [0,mix(-.143,.02,t/.57),0] : [.061+.061*Math.cos(Math.PI*(1-(t-.57)/.43)),.02+.061*Math.sin(Math.PI*(1-(t-.57)/.43)),0];
      for(let j=0;j<18;j++)tube(orient(path(j/18)),orient(path((j+1)/18)),.016,.016,Math.floor(j/2)%2?red:CREAM,mat.lacquer,6);
    }
  }
  const lightColor=rgb('fff0b4');
  const cord=(t)=>{
    const a=t*TAU*3.64+.52;
    const r=(2.08*Math.pow(1-t,1.07)+.035)*1.034+.059;
    return [r*Math.cos(a),mix(-2.04,2.45,t)+.038*Math.sin(t*TAU*5.1),r*Math.sin(a)];
  };
  for(let i=0;i<340;i++)tube(cord(i/340),cord((i+1)/340),.010,.010,CHAMPAGNE,mat.metal,4);
  for(let i=0;i<102;i++) sphere(cord(i/102),range(.016,.035),lightColor,mat.glow,6,4);
  // A double-sided bevel star, camera-facing to match its surrounding flare.
  const starCenter = [0,2.83,.31];
  const star=Array.from({length:10},(_,i)=>{
    const a=Math.PI*.5+i*TAU/10,r=i%2?.167:.435;
    return add(starCenter,[r*Math.cos(a),r*Math.sin(a),0]);
  });
  const starGolds=hexes('f5bc55','f4d58a','e6a645','ffdc90','fff0ac');
  for(let i=0;i<10;i++) {
    const a=star[i],b=star[(i+1)%10];
    tri(add(starCenter,[0,0,.108]),a,b,starGolds[(i*2)%5],mat.star);
    tri(add(starCenter,[0,0,-.108]),b,a,starGolds[(i*2+2)%5],mat.star);
  }
  function box(center,dimensions,angle,col,m) {
    const [x,y,z]=dimensions.map(n=>n/2);
    const vertex=([a,b,c])=> add(center,turn([a*x,b*y,c*z],angle));
    for(const face of [
      [[1,0,0],[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]],
      [[-1,0,0],[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]],
      [[0,0,1],[1,-1,1],[1,1,1],[-1,1,1],[-1,-1,1]],
      [[0,0,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]],
      [[0,1,0],[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]],
      [[0,-1,0],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,-1,-1]],
    ]) {
      const [n,a,b,c,d]=face,normal=turn(n,angle);
      tri(vertex(a),vertex(b),vertex(c),col,m,normal);tri(vertex(a),vertex(c),vertex(d),col,m,normal);
    }
  }
  const gifts=[
    [-1.52,.93,.62,.50,.64,.40,'9b2e42','e9b759'], [1.34,1.02,.55,.72,.54,-.31,'305b4c','ddb56b'],
    [-.78,1.57,.57,.42,.51,-.17,'e1c18a','ac3248'], [.81,1.58,.61,.41,.48,.28,'a53140','eeca72'],
    [1.89,.42,.43,.36,.42,-.24,'d8b479','922b42'], [-1.26,1.91,.41,.29,.41,.19,'2e644d','e6c681'],
    [.01,1.24,.43,.50,.44,-.18,'743043','d6a85f'],
  ];
  for(const [x,z,w,h,d,a,c,r] of gifts) {
    const y=-2.67;const from=(p)=>add([x,y,z],turn(p,a));
    const col=rgb(c), ribbon=rgb(r);
    box(from([0,h/2,0]),[w,h,d],a,col,mat.paper);
    box(from([0,h*.91,0]),[w*1.044,h*.15,d*1.04],a,mul(col,.87),mat.paper);
    const strip=w*.15;
    box(from([0,h+.006,0]),[strip,.013,d*1.05],a,ribbon,mat.metal);
    box(from([0,h+.009,0]),[w*1.045,.013,strip],a,ribbon,mat.metal);
    for(const s of [-1,1]) {
      box(from([s*(w*.523+.004),h/2,0]),[.012,h,strip],a,ribbon,mat.metal);
      box(from([0,h/2,s*(d*.520+.005)]),[strip,h,.011],a,ribbon,mat.metal);
      function loop(t){return from([s*(1-Math.cos(t*TAU))*w*.115,h+.043+Math.sin(t*TAU)*h*.11,.024*Math.sin(t*TAU)]);}
      for(let i=0;i<13;i++)tube(loop(i/13),loop((i+1)/13),.015,.012,ribbon,mat.metal,5);
      const foot0=from([s*.018,h+.026,.015]),foot1=from([s*w*.22,h+.025,d*.29]);
      tube(foot0,foot1,.022,.011,ribbon,mat.metal,4);
    }
    sphere(from([0,h+.038,0]),.039,ribbon,mat.metal,8,5,.65);
  }
  return new Float32Array(list);
}

const vertex=`
attribute vec3 a_pos;
attribute vec3 a_normal;
attribute vec4 a_surface;
uniform vec2 u_viewport;
uniform vec2 u_camera;
uniform float u_scale;
uniform float u_offset;
uniform mediump float u_burst;
varying vec3 v_p;
varying vec3 v_n;
varying vec4 v_surface;
varying float v_depth;
void main(){
  v_p=a_pos;
  vec3 p=a_pos;
  vec3 n=a_normal;
  bool star=a_surface.w>5.5;
  float yaw=star ? 0.0 : u_camera.x;
  float sa=sin(yaw),ca=cos(yaw);
  float sb=sin(u_camera.y),cb=cos(u_camera.y);
  p.xz=vec2(ca*p.x-sa*p.z,sa*p.x+ca*p.z);
  n.xz=vec2(ca*n.x-sa*n.z,sa*n.x+ca*n.z);
  p.xz*=1.0+u_burst*.20;
  p.y+=u_burst*.10*sin(a_pos.x*4.0+a_pos.z*3.0);
  float dep=p.y*sb+p.z*cb;
  float py=p.y*cb-p.z*sb;
  float f=10.5/(10.5-dep);
  vec2 clip=(vec2(p.x,py-.20)*f*u_scale-vec2(0.0,u_offset))*2.0/u_viewport;
  gl_Position=vec4(clip,-dep*.084,1.0);
  v_n=vec3(n.x,n.y*cb-n.z*sb,n.y*sb+n.z*cb);
  v_surface=a_surface;
  v_depth=dep;
}`;

const fragment=`
precision mediump float;
uniform mediump float u_burst;
uniform vec3 u_tint;
varying vec3 v_p;
varying vec3 v_n;
varying vec4 v_surface;
varying float v_depth;
void main(){
  float material=v_surface.w;
  vec3 color=v_surface.rgb;
  vec3 n=normalize(v_n);
  vec3 lights=normalize(vec3(-.50,.64,.53));
  vec3 edge=normalize(vec3(.70,.25,-.43));
  vec3 h=normalize(lights+vec3(0.0,0.0,1.0));
  float lambert=max(dot(n,lights),0.0);
  float lambert2=max(dot(n,edge),0.0);
  float facing=max(n.z,0.0);
  float shine=max(dot(n,h),0.0);
  vec3 shaded;
  if(material<.5){
    float texture=sin(v_p.y*191.0+sin(v_p.x*132.0+v_p.z*103.0)*1.7)*.072+sin(v_p.z*86.0+v_p.x*117.0)*.035;
    float body=clamp((length(v_p.xz)-.07)*.67+.19,.15,1.0);
    shaded=color*(.11+lambert*.62+lambert2*.25+texture)*(.72+body*.31)*u_tint;
    shaded+=vec3(.06,.125,.065)*pow(shine,14.0)*.12+vec3(.05,.09,.068)*(1.0-facing)*lambert2*.42;
  } else if(material<2.5){
    float metal=step(1.5,material);
    vec3 reflected=reflect(vec3(0.0,0.0,-1.0),n);
    float window=pow(max(dot(reflected,vec3(-.59,.47,.63)),0.0),18.0)*.88;
    float bokeh=pow(max(dot(reflected,vec3(.57,.29,.76)),0.0),38.0)*.79;
    float band=smoothstep(.27,.46,reflected.y)*(1.0-smoothstep(.50,.65,reflected.y))*.40;
    float floor=max(-reflected.y,0.0)*.14;
    shaded=color*(.19+lambert*.33+lambert2*.16+band*(.45+metal*.48)+floor);
    shaded+=mix(vec3(.85,.81,.71),color,metal*.55)*(window+bokeh+pow(shine,45.0)*.74);
    shaded+=(1.0-facing)*(1.0-facing)*color*.23;
  } else if(material<3.5) {
    float silk=.93+.045*sin(v_p.y*74.0)+.025*sin((v_p.x+v_p.z)*165.0);
    shaded=color*silk*(.31+lambert*.59+lambert2*.18)+vec3(.29,.21,.12)*pow(shine,16.0)*.19;
  } else if(material<4.5){
    shaded=color*.92+vec3(.14,.055,.008);
  } else if(material<5.5){
    shaded=color*(.26+lambert*.56+lambert2*.1);
  } else {
    shaded=color*(.53+lambert*.48+lambert2*.22)+vec3(.46,.31,.12)*pow(shine,19.0);
  }
  shaded*=clamp(.89+v_depth*.079,.56,1.14);
  float alpha=1.0-smoothstep(.085,.47,u_burst);
  if(alpha<.008)discard;
  gl_FragColor=vec4(shaded*alpha,alpha);
}`;

let mesh;
export function makeSculpture(gl) {
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
      const error=gl.getShaderInfoLog(shader);gl.deleteShader(shader);gl.deleteProgram(program);throw new Error(error);
    }
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  const data=mesh??=(model());
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  const attrs=[['a_pos',3,0],['a_normal',3,3],['a_surface',4,6]].map(([name,...item])=>[gl.getAttribLocation(program,name),...item]);
  const loc=Object.fromEntries(['camera','viewport','scale','offset','burst','tint'].map(k=>[k,gl.getUniformLocation(program,`u_${k}`)]));
  return {
    draw(s) {
      if(s.burst>.47)return;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      for(const [at,width,offset] of attrs){gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,width,gl.FLOAT,false,40,offset*4);}
      gl.uniform2f(loc.camera,s.yaw,s.pitch);
      gl.uniform2f(loc.viewport,s.width,s.height);
      gl.uniform1f(loc.scale,s.scale);
      gl.uniform1f(loc.offset,s.offset);
      gl.uniform1f(loc.burst,s.burst);
      if(s.theme==='ice')gl.uniform3f(loc.tint,.68,1.03,1.52);
      else if(s.theme==='rose')gl.uniform3f(loc.tint,1.30,.84,.99);
      else gl.uniform3f(loc.tint,1,1,1);
      gl.drawArrays(gl.TRIANGLES,0,data.length/10);
    },
    destroy(){gl.deleteBuffer(buffer);gl.deleteProgram(program);},
  };
}
