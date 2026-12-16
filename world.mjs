import {clamp,height,TILE,surface} from './flight.mjs?r=a8d405bc93628f88';
export {TILE,surface};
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
  const vs=shader(gl.VERTEX_SHADER,'attribute vec3 p;attribute vec3 c;attribute vec3 material;uniform vec2 scale;uniform vec2 center;varying vec3 color;varying vec3 surfaceData;varying float depth;void main(){float z=p.z;gl_Position=vec4(p.x*scale.x+center.x*z,p.y*scale.y+center.y*z,1.00020002*z-4.00040004,z);color=c;surfaceData=material;depth=z;}');
  const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision?'highp':'mediump';
  const fs=shader(gl.FRAGMENT_SHADER,`precision ${precision} float;
   varying vec3 color;varying vec3 surfaceData;varying float depth;
   float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   void main(){
    vec3 c=color;vec2 w=surfaceData.xy;float kind=surfaceData.z;
    if(kind>.5){
     float broad=noise(w*.72)-.5;
     float detail=(noise(w*2.8)-.5)*(1.0-smoothstep(150.0,750.0,depth));
     float fine=(noise(w*8.0)-.5)*(1.0-smoothstep(35.0,210.0,depth));
     float fade=1.0-smoothstep(800.0,2600.0,depth);
     if(kind<1.5){c+=(broad*.040+detail*.055+fine*.030)*fade*vec3(.87,1.0,.82);}
     else{float ripple=noise(w*vec2(.85,3.2))-.5;c+=(broad*.027+ripple*.045*(1.0-smoothstep(110.0,900.0,depth)))*fade*vec3(.72,.94,1.0);}
    }
    gl_FragColor=vec4(clamp(c,0.0,1.0),1.0);
   }`);
  program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  buffer=gl.createBuffer();
 }catch{return null;}
 const loc={p:gl.getAttribLocation(program,'p'),c:gl.getAttribLocation(program,'c'),material:gl.getAttribLocation(program,'material'),scale:gl.getUniformLocation(program,'scale'),center:gl.getUniformLocation(program,'center')};
 function draw(faces,view,W,H,F,D){
  if(gl.isContextLost())return false;
  const d=Math.min(D,1.25),w=Math.max(1,Math.round(W*d)),h=Math.max(1,Math.round(H*d));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const verts=[];
  for(const f of faces){
   const points=f.pts.map(view),color=f.vertexColors?null:rgb(f.color);
   const vertexColors=f.vertexColors?.map(channels=>channels.map(v=>v/255));
   if(points.every(p=>p[2]<2)||points.every(p=>p[2]>20000))continue;
   for(let j=1;j<points.length-1;j++)for(const k of [0,j,j+1])verts.push(...points[k],...(vertexColors?.[k]??color),f.pts[k][0]*.055,f.pts[k][2]*.055,f.material??0);
  }
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
  gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(loc.p);gl.enableVertexAttribArray(loc.c);gl.enableVertexAttribArray(loc.material);gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,36,0);gl.vertexAttribPointer(loc.c,3,gl.FLOAT,false,36,12);gl.vertexAttribPointer(loc.material,3,gl.FLOAT,false,36,24);
  gl.uniform2f(loc.scale,2*F/W,2*F/H);gl.uniform2f(loc.center,0,.12);
  gl.drawArrays(gl.TRIANGLES,0,verts.length/9);return true;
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

export function treeGeometry(x,h,z,size,seed=0,detail=0){
 const faces=[],height=size*2.8,r=size*.78,rotation=seed*6.283185307;
 const add=(pts,color)=>faces.push({pts,color,prop:true});
 const tint=['#355f4d','#42745a','#4a8060','#568969','#3c6e54','#608e6a'];
 const point=(radius,y,i,n,phase=0)=>{const a=rotation+phase+i*Math.PI*2/n;return [x+Math.cos(a)*radius,y,z+Math.sin(a)*radius];};
 const top=[x,h+height,z],trunk=size*.115;
 if(detail===0){
  for(const phase of [0,Math.PI/2]){
   const a=point(trunk,h,0,2,phase),b=point(trunk,h,1,2,phase),c=[b[0],h+height*.29,b[2]],d=[a[0],h+height*.29,a[2]];
   add([a,b,c,d],'#685c48');add([point(r,h+height*.23,0,2,phase),point(r,h+height*.23,1,2,phase),top],phase?'#568969':'#42745a');
  }return faces;
 }
 const n=detail===2?6:4;
 for(let i=0;i<n;i++){const j=(i+1)%n;add([point(trunk,h,i,n),point(trunk,h,j,n),point(trunk*.72,h+height*.38,j,n),point(trunk*.72,h+height*.38,i,n)],i%2?'#75624b':'#594e40');}
 const tiers=detail===2?[[.24,1,.72],[.43,.79,.88],[.64,.53,1]]:[[.24,1,.81],[.52,.67,1]];
 for(let k=0;k<tiers.length;k++){
  const [base,radius,tip]=tiers[k],apex=[x,h+height*tip,z],phase=k*.17;
  for(let i=0;i<n;i++){
   const j=(i+1)%n,a=point(r*radius*(.90+.1*Math.sin(i*2.4+seed)),h+height*base,i,n,phase),b=point(r*radius*(.90+.1*Math.sin(j*2.4+seed)),h+height*base,j,n,phase);
   add([a,b,apex],tint[(i+k)%tint.length]);
   if(detail===2)add([a,b,[x,h+height*(base+.045),z]],'#365e49');
  }
 }return faces;
}
