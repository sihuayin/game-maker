// Isolated calls to the testbed's candidate damage rule, not an integration or device test.
import {readFile} from 'node:fs/promises';import vm from 'node:vm';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const here=new URL('./',import.meta.url),shared=new URL('../../../prototypes/homestead/',import.meta.url);
const text=await readFile(new URL('enemy-combat-testbed.mjs',here),'utf8');const snippet=text.match(/vm\.runInContext\(`([\s\S]*?)`,world\);/)?.[1];assert.ok(snippet,'找不到试验规则');
const world=vm.createContext({});for(const f of ['collision-geometry.js','core/combat-rules.js','core/enemy-rules.js'])vm.runInContext(await readFile(new URL(f,shared),'utf8'),world,{filename:f});vm.runInContext(snippet,world);
const p={bannerRange:100,bannerReduction:.3,markMultiplier:1.3};const path=[[0,0],[1000,0]];
const unit=(sprite,d,extra={})=>({a:{sprite,...extra},d,hp:100});const flag1=unit('banner',100),flag2=unit('banner',110),target=unit('goblin',200,{damageReductionByAttribute:{piercing:.2}});const state={l:{path},enemies:[flag1,flag2,target],testParameters:p};world.experimentState=state;
const hit=()=>world.testbedDamage(target,{damage:100,attribute:'piercing',type:'archer'},true);
function close(actual,expected,label){assert.ok(Math.abs(actual-expected)<1e-9,`${label}: ${actual} != ${expected}`);return actual}
let results={};results.boundary=close(hit(),56,'范围边界且双旗不叠加');target.d=211;results.outside=close(hit(),80,'离开范围');target.d=200;flag1.hp=0;results.oneAlive=close(hit(),56,'一面旗存活');flag2.hp=0;results.bothDead=close(hit(),80,'两面旗死亡');flag1.hp=100;target.mark=1;results.markAndArmor=close(hit(),72.8,'抗性再保护再标记');target.mark=0;world.experimentState=state;results.flagNotProtected=close(world.testbedDamage(flag1,{damage:100,type:'archer'},true),100,'旗手不保护自身');
console.log(JSON.stringify({notice:'仅隔离调用候选伤害函数，几何、参数及倍率用于规则检查，不代表真实波次或实时射弹。',testbedSha256:createHash('sha256').update(text).digest('hex'),parameters:p,results,events:world.experimentEvents},null,2));
