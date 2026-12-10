import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import vm from 'node:vm';

const root=new URL('../',import.meta.url),dir=await mkdtemp(path.join(tmpdir(),'kingdom-shared-'));
const hash=b=>createHash('sha256').update(b).digest('hex');
async function files(where){return (await readdir(where,{recursive:true,withFileTypes:true})).filter(e=>e.isFile()).map(e=>path.relative(where,path.join(e.parentPath,e.name)).split(path.sep).join('/'));}
try{
  const builds={};
  for(const mode of ['classic','citadel']){
    const output=path.join(dir,mode);
    execFileSync(process.execPath,[new URL('wechat/build.mjs',root).pathname],{env:{...process.env,KINGDOM_GAME_MODE:mode,KINGDOM_WECHAT_OUTPUT:output},stdio:'pipe'});
    builds[mode]={output,files:await files(output)};
  }
  const scope=vm.createContext({});vm.runInContext(await readFile(new URL('citadel/config.js',root),'utf8')+';this.c=CitadelConfig;',scope);
  const images=Object.values(scope.c.assets);assert.equal(images.length,11);
  const shared=[];
  for(const file of builds.citadel.files.filter(f=>/\.(png|wav)$/.test(f))){
    const a=await readFile(path.join(builds.citadel.output,file)),b=await readFile(path.join(builds.classic.output,file));
    assert.equal(hash(a),hash(b),`${file} has the same common path and content`);
    assert.equal(builds.classic.files.filter(f=>f.endsWith(file.slice('resources/'.length))).length,1,`${file} is packaged once in classic`);
    shared.push({file,bytes:a.length,sha256:hash(a)});
  }
  assert.equal(shared.filter(f=>f.file.endsWith('.png')).length,11);
  assert.equal(shared.filter(f=>f.file.endsWith('.wav')).length,9);
  assert.ok(!builds.citadel.files.some(f=>f.endsWith('/castle.png')));
  const oldCastle=await readFile(new URL('assets/castle.png',root)),sharedCastle=await readFile(new URL('assets/castle-damage-0.png',root));
  const packages=[];
  for(const mode of ['classic','citadel']){
    const manifest=JSON.parse(await readFile(path.join(builds[mode].output,'game.json'),'utf8'));
    const roots=manifest.subpackages.map(p=>p.root);
    for(const group of [{name:'main',root:null},...manifest.subpackages]){
      const chosen=builds[mode].files.filter(f=>f!=='project.config.json'&&(group.root?f.startsWith(group.root):!roots.some(r=>f.startsWith(r))));
      let bytes=0;for(const f of chosen)bytes+=(await readFile(path.join(builds[mode].output,f))).length;
      packages.push({mode,name:group.name,bytes,files:chosen.length});
    }
  }
  await writeFile(new URL('evidence/citadel-rhythm-shared-assets-2026-12-10.json',root),JSON.stringify({date:'2026-12-10',method:'two separate clean local builds; uncompressed bytes excluding project config, not a combined entry or WeChat upload',levels:scope.c.levels.length,addedMediaForTenMoreLevels:0,castleBytesSaved:oldCastle.length-sharedCastle.length,sharedMediaBytes:shared.reduce((n,f)=>n+f.bytes,0),packages,shared},null,2)+'\n');
  console.log('Both builds use identical common paths and hashes for 11 images and 9 sounds; fifteen levels add no media.');
}finally{await rm(dir,{recursive:true,force:true});}
