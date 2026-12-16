import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {chromium} from 'playwright';
import {prepareRelease} from './release.mjs';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'jetfighter-update-'));
const dirs={old:path.join(temp,'old'),next:path.join(temp,'next')};
const files=['index.html','style.css','game.mjs','flight.mjs','world.mjs','crash.mjs','combat.mjs','course.mjs','manifest.webmanifest','icon.svg','sw.js','package.json','release.json'];
let root=dirs.old,server,browser;
try{
 for(const dir of Object.values(dirs)){await fs.mkdir(dir);for(const p of files)await fs.copyFile(p,path.join(dir,p));}
 const oldPkg=JSON.parse(await fs.readFile(path.join(dirs.old,'package.json'),'utf8'));oldPkg.version='0.0.1';await fs.writeFile(path.join(dirs.old,'package.json'),JSON.stringify(oldPkg));
 const old=await prepareRelease(dirs.old,true),next=await prepareRelease(dirs.next,false);assert.notEqual(old.release,next.release);
 const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
 server=http.createServer(async(req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(!files.includes(p)){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(p)]??'text/plain','Cache-Control':'public, max-age=3600'});res.end(await fs.readFile(path.join(root,p)));}catch{res.writeHead(404).end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+server.address().port+'/';
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:900,height:420}}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const release=()=>page.locator('meta[name="jetfighter-release"]').getAttribute('content');
 const controlled=()=>page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:20000});
 await page.goto(url+'?qa=1');await controlled();assert.equal(await release(),old.release);
 await page.getByRole('button',{name:/FREE FLIGHT/}).click();await page.waitForFunction(()=>JSON.parse(document.querySelector('#view').dataset.flight).mode==='play');
 root=dirs.next;await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(r=>document.documentElement.dataset.updateReady===r,next.release,{timeout:30000});
 assert.equal(await release(),old.release);assert.ok(await page.locator('#hud').isVisible(),'update interrupted flight');
 // A fresh online launch must load the new shell despite a previously cached
 // release and a deliberately long HTTP cache lifetime.
 await page.goto(url+'?qa=1');await controlled();assert.equal(await release(),next.release);assert.ok((await page.locator('.footer').textContent()).includes(next.version));
 await page.goto(url);await controlled();await ctx.setOffline(true);await page.reload();
 assert.equal(await release(),next.release);await page.getByRole('button',{name:/FREE FLIGHT/}).click();assert.ok(await page.locator('#hud').isVisible(),'offline game not playable');
 assert.deepEqual(errors,[]);console.log('Release upgrade passed: cached old build, automatic new worker, no interruption during flight, fresh online navigation, exact offline shell.');
 await ctx.close();
}finally{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));await fs.rm(temp,{recursive:true,force:true});}
