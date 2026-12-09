// Drives the actual arena script with a simulated DOM; not a browser or touch test.
import fs from 'node:fs';import vm from 'node:vm';import {webcrypto,createHash} from 'node:crypto';
const file='.scratch/kingdom-defense-15-level-wayfinding/prototypes/barricade-arena-prototype.html',html=fs.readFileSync(file,'utf8');
async function run(name,setup){
 const els={},paint={clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},setLineDash(){},arc(){},fill(){},fillText(){},fillRect(){}};
 for(const id of ['map','status','log','type','repair','start','pause','reset','export','cost','hp','damage','mode'])els[id]={textContent:'',value:({type:'archer',cost:'40',hp:'120',damage:'25',mode:'engineer'})[id]??'',getContext:()=>paint,addEventListener(type,fn){this[type]=fn},getBoundingClientRect:()=>({left:0,top:0,width:720,height:300})};
 let context;const document={querySelector:s=>els[s.slice(1)],createElement:()=>({}),head:{appendChild:t=>vm.runInContext(t.textContent,context)}};
 context=vm.createContext({document,crypto:webcrypto,TextEncoder,Uint8Array,Blob,URL,console,requestAnimationFrame(){},fetch:async url=>({text:async()=>fs.readFileSync('.'+url,'utf8')})});
 vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],context);
 for(let i=0;i<200&&!vm.runInContext('!!state',context);i++)await new Promise(r=>setTimeout(r,10));
 if(!vm.runInContext('!!state',context))throw Error('场景加载失败');
 if(setup.noEngineer)els.mode.value='basic';
 if(setup.hp!==undefined)els.hp.value=String(setup.hp);if(setup.cost!==undefined)els.cost.value=String(setup.cost);if(setup.hp!==undefined||setup.cost!==undefined||setup.noEngineer)els.reset.onclick();
 const click=(slot,type)=>{els.type.value=type;const [x,y]=vm.runInContext(`slots[${slot}]`,context);els.map.pointerup({clientX:x,clientY:y})};
 for(const [slot,type] of setup.build)click(slot,type);if(setup.repair)els.repair.onclick();
 let output=[];
 for(let wave=1;wave<=2;wave++){
  if(wave===2&&setup.repairAgain)els.repair.onclick();
  if(wave===2&&setup.secondBuild)click(...setup.secondBuild);
  const before=vm.runInContext('({coins:state.coins,lives:state.lives,barrier:state.testBarrier.hp})',context);
  els.start.onclick();
  if(vm.runInContext('state.phase',context)!=='wave')throw Error('开战失败');
  vm.runInContext('state.paused=true',context);const frozen=vm.runInContext('state.clock',context);vm.runInContext('advanceDefenseGame(state,.05,rules)',context);if(vm.runInContext('state.clock',context)!==frozen)throw Error('暂停时钟变化');vm.runInContext('state.paused=false',context);
  for(let i=0;i<20000&&vm.runInContext('state.phase===\"wave\"&&!state.done',context);i++)vm.runInContext('elapsed+=.05;advanceDefenseGame(state,.05,rules,e=>{if(e.kind===\"goal-contact\")record(\"漏怪\");if(e.kind===\"wave-ended\"||e.kind===\"finished\")record(e.kind===\"finished\"?\"战斗结束\":\"波次结束\")})',context);
  const after=vm.runInContext('({coins:state.coins,lives:state.lives,barrier:state.testBarrier.hp,phase:state.phase,done:state.done})',context);output.push({wave,before,after,leaks:before.lives-after.lives});if(after.lives<=0)break;
 }
 return {name,setup,output,events:vm.runInContext('JSON.parse(JSON.stringify(events))',context),hashes:vm.runInContext('JSON.parse(JSON.stringify(signature))',context)};
}
const basic=process.argv[2]==='sweep-basic';const investment=process.argv[2]==='investment';const cases=investment?Array.from([0,1,3,4],i=>[['修障再补塔',{build:[[i,'archer']],repair:true,repairAgain:true,secondBuild:[(i+1)%6,'archer'],noEngineer:true}],['不修直接补塔',{build:[[i,'archer']],repair:false,secondBuild:[(i+1)%6,'archer'],noEngineer:true}],['修障不补塔',{build:[[i,'archer']],repair:true,repairAgain:true,noEngineer:true}]].map(([name,setup])=>[`地基${i+1} ${name}`,setup])).flat():process.argv[2]==='sweep'||basic?Array.from({length:6},(_,i)=>[...Array.from([80,120,160],hp=>Array.from([20,40],cost=>[`地基${i+1} 耐久${hp} 费用${cost}`,{build:[[i,'archer']],repair:true,repairAgain:true,hp,cost,noEngineer:basic}])).flat(),[`地基${i+1}不修`,{build:[[i,'archer']],repair:false,noEngineer:basic}]]).flat():[...Array.from({length:6},(_,i)=>[[`地基${i+1}箭塔加修障`,{build:[[i,'archer']],repair:true,repairAgain:true}],[`地基${i+1}仅箭塔`,{build:[[i,'archer']],repair:false}]]).flat(),['兵营加修障',{build:[[0,'barracks']],repair:true,repairAgain:true}],['仅修障',{build:[],repair:true,repairAgain:true}]];
const results=[];for(const [name,setup] of cases)results.push(await run(name,setup));
console.log(JSON.stringify({note:'Node 模拟 DOM 驱动场景；非真实浏览器、触屏或玩家试玩。',arenaSha256:createHash('sha256').update(html).digest('hex'),results},null,2));
