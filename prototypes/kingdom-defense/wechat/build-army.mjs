import {readFile,writeFile,copyFile,mkdir,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import {transform} from 'esbuild';
import {buildKingdomAudio} from './audio-assets.mjs';
import {readArmySource} from './army-source.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const output=path.resolve(process.env.KINGDOM_WECHAT_OUTPUT||path.join(root,'../../out/kingdom-army/wechat'));
const {config:cfg,source,assets}=await readArmySource();
const platform=await readFile(path.join(root,'wechat/platform.js'),'utf8');
const game=`${platform}
(function(){
const {document,window,Image,localStorage}=createKingdomWeChatPlatform(wx,${JSON.stringify(cfg)});
window.kingdomArmy={surface:()=>wx.createCanvas()};
const canvas=document.getElementById('game');
function screen(message){
  const rect=canvas.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio);
  canvas.width=rect.width*d;canvas.height=rect.height*d;
  const ctx=canvas.getContext('2d');ctx.setTransform(d,0,0,d,0,0);
  ctx.fillStyle='#213b2d';ctx.fillRect(0,0,rect.width,rect.height);
  ctx.textAlign='center';ctx.fillStyle='#ffebc3';ctx.font='17px sans-serif';
  ctx.fillText(message,rect.width/2,rect.height/2);
}
function start(){
${source}
}
let failed=false;
function retry(){failed=true;screen('加载失败，点击重试');}
function load(){
  failed=false;screen('正在集结王国军团…');
  try{wx.loadSubpackage({name:'battle-assets',success:()=>Promise.resolve().then(start).catch(retry),fail:retry});}
  catch{retry();}
}
canvas.addEventListener('pointerup',()=>{if(failed)load();});
load();
})();\n`;
new vm.Script(game);
const expected=new Set(['game.js','game.json','resources/game.js','project.config.json','project.private.config.json']);
for(const file of assets){
  const name='resources/assets/'+file,dest=path.join(output,name);
  await mkdir(path.dirname(dest),{recursive:true});await copyFile(path.join(root,'assets',file),dest);expected.add(name);
}
for(const file of await buildKingdomAudio(output))expected.add(file);
const save=(name,data)=>writeFile(path.join(output,name),typeof data==='string'?data:JSON.stringify(data,null,2)+'\n');
await save('resources/game.js','// Shared kingdom assets.\n');
const compact=await transform(game,{minify:true,target:'es2020',charset:'utf8',legalComments:'none'});
await save('game.js',compact.code);
await save('game.json',{deviceOrientation:'landscape',subpackages:[{name:'battle-assets',root:'resources/'}]});
const previous=JSON.parse(await readFile(path.join(output,'project.config.json'),'utf8').catch(e=>{if(e.code==='ENOENT')return '{}';throw e;}));
const entries=await readdir(output,{recursive:true,withFileTypes:true});
const ignore=entries.filter(e=>e.isFile()).map(e=>path.relative(output,path.join(e.parentPath,e.name)).split(path.sep).join('/'))
  .filter(value=>!expected.has(value)).map(value=>({type:'file',value}));
await save('project.config.json',{...previous,appid:process.env.KINGDOM_ARMY_APPID||previous.appid||'touristappid',
  projectname:'kingdom-army',compileType:'game',setting:{...previous.setting,es6:true,minified:true},packOptions:{ignore,include:[]}});
console.log('军团远征微信工程',output,assets.length+' 张共用图片',cfg.adsEnabled?'激励视频已配置':'广告关闭');
