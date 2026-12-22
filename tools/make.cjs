/* Build the original flower sculpture. Each surface is sampled in its own
   botanical frame and shared by the solid mesh and its particle reveal. */
const fs = require('fs');
const path = require('path');
const output = path.join(__dirname, '../dist/assets');
const vertices = [], indices = [];
const TAU = Math.PI * 2, PI = Math.PI;
const sin = Math.sin, cos = Math.cos, abs = Math.abs;
const clamp = (x,l=0,h=1) => Math.max(l,Math.min(h,x));
const mix = (a,b,t) => a+(b-a)*t;
const blend = (a,b,t) => a.map((v,i)=>mix(v,b[i],clamp(t)));
const tint = (a,k) => a.map(v=>clamp(v*k,0,255));
const add = (a,b) => a.map((v,i)=>v+b[i]);
const mul = (a,s) => a.map(v=>v*s);
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const norm = v => mul(v,1/(Math.hypot(...v)||1));
const wall = (a,r,h) => [r*cos(a),h,r*sin(a)];
let state = 83917;
function random(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;}
function basis(pos,dir,roll=0){
  const n=norm(dir), raw=norm(cross([0,1,0],n));
  const vertical=norm(cross(n,raw));
  const x=add(mul(raw,cos(roll)),mul(vertical,sin(roll)));
  const y=norm(cross(n,x));
  return (a,b,c)=>add(pos,add(mul(x,a),add(mul(y,b),mul(n,c))));
}
function surface(rows,cols,shape,paint,flip=false){
  const start=vertices.length, grid=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++) grid.push(shape(i/rows,j/cols));
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const get=(r,c)=>grid[r*(cols+1)+c];
    const p=get(i,j),u=i/rows,v=j/cols;
    const du=sub(get(Math.min(i+1,rows),j),get(Math.max(0,i-1),j));
    const dv=sub(get(i,Math.min(j+1,cols)),get(i,Math.max(0,j-1)));
    let n=norm(cross(du,dv));if(flip)n=mul(n,-1);
    const color=paint(u,v,p,n), seed=random();
    const born=clamp(.065+(p[1]+1.42)*.258+.020*sin(Math.atan2(p[2],p[0])*2+p[1]*4)+.02*seed);
    vertices.push({p,n,color,born,seed});
    if(i<rows && j<cols){const k=start+i*(cols+1)+j,b=k+cols+1;indices.push(k,b,k+1,k+1,b,b+1);}
  }
}
function tube(a,b,r0,r1,col,rows=8,cols=8){
  const axis=norm(sub(b,a)), side=norm(cross(abs(axis[1])>.85?[1,0,0]:[0,1,0],axis)), up=cross(axis,side);
  surface(rows,cols,(u,v)=>add(blend(a,b,u),mul(add(mul(side,cos(TAU*v)),mul(up,sin(TAU*v))),mix(r0,r1,u))),()=>col,true);
}
function bud(center,axis,size,col){
  const B=basis(center,axis);
  surface(9,12,(u,v)=>B(size[0]*sin(PI*u)*cos(TAU*v),size[1]*sin(PI*u)*sin(TAU*v),size[2]*cos(PI*u)),
    (u,v)=>tint(col,.95+.07*sin(v*TAU*3+u)),false);
}
// Folded sheets overlap around a narrow waist. The diagonal seams and
// turned-back lining give each sheet an individually readable silhouette.
for(let layer=0;layer<2;layer++)for(let k=0;k<5;k++){
  const center=k*TAU/5+.26+layer*.49, wide=layer?1.02:.95;
  function sheet(u,v){
    const e=v*2-1,a=center+e*wide+(1-u)*(.62-.13*layer);
    const tip=.37+.23*(1-abs(e+.10)*.98)+.09*cos(center+.6)-.11*sin(center)-.07*layer;
    const r=.112+( .786-.085*layer)*u**1.20+(.068*cos(PI*e)+.038*sin(6*e+center)+.029*abs(e)**7)*u;
    const y=mix(-.92,tip,u)+.026*sin(e*4+center)*u;
    return wall(a,r,y);
  }
  surface(44,50,sheet,(u,v)=>{
    const e=2*v-1;
    const pleat=.5+.5*cos(e*3.6+.58*sin(u*3)+.4*k);
    let c=blend(layer?[175,174,179]:[151,150,158],layer?[255,255,250]:[248,247,243],.19+.5*pleat+.32*u);
    if(u>.965)c=blend(c,[255,255,253],.68);
    if(v<.025||v>.98)c=blend(c,[245,245,243],.34);
    return tint(c,1+.018*sin(e*28+u*5));
  });
}
surface(28,94,(u,v)=>{
  const a=TAU*v, fold=cos(a*10+.48*sin(a*3))*.5+.5;
  const r=.104+u**.84*(.11+.093*fold);
  return wall(a,r,mix(-.91,-1.29-.061*cos(a*4)-.042*cos(a*9),u));
},(u,v)=>blend([155,153,161],[250,249,246],.42+.34*cos(TAU*v*10+.4)+.17*u),true);
// Short cut stems peeking from the paper.
for(let k=0;k<8;k++){
 const a=k*2.4,r=.029*Math.sqrt(k);
 tube(wall(a,r,-1.05),wall(a+.2,r*1.15,-1.37+.043*sin(k)),.013,.011,[96,112,56]);
}
const silk=[185,19,46];
surface(16,62,(u,v)=>wall(v*TAU,.133+.018*sin(u*PI)+.004*cos(v*TAU*5),-.978+.15*u+.014*sin(v*TAU+1)),(u,v)=>blend([75,5,20],silk,.25+.71*sin(PI*u)**.45));
const bow=basis([.028,-.895,.148],[.07,.08,1],.03);
for(const s of [-1,1]){
  surface(43,10,(u,v)=>{
    const a=u*TAU,wi=(v-.5)*(.064+.035*sin(PI*u));
    const x=s*(.018+.212*(1-cos(a))*.5), y=.051+.092*sin(a)-.042*cos(a)+.35*(s*x);
    return bow(x+wi*.47,y+wi,.027+.042*sin(a)-.017*cos(a)+wi*.48);
  },(u,v)=>blend([92,8,25],[235,50,72],.44+.30*sin(u*TAU+.8)+.2*(1-abs(2*v-1))));
  surface(28,10,(u,v)=>{
    const e=v-.5, x=s*(.019+.105*u+.029*sin(PI*1.8*u))+e*.064;
    return bow(x,-u*(s===1?.265:.195)+e*.024+.029*(1-abs(2*e))*u**10,.019+.044*sin(u*PI)+.035*u+e*.032);
  },(u,v)=>blend([93,8,27],silk,.7+.23*cos(v*PI)));
}
bud([.033,-.887,.205],[0,.15,1],[.054,.042,.037],[195,24,47]);
// Leaves with a central rib, folded blade and bevelled edge.
function leaf(center,dir,roll,length,width,color){
 const B=basis(center,dir,roll);
 surface(24,10,(u,v)=>{
   const e=v*2-1, s=sin(PI*u)**.75;
   return B(e*width*s,length*u,.048*s*(1-abs(e))-.026*e*e+.04*u*u);
 },(u,v)=>{const e=v*2-1;return tint(blend(color,[158,170,107],Math.exp(-abs(e)*22)*.34),.84+.2*(1-abs(e))+.09*sin(u*24+abs(e)*11));},true);
}
for(let k=0;k<33;k++){
 const a=k*2.39996,r=.43+.20*random(), p=wall(a,r,.26+.23*random());
 const Bdir=[cos(a),.45+random()*.5,sin(a)];
 leaf(p,Bdir,(random()-.5)*2.9,.36+.19*random(),.085+.027*random(),k%3?[72,98,67]:[102,124,85]);
}
for(const a of [-.42,.47,2.88,3.6,4.2,5.1]){
 const base=wall(a,.52,.35), end=wall(a,.85+.08*cos(3*a),.80+.13*sin(a*4));
 tube(base,end,.010,.004,[107,125,85],12,7);
 for(let j=1;j<=4;j++)for(const side of [-1,1]){
   const stem=blend(base,end,j/5+side*.019), size=.116-j*.012;
   const b=basis(stem,[cos(a),.42,sin(a)],side*1.02+.13*sin(j));
   surface(14,12,(u,v)=>{
     const e=v*2-1, w=size*.53*sin(PI*u)**.62;
     return b(e*w,size*1.7*u,.025*(1-abs(e))*sin(PI*u)-.014*u*u);
   },(u,v)=>blend([89,116,96],[146,159,123],.16+.25*u+.31*Math.exp(-abs(2*v-1)*17)),true);
 }
}
function lily(center,dir,R,phase){
 const B=basis(center,dir,phase);
 for(let k=0;k<6;k++){
  const ang=TAU*k/6, outer=k%2!==0, len=R*(outer?.94:1.06)*( .97+random()*.075), tilt=random()*.11-.055;
  const specks=Array.from({length:28},()=>[.19+random()*.54,(random()-.5)*1.34,.011+random()*.017]);
  surface(36,24,(u,v)=>{
    const e=2*v-1, side=len*(outer?.26:.335)*sin(PI*u)**.84*(.76+.37*u)*e;
    const length=len*(.035+.965*u);
    const a=ang+.1*sin(u*PI)*tilt*9;
    const z=len*(.023+.30*sin(u*PI*.86)-.042*u*u+tilt*u+.105*e*e*sin(PI*u)-.045*abs(e)*sin(5*PI*u+k));
    return B(cos(a)*length-sin(a)*side,sin(a)*length+cos(a)*side,z);
  },(u,v)=>{
    const e=abs(2*v-1);
    let c=blend([126,8,29],[219,37,60],.37+.29*u+.28*e+.13*sin(3*u+k));
    c=blend(c,[250,165,165],clamp((e-.33)/.63)**1.1*.9+.38*u**6);
    c=blend(c,[235,216,150],.82*(1-u)**5);
    c=tint(c,1+.028*cos(e*34-7*u)+.045*Math.exp(-e*19));
    for(const [su,sv,rad] of specks){const d=((u-su)/rad)**2+((2*v-1-sv)/(rad*1.9))**2;if(d<1.5)c=blend(c,[78,8,23],.73*clamp(1.5-d));}
    return c;
  },true);
 }
 for(let k=0;k<6;k++){
   const a=k*TAU/6+.34, off=R*(.20+.04*cos(3*k)), h=R*(.47+.13*sin(k*3.4));
   const p=B(.008*cos(a),.008*sin(a),.017), q=B(off*cos(a),off*sin(a),h);
   tube(p,q,.005,.0038,[232,220,162],6,7);
   bud(q,norm([dir[0]+.55*sin(a),dir[1]+.3,dir[2]+.33*cos(a)]),[.013,.011,.034],[194,120,55]);
 }
 const tip=B(.008,.013,R*.56);
 tube(B(0,0,.01),tip,.006,.0048,[162,178,101],7,7);bud(tip,dir,[.011,.01,.011],[194,196,116]);
}
const rosePal=[[[75,5,19],[175,18,40],[235,65,79]],[[95,8,22],[200,29,48],[245,83,90]],[[153,151,150],[244,244,239],[255,255,253]],[[54,4,18],[139,12,39],[207,47,69]],[[105,73,34],[202,157,78],[250,218,145]]];
function rose(center,dir,R,phase,pal){
 const B=basis(center,dir,phase),[shadow,mid,edge]=rosePal[pal];
 const tiers=[[8,1],[7,.76],[6,.55],[5,.38],[4,.24],[3,.145]];
 for(let l=0;l<tiers.length;l++){
  const [count,rad]=tiers[l];
  for(let k=0;k<count;k++){
   const A=TAU*k/count+l*2.12+.12*random(), r=R*rad*(.97+random()*.07),jitter=random();
   surface(12,17,(u,v)=>{
     const e=v*2-1, f=1-.20*e*e+.028*sin(e*4+k)*u*u, ang=A+e*PI/count*1.54+.22*(1-u)+.08*sin(e*PI)*u;
     const reach=r*(.48+.52*u)*f;
     const curl=clamp((u-.72)/.28);
     const radius=reach+.12*r*curl*curl;
     let lift=R*(.12+.40*(1-rad)) + r*(.035+.53*u-.14*e*e*u-.12*curl*curl+.035*sin(e*7+8*jitter)*u**4);
     lift+=r*.11*e*u;
     return B(radius*cos(ang),radius*sin(ang),lift);
   },(u,v)=>{
     const e=v*2-1;
     let c=blend(shadow,mid,.12+.60*u+.11*(1-abs(e))+.075*rad);
     c=blend(c,edge,.06+.47*u**4+.12*abs(e)**3+.065*jitter);
     return tint(c,.86+.12*rad+.042*sin(k+.7));
   },true);
  }
 }
 bud(B(0,0,.44*R),dir,[R*.07,R*.068,R*.068],mid);
}
// Concentric, staggered rings keep the silhouette full as it turns.
const outerTypes=['l','r','r','l','r','l','r','l','r','r'];
const innerTypes=['r','l','r','l','r','r','l'];
function flowerRing(n,r,h,off,types,top){
 for(let k=0;k<n;k++){
  const a=k*TAU/n+off, wig=.035*sin(k*2.7+off), p=wall(a,r+wig,h+.05*sin(k*2.39+off));
  const dir=norm([cos(a)*(.94-top*.23),.44+top*.33+.1*sin(k*2.2),sin(a)*(.94-top*.23)]);
  const phase=k*1.49+off;
  if(types[k]==='l')lily(p,dir,top?.355:.342,phase);
  else rose(p,dir,top?.253:.248,phase,((!top && [1,4,8].includes(k)) || (top && [2,5].includes(k)))?4:[1,0,3][k%3]);
 }
}
flowerRing(10,.705,.45,-.10,outerTypes,0);
flowerRing(7,.46,.77,.21,innerTypes,1);
rose([0,1.035,0],[.04,.99,.12],.29,.62,2);
lily([.13,.935,-.105],[.26,.9,-.10],.333,1.56);
rose([.060,.895,.249],[.10,.90,.56],.19,1.61,0);
// Soft ambient shadow within the dome. Front light and grazing light are
// applied live, so rotating the sculpture changes its highlights.
const bytes=Buffer.alloc(12+vertices.length*16+indices.length*4);
bytes.write('PU01');bytes.writeUInt32LE(vertices.length,4);bytes.writeUInt32LE(indices.length,8);
vertices.forEach(({p,n,color,born,seed},i)=>{
 const o=12+i*16;
 p.forEach((v,j)=>bytes.writeInt16LE(Math.round(clamp(v,-2,2)*15000),o+2*j));
 n.forEach((v,j)=>bytes.writeInt8(Math.round(clamp(v,-1,1)*126),o+6+j));
 let occ=1;
 if(p[1]>.29){
   const shell=Math.hypot(p[0]/.94,p[2]/.94,(p[1]-.25)/.97);
   occ=.76+.24*clamp((shell-.42)/.56);
 }
 color.forEach((v,j)=>bytes[o+9+j]=Math.round(clamp(v*occ,0,255)));
 bytes.writeUInt16LE(Math.round(born*65535),o+12);bytes.writeUInt16LE(Math.round(seed*65535),o+14);
});
indices.forEach((v,i)=>bytes.writeUInt32LE(v,12+vertices.length*16+i*4));
const zlib=require('zlib');
fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'bouquet.bin.gz'),zlib.gzipSync(bytes,{level:9}));
console.log(vertices.length+' vertices, '+indices.length/3+' triangles, '+(bytes.length/1e6).toFixed(1)+' MB before compression');
