'use strict';

const CitadelProgress = (() => {
  const key='kingdom-defense-citadel-v1',copy=v=>JSON.parse(JSON.stringify(v));
  const lessonIds=['growth','heads','dismantle','command'];
  function journey(s,p){
    const g=s.growthJourney;if(!g?.to||!['won','lost'].includes(s.phase))return null;
    const reward=CitadelConfig.growthReward(g,p);if(!reward)return null;
    const levels=[...reward.levels];if(g.to.heads>g.from.heads)levels.push(`弩头 ${g.from.heads} → ${g.to.heads}座`);
    const brief=['attack','speed','heads'].filter(k=>g.to[k]>g.from[k]).map(k=>k==='heads'?`弩头${g.from.heads}→${g.to.heads}座`:`${k==='attack'?'攻击':'攻速'}${g.from[k]+1}→${g.to[k]+1}级`).join(' · ');
    const lines=[];
    if(s.field&&CitadelConfig.pursuit(g.from.attack)!==CitadelConfig.pursuit(g.to.attack))lines.push(reward.title+' · '+reward.lines[0]);
    if(g.to.attack>g.from.attack)lines.push(`箭力 ${CitadelConfig.power(g.from.attack)} → ${CitadelConfig.power(g.to.attack)}`);
    if(s.field&&g.to.heads>g.from.heads)lines.push('多路自动分守 · 空闲弩头协同齐射');
    else if(g.to.speed>g.from.speed||g.to.heads>g.from.heads)lines.push(`整轮装填 ${CitadelConfig.interval(g.from.speed,g.from.heads).toFixed(2)} → ${CitadelConfig.interval(g.to.speed,g.to.heads).toFixed(2)}秒`);
    return {...reward,levels,lines,brief,from:copy(g.from),to:copy(g.to)};
  }
  function lesson(s,p,seen=[]){
    if(!s||p.cleared.includes(2))return null;
    const pending=id=>!p.lessons?.includes(id)&&!seen.includes(id),preparing=s.phase==='workshop';
    if(preparing&&s.growth&&pending('growth'))return {id:'growth',text:'工料自动升级城防 · 成长跨关保留'};
    const trial=CitadelModel.showcaseNotice(s);
    if(pending('heads')&&s.heads.length>=2&&(preparing&&s.growth&&s.growth.to.heads>s.growth.from.heads||trial?.fulfilled&&CitadelConfig.showcases[s.showcase?.id]?.kind==='heads'))return {id:'heads',text:'新增弩头自动分守 · 多路可以同时攻击'};
    if(s.phase!=='wave')return null;
    const dismantled=CitadelModel.dismantleNotice(s);
    if(pending('dismantle')&&dismantled)return {id:'dismantle',text:dismantled.text};
    if(pending('command')&&s.command?.charges>0&&!s.command.remaining&&CitadelModel.threats(s).length)return {id:'command',text:'先选目标，再点道路 · 集火4秒，其余路减防'};
    return null;
  }
  function resultNext(s,p){
    if(s.phase==='lost'){const loss=CitadelModel.debrief(s);return {kind:'loadout',id:'workshop',detail:loss.dominant==='stone'?'投石最多 · 免费换装再试':loss.dominant==='vehicle'?'撞城最多 · 免费换装再试':loss.dominant==='infantry'?'漏兵最多 · 免费换装再试':'免费换装 · 重守原编队'};}
    if(s.phase!=='won')return null;
    const reward=resultEquipment(s);
    if(reward&&reward.item!==p.item)return {kind:'equip',id:'reward-equip',detail:`可装备${reward.name} · 下一关试用`};
    if(s.level<CitadelConfig.levels.length-1){
      const next=s.level+1,item=`${p.item}-2`,trial=CitadelConfig.itemRank(p)>=2&&p.showcases?.[item]==='pending'?CitadelConfig.showcases[item]:p.showcases?.[`heads-${p.heads}`]==='pending'?CitadelConfig.showcases[`heads-${p.heads}`]:null;
      return {kind:'next',id:'next',detail:trial?`新武装待试 · ${trial.title}`:p.cannonLesson==='pending'?'守城炮已解锁 · 下关可试':CitadelConfig.levels[next].waves[0].title};
    }
    const c=campaign(p),g=CitadelConfig.replayGoals.find(g=>g.id===c.nextGoal);
    return {kind:'campaign',id:'campaign',detail:c.next!==null?`挑战第${c.next+1}关30城防`:g?`${g.name} · ${replayStatus(p,g).base?'进阶':'基础'}`:'全目标已达成 · 可刷新战果'};
  }
  function resultEquipment(s){
    if(s.lootReward?.item===CitadelConfig.shieldSalvage.item){
      const item=s.lootReward.item;
      return {item,...CitadelConfig.items[item]};
    }
    const upgrade=s.armoryReward?.[0];
    return upgrade&&CitadelConfig.armoryUpgrades.find(u=>u.item===upgrade.item);
  }
  function bonusOutlook(p){
    const before=CitadelConfig.nextGrowth(p);if(!before)return null;
    const next=copy(p);next.materials+=60;let n,count=0;while((n=CitadelConfig.nextGrowth(next))&&next.materials>=n.cost){next.materials-=n.cost;next[n.kind]++;count++;}
    return count?`可自动完成${count}次成长`:`距${before.name}还差${before.cost-next.materials}工料`;
  }
  const betterRecord=(a,b)=>(a.value<=a.limit)!==(b.value<=b.limit)?a.value<=a.limit:a.value<b.value;
  const empty=()=>({version:1,campaignVersion:3,revision:0,serial:0,materials:40,attack:0,speed:0,heads:1,weapon:'base',core:'none',item:'none',
    unlocked:0,cleared:[],bestLives:{},replays:{},unlocks:['base','none'],muted:false,active:null,
    arsenal:{rng:0x4d595df4,totals:{waves:0,shields:0,kills:0},claimed:[],journal:[]},bonusClaims:[]});
  function replayStatus(p,g){
    const r=p.replays?.[g.id],achieved=record=>!!record&&record.value<=record.limit;
    return {base:achieved(r?.best),advanced:achieved(r?.advanced?.best)};
  }
  function campaign(p){
    const chapters=CitadelConfig.chapters.map((name,i)=>{
      const ids=Array.from({length:5},(_,j)=>i*5+j),cleared=ids.filter(id=>p.cleared.includes(id)).length,perfect=ids.filter(id=>p.bestLives[id]===30).length;
      return {name,cleared,perfect,complete:cleared===5};
    });
    const cleared=p.cleared.length,perfect=chapters.reduce((n,c)=>n+c.perfect,0),goals=CitadelConfig.replayGoals.filter(g=>replayStatus(p,g).base).length,advancedGoals=CitadelConfig.replayGoals.filter(g=>replayStatus(p,g).advanced).length;
    const next=CitadelConfig.levels.findIndex((_,i)=>!p.cleared.includes(i));
    const improve=[...p.cleared].filter(i=>(p.bestLives[i]??0)<30).sort((a,b)=>(p.bestLives[a]??0)-(p.bestLives[b]??0)||a-b)[0];
    const open=CitadelConfig.replayGoals.filter(g=>p.cleared.includes(g.level)),nextGoal=open.find(g=>!replayStatus(p,g).base)??open.find(g=>!replayStatus(p,g).advanced);
    const guardCleared=p.cleared.filter(i=>i<15).length,expeditionCleared=p.cleared.filter(i=>i>=15).length;
    return {chapters,cleared,perfect,goals,advancedGoals,guardCleared,expeditionCleared,guardComplete:guardCleared===15,complete:cleared===CitadelConfig.levels.length,next:next>=0?next:improve??null,nextGoal:nextGoal?.id??null};
  }
  function highlight(s){
    const r=s?.resultMark;if(!r||s.phase!=='won')return null;
    if(r.perfect)return {title:'首次完美守城',detail:r.priorLives?`城防最佳 ${r.priorLives} → 30`:'30城防完整守住'};
    const g=CitadelConfig.replayGoal(s.level);
    if(r.advanced&&g)return {title:`${g.name} · 首次进阶`,detail:`本次 ${CitadelConfig.goalValue(s,g)}${g.unit} · 达成进阶目标`};
    if(r.basic&&g)return {title:`${g.name} · 首次达成`,detail:`本次 ${CitadelConfig.goalValue(s,g)}${g.unit} · 达成基础目标`};
    if(r.priorLives>0&&s.lives>r.priorLives)return {title:'城防最佳提升',detail:`城防最佳 ${r.priorLives} → ${s.lives}`};
    return null;
  }
  function lootNotice(s,p){
    const r=s?.lootReward;if(!r||r.wave!==s.wave)return null;
    const item=CitadelConfig.items[r.item],next=CitadelConfig.nextGrowth(p);
    const progress=next?`下次${next.name} · 工料${p.materials}/${next.cost}`:`工料已存入 · 共${p.materials}`;
    return {title:r.duplicate?'缴获回收 · ＋15工料':`缴获 · ${item.name}`,brief:r.duplicate?`重复${item.name} → 15工料`:`永久获得${item.name}`,detail:r.duplicate?progress:item.detail,progress,duplicate:r.duplicate};
  }
  function flagChallenge(s){
    const flag=CitadelConfig.standards.find(f=>f.level===s.level);
    if(!flag)return null;
    const best=s.morale?.best??0,arrivals=s.stats.reinforcements,cut=!!s.field?.cutSupply,stopped=s.field?.disarmedBatteries?.length??0;
    if(flag.id==='snow')return {flag,met:best>=20,status:'单次齐射最高 '+best+'/20兵'};
    if(flag.id==='sun')return {flag,met:cut&&arrivals<=3,status:(cut?'已断援':'未集火断援')+' · 来援 '+arrivals+'/3兵'};
    return {flag,met:stopped===2,status:'末波集火停炮 '+stopped+'/2路'};
  }
  function ambitions(p){
    const C=CitadelConfig,a=p.arsenal,book=collection(p),trophies=a.trophies??[],forge=a.forge??{};
    const parts=Object.keys(C.salvageParts).filter(id=>(forge[id]??0)<3)
      .sort((a,b)=>C.salvageParts[a].example-C.salvageParts[b].example);
    const boss=Object.keys(C.chapterBosses).find(id=>!trophies.includes(id));
    const id=parts[0],part=C.salvageParts[id],rank=forge[id]??0;
    const title=book.next?'再收 '+book.remaining+' 面关旗 · '+book.next:book.dragon?'龙翼已展开 · 首领战缴获后各路追加2箭':'集齐 4 座奖杯、3 件精铸部件 · 龙翼王城';
    const trophy=boss?'第'+(C.chapterBosses[boss].level+1)+'关击破首领并守住 · '+C.trophies[boss].name:'奖杯已齐 · 重守首领关，缴获并满城防获金章';
    const repair=part?'第'+part.example+'关末波 · 齐射'+part.from+'并守住 · '+part.name+' '+rank+'/3':'全部精铸 · 盾徽、号角和炮座已满阶';
    const skill=part?(rank===2?part.master:rank===1?part.upgrade:C.spoilsOfWar[id].name+' · 首件入藏'):'首个缴获部件自动助战';
    const core=boss?'下枚核心 · '+C.trophies[boss].skill:'四枚核心已齐 · 珍藏馆可换装';
    return {book,title,trophy,repair,skill,core,boss,trophies:trophies.length,masters:3-parts.length};
  }
  function collection(p){
    const tier=CitadelConfig.keepTier(p),count=p.cleared.length,owned=p.arsenal.standards??[];
    const dragon=CitadelConfig.dragonKeep(p),next=CitadelConfig.keeps[tier+1];
    return {count,tier,dragon,name:CitadelConfig.keeps[tier],formName:dragon?'龙翼王城':CitadelConfig.keeps[tier],next,remaining:next?(tier+1)*5-count:0,
      stars:p.cleared.filter(i=>p.bestLives[i]===30).length,owned,raised:CitadelConfig.standard(p.arsenal.raised)};
  }
  function gallery(p){
    if(!p.fieldRecords)return [];
    const C=CitadelConfig,a=p.arsenal??{},stones=C.relics(p);
    const gear=[
      ['pierce','pierce','守住第一波'],['fan','fan','守住第一波'],['return','turn','首次守住一关'],['split','route-fork','首次守住一关'],
      ['frost','frost','守住第一波'],['bomb','blast','首次守住一关'],['breaker','single','第3关断援或完成破盾挑战'],['splinter','fire','第7关断冲并守住']
    ].map(([id,glyph,how])=>{
      const item=C.items[id],spec=item??C.weapons[id]??C.cores[id];
      const upgraded=item&&C.itemRank(p,id)>1&&C.armoryUpgrades.find(u=>u.item===id);
      return {id,glyph,name:upgraded?.name??spec.name,owned:p.unlocks.includes(id),how,detail:upgraded?.detail??spec.detail};
    });
    const groups=[
      ['首领奖杯',Object.entries(C.trophies).map(([id,t])=>{
        const b=C.chapterBosses[id];
        return {id,name:t.name,owned:!!a.trophies?.includes(id),how:'第'+(b.level+1)+'关击破'+b.name+'并守住',detail:t.skill,equipped:a.crest===id,mastered:!!a.mastered?.includes(id)};
      })],
      ['王国军械',gear],
      ['稀有战旗',C.standards.map(f=>({...f,owned:!!a.standards?.includes(f.id),how:'第'+(f.level+1)+'关 · '+f.rule,detail:'齐射时'+f.effect}))],
      ['王冠宝石',C.jewels.map((j,i)=>({id:i,name:j.name,owned:stones.rank>i,detail:j.effect,
        how:'新关第二波收集碎片 · '+Math.min(stones.count,2*i+2)+'/'+(2*i+2)}))],
      ['敌军图鉴',Object.entries(C.bestiary).map(([id,[name,detail,glyph,where]])=>({
        id,name,glyph,detail,owned:!!a.defeated?.includes(id),how:where?where+' · 击败后收录':'首次击败后收录'
      }))]
    ];
    return groups.map(([name,entries])=>({name,entries,count:entries.filter(e=>e.owned).length}));
  }
  function normalize(p){p.heads??=1;p.arsenal??=empty().arsenal;p.bonusClaims??=[];p.replays??={};if((p.campaignVersion??1)<2&&p.cleared.includes(4))p.unlocked=Math.max(p.unlocked,5);if((p.campaignVersion??1)<3&&p.cleared.includes(14))p.unlocked=Math.max(p.unlocked,15);p.campaignVersion=3;return p;}
  function valid(p) {
    if(!p||p.version!==1||!CitadelModel.validLoadout(p)||!Number.isInteger(p.revision)||p.revision<0||!Number.isInteger(p.serial)||p.serial<0||!Number.isSafeInteger(p.materials)||p.materials<0)return false;
    if(p.campaignVersion!==undefined&&![1,2,3].includes(p.campaignVersion))return false;
    if(p.lessons!==undefined&&(!Array.isArray(p.lessons)||p.lessons.length>lessonIds.length||new Set(p.lessons).size!==p.lessons.length||p.lessons.some(id=>!lessonIds.includes(id))))return false;
    if(p.cannonLesson!==undefined&&(!['pending','done'].includes(p.cannonLesson)||!CitadelConfig.artilleryCount(p)))return false;
    if(p.rockets!==undefined&&(!CitadelConfig.validRocketStock(p.rockets)||!CitadelConfig.artilleryCount(p)))return false;
    if(p.showcases!==undefined&&(!p.showcases||Array.isArray(p.showcases)||typeof p.showcases!=='object'||Object.entries(p.showcases).some(([id,value])=>!CitadelConfig.showcases[id]||!['pending','done'].includes(value))))return false;
    if(!Number.isInteger(p.unlocked)||p.unlocked<0||p.unlocked>=CitadelConfig.levels.length||!Array.isArray(p.cleared)||p.cleared.some(n=>!Number.isInteger(n)||n<0||n>p.unlocked)||new Set(p.cleared).size!==p.cleared.length)return false;
    const allowed=['base','none','pierce','fan','return','split','frost','bomb','breaker',...(p.fieldRecords?['splinter']:[])];
    if(!Array.isArray(p.unlocks)||p.unlocks.some(id=>!allowed.includes(id))||!p.unlocks.includes(p.weapon)||!p.unlocks.includes(p.core)||!p.unlocks.includes(p.item)||typeof p.muted!=='boolean')return false;
    if(!p.bestLives||typeof p.bestLives!=='object'||Array.isArray(p.bestLives)||Object.entries(p.bestLives).some(([n,hp])=>!p.cleared.includes(Number(n))||!Number.isInteger(hp)||hp<1||hp>30))return false;
    if(p.replays!==undefined){
      if(!p.replays||typeof p.replays!=='object'||Array.isArray(p.replays))return false;
      for(const [id,r]of Object.entries(p.replays)){
        const g=CitadelConfig.replayGoals.find(g=>g.id===id);if(!g||!p.cleared.includes(g.level)||!r||!r.best||!r.last)return false;
        if(r.advanced!==undefined&&(!r.advanced||!r.advanced.best||!r.advanced.last))return false;
        for(const track of [r,...(r.advanced?[r.advanced]:[])]){
          for(const record of [track.best,track.last])if(!Number.isFinite(record.value)||record.value<0||record.value>1e6||g.metric!=='seconds'&&!Number.isInteger(record.value)||!Number.isFinite(record.limit)||record.limit<0||record.limit>1000||typeof record.runId!=='string'||record.runId.length>100||!Number.isInteger(record.seed)||record.seed<0||record.seed>4294967295||!Number.isInteger(record.lives)||record.lives<1||record.lives>30||record.encounterVersion!==undefined&&![1,2].includes(record.encounterVersion)||record.commandVersion!==undefined&&record.commandVersion!==1||record.pattern!==undefined&&!CitadelConfig.validPattern(record.pattern,g.level)||!CitadelModel.validLoadout(record.loadout))return false;
          if(betterRecord(track.last,track.best))return false;
        }
      }
    }
    if(p.arsenal){const a=p.arsenal;if(!Number.isInteger(a.rng)||a.rng<0||a.rng>4294967295||!a.totals||['waves','shields','kills'].some(k=>!Number.isSafeInteger(a.totals[k])||a.totals[k]<0)||!Array.isArray(a.claimed)||a.claimed.some(id=>!CitadelConfig.challenges.some(c=>c.id===id))||new Set(a.claimed).size!==a.claimed.length||!Array.isArray(a.journal)||a.journal.length>8||a.journal.some(t=>typeof t!=='string'||t.length>100))return false;}
    const vault=p.arsenal?.vault;
    if(vault!==undefined&&(!p.fieldRecords||!vault||!CitadelConfig.validCharms(vault.levels)||
      !Number.isSafeInteger(vault.shards)||vault.shards<0||!Array.isArray(vault.slots)||vault.slots.length>2||
      new Set(vault.slots).size!==vault.slots.length||vault.slots.some(id=>typeof id!=='string'||!Object.hasOwn(vault.levels,id))))return false;
    if(p.active?.charms&&Object.entries(p.active.charms).some(([id,n])=>!(vault?.levels[id]>=n)))return false;
    if(p.active?.vaultReward?.id&&!vault?.levels[p.active.vaultReward.id])return false;
    if(p.arsenal?.ranks!==undefined){const ranks=p.arsenal.ranks;if(!ranks||typeof ranks!=='object'||Array.isArray(ranks)||Object.entries(ranks).some(([item,rank])=>!CitadelConfig.armoryUpgrades.some(u=>u.item===item&&u.rank===rank&&p.cleared.includes(u.level))||!p.unlocks.includes(item)))return false;}
    if(p.bonusClaims&&(!Array.isArray(p.bonusClaims)||p.bonusClaims.length>20||p.bonusClaims.some(id=>typeof id!=='string'||id.length>120)))return false;
    if(p.fieldRecords!==undefined&&(!Array.isArray(p.fieldRecords)||p.fieldRecords.length!==3*CitadelConfig.levels.length||p.fieldRecords.some((n,i)=>!Number.isInteger(n)||n<0||n>CitadelConfig.fieldBudget(Math.floor(i/3),i%3+1))))return false;
    const scores=p.trialBests;
    if(scores!==undefined&&(!p.fieldRecords||p.cleared.length!==CitadelConfig.levels.length||!scores||
      typeof scores!=='object'||Array.isArray(scores)||Object.entries(scores).some(([mode,n])=>CitadelConfig.trialLevel(mode,n)===undefined)))return false;
    if(p.active?.trial||p.trialReturn!==undefined){
      if(!p.active?.trial||!p.fieldRecords||p.cleared.length!==CitadelConfig.levels.length||
        p.active.trial.kit!==undefined&&!CitadelConfig.trialKits(p).includes(p.active.trial.kit)||
        !p.trialReturn||p.trialReturn.trial!==undefined||!valid({...p,active:p.trialReturn,trialReturn:undefined}))return false;
    }
    const badges=p.arsenal?.badges;
    if(badges!==undefined&&(!p.fieldRecords||!CitadelConfig.validBadges(badges)))return false;
    if(p.active?.badges!==undefined&&(!CitadelConfig.validBadges(p.active.badges)||p.active.badges.some(id=>!badges?.includes(id))))return false;
    const forge=p.arsenal?.forge;
    if(forge!==undefined&&(!p.fieldRecords||!CitadelConfig.validForge(forge)))return false;
    if(p.active?.forge&&Object.entries(p.active.forge).some(([id,n])=>n!==(forge?.[id]??0)))return false;
    if(p.active?.dragonKeep&&!CitadelConfig.dragonKeep(p))return false;
    if(p.active?.dragonReward!==undefined&&(!p.active.dragonKeep||p.active.dragonReward!==true||p.active.phase!=='won'))return false;
    const award=p.active?.forgeReward;
    if(award!==undefined&&(p.active.phase!=='won'||!award||award!==p.active.field?.seized?.kind||!forge?.[award]))return false;
    for(const key of ['legends','honors']){
      const list=p.arsenal?.[key];
      if(list!==undefined&&(!p.fieldRecords||!CitadelConfig.validEntries(list,CitadelConfig[key])))return false;
    }
    const medals=p.active?.medals;
    if(medals!==undefined&&(p.active.phase!=='won'||p.active.trial||!Array.isArray(medals)||!medals.length||
      new Set(medals).size!==medals.length||medals.some(id=>!p.arsenal?.legends?.includes(id)&&!p.arsenal?.honors?.includes(id))))return false;
    const {defeated,trophies,prizes,crest,mastered}=p.arsenal??{};
    if(prizes!==undefined&&(!p.fieldRecords||!Array.isArray(prizes)||prizes.length>16||
      prizes.some(r=>!r||!Number.isInteger(r.level)||r.level<4||r.level>p.unlocked||!Number.isInteger(r.grade)||!CitadelConfig.prizes[r.grade])||
      new Set(prizes.map(r=>r.level)).size!==prizes.length))return false;
    const polished=p.arsenal?.polished;
    if(polished!==undefined&&(!Array.isArray(polished)||new Set(polished).size!==polished.length||
      polished.some(level=>!p.cleared.includes(level)||!prizes?.some(r=>r.level===level&&r.grade<3))))return false;
    if(p.active?.field?.polished&&!polished?.includes(p.active.level))return false;
    if(p.active?.aid&&!p.fieldRecords)return false;
    if(p.active?.replayEvent&&(!p.fieldRecords||!p.cleared.includes(p.active.level)))return false;
    if(p.active?.field?.prize!==undefined&&p.active.field.prize-(p.active.field.polished?1:0)!==CitadelConfig.prizeRank(prizes??[],p.active.level,p.active.seed,p.active.field.prizeVersion??1))return false;
    if(defeated!==undefined&&(!p.fieldRecords||!CitadelConfig.validEntries(defeated,CitadelConfig.bestiary)))return false;
    if(trophies!==undefined&&(!p.fieldRecords||!CitadelConfig.validEntries(trophies,CitadelConfig.trophies)||
      trophies.some(id=>!p.cleared.includes(CitadelConfig.chapterBosses[id].level))))return false;
    if(crest!==undefined&&!trophies?.includes(crest)||p.active&&p.active.crest!==crest)return false;
    if(mastered!==undefined&&(!CitadelConfig.validEntries(mastered,CitadelConfig.trophies)||
      mastered.some(id=>!trophies?.includes(id)||p.bestLives[CitadelConfig.chapterBosses[id].level]!==30)))return false;
    if(p.active?.masteryReward!==undefined&&!mastered?.includes(p.active.masteryReward))return false;
    if(p.active?.trophyReward!==undefined&&!trophies?.includes(p.active.trophyReward))return false;
    const ledger=p.arsenal?.treasures;
    if(ledger!==undefined&&(!p.fieldRecords||!Array.isArray(ledger)||ledger.length>CitadelConfig.levels.length||
      ledger.some(t=>!t||!Number.isInteger(t.level)||t.level<0||t.level>p.unlocked||!['relic','timber'].includes(t.id))||
      new Set(ledger.map(t=>t.level)).size!==ledger.length))return false;
    if(p.active?.haul?.found&&ledger?.find(t=>t.level===p.active.level)?.id!==p.active.haul.found)return false;
    if(p.active?.refit?.version===4&&!p.fieldRecords)return false;
    const flags=p.arsenal?.standards,raised=p.arsenal?.raised;
    const {reserve,caches,goldClaims}=p.arsenal??{},bag=p.active?.haul;
    if(goldClaims!==undefined&&(!p.fieldRecords||!Array.isArray(goldClaims)||
      new Set(goldClaims).size!==goldClaims.length||
      goldClaims.some(level=>!CitadelConfig.goldConvoys[level]||!p.cleared.includes(level))))return false;
    if(p.active?.field?.gold&&!!goldClaims?.includes(p.active.level)!==
      (p.active.phase==='won'&&p.active.field.gold.state==='caught'))return false;
    if(reserve!==undefined&&(!p.fieldRecords||!CitadelConfig.carryable.includes(reserve)))return false;
    if(caches!==undefined&&(!p.fieldRecords||!Array.isArray(caches)||caches.length>CitadelConfig.levels.length-6||
      caches.some(t=>!t||!Number.isInteger(t.level)||t.level<6||t.level>p.unlocked||
        t.id!==null&&!CitadelConfig.rareCargo.includes(t.id)||t.spent!==undefined&&t.spent!==true||
        t.award!==undefined&&(!t.id||!Array.isArray(flags)||!flags.includes(t.award)))||
      new Set(caches.map(t=>t.level)).size!==caches.length))return false;
    const awards=caches?.filter(t=>t.award).map(t=>t.award)??[];
    if(new Set(awards).size!==awards.length)return false;
    if(bag?.crown!==undefined&&bag.crown>CitadelConfig.relics(p).rank)return false;
    if(bag?.reserve&&p.active.phase!=='won'&&reserve!==(bag.fromReserve&&bag.used?undefined:bag.reserve))return false;
    if(bag?.cache&&bag.drop){
      const row=caches?.find(t=>t.level===bag.cache.level);
      if(!row||row.id!==bag.cache.id||row.award!==bag.cache.award||
        !!row.spent!==(p.active.phase==='won'||!!bag.used&&!bag.fromReserve))return false;
    }
    if(flags!==undefined&&(!p.fieldRecords||!Array.isArray(flags)||new Set(flags).size!==flags.length||
      flags.some(id=>!p.cleared.includes(CitadelConfig.standard(id)?.level))))return false;
    if(raised!==undefined&&!flags?.includes(raised))return false;
    if(p.active&&(p.active.standard!==raised||p.active.standardReward!==undefined&&!flags?.includes(p.active.standardReward)))return false;
    return !p.active || CitadelModel.valid(p.active)&&p.active.level<=p.unlocked&&(!p.active.field||!!p.fieldRecords);
  }
  function create(storage,now=()=>Date.now(),storageKey=key) {
    const key=storageKey;
    const fresh=()=>{const p=empty();if(key===CitadelProgress.key+'-siege-growth')p.fieldRecords=Array(3*CitadelConfig.levels.length).fill(0);return p;};
    let profile;
    function grow(p){
      const cannon=CitadelConfig.artilleryCount(p);
      let next;while((next=CitadelConfig.nextGrowth(p))&&p.materials>=next.cost){p.materials-=next.cost;p[next.kind]++;}
      if(!cannon&&CitadelConfig.artilleryCount(p)&&p.cannonLesson===undefined)p.cannonLesson='pending';
      if(CitadelConfig.rocket.enabled&&CitadelConfig.artilleryCount(p))p.rockets??=CitadelConfig.rocketStock(p.arsenal.rng^0x6d2b79f5);
      if(p.rockets)p.rockets=CitadelConfig.upgradeRocketStock(p.rockets);
    }
    const attributes=p=>({attack:p.attack,speed:p.speed,heads:p.heads});
    function recordGrowth(s,before,p){const to=attributes(p);if(['attack','speed','heads'].some(k=>to[k]>before[k]))s.growth={from:before,to};}
    function unlockShowcases(p,before){
      if(p.showcases===undefined)return;
      for(let n=before.heads+1;n<=p.heads;n++)if(CitadelConfig.showcases[`heads-${n}`])p.showcases[`heads-${n}`]??='pending';
      if(!CitadelConfig.evolved(before)&&CitadelConfig.evolved(p))p.showcases.evolution??='pending';
      if(before.attack<10&&p.attack>=10)p.showcases['cannon-1']??='pending';
    }
    function armory(p,s){
      for(const u of CitadelConfig.armoryUpgrades)if(p.cleared.includes(u.level)&&(p.arsenal.ranks?.[u.item]??1)<u.rank){
        p.arsenal.ranks??={};p.arsenal.ranks[u.item]=u.rank;if(!p.unlocks.includes(u.item))p.unlocks.push(u.item);
        p.arsenal.journal.unshift(`军械进阶：${u.name}`);p.arsenal.journal=p.arsenal.journal.slice(0,8);
        if(s){s.armoryReward??=[];s.armoryReward.push({item:u.item,rank:u.rank});}
        if(p.showcases)p.showcases[`${u.item}-${u.rank}`]??='pending';
      }
    }
    function load() {
      let raw;try{raw=storage.getItem(key);}catch{throw new Error('无法读取城防进度，请重试');}
      if(raw==null||raw===''){profile=fresh();profile.showcases={};profile.arsenal.rng=(now()>>>0)||0x4d595df4;return copy(profile);}
      let p;try{p=JSON.parse(raw);}catch{throw new Error('城防存档损坏，原记录已保留');}
      if(!valid(p))throw new Error('城防存档不完整，原记录已保留');
      normalize(p);
      if(p.active)p.active=CitadelModel.restore(p.active);
      profile=p;return copy(profile);
    }
    function write(p) {
      if(!valid(p))throw new Error('此次城防进度无法保存');
      p.revision=(profile?.revision??0)+1;
      const raw=JSON.stringify(p);
      try {
        const previous=storage.getItem(key);
        if(previous!=null) {storage.setItem(key+'-backup',previous);if(storage.getItem(key+'-backup')!==previous)throw new Error('backup');}
        storage.setItem(key,raw);if(storage.getItem(key)!==raw)throw new Error('verification');
      }catch{throw new Error('城防保存失败，已暂停。请重试保存');}
      profile=copy(p);return copy(profile);
    }
    function settleCargo(p,s){
      const h=s.haul;
      if(!h?.drop)return;
      const a=p.arsenal;
      if(h.cache){
        const history=a.caches??=[];
        let row=history.find(t=>t.level===s.level);
        if(!row){
          const roll=CitadelConfig.cacheRoll(p,s.level,s.seed);
          if(!roll||roll.id!==h.cache.id||roll.award!==h.cache.award)throw Error('战利品记录不一致');
          row={...roll};history.push(row);
        }
        if(s.phase==='won'||h.used&&!h.fromReserve)row.spent=true;
      }
      if(p.active?.runId!==s.runId||p.active.phase==='won')return;
      if(h.fromReserve&&h.used)delete a.reserve;
      if(s.phase!=='won'||h.used&&!h.fromReserve)return;
      // Never overwrite the stored item without a choice on the victory screen.
      a.reserve??=h.drop;
    }
    function settleVault(p,s,first){
      const v=p.arsenal.vault??={levels:{},slots:[],shards:0};
      const id=CitadelConfig.vaultDrop(s,first),duplicate=!!v.levels[id];
      const shards=(s.training.caught?2:0)+(duplicate?3:id?0:1);
      if(id&&!duplicate)v.levels[id]=1;
      v.shards+=shards;
      s.vaultReward={...(id?{id}:{}),duplicate,shards};
    }
    function settleHonors(p,s){
      if(s.level<4||s.trial)return;
      const add=(key,id)=>{
        const entries=p.arsenal[key]??=[];
        if(entries.includes(id))return;
        entries.push(id);(s.medals??=[]).push(id);
        p.arsenal.journal=['首次获得 · '+CitadelConfig[key][id].name,...p.arsenal.journal].slice(0,8);
      };
      const a=s.field.seized;
      if(s.field.legend)add('legends',s.field.legend.id);
      if(a?.targeted&&a.kind===CitadelConfig.legendGoal(s.level).part)add('honors','precise');
      if(s.stats.bestCombo>=100)add('honors','streak');
      if(!s.continued&&s.lives<=5)add('honors','last');
      if(!s.field.reinforced&&s.machines.some(m=>m.parts.some(t=>t.kind==='horn'&&t.dead)))add('honors','silence');
    }
    function settleField(p,s){
      if(!s.field)return;
      settleCargo(p,s);
      if(s.field.seized&&s.field.prize!==undefined){
        const ledger=p.arsenal.prizes??=[];
        if(!ledger.some(r=>r.level===s.level))ledger.push({level:s.level,grade:s.field.prize});
      }
      for(const id of s.field.defeated??[]){
        const entries=p.arsenal.defeated??=[];
        if(!entries.includes(id))entries.push(id);
      }
      // Credit progress and spend the earned upgrades in the same save.
      const i=s.level*3+s.wave-1,prior=p.fieldRecords[i],points=Math.max(prior,CitadelModel.fieldYield(s));
      p.fieldRecords[i]=points;p.materials+=points-prior;
      if(s.field.crate&&s.wave===2&&!p.arsenal.treasures?.some(t=>t.level===s.level)){
        const id=s.field.crate;
        (p.arsenal.treasures??=[]).push({level:s.level,id});
        if(id==='timber')p.materials+=8;
        else p.arsenal.journal=['王冠宝箱 · 碎片＋1',...p.arsenal.journal].slice(0,8);
      }
      let step=CitadelConfig.nextGrowth(p,s.field.limit);
      while(step&&s.loadout[step.kind]>p[step.kind]&&p.materials>=step.cost){
        p.materials-=step.cost;p[step.kind]++;
        step=CitadelConfig.nextGrowth(p,s.field.limit);
      }
    }
    function settle(p,s) {
      if(s.trial){
        if(s.phase==='won'){
          const scores=p.trialBests??={}, {mode,round}=s.trial;
          scores[mode]=Math.max(scores[mode]??0,round);
        }
        return;
      }
      const before=attributes(p);
      settleField(p,s);
      const afterField=attributes(p),wasDragon=CitadelConfig.dragonKeep(p);
      if(s.rockets)p.rockets=copy(s.rockets);
      if(s.showcase&&p.showcases?.[s.showcase.id]==='pending')p.showcases[s.showcase.id]='done';
      if(s.cannonLesson&&p.cannonLesson==='pending')p.cannonLesson='done';
      if(s.pending&&!s.settlements.includes(s.pending.id)) {
        p.materials+=s.pending.materials;s.lastReward=s.pending.materials;s.settlements.push(s.pending.id);
        for(const id of ['pierce','fan','frost'])if(!p.unlocks.includes(id))p.unlocks.push(id);
        if(p.weapon==='base'){p.weapon='pierce';p.item='frost';}
        const a=p.arsenal,previous=s.rewardStats??{kills:0,shields:0};
        a.totals.waves++;a.totals.kills+=Math.max(0,s.stats.kills-previous.kills);a.totals.shields+=Math.max(0,s.stats.shieldBreaks-previous.shields);
        s.rewardStats={kills:s.stats.kills,shields:s.stats.shieldBreaks};
        // The saved RNG advances only once with an earned, idempotent wave settlement.
        let x=a.rng;x^=x<<13;x^=x>>>17;x^=x<<5;a.rng=x>>>0;
        const earlyField=s.field&&(s.level<2||s.level===2&&s.wave<3);
        if(s.field?.salvage&&!p.unlocks.includes('breaker')){
          p.unlocks.push('breaker');s.lootReward={version:1,wave:s.wave,item:'breaker',duplicate:false,materials:0};
          a.journal.unshift('断援战利品：破城铁矢');
        }else if(a.rng%100<35){const ids=earlyField?['frost','bomb']:['frost','bomb','breaker'],id=ids[(a.rng>>>8)%ids.length];
          s.lootReward={version:1,wave:s.wave,item:id,duplicate:p.unlocks.includes(id),materials:p.unlocks.includes(id)?15:0};
          if(p.unlocks.includes(id)){p.materials+=15;a.journal.unshift(`重复缴获${CitadelConfig.items[id].name} → 15工料`);}
          else{p.unlocks.push(id);a.journal.unshift(`战利品：${CitadelConfig.items[id].name}`);}
        }
        for(const c of CitadelConfig.challenges)if(!(s.field&&c.item==='breaker'&&s.level<=2)&&!a.claimed.includes(c.id)&&a.totals[c.field]>=c.goal){a.claimed.push(c.id);if(!p.unlocks.includes(c.item))p.unlocks.push(c.item);a.journal.unshift(`挑战完成：${c.name} · ${CitadelConfig.items[c.item].name}`);}
        a.journal=a.journal.slice(0,8);
      }
      if(s.phase==='won') {
        const goal=CitadelConfig.replayGoal(s.level);
        if(!s.resultMark&&p.active?.runId===s.runId&&p.active.phase==='won'&&p.active.resultMark)s.resultMark=copy(p.active.resultMark);
        const firstSettlement=p.active?.runId===s.runId&&p.active.phase!=='won';
        if(firstSettlement&&s.wave===3&&!s.resultMark){const status=goal?replayStatus(p,goal):{},value=s.objective?CitadelConfig.goalValue(s,goal):Infinity;
          s.resultMark={priorLives:p.bestLives[s.level]??0,perfect:s.lives===30&&p.bestLives[s.level]!==30&&(!p.cleared.includes(s.level)||p.bestLives[s.level]!==undefined),basic:!!s.objective&&!status.base&&value<=s.objective.limit,advanced:!!s.objective&&!status.advanced&&s.objective.advancedLimit!==undefined&&value<=s.objective.advancedLimit};}
        if(s.wave===3&&s.objective&&p.cleared.includes(s.level)&&p.active?.runId===s.runId){
          const previous=p.replays?.[goal.id];
          if(previous?.last.runId!==s.runId){
            const record={value:CitadelConfig.goalValue(s,goal),limit:s.objective.limit,encounterVersion:s.assault?.version??1,...(s.assault?.commandVersion?{commandVersion:s.assault.commandVersion}:{}),runId:s.runId,seed:s.seed,...(s.pattern?{pattern:copy(s.pattern)}:{}),lives:s.lives,loadout:copy(s.loadout)};
            // A saved short-road failure must not outrank a newly achieved
            // long-road target merely because its raw time was lower.
            const ranked=(prior,entry)=>{
              const best=prior?.best;return {last:entry,best:best&&!betterRecord(entry,best)?best:entry};
            };
            const updated=ranked(previous,record);
            if(previous?.advanced)updated.advanced=previous.advanced;
            if(s.objective.advancedLimit!==undefined)updated.advanced=ranked(previous?.advanced,{...record,limit:s.objective.advancedLimit});
            p.replays??={};p.replays[goal.id]=updated;
          }
        }
        if(firstSettlement&&s.training&&s.wave===3)settleVault(p,s,!p.cleared.includes(s.level));
        else if(!firstSettlement&&p.active?.vaultReward)s.vaultReward=copy(p.active.vaultReward);
        if(!p.cleared.includes(s.level)) {
          const firstClear=s.field&&CitadelConfig.firstFieldExpansion(s.level,s.wave)?0:100;
          p.cleared.push(s.level);p.cleared.sort((a,b)=>a-b);p.materials+=firstClear;s.lastReward+=firstClear;
          for(const id of ['return','split','bomb'])if(!p.unlocks.includes(id))p.unlocks.push(id);
        }
        p.unlocked=Math.max(p.unlocked,Math.min(CitadelConfig.levels.length-1,s.level+1));
        p.bestLives[s.level]=Math.max(p.bestLives[s.level]??0,s.lives);
        if(s.field&&s.wave===3&&firstSettlement){
          settleHonors(p,s);
          for(const id of s.captures??[]){
            if(p.arsenal.badges?.includes(id))continue;
            (p.arsenal.badges??=[]).push(id);
            p.arsenal.journal=['城堡新建 · '+CitadelConfig.badges[id].name,...p.arsenal.journal].slice(0,8);
          }
          const part=s.field.seized?.kind;
          if(part&&(p.arsenal.forge?.[part]??0)<3){
            const forge=p.arsenal.forge??={};
            const n=forge[part]=(forge[part]??0)+1;
            s.forgeReward=part;
            p.arsenal.journal.unshift(CitadelConfig.salvageParts[part].name+' · '+CitadelConfig.forgeRanks[n]);
            p.arsenal.journal.length=Math.min(8,p.arsenal.journal.length);
          }
          const id=CitadelModel.earnedTrophy(s);
          if(id&&s.lives===30&&s.field.seized&&p.arsenal.trophies?.includes(id)&&!p.arsenal.mastered?.includes(id)){
            (p.arsenal.mastered??=[]).push(id);
            s.masteryReward=id;
            p.arsenal.journal=['重守金章 · '+CitadelConfig.trophies[id].name,...p.arsenal.journal].slice(0,8);
          }
          if(id&&!p.arsenal.trophies?.includes(id)){
            (p.arsenal.trophies??=[]).push(id);
            s.trophyReward=id;
            p.arsenal.journal=['首领战利品 · '+CitadelConfig.trophies[id].name,...p.arsenal.journal].slice(0,8);
          }
          const prize=s.field.gold?.prize;
          if(prize&&!p.arsenal.goldClaims?.includes(s.level)){
            (p.arsenal.goldClaims??=[]).push(s.level);
            if(!s.haul.reserve||s.haul.fromReserve&&s.haul.used)p.arsenal.reserve=prize;
            p.arsenal.journal=['截获金车 · '+CitadelConfig.cargo[prize].name,...p.arsenal.journal].slice(0,8);
          }
          const challenge=flagChallenge(s);
          if(challenge?.met&&!p.arsenal.standards?.includes(challenge.flag.id)){
            (p.arsenal.standards??=[]).push(challenge.flag.id);
            s.standardReward=challenge.flag.id;
            p.arsenal.journal=['稀有战旗 · '+challenge.flag.name,...p.arsenal.journal].slice(0,8);
          }
        }
        const {item}=CitadelConfig.shieldSalvage;
        if(s.field?.shieldSalvage&&!p.unlocks.includes(item)){
          p.unlocks.push(item);
          s.lootReward={version:1,wave:s.wave,item,duplicate:false,materials:0};
          p.arsenal.journal=['断冲缴获：碎盾弹头',...p.arsenal.journal].slice(0,8);
        }
      }
      if(!wasDragon&&CitadelConfig.dragonKeep(p))s.dragonReward=true;
      // Growth is part of the same atomic wave reward as currency and loot.
      // A live legacy battle keeps its saved loadout until the next workshop.
      if(s.field&&!CitadelConfig.artilleryCount(before)&&CitadelConfig.artilleryCount(p)&&p.cannonLesson===undefined)p.cannonLesson='pending';
      if(['recovery','workshop','won','lost'].includes(s.phase)){p.showcases??={};armory(p,s);grow(p);}
      unlockShowcases(p,before);
      recordGrowth(s,afterField,p);
      if(s.growthJourney&&!s.growthJourney.to&&['won','lost'].includes(s.phase))s.growthJourney.to=attributes(p);
    }
    function save(state,muted=profile?.muted??false,lessons=[]) {
      if(!profile)load();const p=copy(profile);
      if(!Array.isArray(lessons)||lessons.some(id=>!lessonIds.includes(id)))throw new Error('首次提示记录无效');
      if(lessons.length)p.lessons=[...new Set([...(p.lessons??[]),...lessons])];
      if((state?.trial||p.active?.trial)&&(state?.runId!==p.active?.runId||state?.trial?.mode!==p.active?.trial?.mode||
        state?.trial?.round!==p.active?.trial?.round))throw new Error('挑战进度已更换');
      if(state&&p.active?.runId===state.runId&&state.refit?.refreshed!==p.active.refit?.refreshed)throw new Error('强化选项已更换，请重新读取进度');
      if(state&&p.active?.runId===state.runId&&p.active.blueprint&&state.blueprint!==p.active.blueprint)throw new Error('末波进化已确定，请重新读取进度');
      if(state&&p.active?.runId===state.runId&&state.continued!==p.active.continued)throw new Error('续战记录已变更，请重新读取进度');
      if(state) {if(!CitadelModel.valid(state)||state.level>p.unlocked)throw new Error('战斗记录无法保存');const s=CitadelModel.restore(state);if(p.active?.runId===s.runId&&p.active.growthJourney)s.growthJourney=copy(p.active.growthJourney);if(['won','lost'].includes(s.phase)&&p.active?.runId===s.runId){if(p.active.finishedBattle)s.finishedBattle=copy(p.active.finishedBattle);else if(!['won','lost'].includes(p.active.phase))s.finishedBattle??=CitadelModel.battleRecord(s);}settle(p,s);if(!s.trial&&['workshop','won','lost'].includes(s.phase))CitadelModel.equip(s,p);p.active=s;}
      p.muted=muted;return write(p);
    }
    function trial(mode,advance=false,kit){
      if(!profile)load();
      const p=copy(profile),prev=p.active;
      if(!p.fieldRecords||p.cleared.length!==CitadelConfig.levels.length||!prev||
        (advance&&(prev.trial?.mode!==mode||prev.phase!=='won'))||prev.trial&&CitadelModel.live.includes(prev.phase))throw new Error('挑战暂不可用');
      const round=advance?prev.trial.round+1:1,level=CitadelConfig.trialLevel(mode,round);
      if(level===undefined)throw new Error('没有下一场挑战');
      if(prev.trial)kit=prev.trial.kit;
      if(kit!==undefined&&!CitadelConfig.trialKits(p).includes(kit))throw new Error('配装尚未解锁');
      p.trialReturn??=prev;
      p.serial++;
      const s=CitadelModel.create(level,p,'trial-'+p.serial,(now()+p.serial*2654435761)>>>0);
      s.trial={mode,round,...(kit?{kit}:{})};s.wave=2;
      delete s.objective;
      if(s.refit)s.refit.selected='stock';
      if(advance&&mode==='endless')s.lives=Math.min(30,prev.lives+3);
      const equipment={...p,showcases:{},cannonLesson:'done'};
      if(kit)for(const k of ['weapon','core','item'])equipment[k]=CitadelConfig.loadouts[kit][k];
      CitadelModel.begin(s,equipment);
      p.active=s;
      return write(p);
    }
    function leaveTrial(){
      if(!profile?.trialReturn)throw new Error('没有进行中的挑战');
      const p=copy(profile);p.active=p.trialReturn;delete p.trialReturn;
      return write(p);
    }
    // Reopen the committed defeat in place. Never replay a settled wave,
    // re-roll the cargo or reset a spent charge. A failed write is retryable.
    function continueBattle(runId,completed){
      if(!profile)load();
      if(completed!==true||profile.active?.runId!==runId||!CitadelModel.canContinue(profile.active))
        return {ok:false,profile:copy(profile)};
      const p=copy(profile),s=p.active;
      s.phase='wave';s.lives=12;s.continued=true;
      delete s.finishedBattle;
      if(s.growthJourney)delete s.growthJourney.to;
      s.field.prior=p.fieldRecords[s.level*3+s.wave-1];
      s.field.balance=p.materials;
      s.enemies=s.enemies.filter(e=>!e.dead);
      for(const unit of [...s.machines,...s.enemies])if(!unit.dead&&CitadelModel.withinRange(s,unit))
        unit.frozen=Math.max(unit.frozen??0,4);
      return {ok:true,profile:write(p)};
    }
    function claimBonus(state,id,completed,kind='materials') {
      if(!profile)load();
      if(completed!==true||!state||profile.active?.trial||profile.fieldRecords&&profile.active?.continued||state.phase!=='won'||id!==`${state.runId}:bonus`)return {ok:false,profile:copy(profile)};
      if(profile.active?.runId!==state.runId||profile.active.phase!=='won'||profile.bonusClaims.includes(id))return {ok:false,profile:copy(profile)};
      const p=copy(profile),before=attributes(p);
      if(kind==='shards'){
        if(!p.active.vaultReward?.duplicate||!p.arsenal.vault)return {ok:false,profile:copy(profile)};
        p.arsenal.vault.shards+=3;
      }else if(kind==='polish'){
        const s=p.active;
        if(!s.field?.seized||s.field.prize>=3||p.arsenal.polished?.includes(s.level))return {ok:false,profile:copy(profile)};
        (p.arsenal.polished??=[]).push(s.level);
        p.arsenal.journal=['第'+(s.level+1)+'关宝箱升阶 · 重守生效',...p.arsenal.journal].slice(0,8);
      }else if(kind==='part'){
        const part=p.active.forgeReward,forge=p.arsenal.forge;
        if(!part||!forge?.[part]||forge[part]>=3)return {ok:false,profile:copy(profile)};
        const wasDragon=CitadelConfig.dragonKeep(p);
        forge[part]++;
        p.arsenal.journal=['额外部件 · '+CitadelConfig.salvageParts[part].name,...p.arsenal.journal].slice(0,8);
        if(!wasDragon&&CitadelConfig.dragonKeep(p))p.active.dragonReward=true;
      }else if(kind==='materials')p.materials+=60;
      else return {ok:false,profile:copy(profile)};
      p.bonusClaims=[...p.bonusClaims,id].slice(-20);grow(p);unlockShowcases(p,before);recordGrowth(p.active,before,p);CitadelModel.equip(p.active,p);return {ok:true,profile:write(p)};
    }
    function launch(index) {
      if(!profile)load();if(!Number.isInteger(index)||index<0||index>profile.unlocked)throw new Error('关卡尚未解锁');
      const p=copy(profile),before=attributes(p);p.serial++;p.showcases??={};const reward={};armory(p,reward);grow(p);unlockShowcases(p,before);
      p.active=CitadelModel.create(index,p,`citadel-${p.serial}`,(now()+p.serial*2654435761)>>>0);
      p.active.growthJourney={from:before};
      if(p.fieldRecords&&index>=4&&p.cleared.includes(index))p.active.replayEvent=CitadelConfig.replayEvent(index,p.active.seed);
      else if(p.fieldRecords){
        const aid=CitadelConfig.campaignAid(index,p.active.seed);
        if(aid)p.active.aid=aid;
      }
      if(p.cleared.includes(index)){const pattern=CitadelConfig.battlePattern(index,p.active.seed);if(pattern)p.active.pattern=pattern;}
      if(reward.armoryReward)p.active.armoryReward=reward.armoryReward;
      recordGrowth(p.active,before,p);
      return write(p);
    }
    function retry(state){
      if(!profile)load();state??=profile.active;
      if(!CitadelModel.valid(state)||state.phase!=='lost'||profile.active?.phase!=='lost'||profile.active.runId!==state.runId)throw new Error('只能重试当前失守关卡');
      const p=copy(profile),s=CitadelModel.restore(p.active);settle(p,s);p.serial++;
      p.active=CitadelModel.create(s.level,p,`citadel-${p.serial}`,s.seed);
      p.active.growthJourney={from:attributes(p)};
      // A retry retains the encounter and its recorded challenge limits. Earned
      // growth and spent ammunition come from the latest failed checkpoint.
      if(s.refit)p.active.refit={...copy(s.refit),selected:null};
      if(s.pattern)p.active.pattern=copy(s.pattern);
      if(s.replayEvent)p.active.replayEvent=s.replayEvent;
      if(s.aid&&!p.cleared.includes(s.level))p.active.aid=s.aid;
      if(s.finishedBattle)p.active.previousBattle=copy(s.finishedBattle);
      delete p.active.objective;if(s.objective)p.active.objective=copy(s.objective);
      return write(p);
    }
    function rematch(state){
      if(!profile)load();state??=profile.active;
      if(!CitadelModel.valid(state)||state.phase!=='won'||profile.active?.phase!=='won'||profile.active.runId!==state.runId)throw new Error('只能重守当前已结束关卡');
      const p=copy(profile),s=CitadelModel.restore(p.active);settle(p,s);p.serial++;
      p.active=CitadelModel.create(s.level,p,`citadel-${p.serial}`,s.seed);
      p.active.growthJourney={from:attributes(p)};
      if(s.pattern)p.active.pattern=copy(s.pattern);
      if(s.replayEvent)p.active.replayEvent=s.replayEvent;
      if(s.aid&&!p.cleared.includes(s.level))p.active.aid=s.aid;
      if(s.refit)p.active.refit={...copy(s.refit),selected:null};
      if(s.finishedBattle)p.active.previousBattle=copy(s.finishedBattle);
      delete p.active.objective;if(s.objective)p.active.objective=copy(s.objective);
      return write(p);
    }
    function swapReserve(state,choice){
      if(!profile)load();
      const p=copy(profile),s=p.active,h=s?.haul;
      if(choice!==undefined){
        const prize=s?.field?.gold?.prize;
        const options=[prize,h?.used&&!h.fromReserve?null:h?.drop,h?.used&&h.fromReserve?null:h?.reserve];
        if(!prize||s.runId!==state?.runId||s.phase!=='won'||state.phase!=='won'||!choice||!options.includes(choice))
          return {ok:false,profile:copy(profile)};
        p.arsenal.reserve=choice;
        return {ok:true,profile:write(p)};
      }
      if(!s||s.runId!==state?.runId||state.phase!==s.phase||!h?.reserve||!h.drop||h.used||h.reserve===h.drop)return {ok:false,profile:copy(profile)};
      if(s.phase==='won'){
        p.arsenal.reserve=p.arsenal.reserve===h.reserve?h.drop:h.reserve;
      }else if(!CitadelModel.swapCargo(s))return {ok:false,profile:copy(profile)};
      return {ok:true,profile:write(p)};
    }
    function refreshOffer(runId,completed){
      if(!profile)load();
      const p=copy(profile),s=p.active,r=s?.refit;
      if(!completed||!p.fieldRecords||s?.runId!==runId||!s||s.trial||s.phase!=='workshop'||s.wave!==1||
        r?.version!==4||r.refreshed||r.selected)return {ok:false,profile:copy(profile)};
      r.refreshed=true;
      r.offer=CitadelConfig.evolutionOffer(s.level,s.seed,true);
      return {ok:true,profile:write(p)};
    }
    function chooseBlueprint(state,id){
      if(!profile)load();
      const p=copy(profile);
      if(!state||state.runId!==p.active?.runId||!CitadelModel.chooseBlueprint(p.active,id))return {ok:false,profile:copy(profile)};
      return {ok:true,profile:write(p)};
    }
    function chooseRefit(state,id){
      if(!profile)load();
      const saved=profile.active;
      if(!state||state.runId!==saved?.runId||state.phase!=='workshop'||state.wave!==1||saved.phase!=='workshop'||saved.wave!==1)return {ok:false,profile:copy(profile)};
      const p=copy(profile);
      if(!CitadelModel.chooseRefit(p.active,id))return {ok:false,profile:copy(profile)};
      return {ok:true,profile:write(p)};
    }
    function resetTrial(){
      if(storageKey!==CitadelProgress.key+'-playtest')throw new Error('只能重开独立试玩档');
      if(!profile)load();const p=empty(),before=attributes(p);p.showcases={};p.serial=profile.serial+1;p.arsenal.rng=(now()>>>0)||0x4d595df4;grow(p);p.active=CitadelModel.create(0,p,`citadel-${p.serial}`,(now()+p.serial*2654435761)>>>0);p.active.growthJourney={from:before};recordGrowth(p.active,before,p);return write(p);
    }
    function edit(state,change) {
      if(!profile)load();if(!state||!['workshop','won','lost'].includes(state.phase))return {ok:false,profile:copy(profile)};
      const p=copy(profile);if(!change(p))return {ok:false,profile:copy(profile)};
      if(p.rockets)p.rockets=CitadelConfig.upgradeRocketStock(p.rockets);
      p.active=CitadelModel.restore(state);if(profile.active?.runId===state.runId){for(const k of ['finishedBattle','previousBattle','growthJourney'])if(profile.active[k])p.active[k]=copy(profile.active[k]);}if(profile.active?.runId===state.runId&&profile.active.refit)p.active.refit=copy(profile.active.refit);CitadelModel.equip(p.active,p);
      return {ok:true,profile:write(p)};
    }
    function equip(state,slot,id) {
      const catalogs={weapon:CitadelConfig.weapons,core:CitadelConfig.cores,item:CitadelConfig.items};
      return edit(state,p=>{if(!catalogs[slot]?.[id]||!p.unlocks.includes(id))return false;p[slot]=id;return true;});
    }
    function changeCharm(state,id,action){
      if(!profile)load();
      const s=profile.active;
      if(!profile.fieldRecords||!s||s.trial||s.runId!==state?.runId||s.phase!==state.phase||
        !(s.phase==='won'||s.phase==='lost'||s.phase==='workshop'&&!s.wave)||!Object.hasOwn(CitadelConfig.charms,id))
        return {ok:false,profile:copy(profile)};
      return edit(s,p=>{
        const v=p.arsenal.vault;if(!v)return false;
        const rank=v.levels[id]??0;
        if(action==='forge'){
          const cost=CitadelConfig.charmCost(id,rank);
          if(!cost||cost>v.shards)return false;
          v.shards-=cost;v.levels[id]=rank+1;
        }else if(action==='equip'&&rank&&!v.slots.includes(id)&&v.slots.length<2)v.slots.push(id);
        else if(action==='remove'&&v.slots.includes(id))v.slots=v.slots.filter(slot=>slot!==id);
        else return false;
        return true;
      });
    }
    function equipCrest(state,id){
      if(!profile)load();
      if(!profile.fieldRecords||!state||state.runId!==profile.active?.runId||state.phase!==profile.active.phase||
        !['workshop','won','lost'].includes(state.phase)||id!==null&&!profile.arsenal.trophies?.includes(id))return {ok:false,profile:copy(profile)};
      return edit(profile.active,p=>{
        if(id===null)delete p.arsenal.crest;
        else p.arsenal.crest=id;
        return true;
      });
    }
    function raiseStandard(state,id){
      if(!profile)load();
      if(!profile.fieldRecords||!state||state.runId!==profile.active?.runId||state.phase!==profile.active.phase||
        !['workshop','won','lost'].includes(state.phase)||id!==null&&!profile.arsenal.standards?.includes(id))return {ok:false,profile:copy(profile)};
      return edit(profile.active,p=>{
        if(id===null)delete p.arsenal.raised;
        else p.arsenal.raised=id;
        return true;
      });
    }
    function equipLoadout(state,id){
      const preset=CitadelConfig.loadouts[id];
      return edit(state,p=>{
        if(!preset||['weapon','core','item'].some(slot=>!p.unlocks.includes(preset[slot])))return false;
        for(const slot of ['weapon','core','item'])p[slot]=preset[slot];return true;
      });
    }
    function formation(state,id){
      return edit(state,p=>{if(!CitadelConfig.formations[id]||!CitadelConfig.artilleryCount(p))return false;p.battery=id;return true;});
    }
    function recover() {
      let p,raw;try{raw=storage.getItem(key+'-backup');p=JSON.parse(raw);}catch{throw new Error('没有完整的备份可恢复');}
      if(!valid(p))throw new Error('没有完整的备份可恢复');
      try {
        const original=storage.getItem(key),archive=key+'-before-recovery';
        if(original!=null&&storage.getItem(archive)==null){storage.setItem(archive,original);if(storage.getItem(archive)!==original)throw new Error('archive');}
        storage.setItem(key,raw);if(storage.getItem(key)!==raw)throw new Error('verification');
      }catch{throw new Error('备份恢复失败，原记录保留');}
      profile=normalize(p);return copy(profile);
    }
    return {load,save,trial,leaveTrial,launch,retry,rematch,resetTrial,equip,changeCharm,equipCrest,raiseStandard,equipLoadout,formation,swapReserve,chooseRefit,chooseBlueprint,refreshOffer,claimBonus,continueBattle,recover,value:()=>copy(profile??empty())};
  }
  return {key,create,valid,empty,gallery,ambitions,collection,flagChallenge,campaign,replayStatus,highlight,lootNotice,lesson,resultNext,resultEquipment,bonusOutlook,journey};
})();
