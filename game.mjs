import {clamp,mix,damp,wrap,spawn,step,height,runway,stickPitch,stickAxes,cloudPuffs,chasePose,chaseFocal,cameraSpace,aircraftBasis,interpolateFlight} from './flight.mjs';
const $=id=>document.getElementById(id), canvas=$('view'), ctx=canvas.getContext('2d',{alpha:false});
let W=0,H=0,D=1,F=1, s=spawn(true), cam={x:0,y:0,z:0,h:0,p:0,r:0}, mode='menu', last=0,acc=0, clock=0, renderMs=0, quality=1, controls={roll:0,pitch:0,throttle:.64}, fingers=new Map(), keys=new Set(), muted=true, audio=null, soundGain=null, engineFilter=null, engineTone=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const tau=Math.PI*2;
const qaMode=new URLSearchParams(location.search).has('qa');
let previous={...s}, visual=s, jetBasis=aircraftBasis(s);
const clouds=cloudPuffs();
let cloudEvidence=null;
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
 const grad=ctx.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#398fc9');grad.addColorStop(.75,'#a4d9ee');grad.addColorStop(1,'#e8f4dd');
 ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
 const vertical=([x,y])=>cam.forward[1]*F+cam.right[1]*(x-W*.5)+cam.up[1]*(H*.44-y);
 const corners=[[0,0],[W,0],[W,H],[0,H]],sea=[];
 for(let i=0;i<4;i++){const a=corners[i],b=corners[(i+1)%4],av=vertical(a),bv=vertical(b);if(av<=0)sea.push(a);if((av<=0)!==(bv<=0)){const t=av/(av-bv);sea.push([mix(a[0],b[0],t),mix(a[1],b[1],t)]);}}
 if(sea.length>=3){ctx.beginPath();sea.forEach((v,i)=>i?ctx.lineTo(...v):ctx.moveTo(...v));ctx.closePath();ctx.fillStyle='#75b4bd';ctx.fill();}
 // World-fixed cloud geometry uses exactly the same view transform as land.
 cloudEvidence=null;
 for(const bank of clouds){
  const v=cameraPoint(bank.center);if(v[2]<300)continue;
  const [x,y]=screen(v),margin=F*1500/v[2];if(x<-margin||x>W+margin||y<-margin||y>H+margin)continue;
  for(const puff of bank.puffs)face(puff,'rgba(255,255,250,.72)');
  if(qaMode&&!cloudEvidence){
   const puff=bank.puffs[1],a=puff[0],b=puff[10],p=cameraPoint(a),q=cameraPoint(b);
   if(p[2]>300&&q[2]>300)cloudEvidence={world:[a,b],screen:[screen(p),screen(q)],tangent:bank.tangent};
  }
 }
}
function terrain(){
 const tile=quality===1?260:360, range=quality===1?16:12, cx=Math.floor(cam.x/tile),cz=Math.floor(cam.z/tile), faces=[];
 for(let iz=-range;iz<=range;iz++)for(let ix=-range;ix<=range;ix++){
  const x=(cx+ix)*tile,z=(cz+iz)*tile;
  const mid=cameraPoint([x+tile/2,0,z+tile/2]);if(mid[2]<-tile*1.7||Math.abs(mid[0])>Math.max(tile*2,mid[2]*W/F*.7+tile*2))continue;
  const pts=[[x,z],[x+tile,z],[x+tile,z+tile],[x,z+tile]].map(([a,b])=>[a,Math.max(0,height(a,b)),b]);
  const h=pts.reduce((n,p)=>n+p[1],0)/4, noise=rnd(cx+ix,cz+iz), fog=clamp(mid[2]/6800,0,.86);
  let col;if(h<.6)col=[34+noise*9,129+noise*13,163+noise*12];else if(h<15)col=[198,191,139];else if(h<115)col=[95+noise*24,154+noise*18,108+noise*10];else col=[113+noise*25,151+noise*12,118+noise*16];
  const slope=(pts[1][1]-pts[3][1])*.06;const colors=col.map((v,i)=>Math.round(mix(v+slope,[167,204,205][i],fog)));
  faces.push({pts,depth:mid[2],color:'rgb('+colors.join(',')+')'});
 }
 faces.sort((a,b)=>b.depth-a.depth);
 for(const f of faces){face(f.pts,f.color,f.color);}
 // Runway surface and markings sit on the flat terrain, not on a screen overlay.
 const rect=(x1,z1,x2,z2,y,c)=>face([[x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2]],c);
 rect(-45,-520,45,2020,3.14,'#59676a');rect(-38,-500,38,2000,3.2,'#48565e');
 rect(-35,-480,-33,1980,3.25,'#e4e9d9');rect(33,-480,35,1980,3.25,'#e4e9d9');
 for(let z=-430;z<1950;z+=110)rect(-1.2,z,1.2,z+54,3.26,'#f0eee0');
 for(const z of [-455,1900])for(let x=-28;x<=28;x+=8)rect(x,z,x+3,z+36,3.27,'#f6f2df');
 // Taxiway, apron and hangars on the level strip.
 rect(38,25,142,47,3.21,'#6e7c7d');rect(95,-90,170,180,3.21,'#777f79');
 for(let i=0;i<3;i++){const x=107,z=-72+i*76;box(x,3,z,43,13,43,['#879d9c','#b6c5bb','#657e85']);}
 // Trees: only on land, outside the runway safety strip.
 const cell=440;const tx=Math.floor(cam.x/cell),tz=Math.floor(cam.z/cell);
 for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++){const x=(tx+i+rnd(tx+i,tz+j))*cell,z=(tz+j+rnd(tz+j,tx+i))*cell,h=height(x,z);if(h<20||Math.abs(x)<215&&z>-650&&z<2200)continue;const p=cameraPoint([x,h,z]);if(p[2]<40||p[2]>3500||Math.abs(p[0])>p[2]*W/F*.7)continue;const size=10+rnd(i,j)*14;face([[x-size,h,z],[x+size,h,z],[x,h+size*2.8,z]],'#427e65');face([[x,h,z-size],[x,h,z+size],[x,h+size*2.8,z]],'#568e69');}
}
function box(x,y,z,w,h,d,c){const a=[x,y,z],b=[x+w,y,z],e=[x+w,y,z+d],f=[x,y,z+d],top=p=>[p[0],p[1]+h,p[2]];const sides=[[a,b,top(b),top(a)],[b,e,top(e),top(b)],[e,f,top(f),top(e)],[f,a,top(a),top(f)],[top(a),top(b),top(e),top(f)]];sides.sort((a,b)=>cameraPoint(b[0])[2]-cameraPoint(a[0])[2]);for(let i=0;i<sides.length;i++)face(sides[i],i===sides.length-1?c[1]:c[i%3]);}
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
 m(light,p(1.1,.25,2.5),p(5.35,.05,-1.4),p(5.05,.04,-3.0),p(2.4,.18,-3.1),p(1.5,.3,-4));
 m(dark,p(1.1,.14,2.5),p(5.35,-.06,-1.4),p(5.05,-.07,-3),p(1.5,-.12,-4));
 m(edge,p(1.5,.25,-3.1),p(3.6,.1,-4.7),p(3.2,.1,-6),p(.9,.25,-5));
 m(gray,p(1.15,.5,-2.6),p(1.8,2.65,-4.1),p(2.15,2.45,-5.5),p(1.55,.42,-5.1));
 m(dark,p(1.2,.38,1.9),p(1.75,.35,1.2),p(1.75,-.25,-.4),p(1.2,-.2,.2));
}
m('#183d50',[0,1.55,3.25],[-.75,.83,3.8],[-.82,1.02,.75],[0,1.43,.45],[.82,1.02,.75],[.75,.83,3.8]);
m('#5c97a6',[0,1.55,3.25],[.75,.83,3.8],[.82,1.02,.75],[0,1.43,.45]);
function jetPoint(v){const [x,y,z]=v,{right,up,forward}=jetBasis;return [visual.x+right[0]*x+up[0]*y+forward[0]*z,visual.y+right[1]*x+up[1]*y+forward[1]*z,visual.z+right[2]*x+up[2]*y+forward[2]*z];}
function jet(){
 const f=mesh.map(o=>({c:o.c,p:o.p.map(jetPoint)}));f.sort((a,b)=>{const avg=q=>q.p.reduce((n,v)=>n+cameraPoint(v)[2],0)/q.p.length;return avg(b)-avg(a);});
 for(const q of f)face(q.p,q.c,'#627782');
 const nozzle=[];for(let i=0;i<12;i++){const a=i*tau/12;nozzle.push(jetPoint([Math.cos(a)*.79,Math.sin(a)*.79,-4.35]));}
 face(nozzle,'#293d48','#b3c3c5');
 const glow=clamp(visual.throttle,0,1),after=visual.boost;
 if(glow>.1){const ring=[];for(let i=0;i<12;i++){const a=i*tau/12;ring.push(jetPoint([Math.cos(a)*.51,Math.sin(a)*.51,-4.42]));}face(ring,after>0?'#fff3bd':'#b5e2ef');if(after>0){const length=2.0+after*6.2+Math.sin(clock*42)*.5;face([jetPoint([-.52,0,-4.4]),jetPoint([0,.5,-4.4]),jetPoint([0,0,-4.4-length]),jetPoint([0,-.5,-4.4])],'#ffbb65');face([jetPoint([-.22,0,-4.5]),jetPoint([.22,0,-4.5]),jetPoint([0,0,-4.8-length*.8])],'#eaffff');}}
 if(visual.ground||visual.speed<105){for(const x of [-1.1,1.1]){line3(jetPoint([x,-.4,-1]),jetPoint([x,-1.6,-1]),'#283b46',3);line3(jetPoint([x,-1.6,-1.35]),jetPoint([x,-1.6,-.55]),'#222d35',5);}line3(jetPoint([0,-.2,4]),jetPoint([0,-1.6,4]),'#283b46',3);}
}
function effects(){
 if(reduced)return;
 const boost=visual.boost, speed=clamp((visual.speed-100)/290,0,1), intensity=clamp(speed*.72+boost*.65,0,1);
 if(intensity>.02){
  ctx.strokeStyle='rgba(235,250,255,'+(intensity*.30)+')';ctx.lineWidth=1+boost*.65;
  for(let i=0;i<24;i++){const a=rnd(i,3)*tau,r=(clock*(.27+speed*.72+boost*.65)+rnd(i,8))%1;if(r<.55)continue;const x=Math.cos(a),y=Math.sin(a),xx=W*.5+x*W*r*.8,yy=H*.44+y*H*r*.85;ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx+x*W*.045*intensity,yy+y*H*.06*intensity);ctx.stroke();}
 }
 // Short wingtip condensation during hard manoeuvres; tied to the jet.
 const load=clamp((Math.abs(visual.rollRate)*.20+Math.abs(visual.pitchRate)*.29+Math.abs(Math.sin(visual.bank))*.42)*clamp(visual.speed/150,0,1),0,1);
 if(load>.35&&!visual.ground){for(const side of [-1,1]){line3(jetPoint([side*5.15,.08,-2.0]),jetPoint([side*5.15,.08,-5.5-load*7]),'rgba(245,251,255,'+((load-.35)*.6)+')',1.5);}}
}
function render(){F=chaseFocal(W,H,visual.speed,reduced?0:visual.boost);sky();terrain();jet();effects();if(qaMode)canvas.dataset.flight=JSON.stringify({heading:visual.heading,bank:visual.bank,pitch:visual.pitch,rollRate:visual.rollRate,pitchRate:visual.pitchRate,turnRate:s.turnRate,camRight:cam.right,camForward:cam.forward,camLift:cam.lift,camSide:cam.side,camLead:cam.lead,camUp:cam.up,camRollLag:cam.rollLag,camPitchLag:cam.pitchLag,rollInput:controls.roll,pitchInput:controls.pitch,cloud:cloudEvidence,axes:jetBasis,x:visual.x,y:visual.y,z:visual.z,speed:visual.speed,ground:visual.ground,boost:visual.boost});}
function hud(){const alt=Math.max(0,s.y-Math.max(0,height(s.x,s.z))-2);$('speed').textContent=Math.round(s.speed*1.944);$('alt').textContent=Math.round(alt*3.281);$('heading').textContent=String(Math.round((s.heading*180/Math.PI+360)%360)%360).padStart(3,'0')+'°';$('power').textContent=Math.round(s.throttle*100)+'%';$('thrust').style.width=s.throttle*100+'%';$('state').textContent=s.ground?(s.speed>67?'PULL UP':'ON RUNWAY'):s.speed<76?'LOW SPEED':alt<45?'LOW ALTITUDE':s.throttle>.83?'AFTERBURNER':'';}
function resetInput(){fingers.clear();keys.clear();controls.roll=0;controls.pitch=0;}
function start(air){s=spawn(air);previous={...s};visual=s;controls.throttle=s.throttle;resetInput();mode='play';$('overlay').hidden=true;$('hud').hidden=false;acc=0;camera(0,true);hud();}
function menu(kind){mode=kind;resetInput();$('overlay').hidden=false;$('hud').hidden=true;$('guide').hidden=kind==='crash';$('air').textContent=kind==='pause'?'RESUME FLIGHT  →':'FREE FLIGHT  ↗';$('ground').textContent=kind==='pause'?'RESTART RUNWAY  →':'RUNWAY START  →';$('message').textContent=kind==='crash'?'Flight ended. Try a gentler approach or head back into the sky.':kind==='pause'?'Flight paused. Resume when ready.':'The sky is yours. Find your line, open the throttle and feel the flight.';if(kind==='crash')$('guide').hidden=false;}
$('air').onclick=()=>{if(mode==='pause'){mode='play';$('overlay').hidden=true;$('hud').hidden=false;previous={...s};visual=s;acc=0;}else start(true);};$('ground').onclick=()=>start(false);$('pause').onclick=()=>menu('pause');
function engine(){if(muted||mode!=='play'){if(soundGain&&audio)soundGain.gain.setTargetAtTime(0,audio.currentTime,.07);return;}if(!audio)return;const t=audio.currentTime;soundGain.gain.setTargetAtTime(.009+s.throttle*.07+s.boost*.09,t,.08);engineFilter.frequency.setTargetAtTime(65+s.speed*.9+s.throttle*310+s.boost*400,t,.08);engineTone.frequency.setTargetAtTime(24+s.throttle*55+s.boost*22,t,.08);}
$('sound').onclick=async()=>{muted=!muted;$('sound').textContent=muted?'SOUND OFF':'SOUND ON';if(!muted){try{if(!audio){const A=window.AudioContext||window.webkitAudioContext;audio=new A();soundGain=audio.createGain();soundGain.gain.value=0;engineFilter=audio.createBiquadFilter();engineFilter.type='lowpass';const buf=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),data=buf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;const noise=audio.createBufferSource();noise.buffer=buf;noise.loop=true;noise.connect(engineFilter);engineTone=audio.createOscillator();engineTone.type='triangle';engineTone.connect(engineFilter);engineFilter.connect(soundGain);soundGain.connect(audio.destination);noise.start();engineTone.start();}await audio.resume();}catch{muted=true;$('sound').textContent='SOUND OFF';}}engine();};
canvas.addEventListener('pointerdown',e=>{if(mode!=='play'||e.button>0)return;const role=e.clientX<W*.5?'stick':'throttle';if([...fingers.values()].some(f=>f.role===role))return;e.preventDefault();canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{role,x:e.clientX,y:e.clientY,throttle:controls.throttle});});
canvas.addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;e.preventDefault();const scale=clamp(Math.min(W,H)*.24,58,120);if(f.role==='stick'){const axes=stickAxes(e.clientX-f.x,e.clientY-f.y,scale);controls.roll=axes.roll;controls.pitch=axes.pitch;}else controls.throttle=clamp(f.throttle+(f.y-e.clientY)/Math.max(100,H*.48),0,1);});
function release(e){const f=fingers.get(e.pointerId);if(f?.role==='stick'){controls.roll=0;controls.pitch=0;}fingers.delete(e.pointerId);}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,release);
const used=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight','Escape','KeyP','KeyR']);
addEventListener('keydown',e=>{if(!used.has(e.code))return;e.preventDefault();if(!e.repeat&&(e.code==='Escape'||e.code==='KeyP')){if(mode==='play')menu('pause');else if(mode==='pause')$('air').click();return;}if(!e.repeat&&e.code==='KeyR'&&mode!=='menu'){start(!s.ground);return;}keys.add(e.code);});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{if(mode==='play')menu('pause');});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')menu('pause');});
function input(dt){const has=(...k)=>k.some(x=>keys.has(x));const r=Number(has('ArrowRight','KeyD'))-Number(has('ArrowLeft','KeyA')),p=Number(has('ArrowDown','KeyS'))-Number(has('ArrowUp','KeyW'));controls.throttle=clamp(controls.throttle+(Number(has('ShiftLeft','ShiftRight'))-Number(has('ControlLeft','ControlRight')))*dt*.55,0,1);return {roll:r||controls.roll,pitch:p||controls.pitch,throttle:controls.throttle};}
camera(0,true);
function frame(now){const dt=Math.min(.08,(now-last)/1000||0);last=now;clock+=dt;if(mode==='play'){acc+=dt;const cmd=input(dt);while(acc>=1/120){previous={...s};step(s,cmd,1/120);acc-=1/120;}visual=interpolateFlight(previous,s,acc*120);camera(dt);hud();if(s.crash)menu('crash');}else if(mode==='menu'){camera(dt);}engine();const start=performance.now();render();renderMs=damp(renderMs,performance.now()-start,2,dt);if(renderMs>22)quality=0;else if(renderMs<9)quality=1;requestAnimationFrame(frame);}
requestAnimationFrame(frame);
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
