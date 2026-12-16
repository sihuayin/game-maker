// Measure a fresh generated project; platform packaging can produce different sizes.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const outputFile=process.argv[2];
if(!outputFile)throw new Error('请指定报告路径：node wechat/measure.mjs <report.json>');
const dir=await mkdtemp(path.join(tmpdir(),'kingdom-wechat-measure-'));
try{
 execFileSync(process.execPath,[fileURLToPath(new URL('./build.mjs',import.meta.url))],{env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir},stdio:'pipe'});
 const manifest=JSON.parse(await readFile(path.join(dir,'game.json'),'utf8'));
 const allFiles=(await readdir(dir,{recursive:true,withFileTypes:true})).filter(entry=>entry.isFile())
  .map(entry=>path.relative(dir,path.join(entry.parentPath,entry.name)).split(path.sep).join('/'));
 const roots=manifest.subpackages.map(pack=>pack.root.replace(/\/+$/,'')+'/');
 const groups=[{name:'main',files:allFiles.filter(file=>file!=='project.config.json'&&!roots.some(root=>file.startsWith(root))).sort()},...await Promise.all(manifest.subpackages.map(async pack=>({
  name:pack.name,files:(await readdir(path.join(dir,pack.root),{recursive:true,withFileTypes:true}))
   .filter(entry=>entry.isFile()).map(entry=>path.relative(dir,path.join(entry.parentPath,entry.name)).split(path.sep).join('/')).sort()
 })))];
 const hash=createHash('sha256'),packages=[];
 for(const group of groups){
  let bytes=0,assetCount=0;
  for(const file of group.files){
   const data=await readFile(path.join(dir,file));bytes+=data.length;
   if(file.endsWith('.png'))assetCount++;
   hash.update(`${file}\0${data.length}\0`);hash.update(data);
  }
  packages.push({name:group.name,bytes,fileCount:group.files.length,assetCount});
 }
 const report={format:'kingdom-wechat-size/v1',method:'clean generated files, uncompressed; excludes project.config.json',buildHash:hash.digest('hex'),packages,totalBytes:packages.reduce((sum,pack)=>sum+pack.bytes,0)};
 await writeFile(outputFile,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(`原始文件体积 ${report.totalBytes} 字节；微信开发者工具打包结果可能不同。报告：${path.resolve(outputFile)}`);
}finally{await rm(dir,{recursive:true,force:true});}
