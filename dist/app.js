import { garden } from './garden.js?v=8';
import { createSculpture } from './sculpture.js?v=8';
import { drawFlight, orbit, project, drawVisitors, drawAir } from './butterfly.js?v=3';

const stage=document.querySelector('.stage'),scene=document.querySelector('#scene'),flight=document.querySelector('#flight');
const weather=document.querySelector('#weather'),air=weather.getContext('2d');
const ctx=flight.getContext('2d'),status=document.querySelector('#status');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const TAU=2*Math.PI,DURATION=12;
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const view={width:1,height:1,dpr:1,scale:1,center:-.10,pitch:.24,yaw:.12,progress:0};
let elapsed=reduce.matches?DURATION:0, paused=reduce.matches, closeView=false,zoom=0;
let turn=0,targetTurn=0,tilt=.24,targetTilt=.24,drift=0,drag=null,holdUntil=0;
let renderer=null,ready=false,last=0,raf=0,needsFrame=true,completed=reduce.matches;
let cinematic=true;
const photos=Array(32),requests=Array(32),grains=[];
const composite=document.createElement('canvas'),stamp=composite.getContext('2d');
function loadPhoto(i){
  i=(i+32)%32;
  if(requests[i])return requests[i];
  const img=new Image();
  requests[i]=new Promise(resolve=>{
    img.onload=()=>{photos[i]=img;needsFrame=true;schedule();resolve(img);};
    img.onerror=()=>{requests[i]=null;resolve(null);};
  });
  img.src='assets/views/'+i+'.webp?v=8';
  return requests[i];
}
const replay=document.querySelector('#replay');
replay.addEventListener('pointermove',e=>{const r=replay.getBoundingClientRect();replay.style.setProperty('--gx',`${(e.clientX-r.left)/r.width*100}%`);replay.style.setProperty('--gy',`${(e.clientY-r.top)/r.height*100}%`);});
replay.addEventListener('click',()=>{
  replay.classList.remove('bounce');void replay.offsetWidth;replay.classList.add('bounce');
  zoom=0;elapsed=0;drift=0;turn=targetTurn=0;tilt=targetTilt=.24;last=0;paused=false;
  holdUntil=0;cinematic=true;completed=false;status.textContent='Bloom replay started.';needsFrame=true;schedule();
});
function resize(){
 const r=stage.getBoundingClientRect();view.width=Math.max(1,r.width);view.height=Math.max(1,r.height);
 view.dpr=Math.min(window.devicePixelRatio||1,1.65);
 for(const c of [scene,flight]){c.width=Math.round(view.width*view.dpr);c.height=Math.round(view.height*view.dpr);}
 const wr=weather.getBoundingClientRect();weather.width=Math.max(1,Math.round(wr.width*view.dpr));weather.height=Math.max(1,Math.round(wr.height*view.dpr));
 needsFrame=true;schedule();
}
if(typeof ResizeObserver!=="undefined")new ResizeObserver(resize).observe(stage);else window.addEventListener("resize",resize);
stage.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return;
 stage.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:targetTurn,pitch:targetTilt};
});
stage.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return;
 targetTurn=drag.yaw+(e.clientX-drag.x)*.009;targetTilt=clamp(drag.pitch+(e.clientY-drag.y)*.0035,-1.35,1.35);
 needsFrame=true;schedule();
});
function endDrag(){drag=null;holdUntil=performance.now()+4500;}
stage.addEventListener('pointerup',endDrag);stage.addEventListener('pointercancel',endDrag);stage.addEventListener('lostpointercapture',endDrag);
stage.addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')targetTurn+=(e.key==='ArrowRight'?1:-1)*Math.PI/12;
 else targetTilt=clamp(targetTilt+(e.key==='ArrowUp'?.055:-.055),-1.35,1.35);
 holdUntil=performance.now()+4500;needsFrame=true;schedule();
});
(reduce.addEventListener?reduce.addEventListener.bind(reduce,"change"):reduce.addListener.bind(reduce))(()=>{
 if(reduce.matches){elapsed=DURATION;paused=true;completed=true;last=0;needsFrame=true;schedule();}
});
document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){cancelAnimationFrame(raf);raf=0;}else schedule();});
scene.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null;scene.style.visibility='hidden';needsFrame=true;schedule();});
scene.addEventListener('webglcontextrestored',()=>initRenderer());
async function initRenderer(){
 try{
   const draw=await createSculpture(scene);
   if(draw){renderer=draw;scene.style.visibility='visible';}
 }catch(error){console.info('Using the rendered bouquet views.',error.message);}
 needsFrame=true;schedule();
}
function seedGrains(img){
 const little=document.createElement('canvas');little.width=150;little.height=188;
 const sample=little.getContext('2d',{willReadFrequently:true});sample.drawImage(img,0,0,150,188);
 const pix=sample.getImageData(0,0,150,188).data;
 let seed=4129;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<12000;i++){
   const x=Math.floor(rand()*150),y=Math.floor(rand()*188),p=(y*150+x)*4;
   if(pix[p+3]<180)continue;
   const xx=(x/150-.5)*2.207,yy=(.5-y/188)*2.76-.10;
   grains.push([xx,yy,clamp(.07+(yy+1.39)*.258+.03*rand()),rand(),pix[p],pix[p+1],pix[p+2]]);
 }
}
function nearestPhoto(frame){
 if(photos[frame])return photos[frame];
 for(let k=1;k<=16;k++){const img=photos[(frame-k+32)%32]||photos[(frame+k)%32];if(img)return img;}
 return null;
}
function drawFallback(){
 const index=((Math.round((view.yaw-.12)/TAU*32)%32)+32)%32;
 loadPhoto(index);const photo=nearestPhoto(index);if(!photo||view.progress<=0)return;
 const {width:w,height:h,scale,center,progress:t}=view;
 const height=2.76*scale,width=height*726/908;
 const top=h/2-height/2+(center+.10)*Math.cos(.24)*scale,left=(w-width)/2;
 if(t>=.995){ctx.drawImage(photo,left,top,width,height);return;}
 // A feathered, bottom-to-top mask follows the same wrapping path as the 3D particles.
 const mw=Math.max(1,Math.round(Math.min(726,width*view.dpr))),mh=Math.max(1,Math.round(mw*908/726));
 if(composite.width!==mw||composite.height!==mh){composite.width=mw;composite.height=mh;}
 stamp.clearRect(0,0,mw,mh);stamp.globalCompositeOperation='source-over';stamp.drawImage(photo,0,0,mw,mh);
 const cut=mh*(1-(t-.14)/.746),edge=mh*.12;
 const mask=stamp.createLinearGradient(0,cut-edge,0,cut+edge);
 mask.addColorStop(0,'transparent');mask.addColorStop(1,'#000');
 stamp.globalCompositeOperation='destination-in';stamp.fillStyle=mask;stamp.fillRect(0,0,mw,mh);
 stamp.globalCompositeOperation='source-over';ctx.drawImage(composite,left,top,width,height);
 for(const [x,y,b,seed,r,g,blue] of grains){
   const age=t-b;if(age<-.035||age>.22)continue;
   const k=clamp((age+.035)/.255),s=smooth(k),arc=Math.sin(k*Math.PI),src=project(orbit(b),view);
   const tx=w/2+x*scale,ty=h/2-(y-center)*scale,angle=seed*1437;
   const px=src[0]*(1-s)+tx*s+arc*.24*scale*Math.cos(angle);
   const py=src[1]*(1-s)+ty*s+arc*.17*scale*Math.sin(angle);
   ctx.fillStyle='rgba('+r+','+g+','+blue+','+(.18+.75*arc)+')';
   const size=Math.max(.8,scale*(.003+.003*seed));ctx.fillRect(px,py,size,size);
 }
}
function drawSprout(c,v,t){
 const opacity=1-smooth((t-.48)/.24);if(opacity<=0)return;
 const base=project([0,-1.39,0],v),g=smooth(t/.42),h=v.scale*1.9*g;
 c.save();c.globalAlpha=opacity;const [x,y]=base;
 const soil=c.createRadialGradient(x,y,0,x,y,v.scale*.65);soil.addColorStop(0,'#6b493b');soil.addColorStop(1,'#38242b00');c.fillStyle=soil;c.beginPath();c.ellipse(x,y,v.scale*.65,v.scale*.13,0,0,TAU);c.fill();
 const stem=c.createLinearGradient(x-5,y,x+5,y);stem.addColorStop(0,'#243b27');stem.addColorStop(.5,'#91a66a');stem.addColorStop(1,'#344b2b');c.strokeStyle=stem;c.lineWidth=Math.max(2,v.scale*.035);c.lineCap='round';c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x-15*g,y-h*.35,x+12*g,y-h*.65,x,y-h);c.stroke();
 for(let i=0;i<4;i++){const a=smooth((g-.15-i*.16)/.24),side=i%2?1:-1,ly=y-h*(.24+i*.17),len=v.scale*.36*a;if(!a)continue;const gr=c.createLinearGradient(x,ly,x+side*len,ly-len*.5);gr.addColorStop(0,'#29432e');gr.addColorStop(.5,'#80975c');gr.addColorStop(1,'#344e35');c.fillStyle=gr;c.beginPath();c.moveTo(x,ly);c.quadraticCurveTo(x+side*len*.3,ly-len*.9,x+side*len,ly-len*.65);c.quadraticCurveTo(x+side*len*.65,ly+len*.12,x,ly);c.fill();c.strokeStyle='#b1bc7866';c.lineWidth=1;c.beginPath();c.moveTo(x,ly);c.lineTo(x+side*len,ly-len*.65);c.stroke();}
 const b=smooth((t-.24)/.19),r=v.scale*.13*b;if(r>0){const bud=c.createRadialGradient(x-r*.3,y-h-r*.6,0,x,y-h,r*1.4);bud.addColorStop(0,'#ffd0d8');bud.addColorStop(.5,'#b85d83');bud.addColorStop(1,'#50243e');c.fillStyle=bud;c.beginPath();c.ellipse(x,y-h,r*.72,r*1.2,0,0,TAU);c.fill();}c.restore();
}
function schedule(){if(!raf&&!document.hidden)raf=requestAnimationFrame(frame);}
function frame(now){
 raf=0;
 if(!ready)return;
 stage.classList.add("rendering");
 // Holding on a background tab preserves the playhead instead of skipping the reveal.
 const dt=last?Math.min(.1,Math.max(0,(now-last)/1000)):0;
 if(last && !needsFrame && now-last<1000/32){schedule();return;}
 last=now;needsFrame=false;
 if(!paused)elapsed+=dt;
 const t=clamp(elapsed/DURATION);view.progress=smooth((t-.72)/.28);
 if(t===1&&!completed){completed=true;status.textContent='Bouquet in full bloom.';}
 const ease=reduce.matches?1:1-Math.exp(-Math.max(dt,.014)*8);
 // After the reveal the camera visits the petals, then settles back.
 // Touching either view control or dragging gives the visitor control immediately.
 const flourish=reduce.matches?0:.78*smooth((elapsed-12)/2.5);
 const zoomGoal=flourish;
 turn+=(targetTurn-turn)*ease;tilt+=(targetTilt-tilt)*ease;zoom+=(zoomGoal-zoom)*ease;
 if(!paused&&t===1&&!drag&&!reduce.matches&&now>holdUntil)drift+=dt*TAU/32;
 view.yaw=.12+turn+drift+(1-smooth(t))*(-.78);
 view.pitch=renderer?tilt:.24;
 view.center=-.10+zoom*.77;
 view.scale=Math.min(view.width/2.85,view.height/2.95)*.96*(1+.76*zoom);
 ctx.setTransform(flight.width/view.width,0,0,flight.height/view.height,0,0);
 ctx.clearRect(0,0,view.width,view.height);
 scene.style.opacity=String(smooth((t-.72)/.15));
 if(renderer){try{renderer(view);}catch(error){console.warn(error);renderer=null;scene.style.visibility="hidden";drawFallback();}}else drawFallback();
 try{garden(ctx,view,t,photos[0]);}catch(error){console.warn(error);}
 try{drawFlight(ctx,{...view,progress:t},elapsed,paused);}catch(error){console.warn(error);}
 try{drawVisitors(ctx,view,elapsed,t,paused);}catch(error){console.warn(error);}
 try{const w=weather.width/view.dpr,h=weather.height/view.dpr;air.setTransform(view.dpr,0,0,view.dpr,0,0);air.clearRect(0,0,w,h);drawAir(air,w,h,elapsed,t,reduce.matches);}catch(error){console.warn(error);}
 if(!reduce.matches){for(let i=0;i<36;i++){const x=((Math.sin(i*78.23)*43758%1+1)%1)*view.width;const y=((i*.137+elapsed*(.008+i%3*.003))%1)*view.height;const a=.12+.25*(.5+.5*Math.sin(elapsed+i));ctx.fillStyle=`rgba(255,220,235,${a})`;ctx.beginPath();ctx.arc(x,y,i%7===0?1.5:.7,0,TAU);ctx.fill();}}
 if(!paused||Math.abs(turn-targetTurn)>.001||Math.abs(tilt-targetTilt)>.001||Math.abs(zoomGoal-zoom)>.001)schedule();
}
resize();
loadPhoto(0).then(img=>{if(img){try{seedGrains(img);}catch(error){console.warn(error);}}ready=true;last=0;needsFrame=true;schedule();});
initRenderer();
