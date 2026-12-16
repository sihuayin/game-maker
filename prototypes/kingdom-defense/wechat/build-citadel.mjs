import {readFile, writeFile, mkdir, copyFile, readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import {buildKingdomAudio} from './audio-assets.mjs';
import {sharedModeAssetNames} from './shared-mode-assets.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = process.env.KINGDOM_WECHAT_OUTPUT ? path.resolve(process.env.KINGDOM_WECHAT_OUTPUT) : path.join(root, 'dist-wechat');
const names = ['citadel/config.js', 'citadel/model.js', 'citadel/progress.js', 'citadel/playtest.js', 'kingdom-ui-skin.js', 'kingdom-hud.js', 'citadel/view.js', 'siege/art.js', 'citadel/art.js', 'audio-cues.js', 'citadel/app.js'];
const sources = await Promise.all(names.map(name => readFile(path.join(root, name), 'utf8')));
const scope = vm.createContext({});
vm.runInContext(sources[0] + ';this.campaign=CitadelConfig;', scope);
const config = {title: scope.campaign.title, adsEnabled: false, mode: 'citadel', chapter: 1};
// A deliberate local release configuration is required. Legacy ad environment
// variables never turn ads on in a development/preview build.
if(process.env.KINGDOM_CITADEL_AD_CONFIG){
  const adConfig=JSON.parse(await readFile(path.resolve(process.env.KINGDOM_CITADEL_AD_CONFIG),'utf8'));
  if(adConfig.enabled===true){
    if(!/^adunit-[a-zA-Z0-9]+$/.test(adConfig.rewardedVideoAdUnitId??''))throw new Error('有效激励视频广告位 ID 缺失');
    config.adsEnabled=true;config.wechatRewardedAdUnitId=adConfig.rewardedVideoAdUnitId;
  }
}
const assets = [...sharedModeAssetNames(scope.campaign)].map(name=>name+'.png');
await mkdir(output, {recursive: true});
for (const asset of assets) {
  const destination = path.join(output, 'resources/assets', asset);
  await mkdir(path.dirname(destination), {recursive: true});
  await copyFile(path.join(root, 'assets', asset), destination);
}
const audioFiles = await buildKingdomAudio(output);
await writeFile(path.join(output, 'resources/game.js'), '// Shared kingdom art and local audio.\n');
const platform = await readFile(path.join(root, 'wechat/platform.js'), 'utf8');
const script = `// Generated from the same chapter, model, save and canvas UI as the webpage.\n${platform}\n(function(){
const platform=createKingdomWeChatPlatform(wx,${JSON.stringify(config)});
const {document,window,Image,localStorage}=platform;
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
let loading=false,started=false,failed=false;
function loadingScreen(message){const r=canvas.getBoundingClientRect(),d=window.devicePixelRatio;canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#263d32';ctx.fillRect(0,0,r.width,r.height);ctx.fillStyle='#fff0c6';ctx.font='18px sans-serif';ctx.textAlign='center';ctx.fillText(message,r.width/2,r.height/2);}
function start(){
${sources.join('\n;\n')}
const query=wx.getLaunchOptionsSync?.()?.query;
const siegeGrowth=${process.env.KINGDOM_CITADEL_SIEGE_GROWTH==='1'}||query?.siegeGrowth==='1';
CitadelApp.start({document,window,Image,localStorage,requestAnimationFrame:fn=>requestAnimationFrame(fn),assetPath:file=>'resources/assets/'+file,playtest:!siegeGrowth&&query?.playtest==='1',siegeGrowth});
}
function load(){if(loading||started)return;loading=true;failed=false;loadingScreen('正在准备城防…');
try{wx.loadSubpackage({name:'battle-assets',success(){loading=false;started=true;start();},fail(){loading=false;failed=true;loadingScreen('资源加载失败，点击重试');}});}
catch{loading=false;failed=true;loadingScreen('资源加载失败，点击重试');}}
canvas.addEventListener('pointerup',()=>{if(failed)load();});load();
})();\n`;
await writeFile(path.join(output, 'game.js'), script);
await writeFile(path.join(output, 'game.json'), JSON.stringify({deviceOrientation: 'landscape', subpackages: [{name: 'battle-assets', root: 'resources/'}]}, null, 2) + '\n');
const projectPath = path.join(output, 'project.config.json');
const previous = JSON.parse(await readFile(projectPath, 'utf8').catch(error => {if (error.code === 'ENOENT') return '{}'; throw error;}));
// Explicitly exclude stale files from earlier generated campaigns without deleting them.
const packaged = new Set(['game.js', 'game.json', 'resources/game.js', ...audioFiles, ...assets.map(asset => 'resources/assets/' + asset)]);
const stale = (await readdir(output, {recursive: true, withFileTypes: true})).filter(entry => entry.isFile()).map(entry => path.relative(output, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')).filter(file => !packaged.has(file) && !['project.config.json', 'project.private.config.json'].includes(file));
await writeFile(projectPath, JSON.stringify({
  ...previous, appid: previous.appid ?? 'touristappid', projectname: 'kingdom-citadel-growth',
  description: '王国边境 · 我的城防', compileType: 'game',
  setting: {...previous.setting, es6: true, minified: false},
  packOptions: {ignore: stale.map(value => ({type: 'file', value})), include: []},
}, null, 2) + '\n');
console.log(`微信第二模式体验工程：${output}（${scope.campaign.levels.length}关，复用王国素材，广告${config.adsEnabled?'已显式配置':'关闭'}）`);
