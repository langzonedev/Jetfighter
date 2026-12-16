import {COURSE_GATES,COURSE_START,stepCourse} from './course.mjs';
import assert from 'node:assert/strict';
import {clamp,wrap,exhaustProfile,speedPresentation,engineMix,speedDetail,chaseFocal,SURFACE_KEYS,updateControlSurfaces,controlGeometry,hingePoint,spawn,step,height,groundInfo,landingContact,updateGear,gearGeometry,GEAR_STANCE,stickPitch,chasePose,cameraSpace,aircraftBasis,interpolateFlight,stickAxes,cloudPuffs,rotateBody} from './flight.mjs';
const flat={roll:0,pitch:0,throttle:.65},dp=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const run=(s,c,t)=>{for(let i=0;i<Math.round(t*120);i++)step(s,c,1/120);return s;};
const high=()=>Object.assign(spawn(true),{y:1600,speed:220});
let a=run(spawn(true),flat,5);assert.ok(a.z>1500&&a.y===430&&!a.crash);
let f=run(spawn(false),{roll:0,pitch:.7,throttle:1},3);assert.ok(!f.ground&&!f.crash&&f.y>5);
let g=Object.assign(spawn(true),{y:7,z:300,speed:82,vy:-4,pitch:-.04});run(g,{...flat,throttle:.2},2);assert.ok(g.ground&&g.landings===1&&!g.crash);
let h=Object.assign(spawn(true),{x:2000,y:surface(2000,0)+3,z:0,vy:-40});run(h,{...flat,pitch:-.7},1);assert.ok(h.crash);
assert.ok(run(high(),{...flat,throttle:1},3).speed>340);
assert.ok(run(high(),{...flat,throttle:0},10).speed<55);
assert.ok(stickPitch(100,100)===1&&stickPitch(-100,100)===-1);
for(const bank of [0,.8,1.57,2.8,Math.PI,-2.8])for(const pitch of [0,.6,1.56,2.2,-1.2])for(const sign of [-1,1]){
 let s=Object.assign(high(),{bank,pitch}),initial=aircraftBasis(s);
 run(s,{...flat,pitch:sign},.25);assert.ok(sign*dp(aircraftBasis(s).forward,initial.up)>.05,'local pitch');
 s=Object.assign(high(),{bank,pitch});initial=aircraftBasis(s);
 run(s,{...flat,roll:sign},.25);assert.ok(-sign*dp(aircraftBasis(s).right,initial.up)>.08,'local roll');
}
const cam={};
for(const sign of [-1,1])for(const mode of ['roll','pitch']){
 let s=high();chasePose(s,cam,0,true);let accumulated=0,peakLag=0,last=aircraftBasis(s);
 for(let n=0;n<560;n++){
  step(s,{...flat,[mode]:sign,throttle:1},1/120);chasePose(s,cam,1/120);
  const b=aircraftBasis(s),v=cameraSpace(cam,[s.x,s.y,s.z]);
  accumulated+=Math.acos(Math.max(-1,Math.min(1,dp(mode==='roll'?last.right:last.forward,mode==='roll'?b.right:b.forward))));
  peakLag=Math.max(peakLag,Math.abs(cam.rollLag));
  assert.ok(v[2]>8&&Math.abs(v[0])<5&&Math.abs(v[1])<8,'camera framing');
  assert.ok(Math.abs(dp(b.right,b.up))<1e-8&&Math.abs(dp(b.right,b.forward))<1e-8);
  last=b;
 }
 assert.ok(accumulated>Math.PI*2&&!s.crash,'full rotation');if(mode==='roll')assert.ok(peakLag>.5&&peakLag<=.74);
 const at=aircraftBasis(s);run(s,flat,.25);const held=aircraftBasis(s);
 assert.ok(dp(at.forward,held.forward)>.99&&dp(at.right,held.right)>.99);
 for(let i=0;i<180;i++){step(s,flat,1/120);chasePose(s,cam,1/120);}
 assert.ok(dp(held.forward,aircraftBasis(s).forward)>.9999&&dp(held.right,aircraftBasis(s).right)>.9999);
 assert.ok(Math.abs(cam.rollLag)<.006&&Math.abs(cam.side)<.02&&Math.abs(cam.lead)<.03);
}
const t=run(high(),{roll:1,pitch:1,throttle:1},1.5);assert.ok(t.heading>.35&&!t.crash,'hard turn');
let rescue=Object.assign(spawn(true),{y:35,speed:110,pitch:-.45,vy:-45});run(rescue,{roll:1,pitch:1,throttle:1},1);assert.ok(!rescue.crash&&rescue.vy>20&&rescue.y>35);
let near=Object.assign(spawn(true),{y:9,pitch:1.48,speed:75});chasePose(near,cam,0,true);assert.ok(cameraSpace(cam,[near.x,near.y,near.z])[2]>8);
for(const [roll,pitch] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[.4,-.5]])for(const throttle of [0,.65,1]){
 let s=high();run(s,{roll,pitch,throttle},.8);chasePose(s,cam,0,true);
 const at=aircraftBasis(s);let last=at,oldCam=[...cam.right];
 for(let n=0;n<150;n++){step(s,{roll:0,pitch:0,throttle},1/120);chasePose(s,cam,1/120);const b=aircraftBasis(s);assert.ok(dp(b.forward,last.forward)>.999&&dp(b.right,last.right)>.999&&dp(cam.right,oldCam)>.998);last=b;oldCam=[...cam.right];}
 assert.ok(dp(at.forward,last.forward)>.99&&dp(at.right,last.right)>.99);
}

// Pure pitch at inverted and banked attitudes must preserve the wing axis,
// and cannot create roll, yaw, lateral camera kick or diagonal gaze lead.
for(const bank of [0,.8,1.57,2.5,Math.PI,-2.5])for(const sign of [-1,1]){
 const s=Object.assign(high(),{bank,pitch:.1}),b=aircraftBasis(s),c={};chasePose(s,c,0,true);
 for(let n=0;n<160;n++){
  step(s,{...flat,pitch:sign},1/120);chasePose(s,c,1/120);
  assert.ok(dp(aircraftBasis(s).right,b.right)>.999999999,'pitch preserves local right');
  assert.ok(Math.abs(s.rollRate)+Math.abs(s.turnRate)+Math.abs(c.side)+Math.abs(c.lead)<1e-8,'pitch has no lateral kick');
  assert.ok(Math.abs(c.rollLag)<1e-8,'pitch has no camera roll');
 }
}
for(const dy of [-90,90])for(const dx of [-12,0,12]){const a=stickAxes(dx,dy,100);assert.ok(a.roll===0&&Math.sign(a.pitch)===Math.sign(dy));}
assert.ok(stickAxes(85,85,100).roll>.8&&stickAxes(85,85,100).pitch>.8);
assert.ok(stickAxes(-90,12,100).pitch===0&&stickAxes(-90,12,100).roll<-.8);
const clouds=cloudPuffs(),cloud=clouds[0],p=cloud.puffs[1],worldBefore=JSON.stringify(clouds);
const level=spawn(true),inverted=Object.assign(spawn(true),{bank:Math.PI});
const c1={},c2={};chasePose(level,c1,0,true);chasePose(inverted,c2,0,true);
const project=(c,v)=>{const a=cameraSpace(c,v);return [a[0]/a[2],a[1]/a[2]];};
const axis=(c)=>{const a=project(c,p[0]),b=project(c,p[10]);return [a[0]-b[0],a[1]-b[1]];};
const upright=axis(c1),upside=axis(c2);
assert.ok(upright[0]*upside[0]<0&&Math.abs(upright[1])<.001&&Math.abs(upside[1])<.001,'cloud tangent follows world under roll');
assert.ok(JSON.stringify(clouds)===worldBefore);
for(const b of clouds)for(const puff of b.puffs)assert.ok(puff.length===20&&puff.every(v=>v.every(Number.isFinite)));

console.log('Body-local controls, isolated inverted pitch, world cloud geometry and camera lag passed');

import {surface,terrainVisible,TILE} from './world.mjs';
import {makeCrash,updateCrash,CRASH_DURATION} from './crash.mjs';
for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++)assert.ok(Math.abs(surface(i*TILE,j*TILE)-Math.max(0,height(i*TILE,j*TILE)))<1e-8);
assert.ok(terrainVisible([0,1000,0],[0,1000,2000]));
let hidden=0;for(let x=700;x<4000;x+=200)for(let z=-2500;z<2500;z+=300){const y=surface(x,z)+8;if(!terrainVisible([0,20,0],[x,y,z]))hidden++;}
assert.ok(hidden>30);
let crashed=Object.assign(spawn(true),{x:0,y:5,z:400,speed:200,pitch:-.6,crash:true});
let fx=makeCrash(crashed);assert.ok(fx.items.length===111&&fx.items.some(p=>p.kind==='fire')&&fx.items.some(p=>p.kind==='metal')&&fx.items.some(p=>p.kind==='smoke'));
for(let n=0;n<383;n++){assert.ok(!updateCrash(fx,1/120));assert.ok(fx.items.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)));}
assert.ok(updateCrash(fx,1/120));assert.ok(Math.abs(fx.age-CRASH_DURATION)<1e-8);
assert.ok(makeCrash(crashed,true).items.length<fx.items.length);
console.log('Fixed terrain grid, line of sight and delayed crash lifecycle passed');

for(const [kind,x] of [['runway',0],['grass',100]]){
 const q=Object.assign(spawn(true),{x,z:500,y:surface(x,500)+2.1,speed:84,vy:-3,pitch:.04});
 run(q,{...flat,throttle:.12},.6);assert.ok(q.ground&&!q.crash&&q.landings===1&&q.groundKind===kind&&q.touchdown==='safe',kind+' landing');
 run(q,{...flat,throttle:0},8);assert.ok(q.ground&&!q.crash&&q.speed<1,kind+' stopped');
 run(q,{...flat,throttle:1,pitch:.7},4);assert.ok(!q.ground&&!q.crash&&q.y>surface(q.x,q.z)+5,kind+' takeoff');
}
const rough=Object.assign(spawn(true),{x:300,z:500,y:surface(300,500)+2.1,speed:82,vy:-14,pitch:-.19});run(rough,{...flat,throttle:.1},.4);assert.ok(rough.ground&&!rough.crash&&rough.touchdown==='rough');
const taxi=Object.assign(spawn(false),{x:32,z:600,y:5,heading:Math.PI/2,speed:45});run(taxi,{...flat,throttle:.15},1);assert.ok(!taxi.crash&&taxi.ground&&taxi.groundKind==='grass');
for(const [speed,vy,pitch,bank] of [[130,-90,-.9,0],[220,-3,-.04,0],[70,-4,-.04,Math.PI]])assert.ok(landingContact(Object.assign(spawn(true),{speed,vy,pitch,bank}),groundInfo(0,500))==='impact');
const sea=Object.assign(spawn(true),{x:7000,z:500,y:2.1,speed:78,vy:-4,pitch:-.1});run(sea,{...flat,throttle:.1},.2);assert.ok(sea.crash&&sea.crashKind==='water');
const splash=makeCrash(sea);assert.ok(splash.water&&splash.items.some(p=>p.kind==='spray')&&splash.items.some(p=>p.kind==='fire'));
for(let n=0;n<384;n++)updateCrash(splash,1/120);assert.ok(splash.items.some(p=>(p.skips??0)>0),'water debris skips');
console.log('Runway and grass landing, rollout, taxi, re-launch and water impact passed');

const gearState=spawn(false);assert.ok(gearState.gear===1&&gearState.gearDown);
let geo=gearGeometry(1);assert.ok(geo.wheels.length===3&&geo.faces.length>60);
for(const w of geo.wheels)assert.ok(Math.abs(Math.min(...w.points.map(p=>p[1]))+GEAR_STANCE)<1e-8&&w.center[1]<-2.2);
assert.ok(gearGeometry(0).faces.length===0);
gearState.ground=false;gearState.y=surface(0,0)+42;gearState.vy=12;gearState.throttle=1;
let beforeGear=gearState.gear;for(let i=0;i<150;i++){updateGear(gearState,1/120);assert.ok(gearState.gear<=beforeGear&&beforeGear-gearState.gear<.009);beforeGear=gearState.gear;}
assert.ok(gearState.gear===0&&!gearState.gearDown);
gearState.y=surface(0,0)+65;gearState.vy=-9;gearState.throttle=.35;gearState.speed=110;
for(let i=0;i<120;i++){updateGear(gearState,1/120);assert.ok(gearState.gear>=beforeGear&&gearState.gear-beforeGear<.011);beforeGear=gearState.gear;}
assert.ok(gearState.gear===1&&gearState.gearDown);
gearState.y=surface(0,0)+90;gearState.vy=0;updateGear(gearState,.02);assert.ok(gearState.gear===1&&gearState.gearDown);
gearState.y=surface(0,0)+125;updateGear(gearState,.02);assert.ok(!gearState.gearDown&&gearState.gear<1);
assert.ok(spawn(true).gear===0);
console.log('Automatic landing gear, hysteresis, wheel clearance and travel animation passed');

const contact=spawn(false),preContact={...contact,ground:false,gear:.2};assert.ok(interpolateFlight(preContact,contact,.1).gear===1);

const stance=spawn(false),groundCam={};chasePose(stance,groundCam,0,true);assert.ok(groundCam.y-stance.y<2);const airborne=spawn(true),flightCam={};chasePose(airborne,flightCam,0,true);assert.ok(Math.abs(flightCam.y-airborne.y-5.8)<1e-8);
for(const w of gearGeometry(1).wheels.slice(0,2))assert.ok(Math.abs(w.center[0])>1.65&&w.center[2]<-2.5);

 // Animated surfaces have independent local hinges and cannot affect flight.
 const actuator=spawn(true),neutral=controlGeometry(actuator);
 assert.ok(neutral.surfaces.length===6&&neutral.faces.length===36);
 for(const o of neutral.surfaces)assert.ok(o.moved.every((v,i)=>Math.hypot(...v.map((x,j)=>x-o.rest[i][j]))<1e-9));
 const drive=(roll,pitch,gear=0)=>{const v=spawn(true);v.gear=gear;for(let i=0;i<100;i++)updateControlSurfaces(v,{roll,pitch},1/120);return v;};
 const pull=drive(0,1),push=drive(0,-1),rightRoll=drive(1,0),leftRoll=drive(-1,0),approach=drive(0,0,1);
 assert.ok(pull.stabilatorL<-.5&&pull.stabilatorR<-.5&&push.stabilatorL>.5&&push.stabilatorR>.5);
 assert.ok(rightRoll.aileronL>.43&&rightRoll.aileronR<-.43&&leftRoll.aileronL<-.43&&leftRoll.aileronR>.43);
 assert.ok(rightRoll.rudderL>.25&&rightRoll.rudderR>.25&&leftRoll.rudderL<-.25&&leftRoll.rudderR<-.25);
 assert.ok(approach.aileronL>.17&&approach.aileronR>.17);
 for(const state of [pull,push,rightRoll,leftRoll,approach])for(const o of controlGeometry(state).surfaces){
  const [a,b]=o.hinge;
  for(let i=0;i<o.rest.length;i++)for(const hinge of [a,b])assert.ok(Math.abs(Math.hypot(...o.rest[i].map((v,j)=>v-hinge[j]))-Math.hypot(...o.moved[i].map((v,j)=>v-hinge[j])))<1e-9,'hinge rotation preserves panel geometry');
 }
 const pullGeom=controlGeometry(pull).surfaces.filter(o=>o.name.startsWith('stabilator'));
 assert.ok(pullGeom.every(o=>o.moved[0][1]>o.rest[0][1]),'pull raises both tail trailing edges');
 const rollGeom=controlGeometry(rightRoll).surfaces.filter(o=>o.name.startsWith('aileron'));
 assert.ok(rollGeom[0].moved[0][1]<rollGeom[0].rest[0][1]&&rollGeom[1].moved[0][1]>rollGeom[1].rest[0][1],'right roll left aileron down and right up');
 const rudderGeom=controlGeometry(rightRoll).surfaces.filter(o=>o.name.startsWith('rudder'));
 assert.ok(rudderGeom.every(o=>o.moved[0][0]<o.rest[0][0]),'right rudder trailing edges left');
 for(let i=0;i<120;i++)updateControlSurfaces(rightRoll,{roll:0,pitch:0},1/120);
 assert.ok(SURFACE_KEYS.every(k=>Math.abs(rightRoll[k])<.001));
 const inv=Object.assign(spawn(true),{bank:Math.PI});for(let i=0;i<100;i++)updateControlSurfaces(inv,{roll:0,pitch:1},1/120);
 assert.ok(inv.stabilatorL===pull.stabilatorL&&inv.stabilatorR===pull.stabilatorR);
 const half=interpolateFlight(actuator,pull,.5);assert.ok(Math.abs(half.stabilatorL-pull.stabilatorL*.5)<1e-9);
 console.log('Six articulated control surfaces, local hinge rotation, approach flaps and neutral response passed');

const taxiFX=speedPresentation({speed:40,boost:0,gear:1}),cruiseFX=speedPresentation({speed:155,boost:0,gear:0}),fastFX=speedPresentation({speed:420,boost:1,gear:0});
assert.ok(taxiFX.flow===0&&taxiFX.lens===1&&fastFX.flow>cruiseFX.flow&&fastFX.lens<cruiseFX.lens);
assert.ok(chaseFocal(900,420,420,1,1)===chaseFocal(900,420,155,0,1));
const idleMix=engineMix({speed:40,throttle:0,boost:0}),maxMix=engineMix({speed:420,throttle:1,boost:1});
for(const key of ['core','wind','rumble','coreHz','windHz','rumbleHz','toneHz'])assert.ok(maxMix[key]>idleMix[key]);
assert.ok(maxMix.core+maxMix.wind+maxMix.rumble+maxMix.tone<1);
for(let x=-5;x<=5;x++)for(let z=-5;z<=5;z++){const d=speedDetail(x,z);assert.ok(d.x>x*62&&d.x<(x+1)*62&&d.z>z*62&&d.z<(z+1)*62&&JSON.stringify(d)===JSON.stringify(speedDetail(x,z)));}
console.log('Bounded speed cues, stationary world detail and layered engine mix passed');

for(const boost of [0,.2,.5,1]){const plume=exhaustProfile(boost,.4);assert.ok(plume.rings.length===11&&plume.length<=6.8+1e-9&&plume.rings[0].radius===.51&&plume.rings.at(-1).radius===0);for(let i=1;i<plume.rings.length;i++)assert.ok(plume.rings[i].z<=plume.rings[i-1].z&&plume.rings[i].radius<=plume.rings[i-1].radius+1e-9);}
console.log('Continuous tapered exhaust profile passed');

import {createCombat,firePress,fireRelease,fireCancel,stepCombat,combatEvidence} from './combat.mjs';
import {treeGeometry} from './world.mjs';
import {makeImpact} from './crash.mjs';
const weaponFlight=Object.assign(spawn(true),{x:0,y:250,z:800,pitch:-.45,speed:160}),combatTest=createCombat();
assert.ok(firePress(combatTest,1));assert.ok(!firePress(combatTest,2));stepCombat(combatTest,weaponFlight,.05);
assert.ok(fireRelease(combatTest,1,weaponFlight));assert.ok(combatEvidence(combatTest).shots===1);
for(let i=0;i<180;i++)stepCombat(combatTest,weaponFlight,1/120);
assert.ok(combatTest.impacts>0&&combatTest.bursts.some(b=>b.kind==='missile'));
assert.ok(firePress(combatTest,2));for(let i=0;i<120;i++)stepCombat(combatTest,weaponFlight,1/120);
assert.ok(combatTest.roundsFired>=6&&combatTest.shells.length>0&&combatTest.shots===1);
assert.ok(!fireRelease(combatTest,2,weaponFlight));const fired=combatTest.roundsFired;
for(let i=0;i<60;i++)stepCombat(combatTest,weaponFlight,1/120);assert.ok(combatTest.roundsFired===fired);
firePress(combatTest,3);fireCancel(combatTest,3);assert.ok(!fireRelease(combatTest,3,weaponFlight)&&combatTest.shots===1);
firePress(combatTest,4);assert.ok(!fireRelease(combatTest,4,spawn(false))&&combatTest.shots===1);
const longFire=createCombat();firePress(longFire,'hold');for(let i=0;i<3600;i++)stepCombat(longFire,weaponFlight,1/120,true);
assert.ok(longFire.roundsFired>100&&longFire.rounds.length<=60&&longFire.shells.length<=14&&longFire.bursts.length<=10&&longFire.sounds.length<=12);
const blast=makeImpact([0,5,500],[0,0,1],'missile');assert.ok(blast.scale<1&&blast.items.some(p=>p.kind==='fire')&&blast.items.some(p=>p.kind==='smoke'));
const hitWater=makeImpact([7000,.18,500],[0,0,1],'missile');assert.ok(hitWater.water&&hitWater.items.some(p=>p.kind==='spray'));
for(const lod of [0,1,2]){const tree=treeGeometry(20,5,40,10,.3,lod);assert.ok(tree.length>2&&tree.every(f=>f.pts.every(v=>v.every(Number.isFinite))));assert.ok(Math.abs(Math.max(...tree.flatMap(f=>f.pts.map(v=>v[1])))-33)<1e-9);assert.ok(tree.some(f=>f.pts.some(v=>v[1]===5)));}
assert.ok(treeGeometry(20,5,40,10,.3,2).length>treeGeometry(20,5,40,10,.3,0).length);
console.log('Arcade tap/hold controls, projectile effects, bounded unlimited fire and tree LOD passed');

const boostShot=createCombat(),boostJet=Object.assign(spawn(true),{speed:420});firePress(boostShot,'tap');assert.ok(fireRelease(boostShot,'tap',boostJet));const startZ=boostShot.missiles[0].p[2];stepCombat(boostShot,boostJet,1/120);assert.ok(boostShot.missiles[0].p[2]-startZ>boostJet.speed/120,'missile visually pulls ahead even at full afterburner');

const levelFlight=Object.assign(high(),{throttle:.62});
const climbing=Object.assign(high(),{pitch:.45,throttle:.62});
const diving=Object.assign(high(),{pitch:-.45,throttle:.62});
for(const jet of [levelFlight,climbing,diving])run(jet,{...flat,throttle:.62},3);
assert.ok(climbing.speed<levelFlight.speed-10&&diving.speed>levelFlight.speed+10,'trading altitude for speed');
const energyTurn=run(high(),{roll:.8,pitch:.8,throttle:.62},2);
const energyStraight=run(high(),{...flat,throttle:.62},2);
assert.ok(energyTurn.speed<energyStraight.speed-10,'sustained hard turn takes energy');

const firstGate=COURSE_GATES[0];
const flightCourse={index:0,elapsed:0};
const beforeGate={x:firstGate.x,y:firstGate.y,z:firstGate.z-10};
const afterGate={...beforeGate,z:firstGate.z+10};
assert.ok(!stepCourse(flightCourse,afterGate,beforeGate,1)&&flightCourse.index===0,'wrong-way crossing');
assert.ok(!stepCourse(flightCourse,{...beforeGate,x:beforeGate.x-200},{...afterGate,x:afterGate.x-200},1)&&flightCourse.index===0,'outside ring');
assert.ok(!stepCourse(flightCourse,beforeGate,{...afterGate,crash:true},1)&&flightCourse.index===0,'crash cannot advance');
assert.ok(!stepCourse(flightCourse,beforeGate,afterGate,1)&&flightCourse.index===1,'first valid crossing');
for(const gate of COURSE_GATES.slice(1)){
 const approaching={x:gate.x-gate.nx*20,y:gate.y,z:gate.z-gate.nz*20};
 const leaving={x:gate.x+gate.nx*20,y:gate.y,z:gate.z+gate.nz*20};
 assert.ok(!stepCourse(flightCourse,approaching,leaving,1)||flightCourse.index===COURSE_GATES.length);
}
assert.equal(flightCourse.index,COURSE_GATES.length);
assert.ok(Math.abs(flightCourse.elapsed-7.5)<1e-10,'finish time stops on the crossing');
const courseJet=Object.assign(spawn(true),COURSE_START);
const completeRun={index:0,elapsed:0};
for(let i=0;i<120*60&&completeRun.index<COURSE_GATES.length;i++){
 const gate=COURSE_GATES[completeRun.index],previous={...courseJet};
 const dx=gate.x-courseJet.x,dz=gate.z-courseJet.z;
 const headingError=wrap(Math.atan2(dx,dz)-courseJet.heading);
 const targetPitch=clamp(Math.atan2(gate.y-courseJet.y,Math.hypot(dx,dz)),-.35,.35);
 const roll=clamp(headingError*3-courseJet.turnRate*.6,-.7,.7);
 const pitch=clamp((targetPitch-courseJet.pitch)*4-courseJet.pitchRate*.3,-.7,.7);
 step(courseJet,{roll,pitch,throttle:COURSE_START.throttle},1/120);
 stepCourse(completeRun,previous,courseJet,1/120);
 assert.ok(!courseJet.crash,'published route stays clear of terrain');
}
assert.equal(completeRun.index,COURSE_GATES.length,'all gates are reachable with ordinary flight inputs');
console.log('Climb, dive and turn energy; directional crossing, timing and full course passed');
