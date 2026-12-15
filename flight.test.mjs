import assert from 'node:assert/strict';
import {spawn,step,height,runway,wrap,stickPitch,chasePose,chaseFocal,cameraSpace,aircraftBasis,interpolateFlight} from './flight.mjs';
const flat={roll:0,pitch:0,throttle:.65};
function run(s,cmd,t){for(let i=0;i<Math.round(t*120);i++)step(s,cmd,1/120);return s;}
const high=()=>Object.assign(spawn(true),{y:1600,speed:220});
let a=run(spawn(true),flat,10);assert.ok(a.z>2000&&a.y===430&&!a.crash);
let b=run(high(),{...flat,roll:.5},1),c=run(high(),{...flat,roll:-.5},1);
assert.ok(b.bank>.3&&b.heading>0&&b.x>0);assert.ok(Math.abs(b.bank+c.bank)<1e-9&&Math.abs(b.heading+c.heading)<1e-9);
let held=b.bank;run(b,flat,1);assert.ok(Math.abs(wrap(b.bank-held))<.15&&Math.abs(b.bank)>.3&&Math.abs(b.rollRate)<.002);
let d=run(spawn(true),{...flat,pitch:.5},1.5),e=run(spawn(true),{...flat,pitch:-.5},1.5);
assert.ok(d.y>460&&e.y<400);
let f=run(spawn(false),{roll:0,pitch:.7,throttle:1},3);assert.ok(!f.ground&&!f.crash&&f.y>5);
let g=Object.assign(spawn(true),{y:7,z:300,speed:82,vy:-4,pitch:-.04});run(g,{roll:0,pitch:0,throttle:.2},2);assert.ok(g.ground&&g.landings===1&&!g.crash);
let h=Object.assign(spawn(true),{x:2000,y:Math.max(0,height(2000,0))+3,z:0,vy:-40});run(h,{...flat,pitch:-.7},1);assert.ok(h.crash);
let i=run(spawn(true),{...flat,throttle:1},3);assert.ok(i.speed>340&&i.speed<=420);
let j=run(high(),{...flat,throttle:0},10);assert.ok(j.speed<55&&j.y<1600);
assert.ok(runway(0,0)&&!runway(50,0)&&Math.abs(wrap(9))<=Math.PI);
assert.ok(stickPitch(100,100)===1&&stickPitch(-100,100)===-1&&stickPitch(3,100)===0);
const cam={};let jet=spawn(true);chasePose(jet,cam,0,true);assert.ok(jet.z-cam.z>17&&jet.z-cam.z<20);
function cameraCheck(s,cam){const v=cameraSpace(cam,[s.x,s.y,s.z]);assert.ok(v[2]>8&&Math.abs(v[0])<.02&&Number.isFinite(v[1]));const b=aircraftBasis(s);const norm=x=>Math.hypot(...x);assert.ok(Math.abs(norm(cam.right)-1)<1e-9&&Math.abs(norm(cam.up)-1)<1e-9&&Math.abs(norm(cam.forward)-1)<1e-9);if(cam.lift<.001)assert.ok(cam.right.reduce((n,x,i)=>n+x*b.right[i],0)>.9999);}
for(let n=0;n<240;n++){step(jet,{...flat,throttle:1},1/120);chasePose(jet,cam,1/120);cameraCheck(jet,cam);assert.ok(Math.hypot(jet.x-cam.x,jet.y-cam.y,jet.z-cam.z)<21);}
assert.ok(chaseFocal(900,420,320,1)<chaseFocal(900,420,155,0));
jet=spawn(false);chasePose(jet,cam,0,true);assert.ok(cam.y>=height(cam.x,cam.z)+3.4);
for(const sign of [-1,1]){
 let r=high(),sum=0;chasePose(r,cam,0,true);
 for(let n=0;n<340;n++){const prev=r.bank;step(r,{roll:sign,pitch:0,throttle:1},1/120);sum+=wrap(r.bank-prev);chasePose(r,cam,1/120);cameraCheck(r,cam);}
 assert.ok(sign*sum>Math.PI*2&&!r.crash);
 let l=high(),rotation=0,minY=l.y,maxY=l.y;chasePose(l,cam,0,true);
 for(let n=0;n<500;n++){const prev=l.pitch;step(l,{roll:0,pitch:sign,throttle:1},1/120);rotation+=wrap(l.pitch-prev);minY=Math.min(minY,l.y);maxY=Math.max(maxY,l.y);chasePose(l,cam,1/120);cameraCheck(l,cam);}
 assert.ok(sign*rotation>Math.PI*2&&!l.crash&&maxY-minY>100);
 let inverted=Object.assign(high(),{bank:sign*2.7,pitch:sign*2.3,rollRate:sign*2,pitchRate:sign*1.3});
 let prev={...inverted};for(let n=0;n<180;n++){step(inverted,flat,1/120);assert.ok(Math.abs(wrap(inverted.bank-prev.bank))<.025&&Math.abs(wrap(inverted.pitch-prev.pitch))<.018);prev={...inverted};}
 assert.ok(Math.abs(inverted.bank)>2&&Math.abs(inverted.pitch)>2&&Math.abs(inverted.rollRate)<.002&&Math.abs(inverted.pitchRate)<.002);
}
for(const sign of [-1,1])for(const speed of [15,55,155]){let low=Object.assign(spawn(true),{y:30,speed});step(low,{roll:sign,pitch:0,throttle:0},1/120);assert.ok(low.rolling&&Math.sign(low.bank)===sign);low=Object.assign(spawn(true),{y:30,speed});step(low,{roll:0,pitch:sign,throttle:0},1/120);assert.ok(low.looping&&Math.sign(low.pitch)===sign);}
const turn=run(high(),{roll:1,pitch:1,throttle:.65},1.5),normal=run(high(),{roll:.5,pitch:0,throttle:.65},1.5);
assert.ok(!turn.rolling&&!turn.looping&&Math.abs(turn.heading)>Math.abs(normal.heading)*1.8);
const low=run(high(),{roll:1,pitch:1,throttle:0},1.5),boosted=run(high(),{roll:1,pitch:1,throttle:1},1.5);assert.ok(boosted.speed>low.speed+120);
let rescue=Object.assign(spawn(true),{y:45,speed:110,pitch:-.45,vy:-45});run(rescue,{roll:1,pitch:1,throttle:1},.9);assert.ok(!rescue.crash&&rescue.vy>20&&rescue.y>45&&rescue.heading>.2);
let near=Object.assign(spawn(true),{y:9,pitch:1.48,speed:75});chasePose(near,cam,0,true);assert.ok(cameraSpace(cam,[near.x,near.y,near.z])[2]>8);
const prev=Object.assign(high(),{bank:3.13,pitch:-3.13,x:0}),curr=Object.assign(high(),{bank:-3.13,pitch:3.13,x:10}),mid=interpolateFlight(prev,curr,.5);assert.ok(Math.abs(Math.abs(mid.bank)-Math.PI)<.001&&Math.abs(Math.abs(mid.pitch)-Math.PI)<.001&&mid.x===5);
let k=high();for(let n=0;n<12000;n++){step(k,{roll:Math.sin(n/300),pitch:Math.cos(n/700)*.6,throttle:.7},1/120);if(k.crash)break;}assert.ok(Object.values(k).every(v=>typeof v!=='number'||Number.isFinite(v)));

// Release must not recenter or keep sweeping the camera. Exercise both
// axes, both signs, diagonal turns and full throttle at normal/inverted poses.
for(const sign of [-1,1])for(const [roll,pitch] of [[sign,0],[0,sign],[sign,sign],[sign*.45,sign*.35]])for(const throttle of [0,.65,1]){
 const s=high();run(s,{roll,pitch,throttle},.8);
 const at={...s};chasePose(s,cam,0,true);
 const initialRight=[...cam.right],initialForward=[...cam.forward];
 let last={...s};
 for(let n=0;n<120;n++){
  step(s,{roll:0,pitch:0,throttle},1/120);chasePose(s,cam,1/120);
  for(const key of ['bank','pitch','heading']){
   const rk=key==='bank'?'rollRate':key==='pitch'?'pitchRate':'turnRate';
   assert.ok(Math.abs(s[rk])<=Math.abs(last[rk])+1e-9&&s[rk]*last[rk]>=-1e-12);
   assert.ok(Math.abs(wrap(s[key]-at[key]))<.13);
  }
  assert.ok(cameraSpace(cam,[s.x,s.y,s.z])[2]>8);
  last={...s};
 }
 assert.ok(Math.abs(s.rollRate)+Math.abs(s.pitchRate)+Math.abs(s.turnRate)<.001);
 assert.ok(cam.right.reduce((a,x,i)=>a+x*initialRight[i],0)>.98&&cam.forward.reduce((a,x,i)=>a+x*initialForward[i],0)>.98);
 const settled={...s};run(s,{roll:0,pitch:0,throttle},1);
 assert.ok(['bank','pitch','heading'].every(k=>Math.abs(wrap(s[k]-settled[k]))<.001));
}

console.log('Smooth attitude, hands-off angular hold, rigid camera and boost recovery checks passed');
