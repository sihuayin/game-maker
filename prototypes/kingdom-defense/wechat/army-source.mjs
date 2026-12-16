import {readFile} from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=file=>readFile(path.join(root,file),'utf8');

export async function readArmySource(){
  const config={title:'王国边境 · 军团远征',mode:'army',adsEnabled:false};
  const settings=process.env.KINGDOM_ARMY_AD_CONFIG;
  if(settings){
    const ads=JSON.parse(await readFile(settings,'utf8'));
    if(ads.enabled===true){
      if(!/^adunit-[a-zA-Z0-9]+$/.test(ads.rewardedVideoAdUnitId??''))throw Error('激励视频广告位 ID 缺失');
      config.adsEnabled=true;
      config.wechatRewardedAdUnitId=ads.rewardedVideoAdUnitId;
      if(Array.isArray(ads.placements))
        config.rewardedPlacements=ads.placements.filter(item=>['continue','refresh','chest'].includes(item));
    }
  }
  const html=await read('army-trial.html');
  const files=[...html.matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"><\/script>/g)].map(m=>m[1]);
  const sources=await Promise.all(files.map(read));
  const C=vm.runInNewContext(await read('citadel/config.js')+'\nCitadelConfig');
  const manifest=html.slice(html.indexOf('  const files='),html.indexOf('  await Promise.all'));
  const assets=[...new Set(Object.values(vm.runInNewContext(manifest+'\nfiles',{C})))];
  const app=html.split('<script>')[1]?.split('</script>')[0]?.trim();
  if(!app?.startsWith('(async()=>')||!app.includes("im.src='assets/'+file;")||!assets.length)
    throw Error('检查军团试玩入口和资源清单');
  const source=sources.join('\n;\n')+'\nreturn '+app.replace("im.src='assets/'+file;",
    "im.src=window.kingdomAssetPath?.(file.slice(0,-4))??'resources/assets/'+file;");
  return {config,source,assets};
}
