'use strict';

const ArmySave=(()=>{
  const key=ArmyCampaign.key,backup=key+'.backup',receiptKey=key+'.reward';
  function parse(raw){
    if(raw===null)return null;
    const value=JSON.parse(raw);
    if(!Array.isArray(value?.stars)||value.stars.length>ArmyCampaign.stages.length||
      value.stars.some(n=>!Number.isInteger(n)||n<1||n>3))throw Error('存档格式不完整');
    return value;
  }
  function read(storage){
    let raw=null,data=null,problem='',recovered=false,receipt=false;
    try{raw=storage.getItem(key);data=parse(raw);}
    catch{
      problem=raw===null?'unavailable':'damaged';
    }
    if(data){
      try{
        // Recover an earned reward only on the exact save it was granted to.
        const pending=JSON.parse(storage.getItem(receiptKey));
        if(pending?.base===raw&&typeof pending.value==='string'){
          data=parse(pending.value);
          receipt=true;
        }
      }catch{}
    }else{
      try{data=parse(storage.getItem(backup));}
      catch{problem||='damaged';}
      recovered=!!data;
    }
    return {profile:ArmyCampaign.read(JSON.stringify(data)),sound:data?.sound!==false,
      // Backup progress is safe to restore even if a former run already paid out.
      run:recovered?null:data?.run,stats:data?.stats&&typeof data.stats==='object'&&!Array.isArray(data.stats)?data.stats:{},
      raw:data?JSON.stringify(data):null,primary:raw,blocked:!!problem&&!data,
      recovered,receipt,problem};
  }
  function write(storage,file,run,sound,reward=false){
    const current=storage.getItem(key);
    if(file.pendingWrite&&current===file.pendingWrite){
      file.raw=file.primary=current;
      file.pendingWrite=null;
      file.recovered=false;
      if(file.receipt)clearReceipt(storage,file);
    }
    if(file.blocked){
      // Recover from an unavailable store. Keep a malformed or unreadable save
      // for recovery instead of replacing it with the temporary blank profile.
      if(current!==null&&current!==file.raw)return false;
      file.blocked=false;
    }else if(current!==file.primary){
      file.problem='changed';
      return false;
    }
    const next=JSON.stringify({...file.profile,run,sound,stats:file.stats});
    if(file.raw===next&&!file.recovered&&!file.receipt){file.problem='';return true;}
    if(reward&&current&&!file.recovered){
      try{
        // If the process exits after this write, the next launch can finish
        // saving without granting the video reward a second time.
        storage.setItem(receiptKey,JSON.stringify({base:current,value:next}));
        file.receipt=true;
      }catch{}
    }
    if(current&&!file.recovered){
      const previous=parse(current);
      delete previous.run;
      storage.setItem(backup,JSON.stringify(previous));
    }
    file.pendingWrite=next;
    storage.setItem(key,next);
    if(storage.getItem(key)!==next)throw Error('写入后校验失败');
    file.raw=file.primary=next;
    file.pendingWrite=null;
    file.recovered=false;
    file.problem='';
    if(file.receipt)clearReceipt(storage,file);
    return true;
  }
  function clearReceipt(storage,file){
    file.receipt=false;
    try{storage.setItem(receiptKey,'');}catch{}
  }
  function snapshot(s){
    if(s.scene!=='campaign'||s.challenge||!['play','choose','ready'].includes(s.mode))return null;
    return {version:1,state:JSON.parse(JSON.stringify(s))};
  }
  function resume(run,profile){
    const s=run?.state;
    if(run?.version!==1||s?.scene!=='campaign'||s.challenge||
      !['play','choose','ready'].includes(s.mode)||!Number.isInteger(s.level)||
      s.level<1||s.level>Math.min(ArmyCampaign.stages.length,profile.stars.length+1)||
      s.fort!==ArmyCampaign.tier(profile.stars.length)||
      ![s.units,s.heads,s.queue,s.bag,s.mods,s.shots,s.allies,s.reserve].every(Array.isArray))return null;
    return {...JSON.parse(JSON.stringify(s)),mode:s.mode==='play'?'ready':s.mode,restored:true};
  }
  return {read,write,snapshot,resume};
})();
