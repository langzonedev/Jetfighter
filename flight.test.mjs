import assert from 'node:assert/strict';
import {spawn,step,height,runway,wrap,stickPitch,chasePose,chaseFocal} from './flight.mjs';
function run(s,cmd,t){for(let i=0;i<Math.round(t*120);i++)step(s,cmd,1/120);return s;}
const flat={roll:0,pitch:0,throttle:.65};
let a=run(spawn(true),flat,10);assert.ok(a.z>2000&&a.y===430&&!a.crash);
let b=run(spawn(true),{...flat,roll:1},5);assert.ok(b.heading>.25&&b.bank>.8&&b.x>0);
let c=run(spawn(true),{...flat,roll:-1},5);assert.ok(Math.abs(b.heading+c.heading)<1e-9);
run(b,flat,2);assert.ok(Math.abs(b.bank)<.01);
let d=run(spawn(true),{...flat,pitch:1},4);assert.ok(d.y>600);
let e=run(spawn(true),{...flat,pitch:-1},3);assert.ok(e.y<350);
let f=run(spawn(false),{roll:0,pitch:1,throttle:1},5);assert.ok(!f.ground&&!f.crash&&f.y>5);
let g=spawn(true);Object.assign(g,{y:7,z:300,speed:82,vy:-4,pitch:-.04});run(g,{roll:0,pitch:0,throttle:.2},2);assert.ok(g.ground&&g.landings===1&&!g.crash);
let h=spawn(true);Object.assign(h,{x:2000,y:Math.max(0,height(2000,0))+3,z:0,vy:-40});run(h,{...flat,pitch:-1},1);assert.ok(h.crash);
let i=run(spawn(true),{...flat,throttle:1},30);assert.ok(i.speed>290&&i.speed<=330);
let j=run(spawn(true),{...flat,throttle:0},15);assert.ok(j.speed<75&&j.y<430);
let k=spawn(true);for(let n=0;n<12000;n++){step(k,{roll:Math.sin(n/300),pitch:Math.cos(n/700)*.2,throttle:.7},1/120);if(k.crash)break;}assert.ok(Object.values(k).every(v=>typeof v!=='number'||Number.isFinite(v)));
assert.ok(runway(0,0)&&!runway(50,0)&&Math.abs(wrap(9))<=Math.PI);
assert.ok(stickPitch(100,100)===1&&stickPitch(-100,100)===-1&&stickPitch(3,100)===0);
const camera={x:0,y:0,z:0,h:0,p:0,r:0};
let jet=spawn(true);chasePose(jet,camera,0,true);
assert.ok(jet.z-camera.z<20&&jet.z-camera.z>17);
for(let n=0;n<240;n++){step(jet,{...flat,throttle:1},1/120);chasePose(jet,camera,1/120);assert.ok(Math.hypot(jet.x-camera.x,jet.y-camera.y,jet.z-camera.z)<24);}
assert.ok(chaseFocal(900,420,320)<chaseFocal(900,420,155));
for(const pitch of [-.64,.64]){jet.pitch=pitch;chasePose(jet,camera,0,true);const dy=jet.y-camera.y, dz=Math.hypot(jet.x-camera.x,jet.z-camera.z), depth=dy*Math.sin(camera.p)+dz*Math.cos(camera.p);assert.ok(depth>14&&depth<24);}
jet=spawn(false);chasePose(jet,camera,0,true);assert.ok(camera.y>=height(camera.x,camera.z)+3.4);
console.log('Flight, inverted pitch and relative camera checks passed');
