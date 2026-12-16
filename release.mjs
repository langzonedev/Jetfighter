import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const assets=['index.html','style.css','game.mjs','flight.mjs','world.mjs','crash.mjs','combat.mjs','course.mjs','manifest.webmanifest','icon.svg'];
const tagged=[...assets,'sw.js'];
function fingerprint(s){
 let h=14695981039346656037n;
 for(let i=0;i<s.length;i++){h^=BigInt(s.charCodeAt(i));h=BigInt.asUintN(64,h*1099511628211n);}
 return h.toString(16).padStart(16,'0');
}
function normalize(s){
 return s.replace(/\?r=[a-f0-9]{16}/g,'?r=0000000000000000').replace(/(name="jetfighter-release" content=")[a-f0-9]{16}/g,(_,p)=>p+'0000000000000000').replace(/(const RELEASE=')[a-f0-9]{16}/g,(_,p)=>p+'0000000000000000');
}
function stamp(files,version){
 const normalized=Object.fromEntries(tagged.map(p=>[p,normalize(files[p])]));
 normalized['index.html']=normalized['index.html'].replace(/FLIGHT PROTOTYPE [^<]+/,'FLIGHT PROTOTYPE '+version);
 const release=fingerprint(tagged.map(p=>p+'\0'+normalized[p]).join('\0')+'\0'+version);
 const out=Object.fromEntries(tagged.map(p=>[p,normalized[p].replaceAll('0000000000000000',release)]));
 out['release.json']=JSON.stringify({version,release,assets:Object.fromEntries(assets.map(p=>[p,fingerprint(out[p])]))},null,2)+'\n';
 return out;
}

export async function prepareRelease(dir='.',write=false){
 const version=JSON.parse(await fs.readFile(path.join(dir,'package.json'),'utf8')).version;
 const files=Object.fromEntries(await Promise.all(tagged.map(async p=>[p,await fs.readFile(path.join(dir,p),'utf8')])));
 const stamped=stamp(files,version);const stale=[];
 for(const [p,source] of Object.entries(stamped)){const old=await fs.readFile(path.join(dir,p),'utf8').catch(()=>null);if(old!==source){stale.push(p);if(write)await fs.writeFile(path.join(dir,p),source);}}
 if(stale.length&&!write)throw Error('Release files are stale: '+stale.join(', ')+'. Run npm run release:stamp and commit generated files.');
 return JSON.parse(stamped['release.json']);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const r=await prepareRelease('.',process.argv.includes('--write'));console.log('Jetfighter '+r.version+' / '+r.release);}
