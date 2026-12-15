import {clamp,height} from './flight.mjs';
export const TILE=190;
// Rendered surface matches the same fixed triangular grid at every quality.
export function surface(x,z){
 const ix=Math.floor(x/TILE),iz=Math.floor(z/TILE),a=x/TILE-ix,b=z/TILE-iz;
 const h=(i,j)=>Math.max(0,height(i*TILE,j*TILE));
 const h00=h(ix,iz),h11=h(ix+1,iz+1);
 return a>=b?h00+(h(ix+1,iz)-h00)*a+(h11-h(ix+1,iz))*b:h00+(h11-h(ix,iz+1))*a+(h(ix,iz+1)-h00)*b;
}
// Exact line-of-sight through the piecewise planar grid: evaluate all x/z
// grid crossings and cell diagonals; between crossings height is linear.
export function terrainVisible(from,to){
 const [x,y,z]=from,[tx,ty,tz]=to,dx=tx-x,dz=tz-z,dy=ty-y;
 const cuts=[0,1];
 const crossing=(start,d,offset=0)=>{
  if(Math.abs(d)<1e-9)return;
  const a=Math.min(start,start+d),b=Math.max(start,start+d);
  for(let k=Math.floor((a-offset)/TILE)+1;k*TILE+offset<b;k++){
   const t=(k*TILE+offset-start)/d;if(t>0&&t<1)cuts.push(t);
  }
 };
 crossing(x,dx);crossing(z,dz);crossing(x-z,dx-dz);
 for(const t of cuts){if(t<.00001||t>.99999)continue;if(y+dy*t<surface(x+dx*t,z+dz*t)-.15)return false;}
 return true;
}
const colors=new Map();
function rgb(s){
 if(colors.has(s))return colors.get(s);
 const v=s[0]==='#'?s.slice(1).match(/../g).map(x=>parseInt(x,16)/255):s.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>x/255);
 colors.set(s,v);return v;
}
// World-space opaque geometry uses true per-fragment depth, not painter order.
// A transparent WebGL layer composites into the existing Canvas scene.
export function createWorldRenderer(){
 const canvas=document.createElement('canvas');
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true,preserveDrawingBuffer:true});
 if(!gl)return null;
 let program,buffer;
 try{
  function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  const vs=shader(gl.VERTEX_SHADER,'attribute vec3 p;attribute vec3 c;uniform vec2 scale;uniform vec2 center;varying vec3 color;void main(){float z=p.z;gl_Position=vec4(p.x*scale.x+center.x*z,p.y*scale.y+center.y*z,1.00020002*z-4.00040004,z);color=c;}');
  const fs=shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 color;void main(){gl_FragColor=vec4(color,1.0);}');
  program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  buffer=gl.createBuffer();
 }catch{return null;}
 const loc={p:gl.getAttribLocation(program,'p'),c:gl.getAttribLocation(program,'c'),scale:gl.getUniformLocation(program,'scale'),center:gl.getUniformLocation(program,'center')};
 function draw(faces,view,W,H,F,D){
  if(gl.isContextLost())return false;
  const d=Math.min(D,1.25),w=Math.max(1,Math.round(W*d)),h=Math.max(1,Math.round(H*d));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const verts=[];
  for(const f of faces){const points=f.pts.map(view),color=rgb(f.color);
   if(points.every(p=>p[2]<2)||points.every(p=>p[2]>20000))continue;
   for(let j=1;j<points.length-1;j++)for(const p of [points[0],points[j],points[j+1]])verts.push(...p,...color);
  }
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
  gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(loc.p);gl.enableVertexAttribArray(loc.c);gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(loc.c,3,gl.FLOAT,false,24,12);
  gl.uniform2f(loc.scale,2*F/W,2*F/H);gl.uniform2f(loc.center,0,.12);
  gl.drawArrays(gl.TRIANGLES,0,verts.length/6);return true;
 }
 return {canvas,draw,readPixel(x,y){const p=new Uint8Array(4);gl.readPixels(x,canvas.height-1-y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);return Array.from(p);}};
}
// Canvas fallback: shared depth order plus exact heightfield visibility.
// Subdivide vertical props to prevent entire trees popping in over ridges.
export function fallbackFaces(faces,cam,view){
 const eye=[cam.x,cam.y,cam.z],out=[];
 for(const f of faces){
  const add=pts=>out.push({...f,pts,depth:pts.reduce((n,p)=>n+view(p)[2],0)/pts.length});
  if(!f.prop){add(f.pts);continue;}
  for(let j=1;j<f.pts.length-1;j++){
   const [a,b,c]=[f.pts[0],f.pts[j],f.pts[j+1]];
   const split=(a,b,c,n)=>{
    const mid=(p,q)=>p.map((v,i)=>(v+q[i])*.5),center=a.map((v,i)=>(v+b[i]+c[i])/3);
    const vis=[a,b,c,center].map(p=>terrainVisible(eye,p));
    if(vis.every(Boolean)){add([a,b,c]);return;}
    if(n===0){if(vis[3])add([a,b,c]);return;}
    if(!vis.some(Boolean)&&n<2)return;
    const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
    split(a,ab,ca,n-1);split(ab,b,bc,n-1);split(ca,bc,c,n-1);split(ab,bc,ca,n-1);
   };split(a,b,c,2);
  }
 }
 return out.sort((a,b)=>b.depth-a.depth);
}
