'use strict';

const CitadelProgress = (() => {
  const key='kingdom-defense-citadel-v1',copy=v=>JSON.parse(JSON.stringify(v));
  const empty=()=>({version:1,revision:0,serial:0,materials:40,attack:0,speed:0,heads:1,weapon:'base',core:'none',item:'none',
    unlocked:0,cleared:[],bestLives:{},unlocks:['base','none'],muted:false,active:null});
  function valid(p) {
    if(!p||p.version!==1||!CitadelModel.validLoadout(p)||!Number.isInteger(p.revision)||p.revision<0||!Number.isInteger(p.serial)||p.serial<0||!Number.isSafeInteger(p.materials)||p.materials<0)return false;
    if(!Number.isInteger(p.unlocked)||p.unlocked<0||p.unlocked>4||!Array.isArray(p.cleared)||p.cleared.some(n=>!Number.isInteger(n)||n<0||n>p.unlocked)||new Set(p.cleared).size!==p.cleared.length)return false;
    const allowed=['base','none','pierce','fan','return','split','frost','bomb'];
    if(!Array.isArray(p.unlocks)||p.unlocks.some(id=>!allowed.includes(id))||!p.unlocks.includes(p.weapon)||!p.unlocks.includes(p.core)||!p.unlocks.includes(p.item)||typeof p.muted!=='boolean')return false;
    if(!p.bestLives||typeof p.bestLives!=='object'||Array.isArray(p.bestLives)||Object.entries(p.bestLives).some(([n,hp])=>!p.cleared.includes(Number(n))||!Number.isInteger(hp)||hp<1||hp>30))return false;
    return !p.active || CitadelModel.valid(p.active)&&p.active.level<=p.unlocked;
  }
  function create(storage,now=()=>Date.now()) {
    let profile;
    function load() {
      let raw;try{raw=storage.getItem(key);}catch{throw new Error('无法读取城防进度，请重试');}
      if(raw==null||raw===''){profile=empty();return copy(profile);}
      let p;try{p=JSON.parse(raw);}catch{throw new Error('城防存档损坏，原记录已保留');}
      if(!valid(p))throw new Error('城防存档不完整，原记录已保留');
      p.heads??=1;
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
    function settle(p,s) {
      if(s.pending&&!s.settlements.includes(s.pending.id)) {
        p.materials+=s.pending.materials;s.lastReward=s.pending.materials;s.settlements.push(s.pending.id);
        for(const id of ['pierce','fan','frost'])if(!p.unlocks.includes(id))p.unlocks.push(id);
        if(p.weapon==='base'){p.weapon='pierce';p.item='frost';}
      }
      if(s.phase==='won') {
        if(!p.cleared.includes(s.level)) {
          p.cleared.push(s.level);p.cleared.sort((a,b)=>a-b);p.materials+=100;s.lastReward+=100;
          for(const id of ['return','split','bomb'])if(!p.unlocks.includes(id))p.unlocks.push(id);
        }
        p.unlocked=Math.max(p.unlocked,Math.min(4,s.level+1));
        p.bestLives[s.level]=Math.max(p.bestLives[s.level]??0,s.lives);
      }
    }
    function save(state,muted=profile?.muted??false) {
      if(!profile)load();const p=copy(profile);
      if(state) {if(!CitadelModel.valid(state)||state.level>p.unlocked)throw new Error('战斗记录无法保存');const s=CitadelModel.restore(state);settle(p,s);if(['workshop','won','lost'].includes(s.phase))CitadelModel.equip(s,p);p.active=s;}
      p.muted=muted;return write(p);
    }
    function launch(index) {
      if(!profile)load();if(!Number.isInteger(index)||index<0||index>profile.unlocked)throw new Error('关卡尚未解锁');
      const p=copy(profile);p.serial++;
      p.active=CitadelModel.create(index,p,`citadel-${p.serial}`,(now()+p.serial*2654435761)>>>0);
      return write(p);
    }
    function edit(state,change) {
      if(!profile)load();if(!state||!['workshop','won','lost'].includes(state.phase))return {ok:false,profile:copy(profile)};
      const p=copy(profile);if(!change(p))return {ok:false,profile:copy(profile)};
      p.active=CitadelModel.restore(state);CitadelModel.equip(p.active,p);
      return {ok:true,profile:write(p)};
    }
    function upgrade(state,kind) {
      if(kind==='heads')return edit(state,p=>{const count=p.heads,cost=CitadelConfig.headCost(count);if(count>=4||p.materials<cost)return false;p.materials-=cost;p.heads++;return true;});
      if(!['attack','speed'].includes(kind))return {ok:false,profile:copy(profile)};
      return edit(state,p=>{const rank=p[kind],cost=CitadelConfig.cost(rank);if(rank>=6||p.materials<cost)return false;p.materials-=cost;p[kind]++;return true;});
    }
    function equip(state,slot,id) {
      const catalogs={weapon:CitadelConfig.weapons,core:CitadelConfig.cores,item:CitadelConfig.items};
      return edit(state,p=>{if(!catalogs[slot]?.[id]||!p.unlocks.includes(id))return false;p[slot]=id;return true;});
    }
    function recover() {
      let p,raw;try{raw=storage.getItem(key+'-backup');p=JSON.parse(raw);}catch{throw new Error('没有完整的备份可恢复');}
      if(!valid(p))throw new Error('没有完整的备份可恢复');
      try {
        const original=storage.getItem(key),archive=key+'-before-recovery';
        if(original!=null&&storage.getItem(archive)==null){storage.setItem(archive,original);if(storage.getItem(archive)!==original)throw new Error('archive');}
        storage.setItem(key,raw);if(storage.getItem(key)!==raw)throw new Error('verification');
      }catch{throw new Error('备份恢复失败，原记录保留');}
      profile=p;return copy(p);
    }
    return {load,save,launch,upgrade,equip,recover,value:()=>copy(profile??empty())};
  }
  return {key,create,valid,empty};
})();
