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
export function spawn(air=false){return {x:0,y:air?430:5,z:air?850:-340,heading:0,pitch:0,bank:0,speed:air?155:0,throttle:air?.64:0,vy:0,ground:!air,crash:false,landings:0,distance:0,rollHold:0,pitchHold:0,rolling:false,looping:false,rollRate:0,pitchRate:0};}
const angleDamp=(a,b,k,dt)=>wrap(a+wrap(b-a)*(1-Math.exp(-k*dt)));
export function step(s,cmd,dt){
 if(s.crash)return;
 dt=clamp(dt,0,.05);
 const roll=clamp(cmd.roll||0,-1,1), pitch=clamp(cmd.pitch||0,-1,1);
 s.throttle=clamp(cmd.throttle,0,1);
 const boost=clamp((s.throttle-.83)/.17,0,1);
 const target=265*s.throttle+65*boost;
 const altitude=s.y-Math.max(0,height(s.x,s.z))-2;
 const authority=clamp((s.speed-25)/105,.20,1);
 const turnLoad=Math.abs(Math.sin(s.bank))*(6+Math.abs(pitch)*15);
 const pitchLoad=Math.abs(s.pitchRate)*7;
 const gravity=s.ground?0:9.81*Math.sin(s.pitch);
 const drag=(s.speed-target)*.22+turnLoad+pitchLoad+gravity+(s.ground?4:0);
 s.speed=clamp(s.speed-drag*dt,0,350);
 if(s.ground){
  s.rolling=s.looping=false;s.rollHold=s.pitchHold=0;s.rollRate=s.pitchRate=0;
  s.bank=angleDamp(s.bank,0,8,dt);
  s.heading=wrap(s.heading+roll*clamp(s.speed/45,0,1)*.38*dt);
  s.pitch=angleDamp(s.pitch,s.speed>53?Math.max(0,pitch)*.22:0,4,dt);
  s.vy=0;
  if(s.speed>67&&pitch>.15&&s.pitch>.045){s.ground=false;s.vy=2;s.y+=.2;}
 }else{
  // Partial deflection is assisted. Sustained edge input with the other
  // axis neutral unlocks continuous rotation, not a scripted animation.
  const rollEdge=Math.abs(roll)>.91&&Math.abs(pitch)<.35;
  const pitchEdge=Math.abs(pitch)>.91&&Math.abs(roll)<.35;
  s.rollHold=rollEdge?s.rollHold+dt:0;
  s.pitchHold=pitchEdge?s.pitchHold+dt:0;
  if(!rollEdge)s.rolling=false;
  if(!pitchEdge)s.looping=false;
  if(s.rollHold>.78&&s.speed>85&&altitude>55)s.rolling=true;
  if(s.pitchHold>.78&&s.speed>105&&altitude>105)s.looping=true;
  const oldBank=s.bank,oldPitch=s.pitch;
  if(s.rolling){
   const rate=damp(s.rollRate,roll*2.65*authority,7,dt);
   s.bank=wrap(s.bank+rate*dt);
  }else{
   const targetBank=roll*(1.14+.20*Math.abs(pitch));
   s.bank=angleDamp(s.bank,targetBank,4.4*authority,dt);
  }
  if(s.looping){
   const rate=damp(s.pitchRate,pitch*1.36*authority,6,dt);
   s.pitch=wrap(s.pitch+rate*dt);
  }else{
   const targetPitch=pitch*(.74-.35*Math.abs(roll));
   s.pitch=angleDamp(s.pitch,targetPitch,3.8*authority,dt);
  }
  s.rollRate=wrap(s.bank-oldBank)/Math.max(dt,1e-6);
  s.pitchRate=wrap(s.pitch-oldPitch)/Math.max(dt,1e-6);
  // Pull through a bank to tighten the turn. Speed controls turn radius;
  // full throttle restores energy but does not teleport the aircraft.
  const coordinated=s.rolling?0:Math.sin(s.bank)*Math.max(0,Math.cos(s.pitch))*38/Math.max(55,s.speed)*(1+Math.max(0,pitch)*.8)*authority;
  s.heading=wrap(s.heading+coordinated*dt);
  const stall=clamp((76-s.speed)/58,0,1);
  const invertedSink=(1-Math.cos(s.bank))*.5*8;
  s.vy=damp(s.vy,Math.sin(s.pitch)*s.speed-stall*43-invertedSink,5.4,dt);
  s.y+=s.vy*dt;
 }
 const advance=s.speed*Math.cos(s.pitch)*dt;
 s.x+=Math.sin(s.heading)*advance;s.z+=Math.cos(s.heading)*advance;s.distance+=s.speed*dt;
 const floor=Math.max(0,height(s.x,s.z))+2;
 if(s.ground){
  s.y=floor;
  if(!runway(s.x,s.z)&&s.speed>32)s.crash=true;
 }else if(s.y<=floor){
  const aligned=Math.abs(Math.sin(s.heading))<.22;
  if(runway(s.x,s.z)&&aligned&&s.speed<110&&s.speed>45&&s.vy>-10&&Math.abs(s.bank)<.24&&Math.abs(s.pitch)<.2){
    s.ground=true;s.landings++;s.y=floor;s.vy=0;s.pitch=0;s.rolling=s.looping=false;
  }else{s.y=floor;s.crash=true;}
 }
 if(s.y>3400){s.y=3400;s.vy=Math.min(0,s.vy);}
}

// Flight-stick convention: pulling toward the pilot raises the nose.
export function stickPitch(deltaY,scale){const v=deltaY/scale;return Math.sign(v)*clamp((Math.abs(v)-.06)/.94,0,1);}
// Smooth camera attitude and boom, never damp absolute world position: that
// would add speed-dependent lag and pull the aircraft away from the viewer.
export function chasePose(s,cam,dt,snap=false){
 const h=s.heading, tilt=s.pitch, back=17+s.speed*.009, up=4.2+s.speed*.003;
 const follow=(a,b,k)=>snap?b:damp(a,b,k,dt);
 const angle=(a,b,k)=>snap?b:angleDamp(a,b,k,dt);
 cam.h=angle(cam.h,h,10);
 cam.tilt=angle(cam.tilt??tilt,tilt,12);
 cam.back=follow(cam.back??back,back,5);
 cam.up=follow(cam.up??up,up,5);
 cam.p=angle(cam.p,wrap(tilt-.12),12);
 // Stabilise the horizon through axial rolls; loops still rotate the view.
 cam.r=follow(cam.r,Math.sin(s.bank)*.27,5);
 const horizontal=cam.back*Math.cos(cam.tilt)+cam.up*Math.sin(cam.tilt);
 cam.x=s.x-Math.sin(cam.h)*horizontal;
 cam.z=s.z-Math.cos(cam.h)*horizontal;
 cam.y=s.y-Math.sin(cam.tilt)*cam.back+cam.up*Math.cos(cam.tilt);
 cam.y=Math.max(cam.y,Math.max(0,height(cam.x,cam.z))+3.4);
 return cam;
}
export function chaseFocal(w,h,speed){return Math.min(w*.8,h*1.16)*(1-clamp((speed-160)/170,0,1)*.10);}
