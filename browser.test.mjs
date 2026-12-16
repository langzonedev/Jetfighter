import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const errors=[],reports=[],dp=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
try{
 const context=await browser.newContext({viewport:{width:900,height:420},deviceScaleFactor:1,hasTouch:true,isMobile:true});
 const page=await context.newPage(),cdp=await context.newCDPSession(page);
 page.on('pageerror',e=>errors.push(e.message));
 const read=()=>page.locator('#view').evaluate(c=>JSON.parse(c.dataset.flight));
 const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:12000});
 const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const start=async()=>{await page.goto('http://127.0.0.1:8080/?qa=1',{waitUntil:'networkidle'});await page.getByRole('button',{name:/FREE FLIGHT/}).click();await wait(()=>!!document.querySelector('#view').dataset.flight);};
 const gesture=async(dx,dy)=>{await touch('touchStart',[{x:180,y:200,id:1}]);await touch('touchMove',[{x:180+dx,y:200+dy,id:1}]);};
 const release=async()=>{await touch('touchEnd',[]);await page.waitForTimeout(400);};
 await start();const first=await read();await gesture(0,85);await wait(a=>JSON.parse(document.querySelector('#view').dataset.flight).axes.forward.reduce((n,x,i)=>n+x*a[i],0)>.15,first.axes.up);await release();
 const held=await read();await page.waitForTimeout(600);assert.ok(dp(held.axes.forward,(await read()).axes.forward)>.9998);reports.push('touch pull-back raises nose; release holds');
 await start();await gesture(0,85);await wait(()=>{const s=JSON.parse(document.querySelector('#view').dataset.flight).surfaces;return s.stabilatorL.angle<-.25&&s.stabilatorR.angle<-.25});const pullPanels=(await read()).surfaces;assert.ok(pullPanels.stabilatorL.moved[0][1]>pullPanels.stabilatorL.rest[0][1]&&pullPanels.stabilatorR.moved[0][1]>pullPanels.stabilatorR.rest[0][1]);await page.screenshot({path:'flight-surfaces-pull.png'});await release();await wait(()=>Math.abs(JSON.parse(document.querySelector('#view').dataset.flight).surfaces.stabilatorL.angle)<.015);reports.push('tail stabilators deflect together on pitch and return to neutral');
 await start();const down=await read();await gesture(0,-85);await wait(a=>JSON.parse(document.querySelector('#view').dataset.flight).axes.forward.reduce((n,x,i)=>n+x*a[i],0)<-.15,down.axes.up);await release();reports.push('touch push-forward lowers nose');
 await start();const roll=await read();await gesture(120,0);
 await wait(a=>JSON.parse(document.querySelector('#view').dataset.flight).axes.right.reduce((n,x,i)=>n+x*a[i],0)<-.20,roll.axes.up);
 await wait(()=>Math.abs(JSON.parse(document.querySelector('#view').dataset.flight).camRollLag)>.16);const panels=(await read()).surfaces;assert.ok(panels.aileronL.angle>.25&&panels.aileronR.angle<-.25&&panels.rudderL.angle>.15&&panels.rudderR.angle>.15);assert.ok(panels.aileronL.moved[0][1]<panels.aileronL.rest[0][1]&&panels.aileronR.moved[0][1]>panels.aileronR.rest[0][1]);await page.screenshot({path:'flight-roll.png'});reports.push('opposed wing control surfaces and linked twin rudders visibly move on right roll');
 await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).axes.up[1]<-.83);await release();const inverted=await read();assert.ok(inverted.axes.up[1]<-.65);
 await page.waitForTimeout(700);
 const beforePull=await read();await gesture(12,85);
 await wait(a=>JSON.parse(document.querySelector('#view').dataset.flight).axes.forward.reduce((n,x,i)=>n+x*a[i],0)>.20,beforePull.axes.up);
 const duringPull=await read();assert.equal(duringPull.rollInput,0);assert.ok(dp(beforePull.axes.right,duringPull.axes.right)>.9999);assert.ok(Math.abs(duringPull.camSide)<.10&&Math.abs(duringPull.camLead)<.12);
 await page.screenshot({path:'flight-inverted-pull.png'});
 await release();reports.push('right roll visible; inverted pull isolated even with thumb drift');
 await start();await gesture(0,120);
 await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).axes.forward[1]>.85);
 await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).axes.forward[2]<-.85);
 await page.screenshot({path:'flight-loop.png'});
 await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).axes.forward[1]<-.70);
 await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return p.axes.forward[2]>.94&&p.axes.up[1]>.7});
 await release();reports.push('continuous full loop through vertical and inverted flight');
 await start();const cloudStart=await read();await wait(()=>!!JSON.parse(document.querySelector('#view').dataset.flight).cloud);const cloudLevel=await read();await page.screenshot({path:'flight-cloud-level.png'});await gesture(120,0);
 await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return p.camRollLag>.5&&p.axes.right.reduce((n,x,i)=>n+x*p.camUp[i],0)<-.35});
 await page.screenshot({path:'flight-full-roll-visible.png'});
 await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).axes.up[1]<-.85);
 await release();await page.waitForTimeout(900);
 const cloudInverted=await read();assert.ok(cloudInverted.cloud,'inverted cloud visible');
 const edge=c=>[c.screen[0][0]-c.screen[1][0],c.screen[0][1]-c.screen[1][1]];
 const e1=edge(cloudLevel.cloud),e2=edge(cloudInverted.cloud);
 assert.ok(dp(e1,e2)/(Math.hypot(...e1)*Math.hypot(...e2))<-.65,'cloud silhouettes must invert with world horizon');
 await page.screenshot({path:'flight-cloud-inverted.png'});reports.push('world cloud orientation follows terrain during inversion');
 await gesture(120,0);
 await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).axes.up[1]>.95);
 await release();assert.ok((await read()).axes.up[1]>.8);reports.push('full roll with clearly visible relative wing tilt');
 await start();const left=await read();await gesture(-120,0);await wait(a=>JSON.parse(document.querySelector('#view').dataset.flight).axes.right.reduce((n,x,i)=>n+x*a[i],0)>.20,left.axes.up);await release();reports.push('left roll correct');
 await start();await touch('touchStart',[{x:180,y:200,id:1},{x:700,y:250,id:2}]);await touch('touchMove',[{x:270,y:275,id:1},{x:700,y:20,id:2}]);
 await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return p.axes.forward[0]>.17&&p.boost>.85&&Math.abs(p.camSide)>.20&&p.camLead>.15});await page.screenshot({path:'flight-boost-turn.png'});
 await touch('touchEnd',[]);await page.waitForTimeout(450);const before=await read();await page.waitForTimeout(650);const after=await read();assert.ok(dp(before.axes.forward,after.axes.forward)>.9998&&dp(before.axes.right,after.axes.right)>.9998);assert.ok(after.speed>before.speed-10&&await page.locator('#power').textContent()==='100%');reports.push('dual touch boost and hard turn, camera kick, release hold');
 await page.locator('#pause').click();assert.ok(await page.locator('#overlay').isVisible());await page.getByRole('button',{name:/RESUME FLIGHT/}).click();
 await page.goto('http://127.0.0.1:8080/?qa=1');await page.getByRole('button',{name:/RUNWAY START/}).click();await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).gear?.extension===1);const wheels=await read();assert.equal(wheels.gear.wheels,3);assert.ok(wheels.gear.clearance.every(v=>v>=-.02));assert.ok(wheels.gear.mainWheels.every(w=>w.bottom>wheels.gear.bodyBottom+7),'main tires must visibly protrude below aircraft silhouette');await page.screenshot({path:'flight-gear-down.png'});await touch('touchStart',[{x:180,y:200,id:1},{x:700,y:250,id:2}]);await touch('touchMove',[{x:180,y:255,id:1},{x:700,y:20,id:2}]);await wait(()=>!JSON.parse(document.querySelector('#view').dataset.flight).ground);await release();await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return p.gear.extension>0&&p.gear.extension<.95});await page.screenshot({path:'flight-gear-retracting.png'});await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).gear.extension===0);assert.equal((await read()).gear.wheels,0);await page.screenshot({path:'flight-gear-up.png'});reports.push('runway takeoff, automatic gear retraction and pause/resume');

 // Exact GPU depth fixture: closer green terrain must hide farther brown
 // tree even when drawn first, then reverse submission order.
 const depth=await page.evaluate(async()=>{
  const {createWorldRenderer}=await import('./world.mjs');const r=createWorldRenderer();if(!r)return {supported:false};
  const quad=z=>[[-4,-4,z],[4,-4,z],[4,4,z],[-4,4,z]],front={pts:quad(8),color:'#427e65'},back={pts:quad(12),color:'#a64b26'};
  r.draw([front,back],v=>v,100,100,70,1);const first=r.readPixel(50,50);
  r.draw([back,front],v=>v,100,100,70,1);const second=r.readPixel(50,50);
  return {supported:true,first,second};
 });
 assert.ok(depth.supported,'WebGL depth renderer available');assert.deepEqual(depth.first,depth.second);assert.ok(depth.first[1]>depth.first[0]&&depth.first[1]>depth.first[2]);reports.push('true depth occlusion independent of submission order');
 await start();const rendered=await read();assert.equal(rendered.world.renderer,'webgl-depth');
 await gesture(0,-65);await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).axes.forward[1]<-.72);await release();
 await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).mode==='impact');
 const impact=await read();assert.ok(impact.crashParticles>50);assert.ok(impact.impactView[2]>65&&Math.abs(impact.impactView[0]/impact.impactView[2])<.25&&Math.abs(impact.impactView[1]/impact.impactView[2])<.25,'impact must be framed in a wide shot');assert.ok(!(await page.locator('#overlay').isVisible()));
 await page.waitForTimeout(350);await page.screenshot({path:'flight-impact-fireball.png'});
 assert.equal((await read()).mode,'impact');
 await page.waitForTimeout(900);await page.screenshot({path:'flight-impact-smoke.png'});
 assert.ok(!(await page.locator('#overlay').isVisible()));
 await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).mode==='crash');
 assert.ok((await read()).crashAge>=3.19&&await page.locator('#overlay').isVisible());
 await page.getByRole('button',{name:/FREE FLIGHT/}).click();await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).mode==='play');assert.equal((await read()).crashAge,null);reports.push('ground impact, fireball and debris, delayed menu, clean retry');


 const approach=async type=>{await page.goto('http://127.0.0.1:8080/?qa=1&approach='+type);await page.getByRole('button',{name:/FREE FLIGHT/}).click();};
 await approach('gear-approach');await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return !p.ground&&p.gear.extension>.15&&p.gear.extension<.95});await page.screenshot({path:'flight-gear-deploying.png'});await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return !p.ground&&p.gear.extension===1});reports.push('automatic gear deployment on approach');
 for(const type of ['runway','grass','rough']){
  await approach(type);await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return p.ground&&p.landings===1});
  const landed=await read();assert.equal(landed.gear.extension,1);assert.equal(landed.gear.wheels,3);assert.equal(landed.groundKind,type==='runway'?'runway':'grass');assert.equal(landed.touchdown,type==='rough'?'rough':'safe');assert.ok(!(await page.locator('#overlay').isVisible()));
  await page.screenshot({path:'flight-landing-'+type+'.png'});
  if(type!=='rough'){
   await touch('touchStart',[{x:700,y:100,id:2}]);await touch('touchMove',[{x:700,y:360,id:2}]);await touch('touchEnd',[]);
   await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).speed<1);
   await touch('touchStart',[{x:180,y:200,id:1},{x:700,y:300,id:2}]);await touch('touchMove',[{x:180,y:255,id:1},{x:700,y:40,id:2}]);
   await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return !p.ground&&p.landings===1&&p.mode==='play'});
   await release();
  }
 }
 reports.push('runway and grass landing, rough touchdown, stop and takeoff again');
 await approach('water');await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).mode==='impact');
 const splash=await read();assert.ok(splash.waterCrash&&splash.splashParticles>0);await page.waitForTimeout(350);await page.screenshot({path:'flight-water-splash.png'});
 await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).skips>0);
 await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).mode==='crash');reports.push('water splash, fire, skipping debris and delayed menu');
 await start();const slowFX=(await read()).speedFX;await page.locator('#sound').click();
 await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return p.audio.state==='running'&&!p.audio.muted&&p.audio.level>.3});
 await touch('touchStart',[{x:700,y:300,id:2}]);await touch('touchMove',[{x:700,y:35,id:2}]);await touch('touchEnd',[]);
 await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return p.speed>350&&p.boost>.85&&p.speedFX.streaks>8});
 const fast=await read();assert.ok(fast.speedFX.flow>slowFX.flow&&fast.speedFX.focal<slowFX.focal&&fast.audio.mix.wind>.12&&fast.audio.mix.core>.25);assert.equal(fast.exhaust.style,'continuous');assert.equal(fast.exhaust.layers,3);assert.ok(fast.exhaust.length<=6.8&&fast.world.detailCount>0);
 await page.screenshot({path:'flight-high-speed.png'});
 await page.locator('#sound').click();await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).audio.level<.025);
 reports.push('speed-driven peripheral motion, stronger afterburner, audio activation and mute');
 await start();await touch('touchStart',[{x:450,y:210,id:3}]);await touch('touchEnd',[]);
 await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return p.combat.shots===1&&p.combat.missiles===1});
 await page.waitForTimeout(160);await page.screenshot({path:'flight-missile-launch.png'});
 assert.equal((await read()).combat.roundsFired,0);
 await touch('touchStart',[{x:450,y:210,id:3}]);await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return p.combat.held&&p.combat.roundsFired>=4&&p.combat.shells>0});
 await page.screenshot({path:'flight-cannon.png'});await touch('touchEnd',[]);
 const count=(await read()).combat.roundsFired;await page.waitForTimeout(300);const ended=await read();assert.ok(ended.combat.roundsFired<=count+1&&ended.combat.shots===1);
 await touch('touchStart',[{x:450,y:210,id:3}]);await touch('touchCancel',[]);await page.waitForTimeout(100);assert.equal((await read()).combat.shots,1);
 reports.push('tap missile, hold cannon, shell ejection, release and cancellation');
 await start();await gesture(0,-48);await wait(()=>JSON.parse(document.querySelector('#view').dataset.flight).axes.forward[1]<-.28);await release();
 await touch('touchStart',[{x:450,y:210,id:3}]);await touch('touchEnd',[]);
 await wait(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return p.combat.impacts>0&&p.combat.bursts>0});
 await page.screenshot({path:'flight-missile-impact.png'});reports.push('missile terrain impact and shared explosion');
 await start();const pacing=await page.evaluate(()=>new Promise(resolve=>{const gaps=[];let last=performance.now();function frame(t){gaps.push(t-last);last=t;if(gaps.length>=120){gaps.shift();gaps.sort((a,b)=>a-b);resolve({medianMs:gaps[Math.floor(gaps.length*.5)],p95Ms:gaps[Math.floor(gaps.length*.95)],samples:gaps.length});}else requestAnimationFrame(frame);}requestAnimationFrame(frame);}));
 console.log('Emulated browser frame pacing: '+JSON.stringify(pacing));await page.screenshot({path:'flight-cruise.png'});
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.goto('http://127.0.0.1:8080/',{waitUntil:'networkidle'});await wait(()=>!!navigator.serviceWorker.controller);await context.setOffline(true);await page.reload();await page.getByRole('button',{name:/FREE FLIGHT/}).click();assert.ok(await page.locator('#hud').isVisible());reports.push('offline reopen');await context.close();
 // Reproduce the operator's portrait viewport: verify actual tire pixels
 // below the fuselage, not merely a numerical gear state.
 const portrait=await browser.newPage({viewport:{width:709,height:1200},deviceScaleFactor:1,hasTouch:true,isMobile:true});
 portrait.on('pageerror',e=>errors.push(e.message));await portrait.goto('http://127.0.0.1:8080/?qa=1&approach=grass');await portrait.getByRole('button',{name:/FREE FLIGHT/}).click();
 await portrait.waitForFunction(()=>{const p=JSON.parse(document.querySelector('#view').dataset.flight);return p.ground&&p.landings===1&&p.gear.extension===1;});
 const visibleTires=await portrait.locator('#view').evaluate(c=>{const p=JSON.parse(c.dataset.flight),ctx=c.getContext('2d'),scale=c.width/innerWidth;return p.gear.mainWheels.map(w=>{const left=Math.max(0,Math.ceil(w.left*scale)),right=Math.min(c.width,Math.floor(w.right*scale)),top=Math.max(0,Math.ceil(Math.max(w.top,p.gear.bodyBottom+2)*scale)),bottom=Math.min(c.height,Math.floor(w.bottom*scale));if(right<=left||bottom<=top)return {dark:0,margin:w.bottom-p.gear.bodyBottom};const a=ctx.getImageData(left,top,right-left,bottom-top).data;let dark=0;for(let i=0;i<a.length;i+=4)if(a[i]<75&&a[i+1]<85&&a[i+2]<90)dark++;return {dark,margin:w.bottom-p.gear.bodyBottom};});});
 console.log('Portrait actual tire visibility: '+JSON.stringify(visibleTires));assert.ok(visibleTires.every(x=>x.dark>12&&x.margin>7),'both tires visibly rendered beneath chassis');await portrait.screenshot({path:'flight-gear-portrait-grass.png'});await portrait.close();reports.push('portrait grass landing: both tire silhouettes visible beneath fuselage');
 const desk=await browser.newPage({viewport:{width:1280,height:720}});desk.on('pageerror',e=>errors.push(e.message));await desk.goto('http://127.0.0.1:8080/?qa=1');await desk.getByRole('button',{name:/FREE FLIGHT/}).click();await desk.keyboard.down('s');await desk.waitForFunction(()=>JSON.parse(document.querySelector('#view').dataset.flight).axes.forward[1]>.2);await desk.keyboard.up('s');await desk.keyboard.down('w');await desk.waitForFunction(()=>JSON.parse(document.querySelector('#view').dataset.flight).axes.forward[1]<-.1);await desk.keyboard.up('w');reports.push('keyboard pitch directions');
 await desk.reload();await desk.getByRole('button',{name:/FREE FLIGHT/}).click();await desk.keyboard.press('Space');await desk.waitForFunction(()=>JSON.parse(document.querySelector('#view').dataset.flight).combat.shots===1);await desk.keyboard.down('Space');await desk.waitForFunction(()=>JSON.parse(document.querySelector('#view').dataset.flight).combat.roundsFired>=3);await desk.keyboard.up('Space');reports.push('keyboard tap and hold fire');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({browser:'Chromium',passed:reports,uncaughtErrors:errors.length}));
}finally{await browser.close();}
