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
export function spawn(air=false){return {x:0,y:air?430:5,z:air?850:-340,heading:0,pitch:0,bank:0,speed:air?155:0,throttle:air?.64:0,boost:0,vy:0,ground:!air,crash:false,landings:0,distance:0,rolling:false,looping:false,rollRate:0,pitchRate:0,turnRate:0,bankTurn:0,axes:null,groundKind:air?null:'runway',touchdown:null,landingTimer:0,crashKind:null,gear:air?0:1,gearDown:!air,aileronL:0,aileronR:0,stabilatorL:0,stabilatorR:0,rudderL:0,rudderR:0};}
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
 const authority=s.ground?1:mix(.69,1,clamp(s.speed/145,0,1));
 const airflow=clamp(s.speed/180,0,1.5);
 const load=s.ground?0:airflow*(7*Math.abs(s.pitchRate)+5*Math.abs(s.bankTurn))+(s.gear??0)*3;
 const gravity=s.ground?0:14*Math.sin(s.pitch);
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
  const steering=1-clamp((Math.abs(roll)-.74)/.18,0,1);
  const bankLimit=.25+Math.abs(roll)*.50;
  const bankHold=sameBank?1-clamp((Math.abs(s.bank)-bankLimit)/.32,0,1):1;
  const desiredRoll=shaped(roll)*2.85*Math.min(mix(1,taper,diagonal),mix(1,bankHold,steering))*authority;
  const desiredPitch=shaped(pitch)*1.85*mix(1,.72,diagonal)*authority;
  const rate=(a,b,k,limit)=>a+clamp((b-a)*(1-Math.exp(-k*dt)),-limit*dt,limit*dt);
  const brake=(v,k)=>{const next=v*Math.exp(-k*dt);return Math.abs(next)<.0001?0:next;};
  s.rollRate=Math.abs(roll)<.001?brake(s.rollRate,30):rate(s.rollRate,desiredRoll,9,11);
  s.pitchRate=Math.abs(pitch)<.001?brake(s.pitchRate,30):rate(s.pitchRate,desiredPitch,9,12);
  s.rolling=Math.abs(roll)>.92&&Math.abs(pitch)<.28;
  s.looping=Math.abs(pitch)>.92&&Math.abs(roll)<.28;
  const rollOnly=1-clamp((Math.abs(roll)-.65)/.27,0,1);
  const combinedTurn=Math.sign(roll)*diagonal*steering*.68*clamp((s.speed-135)/105,0,1)*Math.max(.24,Math.cos(s.bank));
  const desiredYaw=(shaped(roll)*.62*rollOnly*(1-diagonal)+combinedTurn)*authority;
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
 updateGear(s,dt);
 updateControlSurfaces(s,{roll,pitch},dt);
}

// Automatic undercarriage is independent of flight forces and touchdown rules.
// Hysteresis prevents cycling while flying close to the terrain.
export function updateGear(s,dt){
 const agl=Math.max(0,s.y-surface(s.x,s.z)-2),descending=s.vy<-2;
 if(s.ground){s.gearDown=true;s.gear=1;return;}
 if(s.gearDown){if(agl>105||(agl>32&&s.vy>5&&s.throttle>.55))s.gearDown=false;}
 else if(agl<80&&(descending||s.speed<105)&&!(s.vy>5&&s.throttle>.55))s.gearDown=true;
 const goal=s.gearDown?1:0,change=Math.max(0,dt)*(goal===1?1.25:.95);
 s.gear=clamp((s.gear??0)+clamp(goal-(s.gear??0),-change,change),0,1);
}
// Three tricycle wheels, oleo struts, and moving bay doors, in aircraft-local
// coordinates. Full extension puts tire bottoms at the nominal ground plane
// (body centre is 2 m above terrain). At zero the entire assembly is hidden.
export const GEAR_STANCE=2.75;
export function gearGeometry(extension){
 const e=clamp(extension,0,1),faces=[],wheels=[];
 if(e<.015)return {faces,wheels};
 const t=e*e*(3-2*e),add=(c,p)=>faces.push({c,p,gear:true});
 const beam=(a,b,r,c)=>{
  const d=unit(b.map((v,i)=>v-a[i])),u=unit(cross(d,Math.abs(d[0])>.9?[0,0,1]:[1,0,0])),v=cross(d,u);
  const corners=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>p.map((x,k)=>x+r*(i*u[k]+j*v[k])));
  const A=corners(a),B=corners(b);for(let i=0;i<4;i++)add(c,[A[i],A[(i+1)%4],B[(i+1)%4],B[i]]);add(c,B);
 };
 for(const spec of [{x:-1.70,z:-2.65,r:.49,w:.34},{x:1.70,z:-2.65,r:.49,w:.34},{x:0,z:4.0,r:.36,w:.24}]){
  const {x,z,r,w}=spec,sign=Math.sign(x),pivot=[x*.68,-.44,z+.35];
  const center=[mix(x*.65,x,t),mix(.16,-GEAR_STANCE+r,t),z+mix(sign?1.15:-1.0,0,t)];
  if(e>.22){
   const door=[pivot[0]+(sign||1)*.25,-.53,z+.1],edge=[door[0]+(sign||1)*.48*t,-.53-.48*t,z+.1];
   add('#728690',[[door[0],door[1],z-.48],[door[0],door[1],z+.53],[edge[0],edge[1],z+.53],[edge[0],edge[1],z-.48]]);
  }
  const mid=pivot.map((v,i)=>mix(v,center[i],.57));
  beam(pivot,mid,.105,'#56636b');beam(mid,center,.065,'#c1cbd0');
  const ring=(xx,rr)=>Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return [xx,center[1]+Math.cos(a)*rr,center[2]+Math.sin(a)*rr]});
  const left=ring(center[0]-w/2,r),right=ring(center[0]+w/2,r);
  for(let i=0;i<12;i++)add(i%2?'#20262b':'#30383c',[left[i],left[(i+1)%12],right[(i+1)%12],right[i]]);
  add('#22292d',left);add('#22292d',right);
  add('#9ba7ad',ring(center[0]-w/2-.008,r*.47));add('#9ba7ad',ring(center[0]+w/2+.008,r*.47));
  wheels.push({center,r,points:[...left,...right]});
 }
 return {faces,wheels};
}

 // Visual flight-control actuators. Commands are aircraft-relative, never
 // horizon-relative. Positive angle = trailing edge down for horizontal
 // surfaces; positive rudder = trailing edge to aircraft left.
export const SURFACE_KEYS=['aileronL','aileronR','stabilatorL','stabilatorR','rudderL','rudderR'];
export function updateControlSurfaces(s,cmd,dt){
 const roll=clamp(cmd.roll||0,-1,1),pitch=clamp(cmd.pitch||0,-1,1);
 const flap=(s.gear??0)*.19;
 const yaw=s.ground?roll*.7:clamp(roll*.68+(s.turnRate??0)*.43+(s.bankTurn??0)*.12,-1,1);
 const targets={
  aileronL:clamp(flap+roll*.48,-.55,.65),aileronR:clamp(flap-roll*.48,-.55,.65),
  stabilatorL:clamp(-pitch*.55+roll*.12,-.68,.68),stabilatorR:clamp(-pitch*.55-roll*.12,-.68,.68),
  rudderL:yaw*.43,rudderR:yaw*.43
 };
 for(const key of SURFACE_KEYS){const now=s[key]??0,next=damp(now,targets[key],13,Math.max(0,dt));s[key]=Math.abs(next-targets[key])<.0001?targets[key]:next;}
}
// Rodrigues rotation around a fixed hinge. This is purely a mesh transform;
// no surface deflection is fed back into the flight model.
export function hingePoint(point,a,b,angle){
 const axis=unit(b.map((v,i)=>v-a[i])),v=point.map((x,i)=>x-a[i]),c=Math.cos(angle),n=Math.sin(angle),crossed=cross(axis,v),along=dot(axis,v);
 return a.map((x,i)=>x+v[i]*c+crossed[i]*n+axis[i]*along*(1-c));
}
// The fixed wing/tail mesh and these exact hinge endpoints share coordinates.
// Original outline is retained at neutral. All right/left signs are local.
export function controlGeometry(s){
 const faces=[],surfaces=[];
 for(const side of [-1,1]){
  const suffix=side<0?'L':'R',p=(x,y,z)=>[x*side,y,z];
  const add=(name,a,b,back,angle,orientation,top,bottom)=>{
   const moved=back.map(v=>hingePoint(v,a,b,angle*orientation));
   const poly=[a,b,...moved];
   faces.push({c:top,p:poly,surface:name});
   // Offset the undersurface a fraction of a metre along local normal.
   const normal=unit(cross(b.map((x,i)=>x-a[i]),moved[0].map((x,i)=>x-a[i])));
   const lower=poly.map(v=>v.map((x,i)=>x-normal[i]*.055));
   faces.push({c:bottom,p:lower,surface:name});
   for(let i=0;i<poly.length;i++){const j=(i+1)%poly.length;faces.push({c:'#667b86',p:[poly[i],poly[j],lower[j],lower[i]],surface:name});}
   surfaces.push({name,angle,hinge:[a,b],rest:back,moved});
  };
  // Hinge axes point from inboard to outboard. Sign correction is
  // opposite on each wing so positive deflection is always down.
  add('aileron'+suffix,p(2.4,.18,-2.38),p(5.16,.045,-2.25),[p(5.05,.04,-3.0),p(2.4,.18,-3.1)],s['aileron'+suffix]??0,-side,'#a9bac2','#546a75');
  // Entire horizontal tail panel pivots around its spanwise attachment.
  add('stabilator'+suffix,p(1.5,.25,-3.1),p(3.6,.1,-4.7),[p(3.2,.1,-6),p(.9,.25,-5)],s['stabilator'+suffix]??0,-side,'#81959f','#475d69');
  // Hinge follows the canted vertical stabilizer; both rudders move in
  // the same aircraft-relative direction, not mirrored outwards.
  add('rudder'+suffix,p(1.32,.51,-4.22),p(1.98,2.55,-4.83),[p(2.15,2.45,-5.5),p(1.55,.42,-5.1)],s['rudder'+suffix]??0,1,'#8297a1','#607681');
 }
 return {faces,surfaces};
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
  const angle=i*tau/34,dist=10000+(i%4)*1500,size=290+rnd(i,1)*260;
  const center=[Math.sin(angle)*dist,880+rnd(i,8)*920,Math.cos(angle)*dist],tangent=[Math.cos(angle),0,-Math.sin(angle)],puffs=[];
  for(let j=0;j<4;j++){
   const offset=(j-1.5)*size*.75,y=center[1]+rnd(i,j)*size*.33,rx=size*(.66+rnd(j,i+4)*.25),ry=size*(.26+rnd(j,i)*.30),cx=center[0]+tangent[0]*offset,cz=center[2]+tangent[2]*offset,points=[];
   for(let k=0;k<20;k++){const t=k*tau/20,h=rx*Math.cos(t),vertical=Math.sin(t);points.push([cx+tangent[0]*h,y+ry*vertical*(vertical<0?.48:1),cz+tangent[2]*h]);}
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
 const {right,up,forward}=aircraftBasis(s);
 const gear=clamp(s.gear??0,0,1);
 const back=mix(22+(s.boost??0)*1.6,18,gear);
 // A lower, continuous gear-down camera reveals the undercarriage from behind.
 // The airborne chase returns to its original position as the gear retracts.
 const rise=mix(5.8,1.45,gear);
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
 const clearance=Math.max(0,surface(cam.x,cam.z)+3.4-cam.y);
 cam.lift=snap?clearance:Math.max(clearance,damp(cam.lift??0,clearance,7,dt));
 const retreat=clamp(cam.lift*.6,0,12);
 cam.x-=Math.sin(s.heading)*retreat;cam.z-=Math.cos(s.heading)*retreat;
 cam.y=Math.max(cam.y+cam.lift,surface(cam.x,cam.z)+3.4);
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
 for(const k of ['x','y','z','speed','boost','throttle','rollRate','pitchRate','turnRate','bankTurn','gear',...SURFACE_KEYS])out[k]=mix(previous[k],current[k],t);
 for(const k of ['heading','pitch','bank'])out[k]=wrap(previous[k]+wrap(current[k]-previous[k])*t);
 // Touchdown must present a fully supported stance on the very first rendered frame.
 if(current.ground)out.gear=1;
 if(current.axes){const a=aircraftBasis(previous),b=aircraftBasis(current),f=unit(combine(a.forward,b.forward,1-t,t)),r=unit(cross(combine(a.up,b.up,1-t,t),f));out.axes={forward:f,right:r,up:unit(cross(f,r))};syncAngles(out);}
 return out;
}
// Presentation only. The speed readout and actual trajectory remain unchanged.
export function speedPresentation(s){
 const speed=clamp((s.speed-110)/300,0,1),boost=clamp(s.boost??0,0,1);
 const air=1-clamp(s.gear??0,0,1);
 return {speed,boost,air,flow:clamp((speed*.83+boost*.28)*air,0,1),lens:1-(speed*.105+boost*.055)*air};
}
export function chaseFocal(w,h,speed,boost=0,gear=0){
 return Math.min(w*.8,h*1.16)*speedPresentation({speed,boost,gear}).lens;
}
export function engineMix(s){
 const speed=clamp(s.speed/420,0,1),power=clamp(s.throttle??0,0,1),boost=clamp(s.boost??0,0,1);
 return {core:.065+power*.16+boost*.14,wind:.018+speed**1.7*.22,rumble:.015+power*.055+boost*.095,
  coreHz:135+power*730+boost*590,windHz:420+speed*2150,rumbleHz:46+power*47+boost*30,toneHz:54+power*83+boost*32,
  tone:.018+power*.025+boost*.015,master:.82};
}
// Continuous, tapered exhaust radius in local metres; no separate diamonds.
export function exhaustProfile(boost,phase=0){
 const power=clamp(boost,0,1),length=power*(4.6+power*2.2),rings=[];
 for(let i=0;i<=10;i++){const t=i/10;const radius=.51*Math.pow(1-t,.72)*(1+.11*Math.sin(t*Math.PI*3+phase)*Math.sin(t*Math.PI));rings.push({t,z:-4.42-length*t,radius});}
 return {length,rings};
}
// Legacy deterministic detail coordinates retained for test compatibility.
export function speedDetail(gx,gz){
 const rnd=(x,z)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);};
 const cell=62,x=(gx+.15+rnd(gx,gz)*.7)*cell,z=(gz+.15+rnd(gz,gx+4)*.7)*cell;
 const size=2.5+rnd(gx+11,gz)*6,length=6+rnd(gx,gz+21)*15;
 return {x,z,size,length,shade:rnd(gx+3,gz+7)};
}
