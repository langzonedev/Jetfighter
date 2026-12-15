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
export function spawn(air=false){return {x:0,y:air?430:5,z:air?850:-340,heading:0,pitch:0,bank:0,speed:air?155:0,throttle:air?.64:0,vy:0,ground:!air,crash:false,landings:0,distance:0};}
export function step(s,cmd,dt){
 if(s.crash)return;
 dt=clamp(dt,0,.05);
 const roll=clamp(cmd.roll||0,-1,1), pitch=clamp(cmd.pitch||0,-1,1);
 s.throttle=clamp(cmd.throttle,0,1);
 const boost=clamp((s.throttle-.83)/.17,0,1);
 const target=38+225*s.throttle+55*boost;
 const groundDrag=s.ground&&s.throttle<.18?17:0;
 const drag=(s.speed-target)*.22 + Math.max(0,s.pitch)*18+Math.abs(s.bank)*3+groundDrag;
 s.speed=clamp(s.speed-drag*dt,0,330);
 if(s.ground){
  s.bank=damp(s.bank,0,8,dt);
  s.heading=wrap(s.heading+roll*clamp(s.speed/45,0,1)*.38*dt);
  s.pitch=damp(s.pitch,s.speed>53?Math.max(0,pitch)*.22:0,4,dt);
  s.vy=0;
  if(s.speed>67&&pitch>.15&&s.pitch>.045){s.ground=false;s.vy=2;s.y+=.2;}
 }else{
  const authority=clamp(s.speed/85,.25,1);
  s.bank=damp(s.bank,roll*1.08,4.4*authority,dt);
  s.pitch=damp(s.pitch,pitch*.64,3.8*authority,dt);
  s.heading=wrap(s.heading+Math.tan(s.bank)*9.81/Math.max(48,s.speed)*1.65*dt);
  const stall=clamp((73-s.speed)/39,0,1);
  s.vy=damp(s.vy,Math.sin(s.pitch)*s.speed-stall*25,2.7,dt);
  s.y+=s.vy*dt;
 }
 const advance=s.speed*Math.cos(s.pitch)*dt;
 s.x+=Math.sin(s.heading)*advance;s.z+=Math.cos(s.heading)*advance;s.distance+=advance;
 const floor=Math.max(0,height(s.x,s.z))+2;
 if(s.ground){
  s.y=floor;
  if(!runway(s.x,s.z)&&s.speed>32)s.crash=true;
 }else if(s.y<=floor){
  const aligned=Math.abs(Math.sin(s.heading))<.22;
  if(runway(s.x,s.z)&&aligned&&s.speed<110&&s.speed>45&&s.vy>-10&&Math.abs(s.bank)<.24&&Math.abs(s.pitch)<.2){
    s.ground=true;s.landings++;s.y=floor;s.vy=0;s.pitch=0;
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
 cam.h=snap?h:wrap(cam.h+wrap(h-cam.h)*(1-Math.exp(-10*dt)));
 cam.tilt=follow(cam.tilt??tilt,tilt,8);
 cam.back=follow(cam.back??back,back,5);
 cam.up=follow(cam.up??up,up,5);
 cam.p=follow(cam.p,tilt*.85-.12,8);
 cam.r=follow(cam.r,s.bank*.23,4);
 const horizontal=cam.back*Math.cos(cam.tilt);
 cam.x=s.x-Math.sin(cam.h)*horizontal;
 cam.z=s.z-Math.cos(cam.h)*horizontal;
 cam.y=s.y-Math.sin(cam.tilt)*cam.back+cam.up;
 cam.y=Math.max(cam.y,Math.max(0,height(cam.x,cam.z))+3.4);
 return cam;
}
export function chaseFocal(w,h,speed){return Math.min(w*.8,h*1.16)*(1-clamp((speed-160)/170,0,1)*.10);}
