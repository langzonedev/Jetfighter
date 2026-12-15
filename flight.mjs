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
export function spawn(air=false){return {x:0,y:air?430:5,z:air?850:-340,heading:0,pitch:0,bank:0,speed:air?155:0,throttle:air?.64:0,boost:0,vy:0,ground:!air,crash:false,landings:0,distance:0,rolling:false,looping:false,rollRate:0,pitchRate:0,turnRate:0};}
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
  s.rolling=s.looping=false;s.rollRate=s.pitchRate=s.turnRate=0;
  s.bank=angleDamp(s.bank,0,10,dt);
  s.heading=wrap(s.heading+roll*clamp(s.speed/45,0,1)*.48*dt);
  s.pitch=angleDamp(s.pitch,s.speed>45?Math.max(0,pitch)*.24:0,6,dt);
  s.vy=0;
  if(s.speed>57&&pitch>.13&&s.pitch>.035){s.ground=false;s.vy=2;s.y+=.2;}
 }else{
  // One continuous control law. Neutral brakes angular motion, not attitude.
  const shaped=v=>Math.sign(v)*(.16*Math.abs(v)+.84*Math.abs(v)**2);
  const blend=clamp((Math.abs(roll)-.18)/.50,0,1)*clamp((Math.abs(pitch)-.18)/.50,0,1);
  const bankTarget=roll*(1.05+.20*Math.max(0,pitch)),pitchTarget=pitch*.38;
  const assist=blend*clamp(Math.cos(s.pitch)*3,0,1)*clamp(Math.cos(s.bank)*3,0,1);
  const desiredRoll=mix(shaped(roll)*2.85,clamp(wrap(bankTarget-s.bank)*3.4,-2.85,2.85),assist)*authority;
  const desiredPitch=mix(shaped(pitch)*1.85,clamp(wrap(pitchTarget-s.pitch)*3.8,-1.85,1.85),assist)*authority;
  const rate=(a,b,k,limit)=>a+clamp((b-a)*(1-Math.exp(-k*dt)),-limit*dt,limit*dt);
  // Stick release is a short, monotonic angular brake, not an attitude target.
  // At full deflection the residual rotation is under ~6 degrees, and
  // a neutral axis can never reverse direction or seek the world horizon.
  const brake=(v,k)=>{const next=v*Math.exp(-k*dt);return Math.abs(next)<.0001?0:next;};
  s.rollRate=Math.abs(roll)<.001?brake(s.rollRate,30):rate(s.rollRate,desiredRoll,9,11);
  s.pitchRate=Math.abs(pitch)<.001?brake(s.pitchRate,30):rate(s.pitchRate,desiredPitch,9,12);
  s.bank=wrap(s.bank+s.rollRate*dt);
  s.pitch=wrap(s.pitch+s.pitchRate*dt);
  s.rolling=Math.abs(roll)>.92&&Math.abs(pitch)<.28;
  s.looping=Math.abs(pitch)>.92&&Math.abs(roll)<.28;
  const rollSuppression=1-clamp((Math.abs(s.rollRate)-.45)/1.6,0,1);
  // Releasing the flight stick also releases coordinated yaw. Otherwise a
  // banked jet keeps swinging the entire view after the player lets go.
  // The gate is continuous, preserves full-input turning and permits fine trim.
  const steering=clamp(Math.hypot(roll,pitch)*3,0,1);
  const desiredTurn=Math.sin(s.bank)*Math.max(0,Math.cos(s.pitch))*(.45+.88*Math.max(0,pitch)+.22*s.boost)*authority*rollSuppression*steering;
  s.turnRate=steering<.001?brake(s.turnRate??0,24):rate(s.turnRate??0,desiredTurn,6,4.5);
  s.heading=wrap(s.heading+s.turnRate*dt);
  // Idle feels heavy, but never disables the player's ability to recover.
  const sink=(1-s.throttle)*clamp((105-s.speed)/90,0,1)*32;
  const lift=s.boost*Math.max(0,pitch)*23;
  const rollSink=(1-Math.cos(s.bank))*.5*4;
  s.vy=damp(s.vy,Math.sin(s.pitch)*s.speed+lift-sink-rollSink,9+5*s.boost,dt);
  s.y+=s.vy*dt;
  // Small continuous helical offset makes a roll feel like movement, not a spin sprite.
  if(Math.abs(s.rollRate)>.6){const side=Math.sin(s.bank)*Math.min(15,s.speed*.075)*clamp((Math.abs(s.rollRate)-.6)/1.4,0,1)*dt;s.x+=Math.cos(s.heading)*side;s.z-=Math.sin(s.heading)*side;}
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
// A single aircraft-relative camera frame through every manoeuvre.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=v=>{const m=Math.hypot(...v)||1;return v.map(x=>x/m);};
export function aircraftBasis(s){
 const h=s.heading,p=s.pitch,b=s.bank,c=Math.cos(h),n=Math.sin(h),cp=Math.cos(p),sp=Math.sin(p),cb=Math.cos(b),sb=Math.sin(b);
 return {right:[c*cb+n*sp*sb,-cp*sb,-n*cb+c*sp*sb],up:[c*sb-n*sp*cb,cp*cb,-n*sb-c*sp*cb],forward:[n*cp,sp,c*cp]};
}
export function chasePose(s,cam,dt,snap=false){
 const {right,up,forward}=aircraftBasis(s);
 const back=18+(s.boost??0)*1.0,rise=4.4;
 cam.back=snap?back:damp(cam.back??back,back,4,dt);
 cam.x=s.x-forward[0]*cam.back+up[0]*rise;
 cam.y=s.y-forward[1]*cam.back+up[1]*rise;
 cam.z=s.z-forward[2]*cam.back+up[2]*rise;
 const clearance=Math.max(0,Math.max(0,height(cam.x,cam.z))+3.4-cam.y);
 cam.lift=snap?clearance:Math.max(clearance,damp(cam.lift??0,clearance,7,dt));
 // Near terrain, extend slightly along the rear heading as lift increases.
 // This is continuous, rather than a switch to a different camera mode.
 const retreat=clamp(cam.lift*.6,0,12);
 cam.x-=Math.sin(s.heading)*retreat;cam.z-=Math.cos(s.heading)*retreat;
 cam.y=Math.max(cam.y+cam.lift,Math.max(0,height(cam.x,cam.z))+3.4);
 const ahead=9*(1-clamp(cam.lift/10,0,1));
 cam.forward=unit([s.x+forward[0]*ahead-cam.x,s.y+forward[1]*ahead-cam.y,s.z+forward[2]*ahead-cam.z]);
 // Project local right onto the view plane. Retains roll even when the
 // terrain safety correction alters the view direction.
 const projection=dot(right,cam.forward);
 let r=right.map((x,i)=>x-projection*cam.forward[i]);
 if(Math.hypot(...r)<.001)r=cross(up,cam.forward);
 cam.right=unit(r);cam.up=unit(cross(cam.forward,cam.right));
 return cam;
}
export function cameraSpace(cam,v){
 const delta=[v[0]-cam.x,v[1]-cam.y,v[2]-cam.z];
 return [dot(delta,cam.right),dot(delta,cam.up),dot(delta,cam.forward)];
}
export function interpolateFlight(previous,current,t){
 const out={...current};
 for(const k of ['x','y','z','speed','boost','throttle','rollRate','pitchRate'])out[k]=mix(previous[k],current[k],t);
 for(const k of ['heading','pitch','bank'])out[k]=wrap(previous[k]+wrap(current[k]-previous[k])*t);
 return out;
}
export function chaseFocal(w,h,speed,boost=0){return Math.min(w*.8,h*1.16)*(1-clamp((speed-160)/240,0,1)*.07-boost*.045);}
