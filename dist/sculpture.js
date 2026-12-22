const vertex = `
attribute vec3 a_position;
attribute vec3 a_normal;
attribute vec3 a_color;
attribute vec2 a_time;
uniform vec2 u_scale;
uniform vec4 u_camera;
uniform float u_progress;
uniform float u_pixels;
uniform float u_particles;
varying vec3 v_color;
varying float v_born;
varying float v_seed;
varying float v_life;
vec3 orbit(float t) {
  float q=clamp((t-.055)/.715,0.,1.);
  float a=.8+q*12.56637;
  float r=.23+.84*smoothstep(.03,.62,q);
  return vec3(cos(a)*r,-1.39+2.55*q,sin(a)*r);
}
void main(){
  vec3 p=a_position/15000.;
  float born=a_time.x;
  float seed=a_time.y;
  float age=u_progress-born;
  v_born=born;v_seed=seed;v_life=1.;
  float ca=cos(u_camera.x),sa=sin(u_camera.x),ct=cos(u_camera.y),st=sin(u_camera.y);
  vec3 n=vec3(ca*a_normal.x+sa*a_normal.z,a_normal.y,-sa*a_normal.x+ca*a_normal.z);
  float d=dot(n,vec3(-.44,.70,.56));
  v_color=a_color*(.73+.31*max(0.,d)+.085*abs(d));
  v_color+=vec3(.055,.023,.045)*pow(max(0.,dot(n,vec3(.62,.35,-.70))),3.);
  if(u_particles>.5){
    if(seed>.19 || age<-.035 || age>.215){gl_Position=vec4(3.,3.,1.,1.);gl_PointSize=1.;return;}
    float t=clamp((age+.035)/.25,0.,1.);
    float k=smoothstep(.025,.90,t);
    float arc=sin(t*3.14159);
    vec3 from=orbit(born);
    float noise=seed*1437.2;
    p=mix(from,p,k);
    p.x+=arc*(.29*cos(noise)+.17*cos(born*19.+t*4.));
    p.z+=arc*(.29*sin(noise)+.17*sin(born*19.+t*4.));
    p.y+=arc*(.16*sin(noise*2.1)+.09);
    v_color=mix(vec3(.96,.76,.74)*(.66+.34*seed),v_color,smoothstep(.25,.88,t));
    v_life=smoothstep(0.,.14,t)*(1.-smoothstep(.82,1.,t));
    gl_PointSize=max(1.,u_pixels*(.59+seed*.76));
  }else{ gl_PointSize=1.; }
  p.y-=u_camera.z;
  float x=ca*p.x+sa*p.z,z=-sa*p.x+ca*p.z;
  float y=ct*p.y-st*z, depth=st*p.y+ct*z;
  gl_Position=vec4(x*u_scale.x,y*u_scale.y,-depth*.29,1.);
}
`;
const fragment = `
precision highp float;
uniform float u_progress;
uniform float u_particles;
uniform float u_pixels;
varying vec3 v_color;
varying float v_born;
varying float v_seed;
varying float v_life;
float grain(vec2 p){return fract(52.9829189*fract(dot(mod(p,257.),vec2(.06711056,.00583715))));}
void main(){
  float noise=grain(floor(gl_FragCoord.xy));
  if(u_particles>.5){
    if(length(gl_PointCoord-.5)>.50 || noise>v_life)discard;
    gl_FragColor=vec4(v_color,1.);
  }else{
    if(u_progress<.996 && noise>smoothstep(.115,.226,u_progress-v_born))discard;
    vec2 grid=fract(gl_FragCoord.xy/max(2.1,1.65*u_pixels));
    float stitch=(1.-smoothstep(.12,.50,length(grid-.5)))*.038;
    gl_FragColor=vec4(v_color*(.99+.085*(noise-.50)-stitch),1.);
  }
}
`;
function compile(gl,type,source){
  const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}
export async function createSculpture(canvas){
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power',failIfMajorPerformanceCaveat:true});
  if(!gl || !gl.getExtension('OES_element_index_uint') || typeof DecompressionStream==='undefined')return null;
  const program=gl.createProgram();
  gl.attachShader(program,compile(gl,gl.VERTEX_SHADER,vertex));
  gl.attachShader(program,compile(gl,gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  const response=await fetch('assets/bouquet.bin.gz?v=8');
  if(!response.ok)throw new Error('Bouquet data unavailable');
  let bytes=await response.arrayBuffer();
  if(new Uint8Array(bytes)[0]===31){
    bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  const head=new DataView(bytes),count=head.getUint32(4,true),elements=head.getUint32(8,true);
  const ib=12+count*16;
  if(head.getUint32(0)!==0x50553031 || ib+elements*4!==bytes.byteLength)throw new Error('Incomplete bouquet data');
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(bytes,12,count*16),gl.STATIC_DRAW);
  for(const [name,size,type,normal,offset] of [
    ['a_position',3,gl.SHORT,false,0],['a_normal',3,gl.BYTE,true,6],
    ['a_color',3,gl.UNSIGNED_BYTE,true,9],['a_time',2,gl.UNSIGNED_SHORT,true,12]
  ]){
    const loc=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,type,normal,16,offset);
  }
  const ix=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ix);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(bytes,ib,elements),gl.STATIC_DRAW);
  const u=Object.fromEntries(['scale','camera','progress','pixels','particles'].map(k=>[k,gl.getUniformLocation(program,'u_'+k)]));
  gl.clearColor(0,0,0,0);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  return function draw(view){
    const {width,height,scale,dpr,yaw,pitch,center,progress}=view;
    gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(u.scale,scale*2/width,scale*2/height);
    gl.uniform4f(u.camera,yaw,pitch,center,0);
    gl.uniform1f(u.progress,progress);gl.uniform1f(u.pixels,dpr);
    gl.uniform1f(u.particles,0);gl.drawElements(gl.TRIANGLES,elements,gl.UNSIGNED_INT,0);
    if(progress<.997){
      gl.uniform1f(u.particles,1);gl.drawArrays(gl.POINTS,0,count);
    }
  };
}
