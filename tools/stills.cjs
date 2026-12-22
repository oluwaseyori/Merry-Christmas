// Render lightweight fallback views from the same mesh for browsers with no WebGL.
const fs = require('fs'),path = require('path'), zlib = require('zlib');
const {spawnSync} = require('child_process');
const assets=path.join(__dirname,'../dist/assets');
const data=zlib.gunzipSync(fs.readFileSync(path.join(assets,'bouquet.bin.gz')));
const count=data.readUInt32LE(4), num=data.readUInt32LE(8), base=12+16*count;
const W=726,H=908,S=H/2.76, TAU=Math.PI*2;
const verts=new Float32Array(count*6), idx=new Uint32Array(num);
for(let i=0;i<num;i++)idx[i]=data.readUInt32LE(base+4*i);
function render(yaw,file){
 const z=new Float32Array(W*H).fill(-1e6),img=Buffer.alloc(W*H*4);
 const cy=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(.24),st=Math.sin(.24);
 for(let i=0;i<count;i++){
  const o=12+i*16,d=i*6;
  const x=data.readInt16LE(o)/15000,y=data.readInt16LE(o+2)/15000+.10,v=data.readInt16LE(o+4)/15000;
  const zz=-x*sy+v*cy;
  verts[d]=W/2+(x*cy+v*sy)*S;
  verts[d+1]=H/2-(ct*y-st*zz)*S;
  verts[d+2]=st*y+ct*zz;
  const nx=data.readInt8(o+6)/126,ny=data.readInt8(o+7)/126,nz=data.readInt8(o+8)/126;
  const rx=nx*cy+nz*sy,rz=-nx*sy+nz*cy;
  const direction=rx*(-.44)+ny*.70+rz*.56;
  const light=.76+.24*Math.max(0,direction)+.075*Math.abs(direction);
  for(let j=0;j<3;j++)verts[d+3+j]=data[o+9+j]*light;
 }
 for(let i=0;i<num;i+=3){
  const a=idx[i]*6,b=idx[i+1]*6,c=idx[i+2]*6;
  const ax=verts[a],ay=verts[a+1],bx=verts[b],by=verts[b+1],cx=verts[c],cyy=verts[c+1];
  const det=(by-cyy)*(ax-cx)+(cx-bx)*(ay-cyy);
  if(Math.abs(det)<.01)continue;
  const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(W-1,Math.ceil(Math.max(ax,bx,cx)));
  const y0=Math.max(0,Math.floor(Math.min(ay,by,cyy))),y1=Math.min(H-1,Math.ceil(Math.max(ay,by,cyy)));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const k=((by-cyy)*(x+.5-cx)+(cx-bx)*(y+.5-cyy))/det;
    const l=((cyy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cyy))/det,m=1-k-l;
    if(Math.min(k,l,m)<0)continue;
    const p=y*W+x,depth=k*verts[a+2]+l*verts[b+2]+m*verts[c+2];
    if(depth<z[p])continue;
    z[p]=depth;
    const speck=((Math.imul(x+31,741103597)^Math.imul(y+47,1597334677))>>>23)/511-.5;
    const stipple=1+.061*speck-.023*(x%3===1 && y%3===1);
    for(let j=0;j<3;j++)img[p*4+j]=Math.min(255,(k*verts[a+j+3]+l*verts[b+j+3]+m*verts[c+j+3])*stipple);
    img[p*4+3]=255;
  }
 }
 const r=spawnSync('convert',['-size',W+'x'+H,'-depth','8','rgba:-','-quality','87',file],{input:img});
 if(r.status!==0)throw new Error(r.stderr.toString());
}
const total=Number(process.argv[2]||32);
fs.mkdirSync(path.join(assets,'views'),{recursive:true});
for(let f=0;f<total;f++)render(.12+TAU*f/total,path.join(assets,'views',f+'.webp'));
