// Inventory a fresh WeChat build. Presence and hashes are not a license determination.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const output=process.argv[2];
if(!output)throw new Error('用法：node tools/release-asset-inventory.mjs <新报告.json>');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function candidateDerivation(asset){
 const royal=/^animation\/royalunique-(idle|(?:walk|attack|hit|death)-[1-4])\.png$/.exec(asset);
 if(royal||asset==='portrait-royalunique.png'){const action=royal?royal[1].split('-')[0]:'walk';const actual=action==='idle'?'walk':action;return {script:'tools/prepare-royal-runtime.py',input:actual==='attack'?'art/generated/kingdom-royal-attack-v3/pack/v1/authoring/generated/royal-commander-attack.attack.png':`art/generated/kingdom-royal-actions-candidate-v1/pack/v1/authoring/generated/royal-commander-${actual}.${actual}.png`};}
 if(['canyon-rock-v1.png','royal-wall-v1.png'].includes(asset))return {script:'tools/prepare-release-scene-props.py',input:`art/generated/kingdom-release-scene-props-v1/pack/v1/authoring/generated/${asset}`};
 if(asset==='fortress-ruin-v1.png')return {script:'tools/prepare-fortress-ruin.py',input:'art/generated/kingdom-fortress-ruin-candidate-v1/pack/v1/authoring/generated/fortress-ruin.png'};
 const unique=/^animation\/siegeunique-(idle|(?:walk|attack|hit|death)-[1-4])\.png$/.exec(asset);
 if(unique){const action=unique[1].split('-')[0];return {script:'tools/prepare-siege-runtime.py',input: action==='idle'||action==='walk'?'art/generated/kingdom-siege-walk-candidate-v1/pack/v1/authoring/generated/siege-warlord-walk.walk.png':action==='death'?'art/generated/kingdom-siege-death-ground-v1/pack/v1/authoring/generated/siege-warlord-death.death.png':`art/generated/kingdom-siege-actions-candidate-v1/pack/v1/authoring/generated/siege-warlord-${action}.${action}.png`};}
 if(asset==='portrait-siegeunique.png')return {script:'tools/prepare-siege-runtime.py',input:'art/generated/kingdom-siege-walk-candidate-v1/pack/v1/authoring/generated/siege-warlord-walk.walk.png'};
 const ground=['ground-fortress.png','ground-canyon.png','ground-wall.png'];
 if(ground.includes(asset))return {script:'tools/prepare-fine-ground.py',input:`art/ground-fine-source/${asset.slice(7,-4)}-fine-raw.png`};
 const frame=/^animation\/(?:siegevisual|royalvisual)-(idle|(?:walk|attack|hit|death)-[1-4])\.png$/.exec(asset);
 if(frame)return {script:'tools/prepare-boss-variants.py',input:`assets/animation/brute-${frame[1]}.png`};
 if(/^portrait-(?:siegevisual|royalvisual)\.png$/.test(asset))return {script:'tools/prepare-boss-variants.py',input:'assets/portrait-brute.png'};
 return null;
}
const dir=await mkdtemp(path.join(tmpdir(),'kingdom-asset-audit-'));
try{
 execFileSync(process.execPath,[path.join(root,'wechat/build.mjs')],{env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir},stdio:'pipe'});
 const json=JSON.parse(await readFile(path.join(dir,'game.json'),'utf8'));
 const files=(await readdir(dir,{recursive:true,withFileTypes:true})).filter(entry=>entry.isFile()&&entry.name.endsWith('.png'));
 const assets=[];
 for(const file of files){
  const full=path.join(file.parentPath,file.name),relative=path.relative(dir,full).split(path.sep).join('/'),data=await readFile(full);
  const packageName=json.subpackages.find(pack=>relative.startsWith(pack.root))?.name??'main';
  const assetPath=relative.slice(relative.indexOf('/assets/')+8);
  if(relative.indexOf('/assets/')<0)throw new Error(`未知资源路径 ${relative}`);
  const source=path.join(root,'assets',assetPath),original=await readFile(source);
  const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
  if(digest(data)!==digest(original))throw new Error(`构建素材与源文件不一致: ${relative}`);
  const derivation=candidateDerivation(assetPath);
  if(derivation){
   const input=await readFile(path.join(root,derivation.input));
   const script=await readFile(path.join(root,derivation.script));
   Object.assign(derivation,{inputSha256:digest(input),scriptSha256:digest(script),status:'制作线索，需核对输出与原始来源'});
  }
  assets.push({asset:`assets/${assetPath}`,package:packageName,bytes:data.length,sha256:digest(data),provenance:'待逐项核实',license:'待逐项核实',...(derivation?{derivation}:{})});
 }
 assets.sort((a,b)=>a.asset.localeCompare(b.asset));
 if(new Set(assets.map(x=>x.asset)).size!==assets.length)throw new Error('同一素材出现在多个分包');
 const config=await readFile(path.join(root,'config/game.json'));
 const report={format:'kingdom-release-asset-inventory/v1',configSha256:createHash('sha256').update(config).digest('hex'),scope:'临时干净构建中实际打包的 PNG；不含代码绘制、音频、平台压缩包和素材授权结论',sourceGuide:'prototypes/kingdom-defense/art/README.md',assetCount:assets.length,totalBytes:assets.reduce((n,a)=>n+a.bytes,0),assets};
 await writeFile(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(`已核对 ${assets.length} 项素材，${report.totalBytes} 字节；来源与授权待逐项确认。`);
}finally{await rm(dir,{recursive:true,force:true});}
