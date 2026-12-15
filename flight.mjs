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
export function spawn(air=false){return {x:0,y:air?430:5,z:air?850:-340,heading:0,pitch:0,bank:0,speed:air?155:0,throttle:air?.64:0,boost:0,vy:0,ground:!air,crash:false,landings:0,distance:0,rolling:false,looping:false,rollRate:0,pitchRate:0};}
const angleDamp=(a,b,k,dt)=>wrap(a+wrap(b-a)*(1-Math.exp(-k*dt)));
export function step(s,cmd,dt){
 if(s.crash)return;
 dt=clamp(dt,0,.05);
 const roll=clamp(cmd.roll||0,-1,1), pitch=clamp(cmd.pitch||0,-1,1);
 s.throttle=clamp(cmd.throttle,0,1);
 s.boost=damp(s.boost??0,clamp((s.throttle-.82)/.18,0,1),9,dt);
 const target=s.ground?300*s.throttle+110*s.boost:36+230*s.throttle+144*s.boost;
 const authority= s.ground?1:.86+.14*clamp(s.speed/160,0,1);
 const load=Math.abs(Math.sin(s.bank))*3+Math.abs(s.pitchRate)*2.5;
 const gravity=s.ground?0:6*Math.sin(s.pitch);
 const response=s.ground?.65:s.throttle<.05?.55:.32+.48*s.boost;
 s.speed=clamp(s.speed+((target-s.speed)*response-load-gravity-(s.ground?2:0))*dt,0,420);
 if(s.ground){
  s.rolling=s.looping=false;s.rollRate=s.pitchRate=0;
  s.bank=angleDamp(s.bank,0,10,dt);
  s.heading=wrap(s.heading+roll*clamp(s.speed/45,0,1)*.48*dt);
  s.pitch=angleDamp(s.pitch,s.speed>45?Math.max(0,pitch)*.24:0,6,dt);
  s.vy=0;
  if(s.speed>57&&pitch>.13&&s.pitch>.035){s.ground=false;s.vy=2;s.y+=.2;}
 }else{
  // No altitude, speed or hold-time unlocks. Full axis = aerobatic rate.
  // Hysteresis only prevents thumb jitter at the edge of the gesture.
  const rEdge=Math.abs(roll)>(s.rolling?.80:.92),pEdge=Math.abs(pitch)>(s.looping?.80:.92);
  s.rolling=rEdge&&Math.abs(pitch)<.28;
  s.looping=pEdge&&Math.abs(roll)<.28;
  const oldBank=s.bank,oldPitch=s.pitch;
  if(s.rolling){
   s.bank=wrap(s.bank+damp(s.rollRate,roll*3.65*authority,13,dt)*dt);
  }else{
   s.bank=angleDamp(s.bank,roll*(1.12+.24*Math.max(0,pitch)),7.5*authority,dt);
  }
  if(s.looping){
   s.pitch=wrap(s.pitch+damp(s.pitchRate,pitch*2.05*authority,13,dt)*dt);
  }else{
   // A diagonal pull banks the jet into the turn, rather than forcing a loop.
   const targetPitch=pitch*(.82-.35*Math.abs(roll));
   s.pitch=angleDamp(s.pitch,targetPitch,8.5*authority,dt);
  }
  s.rollRate=wrap(s.bank-oldBank)/Math.max(dt,1e-6);
  s.pitchRate=wrap(s.pitch-oldPitch)/Math.max(dt,1e-6);
  const turn=s.rolling?0:Math.sin(s.bank)*Math.max(0,Math.cos(s.pitch))*(.45+.88*Math.max(0,pitch)+.22*s.boost)*authority;
  s.heading=wrap(s.heading+turn*dt);
  // Idle feels heavy, but never disables the player's ability to recover.
  const sink=(1-s.throttle)*clamp((105-s.speed)/90,0,1)*32;
  const lift=s.boost*Math.max(0,pitch)*23;
  const rollSink=(1-Math.cos(s.bank))*.5*4;
  s.vy=damp(s.vy,Math.sin(s.pitch)*s.speed+lift-sink-rollSink,9+5*s.boost,dt);
  s.y+=s.vy*dt;
  // Small continuous helical offset makes a roll feel like movement, not a spin sprite.
  if(s.rolling){const side=Math.sin(s.bank)*Math.min(15,s.speed*.075)*dt;s.x+=Math.cos(s.heading)*side;s.z-=Math.sin(s.heading)*side;}
 }
 const advance=s.speed*Math.cos(s.pitch)*dt;
 s.x+=Math.sin(s.heading)*advance;s.z+=Math.cos(s.heading)*advance;s.distance+=s.speed*dt;
 const floor=Math.max(0,height(s.x,s.z))+2;
 if(s.ground){
  s.y=floor;
  if(!runway(s.x,s.z)&&s.speed>32)s.crash=true;
 }else if(s.y<=floor){
  const aligned=Math.abs(Math.sin(s.heading))<.27;
  if(runway(s.x,s.z)&&aligned&&s.speed<125&&s.speed>35&&s.vy>-15&&Math.abs(s.bank)<.30&&Math.abs(s.pitch)<.25){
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
 const h=s.heading, tilt=s.pitch, back=17+s.speed*.006+(s.boost??0)*1.1, up=4.2+s.speed*.003;
 const follow=(a,b,k)=>snap?b:damp(a,b,k,dt);
 const angle=(a,b,k)=>snap?b:angleDamp(a,b,k,dt);
 cam.h=angle(cam.h,h,10);
 cam.tilt=angle(cam.tilt??tilt,tilt,12);
 cam.back=follow(cam.back??back,back,5);
 cam.up=follow(cam.up??up,up,5);
 cam.p=angle(cam.p,wrap(tilt-.12),12);
 // Stabilise the horizon through axial rolls; loops still rotate the view.
 cam.r=follow(cam.r,Math.sin(s.bank)*.37,6);
 const horizontal=cam.back*Math.cos(cam.tilt)+cam.up*Math.sin(cam.tilt);
 cam.x=s.x-Math.sin(cam.h)*horizontal;
 cam.z=s.z-Math.cos(cam.h)*horizontal;
 cam.y=s.y-Math.sin(cam.tilt)*cam.back+cam.up*Math.cos(cam.tilt);
 const floor=Math.max(0,height(cam.x,cam.z))+3.4;
 if(cam.y<floor){
  // A low-altitude pull-up must not hide the jet behind the near plane.
  cam.y=floor;
  const along=(s.x-cam.x)*Math.sin(cam.h)+(s.z-cam.z)*Math.cos(cam.h);
  if(Math.abs(along)<10){cam.x=s.x-Math.sin(cam.h)*10;cam.z=s.z-Math.cos(cam.h)*10;cam.y=Math.max(cam.y,Math.max(0,height(cam.x,cam.z))+3.4);}
  const ahead=(s.x-cam.x)*Math.sin(cam.h)+(s.z-cam.z)*Math.cos(cam.h);
  cam.p=wrap(Math.atan2(s.y-cam.y,ahead)+.14);
 }
 return cam;
}
export function chaseFocal(w,h,speed,boost=0){return Math.min(w*.8,h*1.16)*(1-clamp((speed-160)/240,0,1)*.12-boost*.08);}
