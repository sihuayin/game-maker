'use strict';

// The host provides the existing WeChat video player. No player means no offers.
const ArmyRewards=(()=>{
  function chest(s,profile){
    const campaign=ArmyCampaign;
    const id=s.treasure?s.event.gear:campaign.mission(s.level).id;
    if(!profile.gear.includes(id))return {id,label:campaign.gear[id][0]+(s.treasure?' + 工料 1':'')};
    return profile.scrap<campaign.scrapCost*8?{id,label:'工料 ×'+(s.treasure?2:1)}:null;
  }
  function offer(s,profile){
    if(s.challenge||s.scene!=='campaign')return;
    // The campaign's two- and four-wave variants also finish at phase 3.
    if(s.mode==='lost'&&s.checkpoint&&!s.continued&&s.wave===3)return 'continue';
    if(s.mode==='choose'&&!s.refreshed)return 'refresh';
    if(s.mode==='won'&&s.rewarded&&!s.extra&&(!profile||chest(s,profile)))return 'chest';
  }
  async function watch(s,profile,player,allowReward=()=>true){
    const kind=offer(s,profile);
    if(!kind||s.waiting||typeof player!=='function')return false;
    s.waiting=true;
    let result;
    try{result=await player();}catch{result='unavailable';}
    s.waiting=false;
    if(!allowReward())return false;
    if(result==='cancelled'){
      s.adMessage='';
      return false;
    }
    if(result!=='completed'||offer(s,profile)!==kind){
      s.adMessage=result==='skipped'?'视频未看完，奖励未领取':'视频暂不可用';return false;
    }
    s.adMessage='';
    if(kind==='continue')return Army.continueWave(s);
    if(kind==='refresh')s.refreshed=s.wave;
    if(kind==='chest'){
      const {id}=chest(s,profile);
      s.extra=ArmyCampaign.grant(profile,id);
      if(s.treasure){profile.scrap++;s.extra+=' ＋工料 1';}
      s.prizes.push(s.extra);
    }
    return true;
  }
  return {offer,chest,watch};
})();
