import {clamp,aircraftBasis,surface} from './flight.mjs?r=f08b889091f5f104';
import {makeImpact,updateCrash} from './crash.mjs?r=f08b889091f5f104';
export const FIRE_HOLD=.25;
export function createCombat(){return {trigger:null,missileCooldown:0,gunCooldown:0,missiles:[],rounds:[],shells:[],smoke:[],flashes:[],bursts:[],sounds:[],shots:0,roundsFired:0,impacts:0,side:1};}
const point=(s,v)=>{const b=aircraftBasis(s);return [s.x,s.y,s.z].map((x,i)=>x+b.right[i]*v[0]+b.up[i]*v[1]+b.forward[i]*v[2]);};
const cap=(arr,n)=>{if(arr.length>n)arr.splice(0,arr.length-n);};
const sound=(c,type)=>{c.sounds.push(type);cap(c.sounds,12);};
export function firePress(c,owner){if(c.trigger)return false;c.trigger={owner,time:0,held:false};return true;}
export function fireCancel(c,owner){if(c.trigger&&(owner===undefined||owner===c.trigger.owner))c.trigger=null;}
export function fireRelease(c,owner,s,reduced=false){
 if(!c.trigger||c.trigger.owner!==owner)return false;
 const tap=!c.trigger.held&&c.trigger.time<FIRE_HOLD;c.trigger=null;
 if(tap&&!s.ground&&!s.crash&&c.missileCooldown<=0){launchMissile(c,s,reduced);return true;}return false;
}
function launchMissile(c,s,reduced){
 const basis=aircraftBasis(s),side=c.side=-c.side,pos=point(s,[side*2.2,-.42,.15]);
 c.missiles.push({p:pos,prev:[...pos],dir:[...basis.forward],launchSpeed:s.speed,age:0,trail:[],smokeClock:0});
 cap(c.missiles,16);c.shots++;c.missileCooldown=.32;
 c.flashes.push({p:[...pos],age:0,life:.18,size:1.1,kind:'launch'});cap(c.flashes,12);sound(c,'launch');
}
function fireRound(c,s,reduced){
 const basis=aircraftBasis(s),p=point(s,[.85,-.17,5.2]),dir=[...basis.forward],serial=c.roundsFired+1;
 c.rounds.push({p,prev:[...p],dir,age:0,tracer:serial%3!==0});
 const q=point(s,[1.52,-.42,.5]),jitter=Math.sin(serial*21.7);
 c.shells.push({p:q,velocity:basis.right.map((v,i)=>v*(9+jitter*2)+basis.forward[i]*s.speed*.55-basis.up[i]*3),age:0,angle:serial*2.1});
 c.flashes.push({p:[...p],age:0,life:.065,size:.65,kind:'gun'});
 cap(c.rounds,60);cap(c.shells,reduced?14:44);cap(c.flashes,18);c.roundsFired++;sound(c,'gun');
}
// Fictional arcade projectiles only; no real-world weapon performance model.
function groundHit(a,b){
 const fa=a[1]-surface(a[0],a[2]),fb=b[1]-surface(b[0],b[2]);
 if(fa<=0)return [a[0],surface(a[0],a[2])+.18,a[2]];
 if(fb>0)return null;
 let lo=0,hi=1;
 for(let n=0;n<10;n++){const t=(lo+hi)/2,x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t,y=a[1]+(b[1]-a[1])*t;if(y>surface(x,z))lo=t;else hi=t;}
 const x=a[0]+(b[0]-a[0])*hi,z=a[2]+(b[2]-a[2])*hi;return [x,surface(x,z)+.18,z];
}
function impact(c,p,dir,kind,reduced){
 const burst=makeImpact(p,dir,kind,reduced);c.bursts.push(burst);cap(c.bursts,10);c.impacts++;
 if(kind==='missile')sound(c,'impact');
}
export function stepCombat(c,s,dt,reduced=false){
 dt=clamp(dt,0,.05);c.missileCooldown=Math.max(0,c.missileCooldown-dt);c.gunCooldown=Math.max(0,c.gunCooldown-dt);
 if(c.trigger){
  c.trigger.time+=dt;
  if(c.trigger.time>=FIRE_HOLD){
   c.trigger.held=true;
   if(!s.ground&&!s.crash&&c.gunCooldown<=0){fireRound(c,s,reduced);c.gunCooldown=.085;}
  }
 }
 for(const m of c.missiles){
  m.age+=dt;m.prev=m.p;
  const ramp=clamp(m.age/.65,0,1),velocity=Math.max(230+310*ramp,m.launchSpeed+55+160*ramp);
  m.p=m.p.map((x,i)=>x+m.dir[i]*velocity*dt);
  const hit=groundHit(m.prev,m.p);
  if(hit){impact(c,hit,m.dir,'missile',reduced);m.dead=true;continue;}
  m.smokeClock+=dt;
  if(m.smokeClock>=.045){m.smokeClock=0;const p=m.p.map((x,i)=>x-m.dir[i]*1.15);m.trail.push({p,age:0});cap(m.trail,32);c.smoke.push({p,age:0,life:1.35,size:1.0});cap(c.smoke,reduced?45:100);}
  for(const q of m.trail)q.age+=dt;
  if(m.age>5.5)m.dead=true;
 }
 c.missiles=c.missiles.filter(m=>!m.dead);
 for(const r of c.rounds){
  r.age+=dt;r.prev=r.p;r.p=r.p.map((x,i)=>x+r.dir[i]*930*dt);const hit=groundHit(r.prev,r.p);
  if(hit){if(r.tracer)impact(c,hit,r.dir,'round',reduced);r.dead=true;}
 }
 c.rounds=c.rounds.filter(r=>!r.dead&&r.age<1.6);
 for(const q of c.shells){q.age+=dt;q.p=q.p.map((x,i)=>x+q.velocity[i]*dt);q.velocity[1]-=12*dt;q.angle+=dt*15;}
 c.shells=c.shells.filter(q=>q.age<.8&&q.p[1]>surface(q.p[0],q.p[2]));
 for(const q of c.smoke)q.age+=dt;c.smoke=c.smoke.filter(q=>q.age<q.life);
 for(const q of c.flashes)q.age+=dt;c.flashes=c.flashes.filter(q=>q.age<q.life);
 c.bursts=c.bursts.filter(b=>!updateCrash(b,dt));
}
export function combatEvidence(c){return {shots:c.shots,roundsFired:c.roundsFired,impacts:c.impacts,missiles:c.missiles.length,rounds:c.rounds.length,shells:c.shells.length,smoke:c.smoke.length,flashes:c.flashes.length,bursts:c.bursts.length,held:!!c.trigger?.held,unlimited:true};}
