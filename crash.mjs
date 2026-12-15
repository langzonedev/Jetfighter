import {clamp,height,aircraftBasis} from './flight.mjs';
import {surface} from './world.mjs';
export const CRASH_DURATION=3.2;
const floor=(x,z)=>Math.max(0,height(x,z),surface(x,z));
export function makeCrash(s,reduced=false){
 const basis=aircraftBasis(s),x=s.x,z=s.z,y=Math.max(s.y,floor(x,z)+1.5),speed=s.speed;
 const rand=i=>{const n=Math.sin(i*91.713+speed*.137+x*.001+z*.002)*43758.5453;return n-Math.floor(n);};
 const items=[];
 const add=(kind,count)=>{for(let j=0;j<count;j++){
  const i=items.length+1,a=rand(i)*Math.PI*2,v=rand(i+91),forward=basis.forward;
  const force=kind==='metal'?12+v*30:kind==='spark'?22+v*45:kind==='fire'?8+v*15:3+v*6;
  const push=kind==='smoke'?3:kind==='fire'?Math.min(speed*.12,28):Math.min(speed*.20,55);
  items.push({kind,x:x+(rand(i+20)-.5)*4,y:y+1+rand(i+21)*3,z:z+(rand(i+22)-.5)*4,vx:Math.cos(a)*force+forward[0]*push,vy:(kind==='smoke'?7:kind==='fire'?8:10)+rand(i+24)*(kind==='spark'?30:18),vz:Math.sin(a)*force+forward[2]*push,age:0,life:kind==='smoke'?4:kind==='fire'?.7+v*1.0:kind==='spark'?.35+v*.9:3.4,size:kind==='metal'?1.4+v*3.4:kind==='spark'?.3+v*.7:kind==='smoke'?4+v*6:3+v*5,spin:(rand(i+33)-.5)*9,angle:a});
 }};
 add('metal',reduced?12:26);add('fire',reduced?10:23);add('spark',reduced?12:40);add('smoke',reduced?12:22);
 return {age:0,x,y,z,speed,items,water:floor(x,z)<.5};
}
export function updateCrash(c,dt){
 c.age=Math.min(CRASH_DURATION,c.age+Math.max(0,dt));
 for(const p of c.items){
  p.age+=dt;if(p.age>p.life)continue;
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.angle+=p.spin*dt;
  const drag=Math.exp(-dt*(p.kind==='metal'?1.45:p.kind==='spark'?1.1:p.kind==='fire'?1.8:.65));
  p.vx*=drag;p.vz*=drag;
  if(p.kind==='metal'||p.kind==='spark'){
   p.vy-=dt*26;
   const min=floor(p.x,p.z)+p.size*.25;
   if(p.y<min){p.y=min;p.vy=Math.abs(p.vy)*.27;p.vx*=.66;p.vz*=.66;p.spin*=.68;if(Math.abs(p.vy)<.6)p.vy=0;}
  }else{p.vy+=(p.kind==='smoke'?2.0:-2)*dt;p.vy*=Math.exp(-dt*.4);p.y=Math.max(p.y,floor(p.x,p.z)+1);}
 }
 return c.age>=CRASH_DURATION-1e-8;
}
