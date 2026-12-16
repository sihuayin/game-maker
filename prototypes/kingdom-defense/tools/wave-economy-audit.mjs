import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const base=new URL('../../',import.meta.url),e=vm.createContext({});
vm.runInContext(await readFile(new URL('homestead/wave-schedule.js',base),'utf8'),e);
const raw=await readFile(new URL('../config/game.json',import.meta.url)),c=JSON.parse(raw),rows=[];
const fmt=n=>Number(n.toFixed(1));
for(let index=0;index<c.levels.length;index++){
 const l=c.levels[index];
 for(let wi=0;wi<l.waves.length;wi++){
  const wave=l.waves[wi],schedule=e.createWaveSchedule(wave,l),groups=new Map();let hp=0,gold=0;
  for(const entry of schedule.queue){
   const original=c.enemies[entry.id];if(!original)throw Error(`unknown enemy ${entry.id}`);
   const key=original.combatId??original.sprite;
   const spec={...original,...l.enemyModifiers?.[key],...wave.enemyModifiers?.[key]};
   const actualHp=spec.hp*l.hpMultiplier,reward=Math.round(spec.reward*(l.killRewardMultiplier??1));
   hp+=actualHp;gold+=reward;
   const groupKey=`${entry.id}:${actualHp}:${spec.speed}`;
   if(!groups.has(groupKey))groups.set(groupKey,{name:spec.name,count:0,hp:actualHp,speed:spec.speed});groups.get(groupKey).count++;
  }
  rows.push({level:index+1,name:l.name,wave:wi+1,units:schedule.queue.length,hp:fmt(hp),gold,base:schedule.reward??0,bonus:l.cleanWaveBonus??0,groups:[...groups.values()]});
 }
}
let md=`# 十五关逐波敌群与经济审计\n\n依据当前 config/game.json，SHA-256：${createHash('sha256').update(raw).digest('hex')}。血量已含关卡与波次修正；速度为逻辑坐标单位/秒，未计减速和首领阶段变化。金币为本波敌人全部击杀的理论值，漏怪无击杀金币；波次补给与零漏奖励另列，不含宝物、随机掉落和支援。仅用作配置对照，不表示玩家一定能拿满收入或体验已验证。\n\n箭塔60、火炮90、法师75、弩炮100、喷火95、标记100、兵营75；一级升级分别50、70、60、80、75、60、60。\n\n`;
for(let i=0;i<c.levels.length;i++){
 const l=c.levels[i];md+=`## 第 ${i+1} 关 ${l.name}\n\n初始 ${l.initialCoins} 金；血量倍率 ${l.hpMultiplier}；击杀金币倍率 ${l.killRewardMultiplier??1}。\n\n| 波 | 怪数 | 敌种 × 数量（单只血量 / 速度） | 总血量 | 全击杀金币 | 补给 / 零漏奖励 |\n|---|---:|---|---:|---:|---:|\n`;
 for(const r of rows.filter(x=>x.level===i+1))md+=`| ${r.wave} | ${r.units} | ${r.groups.map(g=>`${g.name}×${g.count}（${fmt(g.hp)} / ${fmt(g.speed)}）`).join('、')} | ${r.hp} | ${r.gold} | ${r.base} / ${r.bonus} |\n`;
 md+='\n';
}
const out=process.argv[2];if(out)await writeFile(out,md);else process.stdout.write(md);
