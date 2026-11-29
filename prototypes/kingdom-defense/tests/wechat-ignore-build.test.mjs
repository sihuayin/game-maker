import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const dir=await mkdtemp(path.join(tmpdir(),'kingdom-ignore-'));
try{
 await mkdir(path.join(dir,'resources/assets/animation'),{recursive:true});
 await writeFile(path.join(dir,'resources/assets/obsolete.png'),'old');
 await writeFile(path.join(dir,'resources/assets/private.txt'),'private');
 await writeFile(path.join(dir,'project.config.json'),JSON.stringify({appid:'saved-id',packOptions:{ignore:[{type:'folder',value:'./resources/assets/'},{type:'folder',value:'chapter-1/'},{type:'folder',value:'chapter-2'},{type:'file',value:'resources/game.js'},{type:'file',value:'game.js'},{type:'file',value:'game.json'},{type:'file',value:'chapter-1/assets/royal-keep.png'},{type:'folder',value:'private-notes'}]}}));
 execFileSync(process.execPath,[new URL('../wechat/build.mjs',import.meta.url).pathname],{env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir}});
 const config=JSON.parse(await readFile(path.join(dir,'project.config.json'),'utf8'));
 assert.equal(config.appid,'saved-id');
 assert.ok(!config.packOptions.ignore.some(item=>item.value==='./resources/assets/'),'不能忽略包含运行素材的目录');
 assert.ok(!config.packOptions.ignore.some(item=>item.value==='chapter-1/'),'不能忽略章节根目录');
 assert.ok(!config.packOptions.ignore.some(item=>item.value==='chapter-1/assets/royal-keep.png'),'不能忽略运行素材文件');
 assert.ok(config.packOptions.ignore.some(item=>item.value==='resources/assets/obsolete.png'),'旧素材仍被排除');
 for(const required of ['chapter-2','resources/game.js','game.js','game.json'])assert.ok(!config.packOptions.ignore.some(item=>item.value===required),`${required} 必须保留`);
 assert.ok(config.packOptions.ignore.some(item=>item.value==='resources/assets/private.txt'),'原本忽略目录中的其他文件保持排除');
 assert.ok(config.packOptions.ignore.some(item=>item.value==='private-notes'),'保留无关忽略规则');
 await writeFile(path.join(dir,'resources/assets/private-2.txt'),'later');
 execFileSync(process.execPath,[new URL('../wechat/build.mjs',import.meta.url).pathname],{env:{...process.env,KINGDOM_WECHAT_OUTPUT:dir}});
 const rebuilt=JSON.parse(await readFile(path.join(dir,'project.config.json'),'utf8'));
 assert.ok(rebuilt.packOptions.ignore.some(item=>item.value==='resources/assets/private-2.txt'),'后续构建继续遵守原目录排除意图');
 console.log('微信构建保护运行素材并保留无关忽略规则');
}finally{await rm(dir,{recursive:true,force:true});}
