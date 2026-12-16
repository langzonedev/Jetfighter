import {clamp,height,aircraftBasis} from './flight.mjs?r=a8d405bc93628f88';
import {surface} from './world.mjs?r=a8d405bc93628f88';
export const CRASH_DURATION=3.2;
const floor=(x,z)=>surface(x,z);
export function makeCrash(s,reduced=false){
 const basis=aircraftBasis(s),x=s.x,z=s.z,y=Math.max(s.y,floor(x,z)+1.5),speed=s.speed;
 const rand=i=>{const n=Math.sin(i*91.713+speed*.137+x*.001+z*.002)*43758.5453;return n-Math.floor(n);};
 const water=s.crashKind==='water'||floor(x,z)<.6,items=[];
 const add=(kind,count)=>{for(let j=0;j<count;j++){
  const i=items.length+1,a=rand(i)*Math.PI*2,v=rand(i+91),forward=basis.forward;
  const force=kind==='metal'?12+v*30:kind==='spark'?22+v*45:kind==='fire'?8+v*15:kind==='spray'?12+v*26:3+v*6;
  const push=kind==='smoke'?3:kind==='fire'?Math.min(speed*.12,28):Math.min(speed*(water?.45:.20),water?90:55);
  items.push({kind,x:x+(rand(i+20)-.5)*4,y:y+1+rand(i+21)*3,z:z+(rand(i+22)-.5)*4,vx:Math.cos(a)*force+forward[0]*push,vy:(kind==='smoke'?7:kind==='fire'?8:10)+rand(i+24)*(kind==='spark'?30:18),vz:Math.sin(a)*force+forward[2]*push,age:0,life:kind==='smoke'?4:kind==='fire'?(water?.4+v*.55:.7+v*1.0):kind==='spark'?.35+v*.9:kind==='spray'?1.1+v*.7:3.4,size:kind==='metal'?1.4+v*3.4:kind==='spark'?.3+v*.7:kind==='smoke'?4+v*6:kind==='spray'?2+v*5:3+v*5,spin:(rand(i+33)-.5)*9,angle:a});
 }};
 add('metal',reduced?12:26);add('fire',water?(reduced?5:11):(reduced?10:23));add('spark',water?(reduced?6:16):(reduced?12:40));add('smoke',water?(reduced?6:13):(reduced?12:22));if(water)add('spray',reduced?18:45);
 return {age:0,x,y,z,speed,items,water,kind:'aircraft',scale:1,duration:CRASH_DURATION};
}
// Shared fictional impact particles, independent visual scales.
export function makeImpact(p,dir,kind,reduced=false){
 const [x,y,z]=p,water=floor(x,z)<.6,scale=kind==='missile'?.72:.10;
 const c=makeCrash({x,y,z,speed:0,heading:Math.atan2(dir[0],dir[2]),pitch:0,bank:0,crashKind:water?'water':'land'},reduced);
 c.kind=kind;c.scale=scale;c.duration=kind==='missile'?2.8:.8;c.y=y+.2;
 if(kind==='round')c.items=c.items.filter(q=>q.kind==='spark'||q.kind==='smoke'||q.kind==='spray').slice(0,8);
 else c.items=c.items.filter(q=>q.kind!=='metal'||q.size<3.8);
 for(const q of c.items){
  q.x=x+(q.x-x)*scale;q.y=c.y+Math.max(.15,(q.y-c.y)*scale);q.z=z+(q.z-z)*scale;
  q.vx*=Math.sqrt(scale);q.vy*=Math.sqrt(scale);q.vz*=Math.sqrt(scale);q.size*=scale;q.life=Math.min(q.life,c.duration);
 }
 return c;
}
export function updateCrash(c,dt){
 c.age=Math.min(c.duration??CRASH_DURATION,c.age+Math.max(0,dt));
 for(const p of c.items){
  p.age+=dt;if(p.age>p.life)continue;
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.angle+=p.spin*dt;
  const drag=Math.exp(-dt*(p.kind==='metal'?(c.water?.65:1.45):p.kind==='spark'?1.1:p.kind==='fire'?1.8:p.kind==='spray'?1.5:.65));
  p.vx*=drag;p.vz*=drag;
  if(p.kind==='metal'||p.kind==='spark'||p.kind==='spray'){
   p.vy-=dt*26;
   const min=floor(p.x,p.z)+p.size*.25;
   if(p.y<min){p.y=min;if(p.kind==='spray'){p.age=p.life;continue;}const skip=c.water&&p.kind==='metal'&&floor(p.x,p.z)<.6&&Math.hypot(p.vx,p.vz)>9&&(p.skips??0)<4;if(skip){p.skips=(p.skips??0)+1;p.skipAt=c.age;p.skipX=p.x;p.skipZ=p.z;p.vy=Math.max(1.8,Math.abs(p.vy)*.48);p.vx*=.79;p.vz*=.79;p.spin*=.88;}else{p.vy=Math.abs(p.vy)*.27;p.vx*=.66;p.vz*=.66;p.spin*=.68;if(Math.abs(p.vy)<.6)p.vy=0;}}
  }else{p.vy+=(p.kind==='smoke'?2.0:-2)*dt;p.vy*=Math.exp(-dt*.4);p.y=Math.max(p.y,floor(p.x,p.z)+1);}
 }
 return c.age>=(c.duration??CRASH_DURATION)-1e-8;
}
