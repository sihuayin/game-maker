'use strict';

// Optional local diagnostics. Reports never gate combat or touch the main save.
const CitadelPlaytest = (() => {
  const key='kingdom-defense-playtest-report-v1';
  const questions=[
    {id:'memory',title:'这次最有印象的是什么？',options:[['growth','弩头与进化'],['blast','成群消灭'],['dismantle','破盾与断援'],['unclear','还没留下印象']]},
    {id:'replay',title:'现在想换一套再守一次吗？',options:[['yes','想换一套试试'],['enough','暂时玩够了'],['unsure','还没想好']]},
    {id:'friction',title:'这次最想改善哪一点？',options:[['waiting','等待太多'],['readability','画面看不清'],['controls','操作不顺手'],['difficulty','难度不合适'],['none','暂未遇到问题']]},
  ];
  const validFeedback=r=>r?.source==='self-report'&&Number.isInteger(r.level)&&r.level>=1&&r.level<=CitadelConfig.levels.length&&typeof r.runId==='string'&&r.runId.length<=100&&Number.isFinite(r.at)&&r.at>=0&&r.answers&&Object.keys(r.answers).length===questions.length&&questions.every(q=>q.options.some(([id])=>id===r.answers[q.id]));
  const emptyFrameHealth=()=>({version:1,count:0,over50:0,over100:0,over250:0,maxMs:0,legacy:false});
  const validFrameHealth=h=>h?.version===1&&['count','over50','over100','over250'].every(k=>Number.isSafeInteger(h[k])&&h[k]>=0)&&h.over250<=h.over100&&h.over100<=h.over50&&h.over50<=h.count&&Number.isFinite(h.maxMs)&&h.maxMs>=0&&typeof h.legacy==='boolean';
  function create(storage,now=()=>Date.now(),fresh=false) {
    const funnelNames=['start','retry','replay-start','focus-change','preset-switch','bonus-offer','bonus-request','bonus-skipped','bonus-unavailable','bonus-completed','bonus-granted'];
    const started=now(),data={version:1,mode:'isolated-playtest',started,first:{},actions:0,backgrounds:0,combatSeconds:0,results:[],feedback:[],funnel:{},samples:{frame:[],update:[],draw:[]},frameHealth:emptyFrameHealth()},maxSamples=300;
    let hiddenAt=null,hiddenTime=0,problem='',elapsedBefore=0;
    if(!fresh)try{const previous=JSON.parse(storage.getItem(key));
      if(previous?.version===1&&previous.mode===data.mode&&previous.first&&Object.values(previous.first).every(v=>Number.isFinite(v)&&v>=0)&&Array.isArray(previous.results)&&previous.results.length<=20&&previous.results.every(r=>r&&Number.isInteger(r.level)&&Number.isInteger(r.lives))&&previous.samples&&Object.keys(data.samples).every(k=>Array.isArray(previous.samples[k])&&previous.samples[k].length<=maxSamples&&previous.samples[k].every(v=>Number.isFinite(v)&&v>=0))&&['actions','backgrounds','combatSeconds','elapsedSeconds','started'].every(k=>Number.isFinite(previous[k])&&previous[k]>=0)){
        for(const k of ['started','first','actions','backgrounds','combatSeconds','results','samples'])data[k]=previous[k];elapsedBefore=previous.elapsedSeconds;
        if(previous.funnel&&typeof previous.funnel==='object'&&!Array.isArray(previous.funnel)&&Object.entries(previous.funnel).every(([k,v])=>funnelNames.includes(k)&&Number.isSafeInteger(v)&&v>=0))data.funnel=previous.funnel;
        if(Array.isArray(previous.feedback)&&previous.feedback.length<=20&&previous.feedback.every(validFeedback))data.feedback=previous.feedback;
        // Older reports dropped foreground frames over 250ms. Keep their raw
        // history, but never invent missing stall counts during migration.
        data.frameHealth=validFrameHealth(previous.frameHealth)?previous.frameHealth:{...emptyFrameHealth(),legacy:true};
      }
    }catch{/* Diagnostics can be reset independently of game progress. */}
    const elapsed=()=>elapsedBefore+Math.max(0,(now()-started-hiddenTime-(hiddenAt===null?0:now()-hiddenAt))/1000);
    function event(name,extra={}){
      const seconds=elapsed();
      if(['ready','begin','upgrade','equip','firstShot','firstKill','firstPart','firstVehicle','firstDamage'].includes(name))data.first[name]??=+seconds.toFixed(2);
      if(name==='action')data.actions++;
      if(name==='hide'&&hiddenAt===null){hiddenAt=now();data.backgrounds++;}
      if(name==='show'&&hiddenAt!==null){hiddenTime+=now()-hiddenAt;hiddenAt=null;}
      if(name==='result'){data.results.push(extra);data.results=data.results.slice(-20);}
      if(['result','hide','upgrade'].includes(name))flush();
    }
    function sample(kind,ms){
      if(hiddenAt!==null||!Number.isFinite(ms)||ms<0)return;const a=data.samples[kind];if(!a)return;
      if(kind==='frame'){const h=data.frameHealth;h.count++;h.over50+=Number(ms>50);h.over100+=Number(ms>100);h.over250+=Number(ms>250);h.maxMs=Math.max(h.maxMs,+ms.toFixed(2));}
      a.push(+ms.toFixed(2));if(a.length>maxSamples)a.shift();
    }
    function report(){const percentile=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*p))]:null;
      return {...data,elapsedSeconds:+elapsed().toFixed(2),performance:Object.fromEntries(Object.entries(data.samples).map(([k,a])=>[k,{count:a.length,p50:percentile(a,.5),p95:percentile(a,.95),max:a.length?Math.max(...a):null}])),storageError:problem};}
    function flush(){try{problem='';storage.setItem(key,JSON.stringify(report()));}catch{problem='试玩记录未能写入，游戏进度继续单独保存';}}
    function count(name){if(!funnelNames.includes(name))return;data.funnel[name]=(data.funnel[name]??0)+1;flush();}
    function feedback(level,runId,answers){
      const entry={source:'self-report',level,runId,at:+elapsed().toFixed(2),answers:{...answers}};
      if(!validFeedback(entry))return false;
      data.feedback=[...data.feedback.filter(r=>r.runId!==runId),entry].slice(-20);flush();return !problem;
    }
    return {event,sample,report,flush,count,feedback,combat(dt){data.combatSeconds=+(data.combatSeconds+dt).toFixed(2);}};
  }
  return {create,key,questions};
})();
