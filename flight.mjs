export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const mix=(a,b,t)=>a+(b-a)*t;
export const damp=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt));
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const runway=(x,z)=>Math.abs(x)<38&&z>-500&&z<2000;
export function height(x,z){
 const d=Math.hypot(x/5400,(z-650)/7500);
 const base=45+22*Math.sin(x*.0012)+18*Math.cos(z*.0014);
 const mountains=Math.max(0,Math.sin(x*.00077+z*.00028)*Math.cos(z*.00072-x*.00031))*440;
 const land=(base+mountains)*clamp((1-d)*3,0,1)-Math.max(0,d-.96)*110;
 const flat=clamp((Math.abs(x)-190)/650,0,1)+clamp((Math.abs(z-750)-1500)/650,0,1);
 return mix(3,land,clamp(flat,0,1));
}
export const TILE=190;
// Rendered surface matches the same fixed triangular grid at every quality.
export function surface(x,z){
 const ix=Math.floor(x/TILE),iz=Math.floor(z/TILE),a=x/TILE-ix,b=z/TILE-iz;
 const h=(i,j)=>Math.max(0,height(i*TILE,j*TILE));
 const h00=h(ix,iz),h11=h(ix+1,iz+1);
 return a>=b?h00+(h(ix+1,iz)-h00)*a+(h11-h(ix+1,iz))*b:h00+(h11-h(ix,iz+1))*a+(h(ix,iz+1)-h00)*b;
}
export function groundInfo(x,z,heading=0){
 const y=surface(x,z),d=8,hx=(surface(x+d,z)-surface(x-d,z))/(2*d),hz=(surface(x,z+d)-surface(x,z-d))/(2*d);
 return {y,kind:y<.6?'water':runway(x,z)?'runway':'grass',slope:Math.hypot(hx,hz),grade:hx*Math.sin(heading)+hz*Math.cos(heading)};
}
export function landingContact(s,g){
 if(g.kind==='water')return 'water';
 const sink=Math.max(0,-s.vy+s.speed*Math.cos(s.pitch)*g.grade),a=Math.abs(s.bank),p=s.pitch,strip=g.kind==='runway'&&Math.abs(Math.sin(s.heading))<.34;
 if(g.slope>.39||a>.65||p<-.40||p>.48||sink>(strip?26:20)||s.speed>(strip?155:125))return 'impact';
 return sink>(strip?8:6)||a>.23||p<-.15||s.speed>(strip?115:90)||g.slope>.16?'rough':'safe';
}
export function spawn(air=false){return {x:0,y:air?430:5,z:air?850:-340,heading:0,pitch:0,bank:0,speed:air?155:0,throttle:air?.64:0,boost:0,vy:0,ground:!air,crash:false,landings:0,distance:0,rolling:false,looping:false,rollRate:0,pitchRate:0,turnRate:0,bankTurn:0,axes:null,groundKind:air?null:'runway',touchdown:null,landingTimer:0,crashKind:null};}
const angleDamp=(a,b,k,dt)=>wrap(a+wrap(b-a)*(1-Math.exp(-k*dt)));
export function step(s,cmd,dt){
 if(s.crash)return;
 dt=clamp(dt,0,.05);
 const roll=clamp(cmd.roll||0,-1,1), pitch=clamp(cmd.pitch||0,-1,1);
 s.throttle=clamp(cmd.throttle,0,1);
 s.boost=damp(s.boost??0,clamp((s.throttle-.82)/.18,0,1),9,dt);
 const g0=s.ground?groundInfo(s.x,s.z,s.heading):null;
 s.landingTimer=Math.max(0,(s.landingTimer??0)-dt);
 const target=s.ground?(g0.kind==='grass'?255:300)*s.throttle+110*s.boost:36+230*s.throttle+144*s.boost;
 const authority= s.ground?1:.86+.14*clamp(s.speed/160,0,1);
 const load=Math.abs(Math.sin(s.bank))*3+Math.abs(s.pitchRate)*2.5;
 const gravity=s.ground?0:6*Math.sin(s.pitch);
 const response=s.ground?.65:s.throttle<.05?.55:.32+.48*s.boost;
 s.speed=clamp(s.speed+((target-s.speed)*response-load-gravity-(s.ground?(g0.kind==='grass'?9:4)+(1-s.throttle)*(g0.kind==='grass'?10:6):0))*dt,0,420);
 if(s.ground){
  s.axes=null;s.rolling=s.looping=false;s.rollRate=s.pitchRate=s.turnRate=s.bankTurn=0;
  s.bank=angleDamp(s.bank,0,10,dt);
  s.heading=wrap(s.heading+roll*clamp(s.speed/7,0,1)*mix(.95,.40,clamp(s.speed/100,0,1))*dt);
  const slopePitch=Math.atan(g0.grade),rotate=s.speed>45?Math.max(0,pitch)*.24:0;
  s.pitch=angleDamp(s.pitch,slopePitch+rotate,6,dt);s.vy=0;
  if(s.speed>(g0.kind==='grass'?68:57)&&pitch>.13&&s.pitch>slopePitch+.035&&g0.kind!=='water'&&g0.slope<.39&&s.landingTimer<.35){s.ground=false;s.groundKind=null;s.vy=Math.max(2,s.speed*Math.sin(s.pitch));s.y+=.5;}
 }else{
  // Controls always operate around the aircraft's local axes.
  const axes=aircraftBasis(s),shaped=v=>Math.sign(v)*(.16*Math.abs(v)+.84*Math.abs(v)**2);
  const diagonal=clamp((Math.abs(roll)-.15)/.60,0,1)*clamp((Math.abs(pitch)-.15)/.60,0,1);
  const sameBank=Math.sign(s.bank)===Math.sign(roll)&&Math.abs(s.pitch)<1.25;
  const taper=sameBank?1-clamp((Math.abs(s.bank)-.65)/.50,0,1):1;
  const desiredRoll=shaped(roll)*2.85*mix(1,taper,diagonal)*authority;
  const desiredPitch=shaped(pitch)*1.85*mix(1,.72,diagonal)*authority;
  const rate=(a,b,k,limit)=>a+clamp((b-a)*(1-Math.exp(-k*dt)),-limit*dt,limit*dt);
  const brake=(v,k)=>{const next=v*Math.exp(-k*dt);return Math.abs(next)<.0001?0:next;};
  s.rollRate=Math.abs(roll)<.001?brake(s.rollRate,30):rate(s.rollRate,desiredRoll,9,11);
  s.pitchRate=Math.abs(pitch)<.001?brake(s.pitchRate,30):rate(s.pitchRate,desiredPitch,9,12);
  s.rolling=Math.abs(roll)>.92&&Math.abs(pitch)<.28;
  s.looping=Math.abs(pitch)>.92&&Math.abs(roll)<.28;
  const rollOnly=1-clamp((Math.abs(roll)-.65)/.27,0,1);
  const desiredYaw=shaped(roll)*.62*rollOnly*(1-diagonal)*authority;
  s.turnRate=Math.abs(roll)<.001?brake(s.turnRate??0,24):rate(s.turnRate??0,desiredYaw,6,4.5);
  // Camera kick belongs to intentional combined steering, never pure pitch.
  s.bankTurn=damp(s.bankTurn??0,diagonal*Math.sign(roll)*Math.abs(pitch)*1.35,7,dt);
  s.axes=rotateBody(axes,s.rollRate*dt,s.pitchRate*dt,s.turnRate*dt);
  syncAngles(s);
  // Idle feels heavy, but never disables the player's ability to recover.
  const sink=(1-s.throttle)*clamp((105-s.speed)/90,0,1)*32;
  const lift=s.boost*Math.max(0,pitch)*23*Math.max(0,s.axes.up[1]);
  const rollSink=(1-Math.cos(s.bank))*.5*4;
  s.vy=damp(s.vy,s.axes.forward[1]*s.speed+lift-sink-rollSink,9+5*s.boost,dt);
  s.y+=s.vy*dt;
  // Small continuous helical offset makes a roll feel like movement, not a spin sprite.
  if(Math.abs(s.rollRate)>.6){const side=Math.sin(s.bank)*Math.min(15,s.speed*.075)*clamp((Math.abs(s.rollRate)-.6)/1.4,0,1)*dt;s.x+=s.axes.right[0]*side;s.z+=s.axes.right[2]*side;}
 }
 const direction=aircraftBasis(s).forward;
 s.x+=direction[0]*s.speed*dt;s.z+=direction[2]*s.speed*dt;s.distance+=s.speed*dt;
 const floor=surface(s.x,s.z)+2;
 if(s.ground){
  const g=groundInfo(s.x,s.z,s.heading);s.y=floor;s.groundKind=g.kind;
  if(g.kind==='water'||(g.slope>.50&&s.speed>30)){s.crash=true;s.crashKind=g.kind==='water'?'water':'land';}
  else if(g.slope>.39)s.speed=Math.min(s.speed,12);
 }else if(s.y<=floor){
  const g=groundInfo(s.x,s.z,s.heading),result=landingContact(s,g);s.y=floor;
  if(result==='safe'||result==='rough'){
   s.ground=true;s.groundKind=g.kind;s.touchdown=result;s.landings++;s.landingTimer=result==='rough'?1.1:.75;
   s.speed*=result==='rough'?.79:.94;s.vy=0;s.pitch=clamp(s.pitch,Math.atan(g.grade)-.05,Math.atan(g.grade)+.12);
   s.bank=0;s.axes=null;s.rolling=s.looping=false;s.rollRate=s.pitchRate=s.turnRate=s.bankTurn=0;
  }else{s.crash=true;s.crashKind=result==='water'?'water':'land';}
 }
 if(s.y>3400){s.y=3400;s.vy=Math.min(0,s.vy);}
}

// Flight-stick convention: pulling toward the pilot raises the nose.
export function stickPitch(deltaY,scale){const v=deltaY/scale;return Math.sign(v)*clamp((Math.abs(v)-.06)/.94,0,1);}
// Soft axis isolation: prevent small sideways thumb drift becoming a roll
// during a vertical pull. Deliberate diagonals retain their full response.
export function stickAxes(dx,dy,scale){
 let roll=stickPitch(dx,scale),pitch=stickPitch(dy,scale);
 const suppress=(minor,major)=>minor*clamp((Math.abs(minor)/(Math.abs(major)||1)-.16)/.24,0,1);
 if(Math.abs(roll)<Math.abs(pitch))roll=suppress(roll,pitch);else if(Math.abs(pitch)<Math.abs(roll))pitch=suppress(pitch,roll);
 return {roll,pitch};
}
// Fixed world-space cloud silhouettes. Each puff is a horizontal tangent /
// vertical-up ellipse, not a screen-facing ellipse. All vertices share the
// same camera projection as terrain, regardless of the aircraft orientation.
export function cloudPuffs(){
 const rnd=(x,z)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);},tau=Math.PI*2,banks=[];
 for(let i=0;i<34;i++){
  const angle=i*tau/34,dist=10000+(i%4)*1500,size=270+rnd(i,1)*220;
  const center=[Math.sin(angle)*dist,1150+rnd(i,8)*420,Math.cos(angle)*dist],tangent=[Math.cos(angle),0,-Math.sin(angle)],puffs=[];
  for(let j=0;j<4;j++){
   const offset=(j-1.5)*size*.75,y=center[1]+rnd(i,j)*size*.33,rx=size*.84,ry=size*(.18+rnd(j,i)*.13),cx=center[0]+tangent[0]*offset,cz=center[2]+tangent[2]*offset,points=[];
   for(let k=0;k<20;k++){const t=k*tau/20,h=rx*Math.cos(t);points.push([cx+tangent[0]*h,y+ry*Math.sin(t),cz+tangent[2]*h]);}
   puffs.push(points);
  }banks.push({center,tangent,puffs});
 }return banks;
}
// A single aircraft-relative camera frame through every manoeuvre.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=v=>{const m=Math.hypot(...v)||1;return v.map(x=>x/m);};
export function aircraftBasis(s){
 if(s.axes)return s.axes;
 const h=s.heading,p=s.pitch,b=s.bank,c=Math.cos(h),n=Math.sin(h),cp=Math.cos(p),sp=Math.sin(p),cb=Math.cos(b),sb=Math.sin(b);
 return {right:[c*cb+n*sp*sb,-cp*sb,-n*cb+c*sp*sb],up:[c*sb-n*sp*cb,cp*cb,-n*sb-c*sp*cb],forward:[n*cp,sp,c*cp]};
}
const combine=(a,b,c,d)=>a.map((x,i)=>x*c+b[i]*d);
export function rotateBody(a,roll,pitch,yaw){
 let {right:r,up:u,forward:f}=a;
 let c=Math.cos(roll),n=Math.sin(roll);[r,u]=[combine(r,u,c,-n),combine(r,u,n,c)];
 c=Math.cos(pitch);n=Math.sin(pitch);[f,u]=[combine(f,u,c,n),combine(u,f,c,-n)];
 c=Math.cos(yaw);n=Math.sin(yaw);[f,r]=[combine(f,r,c,n),combine(r,f,c,-n)];
 f=unit(f);r=unit(cross(u,f));u=unit(cross(f,r));
 return {right:r,up:u,forward:f};
}
function syncAngles(s){
 const {right:r,forward:f}=s.axes;
 if(Math.hypot(f[0],f[2])>1e-5)s.heading=Math.atan2(f[0],f[2]);
 s.pitch=Math.asin(clamp(f[1],-1,1));
 const h=s.heading,p=s.pitch,levelRight=[Math.cos(h),0,-Math.sin(h)],levelUp=[-Math.sin(h)*Math.sin(p),Math.cos(p),-Math.cos(h)*Math.sin(p)];
 s.bank=Math.atan2(-dot(r,levelUp),dot(r,levelRight));
}
export function chasePose(s,cam,dt,snap=false){
 const {right,up,forward}=aircraftBasis(s),back=18+(s.boost??0)*1.0,rise=4.4;
 const follow=(v,t,k)=>snap?t:damp(v??t,t,k,dt);
 cam.back=follow(cam.back,back,4);
 cam.rollLag=follow(cam.rollLag,clamp((s.rollRate??0)*.31,-.74,.74),3.6);
 cam.pitchLag=follow(cam.pitchLag,clamp((s.pitchRate??0)*.10,-.16,.16),4.5);
 const turn=clamp((s.turnRate??0)*2.1+(s.rollRate??0)*.42+(s.bankTurn??0)*1.05,-2.5,2.5);
 cam.side=follow(cam.side,-turn,3.6);
 cam.lead=follow(cam.lead,turn*1.35,3.2);
 const c=Math.cos(cam.rollLag),n=Math.sin(cam.rollLag),lagRight=combine(right,up,c,n),lagUp=combine(up,right,c,-n);
 cam.x=s.x-forward[0]*cam.back+lagUp[0]*rise+right[0]*cam.side;
 cam.y=s.y-forward[1]*cam.back+lagUp[1]*rise+right[1]*cam.side;
 cam.z=s.z-forward[2]*cam.back+lagUp[2]*rise+right[2]*cam.side;
 const clearance=Math.max(0,Math.max(0,height(cam.x,cam.z))+3.4-cam.y);
 cam.lift=snap?clearance:Math.max(clearance,damp(cam.lift??0,clearance,7,dt));
 const retreat=clamp(cam.lift*.6,0,12);
 cam.x-=Math.sin(s.heading)*retreat;cam.z-=Math.cos(s.heading)*retreat;
 cam.y=Math.max(cam.y+cam.lift,Math.max(0,height(cam.x,cam.z))+3.4);
 const ahead=9*(1-clamp(cam.lift/10,0,1));
 cam.forward=unit([s.x+forward[0]*ahead-up[0]*cam.pitchLag*8+right[0]*cam.lead-cam.x,s.y+forward[1]*ahead-up[1]*cam.pitchLag*8+right[1]*cam.lead-cam.y,s.z+forward[2]*ahead-up[2]*cam.pitchLag*8+right[2]*cam.lead-cam.z]);
 const projection=dot(lagRight,cam.forward);
 let r=lagRight.map((x,i)=>x-projection*cam.forward[i]);if(Math.hypot(...r)<.001)r=cross(lagUp,cam.forward);
 cam.right=unit(r);cam.up=unit(cross(cam.forward,cam.right));return cam;
}
export function cameraSpace(cam,v){
 const delta=[v[0]-cam.x,v[1]-cam.y,v[2]-cam.z];
 return [dot(delta,cam.right),dot(delta,cam.up),dot(delta,cam.forward)];
}
export function interpolateFlight(previous,current,t){
 const out={...current};
 for(const k of ['x','y','z','speed','boost','throttle','rollRate','pitchRate','turnRate','bankTurn'])out[k]=mix(previous[k],current[k],t);
 for(const k of ['heading','pitch','bank'])out[k]=wrap(previous[k]+wrap(current[k]-previous[k])*t);
 if(current.axes){const a=aircraftBasis(previous),b=aircraftBasis(current),f=unit(combine(a.forward,b.forward,1-t,t)),r=unit(cross(combine(a.up,b.up,1-t,t),f));out.axes={forward:f,right:r,up:unit(cross(f,r))};syncAngles(out);}
 return out;
}
export function chaseFocal(w,h,speed,boost=0){return Math.min(w*.8,h*1.16)*(1-clamp((speed-160)/240,0,1)*.07-boost*.045);}
