// Draw an original morpho wing once. The two wings beat independently as the
// butterfly banks around the flowers; its disappearing wake traces the orbit.
const TAU=2*Math.PI, sin=Math.sin, cos=Math.cos;
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
function wingSprite(){
 const sheet=document.createElement('canvas');sheet.width=260;sheet.height=300;
 const c=sheet.getContext('2d');c.scale(2,2);c.translate(4,76);
 const wing=new Path2D('M 1 -1 C 13 -22 49 -64 97 -72 C 105 -72 102 -61 99 -46 C 96 -25 84 -6 64 1 C 78 0 84 3 78 17 C 73 32 61 47 48 49 C 35 52 23 42 15 28 C 8 18 3 11 1 1 Z');
 c.fillStyle='#142133';c.fill(wing);c.save();c.clip(wing);
 const inner=new Path2D('M 3 0 C 19 -23 47 -53 90 -65 C 94 -54 87 -30 77 -16 C 67 -4 47 3 31 4 C 46 3 65 0 69 8 C 67 22 54 39 44 41 C 28 44 14 23 3 0 Z');
 const g=c.createLinearGradient(6,-4,90,-25);
 [[0,'#152c51'],[.27,'#086fb1'],[.51,'#55d8f0'],[.73,'#299fda'],[1,'#173e80']].forEach(([n,v])=>g.addColorStop(n,v));c.fillStyle=g;c.fill(inner);
 c.save();c.clip(inner);
 for(const [x,y] of [[91,-66],[89,-46],[80,-30],[69,-16],[55,-5],[68,7],[61,20],[48,37],[32,41]]){
   c.beginPath();c.moveTo(3,1);c.quadraticCurveTo(x*.44+4,y*.18-7,x,y);
   c.lineWidth=1.35;c.strokeStyle='rgba(16,37,68,.79)';c.stroke();
 }
 for(let i=0;i<2500;i++){
   const x=(sin(i*21.71)*15517)%1,y=(sin(i*4.36+9)*14183)%1;
   c.fillStyle=i%3===0?'rgba(196,248,255,.31)':'rgba(0,50,102,.19)';
   c.fillRect(Math.abs(x)*100,-70+Math.abs(y)*121,1,.5);
 }
 c.restore();c.fillStyle='#e3e6d9';
 for(const [x,y,sz] of [[96,-62,1.8],[94,-54,1.8],[91,-45,1.3],[88,-36,1.2],[83,-25,1.1],[75,11,1.15],[70,22,1],[60,35,1.2]]){
   c.beginPath();c.ellipse(x,y,sz,sz*1.55,.4,0,TAU);c.fill();
 }
 c.restore();return sheet;
}
const wing=wingSprite();
export function orbit(t){
  const q=clamp((t-.055)/.715),a=.8+q*TAU*2,r=.23+.84*smooth((q-.03)/.59);
  return [cos(a)*r,-1.39+2.55*q,sin(a)*r];
}
function flyPath(t,elapsed){
 const tip=orbit(t);
 if(t<.055){
   const r=smooth(t/.055);return [tip[0]-(1-r)*1.43, tip[1]+(1-r)*.73,tip[2]];
 }
 if(t>.77){
   const r=smooth((t-.77)/.23),u=Math.max(0,elapsed-5.4);
   return [tip[0]+r*(-.12+.13*sin(u*.40)),tip[1]+r*(.042+.032*sin(u*.86)),tip[2]+r*(-.43+.10*cos(u*.47))];
 }
 return tip;
}
export function project(p,v){
 const ca=cos(v.yaw),sa=sin(v.yaw),ct=cos(v.pitch),st=sin(v.pitch);
 const x=ca*p[0]+sa*p[2],z=-sa*p[0]+ca*p[2],y=p[1]-v.center;
 return [v.width/2+x*v.scale,v.height/2-(ct*y-st*z)*v.scale,z*ct+y*st];
}
function random(i){const m=sin(78.17*i+34.4)*37491.862;return m-Math.floor(m);}
export function drawFlight(ctx,view,elapsed,still){
 const t=view.progress,source=flyPath(t,elapsed),loc=project(source,view),scale=view.scale;
 const [x,y,depth]=loc;
 // Sparse airborne flecks hover in the same plane as the paper dust.
 for(let j=0;j<47;j++){
   const px=view.width*(.04+.92*random(j+6)),py=view.height*random(j+201);
   const light=.065+.11*(.5+.5*sin(elapsed*.48+2.8*j));
   ctx.fillStyle='rgba(252,216,218,'+light+')';ctx.fillRect(px+2*sin(j+elapsed*.18),py+4*cos(j+elapsed*.13),j%7===0?1.25:.8,.9);
 }
 const fade=t<.93?1:clamp((1-t)/.07);
 if(fade>0){
   for(let i=0;i<690;i++){
     const h=random(i+27),age=h*.164,ts=t-age;
     if(ts<0)continue;
     const a=flyPath(ts,elapsed-age*5.4),phase=random(i+98)*TAU,spread=(.014+.139*h)*random(i+616);
     a[0]+=spread*cos(phase);a[1]+=spread*sin(phase)-h*h*.045;a[2]+=.045*cos(i);
     const pt=project(a,view),alpha=(1-h)**1.5*(.40+.60*random(i+728))*fade;
     ctx.fillStyle=i%5===0?'rgba(173,225,244,'+alpha+')':'rgba(239,198,199,'+alpha+')';
     const r=(.0023+.0032*random(i+468))*scale;
     ctx.fillRect(pt[0],pt[1],Math.max(.65,r),Math.max(.65,r));
   }
 }
 const size=clamp(scale*.00099,.10,.60)*(1+depth*.13);
 const angle=t<.78?-.25+.52*cos(t*19.6):-.3+.13*sin(elapsed*1.1);
 const flap=still?.72:.25+.75*(.5+.5*cos(elapsed*14.6+.13*sin(elapsed*4.1)));
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size);
 for(const side of [-1,1]){
   ctx.save();ctx.scale(side*(side===1?.87:1.04)*flap,1);
   ctx.drawImage(wing,-4,-76,130,150);ctx.restore();
 }
 ctx.fillStyle='#1a1c27';ctx.beginPath();ctx.ellipse(0,5,3.6,20,-.06,0,TAU);ctx.fill();
 ctx.fillStyle='#6d91a6';ctx.beginPath();ctx.ellipse(-.5,-4,2.5,5.2,0,0,TAU);ctx.fill();
 ctx.strokeStyle='#b2bcc3';ctx.lineWidth=1.05;
 for(const s of [-1,1]){ctx.beginPath();ctx.moveTo(0,-10);ctx.quadraticCurveTo(2*s,-24,9*s,-29);ctx.stroke();}
 ctx.restore();
}

export function drawVisitors(ctx,v,time,t,still){
 const fade=smooth((t-.08)/.3);if(!fade)return;
 for(let i=0;i<8;i++){const arrival=smooth((t-.08-i*.085)/.15);if(!arrival)continue;const a=time*(.38+i*.045)+i*TAU/5,r=.85+.22*sin(time*.7+i),p=project([r*cos(a),.55+.55*sin(a*.8+i),r*sin(a)],v);const size=clamp(v.scale*.00058,.07,.35)*(1+p[2]*.12);ctx.save();ctx.globalAlpha=fade*arrival*(p[2]<0?.65:1);ctx.translate(p[0],p[1]);ctx.rotate(.45*sin(a));ctx.scale(size,size);const flap=still?.75:.25+.75*Math.abs(cos(time*12+i));for(const side of [-1,1]){ctx.save();ctx.scale(side*flap,1);ctx.drawImage(wing,-4,-76,130,150);ctx.restore();}ctx.fillStyle='#26202c';ctx.beginPath();ctx.ellipse(0,4,3,18,0,0,TAU);ctx.fill();ctx.restore();}
}

export function drawAir(c,w,h,time,t,still){
 const clock=still?0:time;
 for(let i=0;i<Math.min(150,Math.max(55,Math.round(w*h/6500)));i++){
  const depth=random(i+900),r=.65+depth*2.1;
  const y=((random(i+300)*h+clock*(13+depth*30))%(h+20))-10;
  const x=((random(i+600)*w+Math.sin(clock*.45+i)* (8+depth*15)+w) % w);
  c.fillStyle=`rgba(255,244,250,${.22+depth*.57})`;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
 }
 for(let i=0;i<12;i++){
  const alpha=smooth((t-.04-i*.065)/.18);if(!alpha)continue;
  const a=clock*(.25+random(i+81)*.22)+i*2.4;
  const x=w*(.5+.43*sin(a)),y=h*(.5+.43*cos(a*.73+i));
  const size=Math.min(.25,Math.max(.065,Math.min(w,h)*.00028))*(.55+random(i+72)*.7);
  c.save();c.globalAlpha=alpha*.85;c.translate(x,y);c.rotate(.45*cos(a));c.scale(size,size);
  const flap=still?.75:.22+.78*Math.abs(cos(clock*12+i*2));
  for(const side of [-1,1]){c.save();c.scale(side*flap,1);c.drawImage(wing,-4,-76,130,150);c.restore();}
  c.fillStyle='#24202c';c.beginPath();c.ellipse(0,4,3,18,0,0,TAU);c.fill();c.restore();
 }
}
