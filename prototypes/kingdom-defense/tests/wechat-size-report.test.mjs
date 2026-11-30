import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm,readFile,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=await mkdtemp(path.join(tmpdir(),'kingdom-size-test-'));
try{
 const reportFile=path.join(dir,'report.json');
 execFileSync(process.execPath,[fileURLToPath(new URL('../wechat/measure.mjs',import.meta.url)),reportFile],{stdio:'pipe'});
 const report=JSON.parse(await readFile(reportFile,'utf8'));
 assert.deepEqual(report.packages.map(pack=>pack.name),['main','battle-assets','chapter-1','chapter-2','chapter-3']);
 assert.ok(report.packages.every(pack=>Number.isSafeInteger(pack.bytes)&&pack.bytes>0));
 assert.equal(report.totalBytes,report.packages.reduce((sum,pack)=>sum+pack.bytes,0));
 assert.match(report.buildHash,/^[a-f0-9]{64}$/);
 assert.ok(report.packages.find(pack=>pack.name==='battle-assets').assetCount>0);
 const project=path.join(dir,'project');
 execFileSync(process.execPath,[fileURLToPath(new URL('../wechat/build.mjs',import.meta.url))],{env:{...process.env,KINGDOM_WECHAT_OUTPUT:project},stdio:'pipe'});
 const manifest=JSON.parse(await readFile(path.join(project,'game.json'),'utf8'));
 const entries=await (await import('node:fs/promises')).readdir(project,{recursive:true,withFileTypes:true});
 const files=entries.filter(entry=>entry.isFile()).map(entry=>path.relative(project,path.join(entry.parentPath,entry.name)).split(path.sep).join('/'));
 for(const pack of report.packages){
  const root=manifest.subpackages.find(item=>item.name===pack.name)?.root;
  const selected=files.filter(file=>root?file.startsWith(root):file!=='project.config.json'&&!manifest.subpackages.some(item=>file.startsWith(item.root)));
  const bytes=(await Promise.all(selected.map(file=>stat(path.join(project,file))))).reduce((sum,item)=>sum+item.size,0);
  assert.equal(pack.bytes,bytes,`${pack.name} 文件体积与独立构建一致`);
 }
 assert.ok((await stat(reportFile)).size>0);
 const second=path.join(dir,'report-2.json');
 execFileSync(process.execPath,[fileURLToPath(new URL('../wechat/measure.mjs',import.meta.url)),second],{stdio:'pipe'});
 assert.deepEqual(JSON.parse(await readFile(second,'utf8')),report,'相同代码和素材生成一致的报告');
 assert.throws(()=>execFileSync(process.execPath,[fileURLToPath(new URL('../wechat/measure.mjs',import.meta.url)),reportFile],{stdio:'pipe'}),'不会覆盖已有报告');
 console.log('干净微信构建包体报告完整且可核对');
}finally{await rm(dir,{recursive:true,force:true});}
