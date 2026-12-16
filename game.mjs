import {clamp,mix,damp,wrap,spawn,step,height,runway,stickPitch,stickAxes,cloudPuffs,chasePose,chaseFocal,cameraSpace,aircraftBasis,interpolateFlight,gearGeometry,GEAR_STANCE,controlGeometry,SURFACE_KEYS,speedPresentation,engineMix,exhaustProfile} from './flight.mjs?r=a8d405bc93628f88';
import {TILE,surface,terrainVisible,createWorldRenderer,fallbackFaces,treeGeometry} from './world.mjs?r=a8d405bc93628f88';
import {CRASH_DURATION,makeCrash,updateCrash} from './crash.mjs?r=a8d405bc93628f88';
import {createCombat,firePress,fireRelease,fireCancel,stepCombat,combatEvidence} from './combat.mjs?r=a8d405bc93628f88';
import {COURSE_START,COURSE_GATES,stepCourse} from './course.mjs?r=a8d405bc93628f88';
const $=id=>document.getElementById(id), canvas=$('view'), ctx=canvas.getContext('2d',{alpha:false});
let W=0,H=0,D=1,F=1, s=spawn(true), cam={x:0,y:0,z:0,h:0,p:0,r:0}, mode='menu', last=0,acc=0, clock=0, renderMs=0, quality=1, controls={roll:0,pitch:0,throttle:.64}, fingers=new Map(), keys=new Set(), muted=true, audio=null, soundGain=null, engineFilter=null, engineTone=null, audioMix=null, audioStarting=false,audioWanted=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const tau=Math.PI*2;
const qaMode=new URLSearchParams(location.search).has('qa');
let previous={...s}, visual=s, jetBasis=aircraftBasis(s),gearLift=0,gearEvidence=null,surfaceEvidence=null;
const clouds=cloudPuffs();
let cloudEvidence=null,worldEvidence=null,crash=null,crashView=null,speedEvidence=null,exhaustEvidence=null;
const depthWorld=createWorldRenderer();
const haze=[140,195,203],seaColor='rgb('+haze.join(',')+')',sun=[-.47,.76,-.45];
let course=null,courseBest=0;
try{courseBest=Number(localStorage.getItem('jetfighter-course-best'))||0;}catch{}
const courseTime=t=>t.toFixed(2)+' s';
function showCourseHint(){
 $('course-hint').textContent=courseBest?'Coastal Run best · '+courseTime(courseBest):'Coastal Run · six gates against the clock';
}
showCourseHint();
let combat=createCombat(),treeEvidence={near:0,mid:0,far:0},weaponAudio=null;
function resize(){W=innerWidth;H=innerHeight;D=Math.min(devicePixelRatio||1,1.65);canvas.width=Math.round(W*D);canvas.height=Math.round(H*D);ctx.setTransform(D,0,0,D,0,0);}
addEventListener('resize',resize);resize();
const rnd=(x,z)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);};
function camera(dt,snap=false){chasePose(visual,cam,dt,snap);jetBasis=aircraftBasis(visual);}
function cameraPoint(v){return cameraSpace(cam,v);}
function screen(v){return [W*.5+v[0]*F/v[2],H*.44-v[1]*F/v[2]];}
function clipped(poly,near=2){let out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ia=a[2]>=near,ib=b[2]>=near;if(ia)out.push(a);if(ia!==ib){const t=(near-a[2])/(b[2]-a[2]);out.push([mix(a[0],b[0],t),mix(a[1],b[1],t),near]);}}return out;}
function face(points,color,stroke=null){const p=clipped(points.map(cameraPoint));if(p.length<3)return;ctx.beginPath();p.forEach((v,i)=>{const a=screen(v);i?ctx.lineTo(...a):ctx.moveTo(...a);});ctx.closePath();ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7;ctx.stroke();}}
function line3(a,b,color,width=1){const p=cameraPoint(a),q=cameraPoint(b);if(p[2]<2||q[2]<2)return;ctx.beginPath();ctx.moveTo(...screen(p));ctx.lineTo(...screen(q));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
function sky(){
 // Horizon half-plane from the camera ray, valid past vertical/inverted.
 const [dx,dy]=[cam.right[1],-cam.up[1]],verticalLength=Math.hypot(dx,dy);
 const span=F/(verticalLength||1),hx=W*.5-dx*cam.forward[1]*span**2/F,hy=H*.44-dy*cam.forward[1]*span**2/F;
 const grad=verticalLength>.08?ctx.createLinearGradient(hx,hy,hx+dx*span,hy+dy*span):null;
 if(grad){grad.addColorStop(0,'#c7e7eb');grad.addColorStop(.20,'#6ab0d7');grad.addColorStop(.54,'#438fc4');grad.addColorStop(1,'#245c94');}
 ctx.fillStyle=grad??'#316fa8';ctx.fillRect(0,0,W,H);
 const vertical=([x,y])=>cam.forward[1]*F+cam.right[1]*(x-W*.5)+cam.up[1]*(H*.44-y);
 const corners=[[0,0],[W,0],[W,H],[0,H]],sea=[];
 for(let i=0;i<4;i++){const a=corners[i],b=corners[(i+1)%4],av=vertical(a),bv=vertical(b);if(av<=0)sea.push(a);if((av<=0)!==(bv<=0)){const t=av/(av-bv);sea.push([mix(a[0],b[0],t),mix(a[1],b[1],t)]);}}
 if(sea.length>=3){ctx.beginPath();sea.forEach((v,i)=>i?ctx.lineTo(...v):ctx.moveTo(...v));ctx.closePath();ctx.fillStyle=seaColor;ctx.fill();}
 // World-fixed cloud geometry uses exactly the same view transform as land.
 cloudEvidence=null;
 for(const bank of clouds){
  const v=cameraPoint(bank.center);if(v[2]<300)continue;
  const [x,y]=screen(v),margin=F*1500/v[2];if(x<-margin||x>W+margin||y<-margin||y>H+margin)continue;
  ctx.beginPath();
  for(const puff of bank.puffs){
   const poly=clipped(puff.map(cameraPoint));
   poly.forEach((v,i)=>i?ctx.lineTo(...screen(v)):ctx.moveTo(...screen(v)));
   if(poly.length)ctx.closePath();
  }
  const light=clamp((bank.center[1]-850)/950,0,1);
  ctx.fillStyle='rgba(255,250,234,'+mix(.56,.89,light)+')';ctx.fill();
  if(qaMode&&!cloudEvidence){
   const puff=bank.puffs[1],a=puff[0],b=puff[10],p=cameraPoint(a),q=cameraPoint(b);
   if(p[2]>300&&q[2]>300)cloudEvidence={world:[a,b],screen:[screen(p),screen(q)],tangent:bank.tangent};
  }
 }
}
function terrain(){
 const tile=TILE,range=quality===1?22:16,cx=Math.floor(cam.x/tile),cz=Math.floor(cam.z/tile),faces=[];
 const add=(pts,color,prop=false,material=0,vertexColors)=>faces.push({pts,color,prop,material,vertexColors});
 const fogCache=new Map();
 const mistAt=(x,z)=>{
  const key=x+','+z;
  if(!fogCache.has(key)){
   const distance=Math.max(Math.abs(x-cam.x),Math.abs(z-cam.z));
   const mist=clamp((distance-620)/((range-1)*tile-620),0,1);
   fogCache.set(key,mist*mist*(3-2*mist));
  }
  return fogCache.get(key);
 }
 const hcache=new Map(),h=(ix,iz)=>{const k=ix+','+iz;if(!hcache.has(k))hcache.set(k,Math.max(0,height(ix*tile,iz*tile)));return hcache.get(k);};
 for(let iz=-range;iz<=range;iz++)for(let ix=-range;ix<=range;ix++){
  const gx=cx+ix,gz=cz+iz,x=gx*tile,z=gz*tile;
  const pts=[[x,h(gx,gz),z],[x+tile,h(gx+1,gz),z],[x+tile,h(gx+1,gz+1),z+tile],[x,h(gx,gz+1),z+tile]];
  const view=pts.map(cameraPoint);
  if(view.every(p=>p[2]<2)||view.every(p=>p[0]<-p[2]*W/F*.55-5)||view.every(p=>p[0]>p[2]*W/F*.55+5)||view.every(p=>p[1]<-p[2]*H/F*.65-5)||view.every(p=>p[1]>p[2]*H/F*.65+5))continue;
  const mean=pts.reduce((n,p)=>n+p[1],0)/4,noise=rnd(gx,gz)-.5;
  const water=mean<.6,coast=mean<18&&Math.hypot(x/5400,(z-650)/7500)>.82;
  const col=water?[31,124,157]:coast?[202,184,131]:mean<115?[108,155,105]:[117,146,105];
  const mist=pts.map(v=>mistAt(v[0],v[2]));
  for(const [a,b,c] of [[0,1,2],[0,2,3]]){
   const east=(b===1?pts[b][1]-pts[a][1]:pts[b][1]-pts[c][1])/tile;
   const north=(b===1?pts[c][1]-pts[b][1]:pts[c][1]-pts[a][1])/tile;
   const light=((-east*sun[0]+sun[1]-north*sun[2])/Math.hypot(east,1,north)-sun[1])*47;
   const lit=col.map(v=>v+(water?0:light)+noise*6);
   const tint=fog=>lit.map((v,i)=>mix(v,haze[i],fog));
   const ids=[a,b,c];
   add(ids.map(i=>pts[i]),tint((mist[a]+mist[b]+mist[c])/3),false,water?2:1,ids.map(i=>tint(mist[i])));
  }
 }
 const rect=(x1,z1,x2,z2,y,c)=>{for(let z=z1;z<z2;z+=tile){const zz=Math.min(z+tile,z2);add([[x1,y,z],[x2,y,z],[x2,y,zz],[x1,y,zz]],c,true);}};
 rect(-45,-520,45,2020,3.14,'#59676a');rect(-38,-500,38,2000,3.20,'#48565e');
 rect(-35,-480,-33,1980,3.25,'#e4e9d9');rect(33,-480,35,1980,3.25,'#e4e9d9');
 for(let z=-430;z<1950;z+=110)rect(-1.2,z,1.2,z+54,3.26,'#f0eee0');
 for(const z of [-455,1900])for(let x=-28;x<=28;x+=8)rect(x,z,x+3,z+36,3.27,'#f6f2df');
 rect(38,25,142,47,3.21,'#6e7c7d');rect(95,-90,170,180,3.21,'#777f79');
 for(let i=0;i<3;i++){const x=107,z=-72+i*76;box(x,3,z,43,13,43,['#879d9c','#b6c5bb','#657e85'],add);}
 // Terrain grain is a continuous world-space material, not scattered decals.
 const detailCount=faces.filter(f=>f.material>0).length;
 const cell=245,tx=Math.floor(cam.x/cell),tz=Math.floor(cam.z/cell);treeEvidence={near:0,mid:0,far:0};
 for(let j=-11;j<=11;j++)for(let i=-11;i<=11;i++){
  const gx=tx+i,gz=tz+j,x=(gx+rnd(gx,gz))*cell,z=(gz+rnd(gz,gx))*cell,h=surface(x,z);
  if(h<20||Math.abs(x)<215&&z>-650&&z<2200)continue;
  const p=cameraPoint([x,h,z]);if(p[2]<2||p[2]>3500||Math.abs(p[0])>p[2]*W/F*.65+45)continue;
  const mist=mistAt(x,z);if(mist>.97)continue;
  const size=7+rnd(gx,gz+7)*10;
  const dist=Math.hypot(x-cam.x,h-cam.y,z-cam.z),detail=dist<560?2:dist<1250?1:0;
  treeEvidence[detail===2?'near':detail===1?'mid':'far']++;
  for(const tree of treeGeometry(x,h,z,size,rnd(gx+7,gz+3),detail)){
   if(mist>.08){
    const rgb=tree.color.slice(1).match(/../g).map((v,i)=>Math.round(mix(parseInt(v,16),haze[i],mist)));
    tree.color='rgb('+rgb.join(',')+')';
   }
   faces.push(tree);
  }
 }
 // Grounded aircraft gets a small contact shadow, integrated with world depth.
 if(!crash&&visual.ground){
  const g=surface(visual.x,visual.z),run=runway(visual.x,visual.z),p=[];
  for(let i=0;i<32;i++){const a=i*tau/32,x=visual.x+jetBasis.right[0]*Math.cos(a)*3.8+jetBasis.forward[0]*Math.sin(a)*6.4,z=visual.z+jetBasis.right[2]*Math.cos(a)*3.8+jetBasis.forward[2]*Math.sin(a)*6.4;p.push([x,surface(x,z)+.32,z]);}
  add(p,run?'#39474c':'#466d4d',true);
 }
 const gate=course&&COURSE_GATES[course.index];
 if(gate&&!crash)drawGate(gate,add);
 if(depthWorld&&depthWorld.draw(faces,cameraPoint,W,H,F,D)){
  ctx.drawImage(depthWorld.canvas,0,0,W,H);worldEvidence={renderer:'webgl-depth',faces:faces.length,detailCount};
 }else{
  for(const f of fallbackFaces(faces,cam,cameraPoint)){
   const color=Array.isArray(f.color)?'rgb('+f.color.map(Math.round).join(',')+')':f.color;
   face(f.pts,color,f.prop?null:color);
  }
  worldEvidence={renderer:'canvas-occlusion',faces:faces.length,detailCount};
 }
}
function drawGate({x,y,z,radius,nx,nz},add){
 const segments=36;
 const point=(angle,r)=>[x+nz*Math.cos(angle)*r,y+Math.sin(angle)*r,z-nx*Math.cos(angle)*r];
 for(let i=0;i<segments;i++){
  const a=i*tau/segments,b=(i+1)*tau/segments;
  add([point(a,radius),point(b,radius),point(b,radius+6),point(a,radius+6)],i%6<2?'#f9f3c4':'#80efcf',true);
 }
}

function showFlightPath(){
 if(mode!=='play'||visual.ground)return;
 const {x,y,z,speed,vy}=visual,{forward}=jetBasis;
 const lookAhead=1.7,v=cameraPoint([x+forward[0]*speed*lookAhead,y+vy*lookAhead,z+forward[2]*speed*lookAhead]);
 if(v[2]<2)return;
 const [px,py]=screen(v);
 ctx.beginPath();ctx.arc(px,py,5,0,tau);
 ctx.moveTo(px-11,py);ctx.lineTo(px-5,py);
 ctx.moveTo(px+5,py);ctx.lineTo(px+11,py);
 ctx.moveTo(px,py-5);ctx.lineTo(px,py-10);
 ctx.strokeStyle='#132e3c';ctx.lineWidth=3.5;ctx.stroke();
 ctx.strokeStyle='#c2f8e6';ctx.lineWidth=1.25;ctx.stroke();
}

function guideToGate(){
 const gate=course&&COURSE_GATES[course.index];
 if(!gate||mode!=='play')return;
 const v=cameraPoint([gate.x,gate.y,gate.z]);
 const insetX=Math.max(32,W*.08),insetY=Math.max(65,H*.16);
 if(v[2]>2){
  const [x,y]=screen(v);
  if(x>insetX&&x<W-insetX&&y>insetY&&y<H-insetY)return;
 }
 const dx=v[0],dy=-v[1],angle=Math.hypot(dx,dy)<.01?Math.PI:Math.atan2(dy,dx);
 const c=Math.cos(angle),n=Math.sin(angle),rx=W*.5-insetX,ry=Math.max(12,H*.5-insetY);
 const edge=1/Math.max(Math.abs(c)/rx,Math.abs(n)/ry);
 ctx.save();ctx.translate(W*.5+c*edge,H*.5+n*edge);ctx.rotate(angle);
 ctx.beginPath();ctx.moveTo(-8,-7);ctx.lineTo(4,0);ctx.lineTo(-8,7);
 ctx.strokeStyle='#112b3b';ctx.lineWidth=5;ctx.lineJoin='round';ctx.stroke();
 ctx.strokeStyle='#a0f5dc';ctx.lineWidth=2;ctx.stroke();ctx.restore();
}

function box(x,y,z,w,h,d,c,add){
 const a=[x,y,z],b=[x+w,y,z],e=[x+w,y,z+d],f=[x,y,z+d],top=p=>[p[0],p[1]+h,p[2]];
 const sides=[[a,b,top(b),top(a)],[b,e,top(e),top(b)],[e,f,top(f),top(e)],[f,a,top(a),top(f)],[top(a),top(b),top(e),top(f)]];
 for(let i=0;i<sides.length;i++)add(sides[i],i===4?c[1]:c[i%3],true);
}
// Original low-poly F-35A-inspired silhouette. +Z is nose; no imported assets.
const mesh=[];
const m=(c,...p)=>mesh.push({c,p});
const gray='#8b9ca5',light='#b4c1c7',dark='#536873',edge='#697e88';
m(light,[0,.2,8],[-1.1,.55,4],[-1.6,.65,0],[0,1.15,1],[1.6,.65,0],[1.1,.55,4]);
m(gray,[0,.2,8],[-1.1,.55,4],[-1.6,.65,0],[-1.65,-.55,-4],[0,-.65,-5],[0,-.4,4]);
m(edge,[0,.2,8],[1.1,.55,4],[1.6,.65,0],[1.65,-.55,-4],[0,-.65,-5],[0,-.4,4]);
m(gray,[-1.6,.65,0],[0,1.15,1],[1.6,.65,0],[1.65,.42,-4],[0,.75,-5],[-1.65,.42,-4]);
m(dark,[-1.65,-.55,-4],[1.65,-.55,-4],[1.65,.42,-4],[-1.65,.42,-4]);
for(const side of [-1,1]){
 const p=(x,y,z)=>[x*side,y,z];
 // Shared hinge vertices meet the movable panels exactly at neutral.
 m(light,p(1.1,.25,2.5),p(5.35,.05,-1.4),p(5.16,.045,-2.25),p(2.4,.18,-2.38),p(2.4,.18,-3.1),p(1.5,.3,-4));
 m(dark,p(1.1,.14,2.5),p(5.35,-.06,-1.4),p(5.16,-.065,-2.25),p(2.4,.07,-2.38),p(2.4,.07,-3.1),p(1.5,-.12,-4));
 m(gray,p(1.15,.5,-2.6),p(1.8,2.65,-4.1),p(1.98,2.55,-4.83),p(1.32,.51,-4.22));
 m('#d9e2de',p(3.38,.145,-.30),p(3.67,.132,-.55),p(3.47,.143,-.93),p(3.18,.157,-.68));
 m('#6dc3bc',p(3.45,.143,-.36),p(3.62,.136,-.49),p(3.41,.147,-.87),p(3.26,.154,-.73));
 m(dark,p(1.2,.38,1.9),p(1.75,.35,1.2),p(1.75,-.25,-.4),p(1.2,-.2,.2));
}
m('#183d50',[0,1.55,3.25],[-.75,.83,3.8],[-.82,1.02,.75],[0,1.43,.45],[.82,1.02,.75],[.75,.83,3.8]);
m('#5c97a6',[0,1.55,3.25],[.75,.83,3.8],[.82,1.02,.75],[0,1.43,.45]);
function jetPoint(v){const [x,y,z]=v,{right,up,forward}=jetBasis;return [visual.x+right[0]*x+up[0]*y+forward[0]*z,visual.y+gearLift+right[1]*x+up[1]*y+forward[1]*z,visual.z+right[2]*x+up[2]*y+forward[2]*z];}
function jet(){
 const gear=gearGeometry(visual.gear??0);gearLift=(GEAR_STANCE-2)*(visual.gear??0);
 if(visual.ground){for(const w of gear.wheels)for(const local of w.points){const p=jetPoint(local);gearLift=Math.max(gearLift,surface(p[0],p[2])-p[1]+gearLift);}
  gearLift=clamp(gearLift,0,2);}
 if(qaMode){const projected=pts=>pts.map(p=>screen(cameraPoint(jetPoint(p))));const bodyBottom=Math.max(...projected(mesh.flatMap(o=>o.p)).map(p=>p[1]));gearEvidence={extension:visual.gear??0,target:!!s.gearDown,wheels:gear.wheels.length,lift:gearLift,clearance:gear.wheels.map(w=>Math.min(...w.points.map(local=>{const p=jetPoint(local);return p[1]-surface(p[0],p[2]);}))),bodyBottom,mainWheels:gear.wheels.slice(0,2).map(w=>{const p=projected(w.points);return {left:Math.min(...p.map(v=>v[0])),right:Math.max(...p.map(v=>v[0])),top:Math.min(...p.map(v=>v[1])),bottom:Math.max(...p.map(v=>v[1]))};})};}
 const moving=controlGeometry(visual);
 if(qaMode)surfaceEvidence=Object.fromEntries(moving.surfaces.map(o=>[o.name,{angle:o.angle,hinge:o.hinge,rest:o.rest,moved:o.moved,screen:o.moved.map(p=>screen(cameraPoint(jetPoint(p))))}]));
 const f=[...mesh,...moving.faces,...gear.faces].map(o=>({c:o.c,p:o.p.map(jetPoint),gear:o.gear,surface:o.surface}));f.sort((a,b)=>{const avg=q=>q.p.reduce((n,v)=>n+cameraPoint(v)[2],0)/q.p.length;return avg(b)-avg(a);});
 for(const q of f){
  const [a,b,c]=q.p;
  const normal=normalize(cross3(b.map((v,i)=>v-a[i]),c.map((v,i)=>v-a[i])));
  const visibleSide=normal.reduce((n,v,i)=>n+v*([cam.x,cam.y,cam.z][i]-a[i]),0)<0?-1:1;
  const direct=Math.max(0,visibleSide*normal.reduce((n,v,i)=>n+v*sun[i],0));
  const material=q.c.match(/[0-9a-f]{2}/gi);
  const color=material?.length===3?'rgb('+material.map((v,i)=>Math.round(clamp(parseInt(v,16)*(.72+.42*direct)+[9,14,19][i],0,255))).join(',')+')':q.c;
  face(q.p,color,q.gear?null:q.surface?'#536874':'#526776');
 }
 const nozzle=[];for(let i=0;i<12;i++){const a=i*tau/12;nozzle.push(jetPoint([Math.cos(a)*.79,Math.sin(a)*.79,-4.35]));}
 face(nozzle,'#273d48','#889fa8');
 for(let i=0;i<12;i++){
  const a=i*tau/12,point=(r,z)=>jetPoint([Math.cos(a)*r,Math.sin(a)*r,z]);
  line3(point(.58,-4.43),point(.77,-4.36),i%3===0?'#c5d4d5':'#657b86',1.15);
 }
 const glow=clamp(visual.throttle,0,1),after=visual.boost;
 if(glow>.1){const ring=[];for(let i=0;i<24;i++){const a=i*tau/24;ring.push(jetPoint([Math.cos(a)*.51,Math.sin(a)*.51,-4.42]));}face(ring,after>.03?'#ffe8bc':'#b5e2ef');}
 drawExhaust(after);

}
// Project the continuous 3D plume envelope. Fill the entire silhouette
// with soft, axial gradients rather than opaque disconnected arrow shapes.
function drawExhaust(boost){
 const profile=exhaustProfile(boost,clock*26);exhaustEvidence={length:profile.length,layers:0,style:'continuous'};
 if(boost<.035)return;
 const base=cameraPoint(jetPoint([0,0,-4.44])),tip=cameraPoint(jetPoint([0,0,-4.42-profile.length]));
 if(base[2]<2||tip[2]<2)return;
 const [bx,by]=screen(base),[tx,ty]=screen(tip),dist=Math.hypot(tx-bx,ty-by);
 const hull=points=>{
  const sorted=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const half=list=>{const out=[];for(const p of list){while(out.length>1&&turn(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p);}return out.slice(0,-1);};
  return [...half(sorted),...half([...sorted].reverse())];
 };
 const layer=(width,reach,stops)=>{
  const points=[];
  for(const ring of profile.rings)for(let j=0;j<12;j++){
   const a=j*tau/12,r=ring.radius*width,p=cameraPoint(jetPoint([Math.cos(a)*r,Math.sin(a)*r,-4.42-profile.length*ring.t*reach]));
   if(p[2]>2)points.push(screen(p));
  }
  if(points.length<3)return;const outline=hull(points);if(outline.length<3)return;
  const end=cameraPoint(jetPoint([0,0,-4.42-profile.length*reach]));if(end[2]<2)return;const [ex,ey]=screen(end);
  const g=Math.hypot(ex-bx,ey-by)>2?ctx.createLinearGradient(bx,by,ex,ey):ctx.createRadialGradient(bx,by,0,bx,by,Math.max(3,F*.65/base[2]));
  for(const [pos,col] of stops)g.addColorStop(pos,col);
  ctx.fillStyle=g;ctx.beginPath();outline.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fill();exhaustEvidence.layers++;
 };
 layer(1.38,1,[[0,'rgba(255,156,65,.27)'],[.36,'rgba(255,117,43,.19)'],[1,'rgba(255,95,32,0)']]);
 layer(.94,.97,[[0,'rgba(255,226,173,.96)'],[.27,'rgba(255,180,100,.80)'],[.65,'rgba(232,130,72,.39)'],[1,'rgba(232,130,72,0)']]);
 layer(.53,.76,[[0,'rgba(229,245,255,.96)'],[.36,'rgba(206,222,255,.79)'],[.72,'rgba(255,226,188,.29)'],[1,'rgba(255,226,188,0)']]);
}
function effects(){
 const cue=speedPresentation(visual),boost=cue.boost,intensity=cue.flow;
 speedEvidence={...cue,streaks:0,focal:F,detailCount:worldEvidence?.detailCount??0};
 if(reduced)return;
 if(intensity>.025){
  // Peripheral airflow. Travel advances with true world distance rather
  // than time, and fades at either end of each streak's travel.
  const origin=[W*.5,H*.44],n=quality===1?66:42,travel=visual.distance??s.distance;
  ctx.lineCap='round';
  for(let i=0;i<n;i++){
   const a=rnd(i,3)*tau,phase=(travel/(205+rnd(i,17)*175)+rnd(i,8))%1;
   const r=.47+phase*.67,x=Math.cos(a)*W*.68,y=Math.sin(a)*H*.68;
   const xx=origin[0]+x*r,yy=origin[1]+y*r;
   const edge=clamp((r-.48)*4,0,1),fade=Math.sin(phase*Math.PI)*edge;
   if(fade<.04||xx<0||xx>W||yy<0||yy>H)continue;
   const length=(.025+.16*intensity)*(.45+phase*.75)*(1+boost*.28);
   ctx.strokeStyle='rgba(226,247,255,'+(fade*intensity*(.17+boost*.19))+')';
   ctx.lineWidth=.8+intensity*.9;ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx+x*length,yy+y*length);ctx.stroke();speedEvidence.streaks++;
  }
  ctx.lineCap='butt';
  // Restrained edge contrast, never blur or obscure the aircraft or HUD.
  const g=ctx.createRadialGradient(origin[0],origin[1],Math.min(W,H)*.26,origin[0],origin[1],Math.max(W,H)*.72);
  g.addColorStop(0,'rgba(14,37,54,0)');g.addColorStop(1,'rgba(14,37,54,'+(intensity*.20)+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 }
 const load=clamp((Math.abs(visual.rollRate)*.20+Math.abs(visual.pitchRate)*.29+Math.abs(Math.sin(visual.bank))*.42)*clamp(visual.speed/150,0,1),0,1);
 const vapor=clamp(load*.8+intensity*.42,0,1);
 if(vapor>.22&&!visual.ground){for(const side of [-1,1]){
  const a=jetPoint([side*5.15,.08,-2.0]),b=jetPoint([side*5.15,.08,-5.5-vapor*12]);
  line3(a,b,'rgba(245,251,255,'+((vapor-.22)*.57)+')',1.5);
 }}
}

// A separate impact state: the player no longer steers, but the world and
// debris keep moving for a short cinematic before the restart panel appears.
function beginCrash(){
 if(mode!=='play')return;
 mode='impact';resetInput();$('hud').hidden=true;$('overlay').hidden=true;
 crash=makeCrash(s,reduced);visual=s;
 crashView={heading:s.heading};
 if(!muted&&audio&&audio.state==='running'){
  try{
   const buf=audio.createBuffer(1,Math.floor(audio.sampleRate*.85),audio.sampleRate),v=buf.getChannelData(0);
   for(let i=0;i<v.length;i++)v[i]=(Math.random()*2-1)*Math.exp(-i/v.length*5);
   const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
   source.buffer=buf;filter.type='lowpass';filter.frequency.value=210;gain.gain.value=.20;source.connect(filter);filter.connect(gain);gain.connect(audio.destination);source.start();
  }catch{}
 }
 updateCrashCamera();
}
const normalize=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d);};
const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function updateCrashCamera(){
 // Cut to an impact-wide shot: the normal chase boom is too close when
 // the jet strikes nose-down. Hold a stable, elevated three-quarter view.
 const t=1-Math.exp(-crash.age*1.4),h=crashView.heading,back=76+t*24,side=32+t*10;
 cam.x=crash.x-Math.sin(h)*back+Math.cos(h)*side;
 cam.z=crash.z-Math.cos(h)*back-Math.sin(h)*side;
 cam.y=Math.max(crash.y+32+t*9,surface(cam.x,cam.z)+12);
 const target=[crash.x+Math.sin(h)*8,crash.y+9+t*5,crash.z+Math.cos(h)*8];
 cam.forward=normalize(target.map((v,i)=>v-[cam.x,cam.y,cam.z][i]));
 cam.right=normalize(cross3([0,1,0],cam.forward));cam.up=normalize(cross3(cam.forward,cam.right));
}
function drawExplosion(crash){
 const t=crash.age,scale=crash.scale??1,eye=[cam.x,cam.y,cam.z],origin=[crash.x,crash.y+2*scale,crash.z];
 const p=cameraPoint(origin);
 if(p[2]>2&&terrainVisible(eye,origin)&&t<(crash.kind==='round'?.18:crash.water?.85:1.45)){
  const [x,y]=screen(p),r=clamp(F*scale*(crash.water?4+16*(1-Math.exp(-t*4)):7+35*(1-Math.exp(-t*4)))/p[2],1,Math.max(W,H)*.55),fade=crash.kind==='round'?1-clamp(t/.18,0,1):1-clamp((t-.28)/1.17,0,1);
  const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,255,220,'+fade+')');g.addColorStop(.28,'rgba(255,223,115,'+fade+')');g.addColorStop(.58,'rgba(255,123,28,'+(fade*.95)+')');g.addColorStop(1,'rgba(186,42,8,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  if(crash.kind!=='round'&&t<.78){
   for(let i=0;i<(reduced?3:7);i++){
    const a=rnd(i,17)*tau,offset=r*(.18+.37*rnd(i,27)),rr=r*(.23+.24*rnd(i,39)),xx=x+Math.cos(a)*offset,yy=y+Math.sin(a)*offset*.72-r*t*.25;
    const b=ctx.createRadialGradient(xx,yy,0,xx,yy,rr),alpha=fade*(1-t/.9)*.63;
    b.addColorStop(0,'rgba(255,218,144,'+alpha+')');b.addColorStop(.35,'rgba(248,131,48,'+(alpha*.8)+')');b.addColorStop(1,'rgba(115,45,17,0)');
    ctx.fillStyle=b;ctx.beginPath();ctx.arc(xx,yy,rr,0,tau);ctx.fill();
   }
  }
 }
 if(crash.water){
  const ring=(cx,cz,age,size)=>{if(age<0||age>1.7)return;const r=(size+age*48)*scale;for(let k=0;k<40;k++){const a=k*tau/40,b=(k+1)*tau/40;line3([cx+Math.cos(a)*r,.20,cz+Math.sin(a)*r*.72],[cx+Math.cos(b)*r,.20,cz+Math.sin(b)*r*.72],'rgba(225,248,253,'+(.62*(1-age/1.7))+')',2);}};
  ring(crash.x,crash.z,t,2);for(const p of crash.items)if(p.kind==='metal'&&p.skipAt!==undefined)ring(p.skipX,p.skipZ,t-p.skipAt,1);
 }
 const visible=crash.items.filter(p=>p.age<p.life).map(p=>({p,v:cameraPoint([p.x,p.y,p.z])})).filter(o=>o.v[2]>2).sort((a,b)=>b.v[2]-a.v[2]);
 for(const {p,v} of visible){
  if(!terrainVisible(eye,[p.x,p.y,p.z]))continue;
  const [x,y]=screen(v),life=1-p.age/p.life;
  const r=clamp(F*p.size*(p.kind==='smoke'?1+p.age*.8:p.kind==='fire'?1+p.age*.5:1)/v[2],.5,Math.max(W,H)*.35);
  if(x<-r*2||x>W+r*2||y<-r*2||y>H+r*2)continue;
  ctx.save();ctx.translate(x,y);
  if(p.kind==='metal'){
   ctx.rotate(p.angle);ctx.fillStyle='#4d565b';ctx.strokeStyle='#a1a5a0';ctx.lineWidth=.7;
   ctx.beginPath();ctx.moveTo(-r,-r*.4);ctx.lineTo(r,-r*.15);ctx.lineTo(r*.35,r*.6);ctx.lineTo(-r*.5,r*.35);ctx.closePath();ctx.fill();ctx.stroke();
   if(p.age<.85){ctx.fillStyle='rgba(255,153,55,'+(life*.8)+')';ctx.fillRect(-r*.7,-r*.2,r*.5,r*.25);}
  }else if(p.kind==='spark'){
   ctx.rotate(p.angle);ctx.strokeStyle='rgba(255,209,105,'+life+')';ctx.lineWidth=clamp(r,1,3);ctx.beginPath();ctx.moveTo(-r*3,0);ctx.lineTo(r,0);ctx.stroke();
  }else{
   const g=ctx.createRadialGradient(0,0,0,0,0,r);
   if(p.kind==='spray'){g.addColorStop(0,'rgba(235,252,255,'+(life*.85)+')');g.addColorStop(.45,'rgba(175,224,235,'+(life*.65)+')');g.addColorStop(1,'rgba(116,187,207,0)');}
   else if(p.kind==='fire'){g.addColorStop(0,'rgba(255,235,150,'+(life*.9)+')');g.addColorStop(.45,'rgba(250,100,24,'+(life*.82)+')');g.addColorStop(1,'rgba(170,45,10,0)');}
   else{const alpha=Math.min(.72,life*.92)*clamp(p.age*2.5,0,1);g.addColorStop(0,'rgba(47,47,48,'+alpha+')');g.addColorStop(.55,'rgba(79,76,70,'+(alpha*.7)+')');g.addColorStop(1,'rgba(90,85,80,0)');}
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.fill();
  }
  ctx.restore();
 }
}


function drawCombat(){
 const eye=[cam.x,cam.y,cam.z],visible=p=>terrainVisible(eye,p);
 const soft=(p,r,stops)=>{
  const v=cameraPoint(p);if(v[2]<2||!visible(p))return;const [x,y]=screen(v),radius=clamp(F*r/v[2],.65,Math.max(W,H)*.22);
  if(x<-radius||x>W+radius||y<-radius||y>H+radius)return;
  const g=ctx.createRadialGradient(x,y,0,x,y,radius);for(const [i,c] of stops)g.addColorStop(i,c);ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,radius,0,tau);ctx.fill();
 };
 for(const b of combat.bursts)drawExplosion(b);
 for(const q of combat.smoke){const life=1-q.age/q.life,alpha=life*.24;soft(q.p,q.size+q.age*2.5,[[0,'rgba(224,229,226,'+alpha+')'],[.6,'rgba(186,199,201,'+(alpha*.5)+')'],[1,'rgba(186,199,201,0)']]);}
 for(const m of combat.missiles){
  if(!visible(m.p))continue;
  const dir=m.dir,p=m.p,back=p.map((x,i)=>x-dir[i]*1.4),tail=p.map((x,i)=>x-dir[i]*5.8);
  const u=normalize(cross3(Math.abs(dir[1])>.94?[1,0,0]:[0,1,0],dir)),v=normalize(cross3(dir,u));
  const ring=(pos,r)=>Array.from({length:6},(_,i)=>pos.map((x,k)=>x+r*(u[k]*Math.cos(i*tau/6)+v[k]*Math.sin(i*tau/6))));
  const a=ring(back,.24),b=ring(p,.24),nose=p.map((x,i)=>x+dir[i]*.9);
  for(let i=0;i<6;i++){const j=(i+1)%6;face([a[i],a[j],b[j],b[i]],i%2?'#a6b5bb':'#d2d8d5');face([b[i],b[j],nose],'#c5cfce');}
  for(let i=0;i<4;i++){const a=i*tau/4,side=u.map((x,k)=>x*Math.cos(a)+v[k]*Math.sin(a));face([back,back.map((x,k)=>x+side[k]*.58),p.map((x,k)=>x+side[k]*.15)],'#7e949f');}
  const q=cameraPoint(back),e=cameraPoint(tail);
  if(q[2]>2&&e[2]>2){
   const [x,y]=screen(q),[xx,yy]=screen(e),r=clamp(F*.28/q[2],.7,11),len=Math.hypot(xx-x,yy-y);
   if(len>.5){const g=ctx.createLinearGradient(x,y,xx,yy);g.addColorStop(0,'rgba(255,244,211,.95)');g.addColorStop(.36,'rgba(255,178,79,.77)');g.addColorStop(1,'rgba(240,108,38,0)');
    ctx.strokeStyle=g;ctx.lineWidth=r*2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.stroke();ctx.lineCap='butt';}
   soft(back,.52,[[0,'rgba(255,246,220,.85)'],[.4,'rgba(255,175,86,.45)'],[1,'rgba(255,145,54,0)']]);
  }
  for(let i=1;i<m.trail.length;i++){const a=m.trail[i-1],b=m.trail[i];if(a.age>1||!visible(b.p))continue;line3(a.p,b.p,'rgba(222,232,231,'+(.23*(1-a.age))+')',1.5);}
 }
 for(const r of combat.rounds)if(r.tracer&&visible(r.p)){
  const back=r.p.map((x,i)=>x-r.dir[i]*10);
  line3(back,r.p,'rgba(255,169,58,.64)',2.3);line3(back,r.p,'rgba(255,245,195,.94)',.9);
 }
 for(const q of combat.shells){const v=cameraPoint(q.p);if(v[2]<2||!visible(q.p))continue;const [x,y]=screen(v),r=clamp(F*.18/v[2],.7,5);ctx.save();ctx.translate(x,y);ctx.rotate(q.angle);ctx.fillStyle='#c5a16a';ctx.fillRect(-r,-r*.35,2*r,r*.7);ctx.fillStyle='#e0c48b';ctx.fillRect(r*.35,-r*.35,r*.35,r*.7);ctx.restore();}
}
function drawWeaponFlashes(){
 for(const f of combat.flashes){
  const v=cameraPoint(f.p);if(v[2]<2)continue;const [x,y]=screen(v),life=1-f.age/f.life,r=clamp(F*f.size/v[2],2,35);
  const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,252,228,'+life+')');g.addColorStop(.35,'rgba(255,198,102,'+(life*.8)+')');g.addColorStop(1,'rgba(255,123,25,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
 }
}
function drainWeaponAudio(){
 const events=combat.sounds.splice(0);if(!events.length||muted||!audio||audio.state!=='running'||!weaponAudio)return;
 for(const kind of events){
  const source=audio.createBufferSource(),gain=audio.createGain(),filter=audio.createBiquadFilter(),t=audio.currentTime;
  source.buffer=weaponAudio.buffer;filter.type='lowpass';filter.frequency.value=kind==='gun'?2100:kind==='launch'?850:360;
  const length=kind==='gun'?.055:kind==='launch'?.25:.62;
  gain.gain.setValueAtTime(kind==='gun'?.14:kind==='launch'?.21:.23,t);gain.gain.exponentialRampToValueAtTime(.001,t+length);
  source.connect(filter);filter.connect(gain);gain.connect(weaponAudio.bus);source.start(t,0,length);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
 }
}

function render(){F=crash?Math.min(W*.8,H*1.06):chaseFocal(W,H,reduced?155:visual.speed,reduced?0:visual.boost,visual.gear);sky();terrain();drawCombat();if(crash)drawExplosion(crash);else{jet();drawWeaponFlashes();effects();showFlightPath();guideToGate();}if(qaMode)canvas.dataset.flight=JSON.stringify({heading:visual.heading,bank:visual.bank,pitch:visual.pitch,rollRate:visual.rollRate,pitchRate:visual.pitchRate,turnRate:s.turnRate,camRight:cam.right,camForward:cam.forward,camLift:cam.lift,camSide:cam.side,camLead:cam.lead,camUp:cam.up,camRollLag:cam.rollLag,camPitchLag:cam.pitchLag,rollInput:controls.roll,pitchInput:controls.pitch,cloud:cloudEvidence,world:worldEvidence,trees:treeEvidence,combat:combatEvidence(combat),mode,crashAge:crash?.age??null,impactView:crash?cameraPoint([crash.x,crash.y+2,crash.z]):null,crashParticles:crash?.items.filter(p=>p.age<p.life).length??0,axes:jetBasis,x:visual.x,y:visual.y,z:visual.z,speed:visual.speed,ground:visual.ground,gear:gearEvidence,surfaces:surfaceEvidence,speedFX:speedEvidence,exhaust:exhaustEvidence,audio:{state:audio?.state??'off',wanted:audioWanted,muted,level:audioMix?.master?.gain.value??0,mix:audioMix?.values??null},agl:Math.max(0,visual.y-surface(visual.x,visual.z)-2),groundKind:s.groundKind,landings:s.landings,touchdown:s.touchdown,crashKind:s.crashKind,waterCrash:crash?.water??false,splashParticles:crash?.items.filter(p=>p.kind==='spray'&&p.age<p.life).length??0,skips:crash?.items.reduce((n,p)=>n+(p.skips??0),0)??0,boost:visual.boost,course:course&&{...course}});}
function hud(){
 const marker=$('course-readout');marker.hidden=!course;
 if(course)marker.textContent='GATE '+Math.min(course.index+1,COURSE_GATES.length)+' / '+COURSE_GATES.length+' · '+course.elapsed.toFixed(1)+' s';
 const alt=Math.max(0,s.y-surface(s.x,s.z)-2);$('speed').textContent=Math.round(s.speed*1.944);$('alt').textContent=Math.round(alt*3.281);$('heading').textContent=String(Math.round((s.heading*180/Math.PI+360)%360)%360).padStart(3,'0')+'°';$('power').textContent=Math.round(s.throttle*100)+'%';$('thrust').style.width=s.throttle*100+'%';
 const vertical=Math.round(s.vy*1.9685)*100;
 $('hud').toggleAttribute('data-warning',!s.ground&&(alt<45||s.speed<76));
 $('vertical').textContent=!s.ground&&Math.abs(vertical)>=300?(vertical>0?'+':'−')+Math.abs(vertical).toLocaleString('en-AU')+' FT/MIN':'';
 $('gear-status').textContent=!s.ground&&s.gear>.98?'GEAR DOWN':'';$('state').textContent=s.ground?(s.landingTimer>.1?(s.touchdown==='rough'?'ROUGH LANDING':'TOUCHDOWN'):s.speed>(s.groundKind==='grass'?68:57)?'PULL UP':s.groundKind==='grass'?'ON GRASS':'ON RUNWAY'):s.speed<76?'LOW SPEED':alt<45?'LOW ALTITUDE':s.throttle>.83?'AFTERBURNER':'';}
function resetInput(){fireCancel(combat);fingers.clear();keys.clear();controls.roll=0;controls.pitch=0;}
function start(air,timed=false){crash=null;crashView=null;combat=createCombat();s=spawn(air);
 course=timed?{index:0,elapsed:0}:null;
 if(timed)Object.assign(s,COURSE_START);
 if(air&&!timed&&qaMode&&['localhost','127.0.0.1'].includes(location.hostname)){const q=new URLSearchParams(location.search).get('approach');if(['runway','grass','water','rough','gear-approach'].includes(q)){s.x=q==='water'?7000:q==='grass'?100:q==='rough'?300:0;s.z=500;s.y=surface(s.x,s.z)+2.1;s.speed=q==='rough'?82:84;s.pitch=q==='rough'?-.19:.04;s.vy=q==='rough'?-14:-3;s.throttle=.12;if(q==='gear-approach'){s.y=surface(s.x,s.z)+62;s.speed=110;s.pitch=-.10;s.vy=-11;s.throttle=.38;}}}previous={...s};visual=s;controls.throttle=s.throttle;resetInput();mode='play';$('overlay').hidden=true;$('hud').hidden=false;acc=0;canvas.focus({preventScroll:true});camera(0,true);hud();}
function menu(kind){
 mode=kind;
 resetInput();
 $('overlay').hidden=false;
 $('overlay').scrollTop=0;
 $('hud').hidden=true;
 $('air').textContent=kind==='pause'?'RESUME FLIGHT  →':'FREE FLIGHT  ↗';
 $('ground').textContent=kind==='pause'?'RESTART RUNWAY  →':'RUNWAY START  →';
 $('course').textContent=course?'RETRY COASTAL RUN':'COASTAL RUN';
 showCourseHint();
 $('message').textContent=kind==='complete'?'Coastal Run complete in '+courseTime(course.elapsed)+'.'
  :kind==='pause'?'Flight paused. Resume when ready.'
  :s.crashKind==='water'?'Water impact. Find dry land for your next approach.'
  :'Flight ended. Try a gentler approach or head back into the sky.';
 if(document.hasFocus())$('air').focus({preventScroll:true});
 applyPendingUpdate();
}
$('air').onclick=()=>{if(mode==='pause'){mode='play';$('overlay').hidden=true;$('hud').hidden=false;previous={...s};visual=s;acc=0;canvas.focus({preventScroll:true});}else start(true);};$('ground').onclick=()=>start(false);$('course').onclick=()=>start(true,true);$('pause').onclick=()=>menu('pause');
// Layered jet audio: turbine roar, exhaust rumble and speed-driven wind.
 // Use the system's default media route. Never bind a device/sink ID, which
 // can break Bluetooth switching. Browser gesture activation remains required.
function syncAudioButton(){
 const button=$('sound');button.textContent=!audioWanted?'SOUND OFF':audio?.state==='running'&&!muted?'SOUND ON':audioStarting?'SOUND …':'TAP FOR SOUND';
 button.setAttribute('aria-pressed',String(audioWanted&&!muted));
}
async function enableAudio(){
 if(audioStarting)return;audioStarting=true;syncAudioButton();
 try{
  if(!audio||audio.state==='closed'){
   const A=window.AudioContext||window.webkitAudioContext;if(!A)throw Error('Web Audio unavailable');
   audio=new A({latencyHint:'playback'});
   const master=audio.createGain();master.gain.value=0;
   const limiter=audio.createDynamicsCompressor();limiter.threshold.value=-14;limiter.knee.value=14;limiter.ratio.value=5;limiter.attack.value=.008;limiter.release.value=.22;
   master.connect(limiter);limiter.connect(audio.destination);soundGain=master;
   const fxBus=audio.createGain();fxBus.gain.value=.80;fxBus.connect(limiter);
   const noiseBuffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate),data=noiseBuffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   weaponAudio={bus:fxBus,buffer:noiseBuffer};
   const layer=(type,frequency,q=0)=>{
    const noise=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
    noise.buffer=noiseBuffer;noise.loop=true;filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;gain.gain.value=0;
    noise.connect(filter);filter.connect(gain);gain.connect(master);noise.start(Math.max(0,audio.currentTime),Math.random()*2);return {filter,gain};
   };
   const core=layer('lowpass',350,.4),wind=layer('highpass',550,.15),rumble=layer('lowpass',75,.6);
   const tone=audio.createOscillator(),toneGain=audio.createGain();tone.type='sine';tone.frequency.value=75;toneGain.gain.value=0;tone.connect(toneGain);toneGain.connect(master);tone.start();
   audioMix={master,core,wind,rumble,tone,toneGain,values:null};
   audio.onstatechange=()=>{muted=!audioWanted||audio.state!=='running';syncAudioButton();};
  }
  await audio.resume();muted=audio.state!=='running'||!audioWanted;
 }catch{muted=true;}finally{audioStarting=false;syncAudioButton();engine();}
}
function engine(){
 if(!audio||!audioMix)return;
 const t=audio.currentTime,a=audioMix,active=audioWanted&&!muted&&audio.state==='running'&&mode==='play';
 const m=engineMix(s);a.values=m;
 a.master.gain.setTargetAtTime(active?m.master:0,t,.10);
 if(!active)return;
 for(const [layer,level,hz] of [[a.core,m.core,m.coreHz],[a.wind,m.wind,m.windHz],[a.rumble,m.rumble,m.rumbleHz]]){
  layer.gain.gain.setTargetAtTime(level,t,.12);layer.filter.frequency.setTargetAtTime(hz,t,.12);
 }
 a.tone.frequency.setTargetAtTime(m.toneHz,t,.12);a.toneGain.gain.setTargetAtTime(m.tone,t,.12);
}
try{audioWanted=localStorage.getItem('jetfighter-sound')==='on';}catch{}
syncAudioButton();
$('sound').onclick=()=>{
 if(audioWanted&&audio?.state==='running'&&!muted){audioWanted=false;muted=true;try{localStorage.setItem('jetfighter-sound','off');}catch{}syncAudioButton();engine();return;}
 audioWanted=true;try{localStorage.setItem('jetfighter-sound','on');}catch{}enableAudio();
};
// A fresh play/touch gesture may unlock or recover interrupted audio,
// including after returning to the browser or switching headphones.
for(const event of ['pointerdown','keydown'])addEventListener(event,e=>{
 if(audioWanted&&!audioStarting&&audio?.state!=='running'&&e.target!==$('sound'))enableAudio();
},{passive:true});
addEventListener('focus',()=>{if(audioWanted&&audio?.state!=='running')syncAudioButton();});
canvas.addEventListener('pointerdown',e=>{if(mode!=='play'||e.button>0)return;const role=e.clientX>W*.39&&e.clientX<W*.61?'fire':e.clientX<W*.5?'stick':'throttle';if([...fingers.values()].some(f=>f.role===role))return;e.preventDefault();canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{role,x:e.clientX,y:e.clientY,throttle:controls.throttle});if(role==='fire')firePress(combat,e.pointerId);});
canvas.addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;e.preventDefault();const scale=clamp(Math.min(W,H)*.24,58,120);if(f.role==='fire'){if(Math.hypot(e.clientX-f.x,e.clientY-f.y)>Math.min(W,H)*.20)fireCancel(combat,e.pointerId);return;}if(f.role==='stick'){const axes=stickAxes(e.clientX-f.x,e.clientY-f.y,scale);controls.roll=axes.roll;controls.pitch=axes.pitch;}else controls.throttle=clamp(f.throttle+(f.y-e.clientY)/Math.max(100,H*.48),0,1);});
function release(e){const f=fingers.get(e.pointerId);if(f?.role==='stick'){controls.roll=0;controls.pitch=0;}else if(f?.role==='fire'){if(e.type==='pointerup'&&mode==='play')fireRelease(combat,e.pointerId,s,reduced);else fireCancel(combat,e.pointerId);}fingers.delete(e.pointerId);}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,release);
const used=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight','Escape','KeyP','KeyR','KeyQ','KeyE','KeyZ','KeyC','Space']);
addEventListener('keydown',e=>{
 const {code}=e;
 if(!used.has(code)||e.metaKey||e.altKey||(e.ctrlKey&&!code.startsWith('Control')))return;
 if((code==='Escape'||code==='KeyP')&&(mode==='play'||mode==='pause')){
  e.preventDefault();
  if(!e.repeat){
   if(mode==='play')menu('pause');
   else $('air').click();
  }
  return;
 }
 if(code==='KeyR'&&['play','pause','crash','complete'].includes(mode)){
  e.preventDefault();
  if(!e.repeat)start(course?true:!s.ground,!!course);
  return;
 }
 if(mode!=='play'||(code==='Space'&&e.target instanceof HTMLButtonElement))return;
 e.preventDefault();
 if(code==='Space'){
  if(!e.repeat)firePress(combat,'keyboard');
  return;
 }
 keys.add(code);
});addEventListener('keyup',e=>{if(e.code==='Space'){if(mode==='play')fireRelease(combat,'keyboard',s,reduced);else fireCancel(combat,'keyboard');}keys.delete(e.code);});addEventListener('blur',()=>{if(mode==='play')menu('pause');});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')menu('pause');});
function input(dt){const has=(...k)=>k.some(x=>keys.has(x));const r=Number(has('ArrowRight','KeyD'))-Number(has('ArrowLeft','KeyA'))+.56*(Number(has('KeyC'))-Number(has('KeyZ'))),p=Number(has('ArrowDown','KeyS'))-Number(has('ArrowUp','KeyW'));controls.throttle=clamp(controls.throttle+(Number(has('ShiftLeft','ShiftRight','KeyE'))-Number(has('ControlLeft','ControlRight','KeyQ')))*dt*.55,0,1);return {roll:r||controls.roll,pitch:p||controls.pitch,throttle:controls.throttle};}
camera(0,true);
function frame(now){const dt=Math.min(.08,(now-last)/1000||0);last=now;clock+=dt;if(mode==='play'){acc+=dt;const cmd=input(dt);while(acc>=1/120){previous={...s};step(s,cmd,1/120);stepCombat(combat,s,1/120,reduced);acc-=1/120;
 if(course&&stepCourse(course,previous,s,1/120)){
  if(!courseBest||course.elapsed<courseBest){
   courseBest=course.elapsed;
   try{localStorage.setItem('jetfighter-course-best',String(courseBest));}catch{}
  }
  previous=s;acc=0;menu('complete');break;
 }}visual=interpolateFlight(previous,s,acc*120);camera(dt);hud();if(s.crash)beginCrash();}else if(mode==='impact'){stepCombat(combat,s,dt,reduced);if(updateCrash(crash,dt)){menu('crash');}else updateCrashCamera();}else if(mode==='menu'){camera(dt);}engine();drainWeaponAudio();const start=performance.now();render();renderMs=damp(renderMs,performance.now()-start,2,dt);if(renderMs>22)quality=0;else if(renderMs<9)quality=1;requestAnimationFrame(frame);}
requestAnimationFrame(frame);
// Fresh navigation comes from the network. Existing tabs check for updates
// on launch, foregrounding and periodically; never interrupt an active flight.
const loadedRelease=document.querySelector('meta[name="jetfighter-release"]').content;
let pendingRelease=null,updateBusy=false,updateQueued=false,swRegistration=null,lastUpdateCheck=0;
function applyPendingUpdate(){
 if(!pendingRelease||!['menu','crash'].includes(mode)||pendingRelease===loadedRelease)return;
 const next=pendingRelease;pendingRelease=null;
 // Prevent reload loops if a CDN edge has not caught up yet.
 try{const key='jetfighter-update-'+next;if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');}catch{}
 location.reload();
}
async function workerRelease(){
 const controller=navigator.serviceWorker.controller;if(!controller)return null;
 return new Promise(resolve=>{const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();resolve(null);},1500);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data?.release??null);};try{controller.postMessage({type:'GET_RELEASE'},[channel.port2]);}catch{clearTimeout(timer);channel.port1.close();resolve(null);}});
}
async function checkForUpdate(force=false){
 if(!swRegistration||!navigator.onLine||(!force&&Date.now()-lastUpdateCheck<15000))return;
 if(updateBusy){
  updateQueued ||= force;
  return;
 }
 lastUpdateCheck=Date.now();updateBusy=true;
 try{
  const manifest=await fetch('./release.json',{cache:'no-store'}).then(r=>r.ok?r.json():null);
  if(!manifest?.release||!/^[a-f0-9]{16}$/.test(manifest.release))return;
  if(manifest.release!==loadedRelease){
   await swRegistration.update().catch(()=>{});
   const active=await workerRelease();
   if(active===manifest.release){pendingRelease=active;document.documentElement.dataset.updateReady=active;applyPendingUpdate();}
  }else{pendingRelease=null;delete document.documentElement.dataset.updateReady;try{sessionStorage.removeItem('jetfighter-update-'+loadedRelease);}catch{}}
 }catch{}finally{
  updateBusy=false;
  if(updateQueued){
   updateQueued=false;
   void checkForUpdate(true);
  }
 }
}
if('serviceWorker'in navigator&&location.protocol!=='file:'){
 navigator.serviceWorker.addEventListener('controllerchange',()=>{setTimeout(()=>checkForUpdate(true),250);});
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
  swRegistration=reg;checkForUpdate(true);
  addEventListener('focus',()=>checkForUpdate(true));addEventListener('online',()=>checkForUpdate(true));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkForUpdate(true);});
  setInterval(()=>checkForUpdate(),60000);
 }).catch(()=>{});
}
