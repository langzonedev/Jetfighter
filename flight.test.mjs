import assert from 'node:assert/strict';
import {spawn,step,height,runway,wrap,stickPitch,chasePose,chaseFocal} from './flight.mjs';
const flat={roll:0,pitch:0,throttle:.65};
function run(s,cmd,t){for(let i=0;i<Math.round(t*120);i++)step(s,cmd,1/120);return s;}
const high=()=>Object.assign(spawn(true),{y:1400,speed:220});
let a=run(spawn(true),flat,10);assert.ok(a.z>2000&&a.y===430&&!a.crash);
let b=run(spawn(true),{...flat,roll:.7},2),c=run(spawn(true),{...flat,roll:-.7},2);
assert.ok(b.heading>.25&&b.bank>.65&&b.x>0);assert.ok(Math.abs(b.heading+c.heading)<1e-9);
run(b,flat,1);assert.ok(Math.abs(b.bank)<.01);
let d=run(spawn(true),{...flat,pitch:.7},3),e=run(spawn(true),{...flat,pitch:-.7},2);assert.ok(d.y>600);assert.ok(e.y<350);
let f=run(spawn(false),{roll:0,pitch:.7,throttle:1},3);assert.ok(!f.ground&&!f.crash&&f.y>5);
let g=Object.assign(spawn(true),{y:7,z:300,speed:82,vy:-4,pitch:-.04});run(g,{roll:0,pitch:0,throttle:.2},2);assert.ok(g.ground&&g.landings===1&&!g.crash);
let h=Object.assign(spawn(true),{x:2000,y:Math.max(0,height(2000,0))+3,z:0,vy:-40});run(h,{...flat,pitch:-.7},1);assert.ok(h.crash);
let i=run(spawn(true),{...flat,throttle:1},3);assert.ok(i.speed>340&&i.speed<=420);
let j=run(high(),{...flat,throttle:0},10);assert.ok(j.speed<55&&j.y<1400);
assert.ok(runway(0,0)&&!runway(50,0)&&Math.abs(wrap(9))<=Math.PI);
assert.ok(stickPitch(100,100)===1&&stickPitch(-100,100)===-1&&stickPitch(3,100)===0);
const camera={x:0,y:0,z:0,h:0,p:0,r:0};let jet=spawn(true);chasePose(jet,camera,0,true);
assert.ok(jet.z-camera.z<20&&jet.z-camera.z>17);
for(let n=0;n<240;n++){step(jet,{...flat,throttle:1},1/120);chasePose(jet,camera,1/120);assert.ok(Math.hypot(jet.x-camera.x,jet.y-camera.y,jet.z-camera.z)<25);}
assert.ok(chaseFocal(900,420,320,1)<chaseFocal(900,420,155,0));
jet=spawn(false);chasePose(jet,camera,0,true);assert.ok(camera.y>=height(camera.x,camera.z)+3.4);
for(const sign of [-1,1]){
 let r=high(),sum=0;for(let n=0;n<250;n++){const prev=r.bank;step(r,{roll:sign,pitch:0,throttle:1},1/120);sum+=wrap(r.bank-prev);}
 assert.ok(sign*sum>Math.PI*2&&!r.crash);run(r,flat,1);assert.ok(Math.abs(r.bank)<.02);
 let l=high(),rotation=0,minY=l.y,maxY=l.y;chasePose(l,camera,0,true);
 for(let n=0;n<430;n++){const prev=l.pitch;step(l,{roll:0,pitch:sign,throttle:1},1/120);rotation+=wrap(l.pitch-prev);minY=Math.min(minY,l.y);maxY=Math.max(maxY,l.y);chasePose(l,camera,1/120);const dx=l.x-camera.x,dy=l.y-camera.y,dz=l.z-camera.z;const depth=(dx*Math.sin(camera.h)+dz*Math.cos(camera.h))*Math.cos(camera.p)+dy*Math.sin(camera.p);assert.ok(depth>10&&depth<28);}
 assert.ok(sign*rotation>Math.PI*2&&!l.crash&&maxY-minY>100);run(l,flat,1.5);assert.ok(Math.abs(l.pitch)<.03);
}
// No speed/altitude/hold gate: both directions engage on the very first tick.
for(const sign of [-1,1]){for(const speed of [15,55,155]){let low=Object.assign(spawn(true),{y:30,speed});step(low,{roll:sign,pitch:0,throttle:0},1/120);assert.ok(low.rolling&&Math.sign(low.bank)===sign);low=Object.assign(spawn(true),{y:30,speed});step(low,{roll:0,pitch:sign,throttle:0},1/120);assert.ok(low.looping&&Math.sign(low.pitch)===sign);}}
const turn=run(high(),{roll:1,pitch:1,throttle:.65},1.5),normal=run(high(),{roll:.8,pitch:0,throttle:.65},1.5);
assert.ok(!turn.rolling&&!turn.looping&&Math.abs(turn.heading)>Math.abs(normal.heading)*1.8);
const low=run(high(),{roll:1,pitch:1,throttle:0},1.5),boosted=run(high(),{roll:1,pitch:1,throttle:1},1.5);assert.ok(boosted.speed>low.speed+120);
const climb=run(high(),{roll:0,pitch:.7,throttle:.65},3),dive=run(high(),{roll:0,pitch:-.7,throttle:.65},3);assert.ok(dive.speed>climb.speed);
// Late recovery: low, descending over the strip, then hard bank/pull/boost.
let rescue=Object.assign(spawn(true),{y:35,speed:110,pitch:-.45,vy:-45});run(rescue,{roll:1,pitch:1,throttle:1},.7);assert.ok(!rescue.crash&&rescue.vy>20&&rescue.y>35&&rescue.heading>.25);
let near=Object.assign(spawn(true),{y:9,pitch:1.48,speed:75});chasePose(near,camera,0,true);const dx=near.x-camera.x,dy=near.y-camera.y,dz=near.z-camera.z;assert.ok((dx*Math.sin(camera.h)+dz*Math.cos(camera.h))*Math.cos(camera.p)+dy*Math.sin(camera.p)>8);
let k=high();for(let n=0;n<12000;n++){step(k,{roll:Math.sin(n/300),pitch:Math.cos(n/700)*.6,throttle:.7},1/120);if(k.crash)break;}assert.ok(Object.values(k).every(v=>typeof v!=='number'||Number.isFinite(v)));
console.log('Arcade flight, instant aerobatics, boost recovery and camera checks passed');
