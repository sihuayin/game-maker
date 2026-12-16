'use strict';

// The host provides the existing WeChat video player. No player means no offers.
const ArmyRewards=(()=>{
  function offer(s){
    if(s.challenge||s.scene!=='campaign')return;
    if(s.mode==='lost'&&s.checkpoint&&!s.continued)return 'continue';
    if(s.mode==='choose'&&!s.refreshed)return 'refresh';
    if(s.mode==='won'&&s.rewarded&&!s.extra)return 'chest';
  }
  async function watch(s,profile,player,allowReward=()=>true){
    const kind=offer(s);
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
    if(result!=='completed'||offer(s)!==kind){
      s.adMessage=result==='skipped'?'视频未看完，奖励未领取':'视频暂不可用';return false;
    }
    s.adMessage='';
    if(kind==='continue')return Army.continueWave(s);
    if(kind==='refresh')s.refreshed=s.wave;
    if(kind==='chest'){
      // The free chest has already been awarded. A single optional
      // extra roll may yield workshop scrap, never a challenge relic.
      const id=s.treasure?s.event.gear:ArmyCampaign.mission(s.level).id;
      s.extra=ArmyCampaign.grant(profile,id);
      if(s.treasure){profile.scrap++;s.extra+=' ＋工料 1';}
      s.prizes.push(s.extra);
    }
    return true;
  }
  return {offer,watch};
})();
