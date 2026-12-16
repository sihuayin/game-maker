import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,writeFile,copyFile,cp,readdir,symlink,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const config=JSON.parse(await readFile(new URL('config/game.json',root),'utf8'));
const registry=vm.createContext({});
vm.runInContext(await readFile(new URL('kingdom-assets.js',root),'utf8'),registry);
config.enemies.siege_boss={...config.enemies.siege_boss,sprite:'siege-boss',walk:{frames:['animation/siege-boss-walk-1']}};
config.actions['siege-boss']={attack:{frames:['animation/siege-boss-attack-1']},death:{frames:['animation/siege-boss-death-1']}};
const bossAssets=['portrait-siege-boss','animation/siege-boss-idle','animation/siege-boss-walk-1','animation/siege-boss-attack-1','animation/siege-boss-death-1'];
const shared=registry.kingdomSharedAssetNames(config);
const ten=registry.kingdomLevelEnemyAssetNames(config,config.levels[9]);
const one=registry.kingdomLevelEnemyAssetNames(config,config.levels[0]);
for(const asset of bossAssets){assert.ok(ten.includes(asset),`${asset} 随首领关加载`);assert.ok(!shared.includes(asset),`${asset} 不强制共享`);assert.ok(!one.includes(asset),`${asset} 不属于首关`);}
assert.ok(one.includes('animation/goblin-walk-1'));
const variantConfig=structuredClone(config);variantConfig.fordTrial.armoredRaid.spawns=[{enemy:'siege_boss'}];
for(const asset of bossAssets)assert.ok(registry.kingdomTrialEnemyAssetNames(variantConfig).includes(asset),`${asset} 在试守开局为重甲侧袭预加载`);
const variants={waves:[['goblin'],{groups:[{enemy:'raider'}]},{spawns:[{enemy:'siege_boss'}]}]};
const assets=registry.kingdomLevelEnemyAssetNames(config,variants);
for(const name of ['animation/goblin-walk-1','animation/raider-walk-1',...bossAssets])assert.ok(assets.includes(name),`${name} 覆盖全部波次格式`);
// Build a separate project fixture with actual chapter-exclusive files.
const fixture=await mkdtemp(path.join(tmpdir(),'kingdom-enemy-packs-'));
try{
 const source=fileURLToPath(root),project=path.join(fixture,'kingdom-defense'),output=path.join(fixture,'output');
 await mkdir(project);await symlink(path.resolve(source,'../homestead'),path.join(fixture,'homestead'));
 for(const file of await readdir(source))if(file.endsWith('.js'))await symlink(path.join(source,file),path.join(project,file));
 await cp(path.join(source,'wechat'),path.join(project,'wechat'),{recursive:true});
 await cp(path.join(source,'assets'),path.join(project,'assets'),{recursive:true});
 await mkdir(path.join(project,'config'));await writeFile(path.join(project,'config/game.json'),JSON.stringify(config));
 for(const asset of bossAssets){const destination=path.join(project,'assets',`${asset}.png`);await mkdir(path.dirname(destination),{recursive:true});await copyFile(path.join(source,'assets/portrait-brute.png'),destination);}
 execFileSync(process.execPath,[path.join(project,'wechat/build-classic.mjs')],{env:{...process.env,KINGDOM_WECHAT_OUTPUT:output}});
 const {subpackages}=JSON.parse(await readFile(path.join(output,'game.json'),'utf8'));
 for(const asset of bossAssets){
  const present=[];
  for(const pack of subpackages)try{await readFile(path.join(output,pack.root,'assets',`${asset}.png`));present.push(pack.name);}catch(error){if(error.code!=='ENOENT')throw error;}
  assert.deepEqual(present,['chapter-2'],`${asset} 只打进第二章`);
 }
 assert.ok((await readFile(path.join(output,'game.js'),'utf8')).includes('chapter-2/assets/animation/siege-boss-attack-1.png'));
}finally{await rm(fixture,{recursive:true,force:true});}
console.log('敌人素材根据关卡波次归属');
