import assert from 'node:assert/strict';
import {spawn,step,height,runway,wrap,stickPitch,chasePose,chaseFocal} from './flight.mjs';
const flat={roll:0,pitch:0,throttle:.65};
function run(s,cmd,t){for(let i=0;i<Math.round(t*120);i++)step(s,cmd,1/120);return s;}
const high=()=>Object.assign(spawn(true),{y:1400,speed:220});
let a=run(spawn(true),flat,10);assert.ok(a.z>2000&&a.y===430&&!a.crash);
let b=run(spawn(true),{...flat,roll:.8},5),c=run(spawn(true),{...flat,roll:-.8},5);
assert.ok(b.heading>.25&&b.bank>.75&&b.x>0);assert.ok(Math.abs(b.heading+c.heading)<1e-9);
run(b,flat,2);assert.ok(Math.abs(b.bank)<.01);
let d=run(spawn(true),{...flat,pitch:.7},4),e=run(spawn(true),{...flat,pitch:-.7},3);
assert.ok(d.y>600);assert.ok(e.y<350);
let f=run(spawn(false),{roll:0,pitch:1,throttle:1},5);assert.ok(!f.ground&&!f.crash&&f.y>5);
let g=Object.assign(spawn(true),{y:7,z:300,speed:82,vy:-4,pitch:-.04});run(g,{roll:0,pitch:0,throttle:.2},2);assert.ok(g.ground&&g.landings===1&&!g.crash);
let h=Object.assign(spawn(true),{x:2000,y:Math.max(0,height(2000,0))+3,z:0,vy:-40});run(h,{...flat,pitch:-.7},1);assert.ok(h.crash);
let i=run(spawn(true),{...flat,throttle:1},30);assert.ok(i.speed>300&&i.speed<=350);
let j=run(high(),{...flat,throttle:0},18);assert.ok(j.speed<30&&j.y<1400);
assert.ok(runway(0,0)&&!runway(50,0)&&Math.abs(wrap(9))<=Math.PI);
assert.ok(stickPitch(100,100)===1&&stickPitch(-100,100)===-1&&stickPitch(3,100)===0);
const camera={x:0,y:0,z:0,h:0,p:0,r:0};let jet=spawn(true);chasePose(jet,camera,0,true);
assert.ok(jet.z-camera.z<20&&jet.z-camera.z>17);
for(let n=0;n<240;n++){step(jet,{...flat,throttle:1},1/120);chasePose(jet,camera,1/120);assert.ok(Math.hypot(jet.x-camera.x,jet.y-camera.y,jet.z-camera.z)<24);}
assert.ok(chaseFocal(900,420,320)<chaseFocal(900,420,155));
jet=spawn(false);chasePose(jet,camera,0,true);assert.ok(camera.y>=height(camera.x,camera.z)+3.4);
for(const sign of [-1,1]){
 let r=high(),sum=0;for(let n=0;n<500;n++){const prev=r.bank;step(r,{roll:sign,pitch:0,throttle:1},1/120);sum+=wrap(r.bank-prev);}
 assert.ok(sign*sum>Math.PI*2&&!r.crash);run(r,flat,2);assert.ok(Math.abs(r.bank)<.02);
 let l=high(),rotation=0,minY=l.y,maxY=l.y;chasePose(l,camera,0,true);
 for(let n=0;n<780;n++){const prev=l.pitch;step(l,{roll:0,pitch:sign,throttle:1},1/120);rotation+=wrap(l.pitch-prev);minY=Math.min(minY,l.y);maxY=Math.max(maxY,l.y);chasePose(l,camera,1/120);const dx=l.x-camera.x,dy=l.y-camera.y,dz=l.z-camera.z;const depth=(dx*Math.sin(camera.h)+dz*Math.cos(camera.h))*Math.cos(camera.p)+dy*Math.sin(camera.p);assert.ok(depth>11&&depth<28);}
 assert.ok(sign*rotation>Math.PI*2&&!l.crash&&maxY-minY>120);run(l,flat,3);assert.ok(Math.abs(l.pitch)<.03);
}
const turn=run(high(),{roll:1,pitch:.7,throttle:.65},4),normal=run(high(),{roll:.8,pitch:0,throttle:.65},4);
assert.ok(!turn.rolling&&!turn.looping&&Math.abs(turn.heading)>Math.abs(normal.heading)&&turn.speed<normal.speed);
const low=run(high(),{roll:1,pitch:.7,throttle:0},4),boosted=run(high(),{roll:1,pitch:.7,throttle:1},4);assert.ok(boosted.speed>low.speed+75);
const climb=run(high(),{roll:0,pitch:.7,throttle:.65},4),dive=run(high(),{roll:0,pitch:-.7,throttle:.65},4);assert.ok(dive.speed>climb.speed);
let k=high();for(let n=0;n<12000;n++){step(k,{roll:Math.sin(n/300),pitch:Math.cos(n/700)*.6,throttle:.7},1/120);if(k.crash)break;}assert.ok(Object.values(k).every(v=>typeof v!=='number'||Number.isFinite(v)));
console.log('Flight, aerobatic rotations, energy management and relative camera checks passed');
