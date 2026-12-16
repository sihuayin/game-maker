// Run the release regression suite in a disposable copy, keeping historical
// evidence, development builds and player saves untouched.
import {cp,mkdir,mkdtemp,readdir,readFile,writeFile,rm,symlink} from 'node:fs/promises';
import {spawn,execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(fileURLToPath(new URL('../',import.meta.url))),destination=process.argv[2];
if(!destination)throw new Error('请指定一个不存在的报告目录：node wechat/validate-citadel.mjs /tmp/citadel-release-checks');
const reportDir=path.resolve(destination);await mkdir(reportDir);
const temp=await mkdtemp(path.join(tmpdir(),'kingdom-citadel-release-')),copyRoot=path.join(temp,'kingdom-defense');
const allTests=['auto-growth','battery','campaign-loop','curved-roads','landscape','spawn-points','long-march','difficulty','assault','fifteen-levels','growth','onboarding','visual','growth-feedback','rewarded','chapter-balance','shared-assets','vehicles','view','rhythm','wechat','experience','difficulty-campaign','growth-cadence','replay','phone-timing','release','tempo','progression','expedition','cannon','cannon-campaign','battery-choice','formation-campaign','cannon-lesson','rockets','rocket-campaign','rocket-rhythm','scene-choice','battle-feedback','battle-trial','growth-payoff','growth-payoff-campaign','growth-trial','retry-pace','command','command-trial','refit','refit-trial','refit-campaign','command-payoff','value-campaign','expedition-pace','expedition-pace-campaign','expedition-pace-trial','expedition-tactics','expedition-tactics-campaign','battle-intel'];
allTests.push('opening-loop','opening-trial','bridge-loop','bridge-trial','loot-feedback','middle-loop','middle-trial','royal-loop','royal-trial','finale-loop','finale-trial','finale-wechat','expedition-finish','expedition-finish-trial','expedition-finish-wechat','replay-variety','replay-variety-trial','replay-variety-wechat','choice','flow','journey','playability','candidate');
allTests.push('field-growth','field-expedition','standards','treasure','pairings','crown','support','convoy','bosses','warriors','gallery','spoils','dragon','awakening','reign','fury','doctrine','vault','synergy');
const requested=process.argv[3]?.split(','),needs={'refit-campaign':['command'],'difficulty-campaign':['experience'],'growth-cadence':['experience'],progression:['experience'],'cannon-campaign':['cannon']};
if(requested?.some(test=>!allTests.includes(test)))throw new Error('未知检查名称');
const selected=new Set(requested??allTests);for(const test of selected)for(const dependency of needs[test]??[])selected.add(dependency);
const tests=allTests.filter(test=>selected.has(test));
const baselines=['citadel-loadout-baseline-2026-12-10.json','citadel-rhythm-baseline-2026-12-10.json','citadel-tempo-baseline-2026-12-10.json','citadel-difficulty-baseline-2026-12-10.json'];
const checks=[],hash=createHash('sha256');
try{
  // Frozen continuation fixtures read committed blobs from the real repository;
  // all current sources, generated builds and evidence remain in the copy.
  const gitDir=execFileSync('git',['rev-parse','--absolute-git-dir'],{cwd:root,encoding:'utf8'}).trim();
  await cp(root,copyRoot,{recursive:true,filter:source=>{
    const rel=path.relative(root,source);if(!rel)return true;
    const parts=rel.split(path.sep);return parts.length===1&&/\.(js|html|json)$/.test(rel)||['assets','citadel','tests','wechat','config','siege'].includes(parts[0]);
  }});
  await symlink(path.resolve(root,'../homestead'),path.join(temp,'homestead'),'dir');
  await mkdir(path.join(copyRoot,'evidence'));
  for(const name of baselines)await cp(path.join(root,'evidence',name),path.join(copyRoot,'evidence',name));
  const sourceFiles=(await readdir(copyRoot,{recursive:true,withFileTypes:true})).filter(e=>e.isFile()).map(e=>path.relative(copyRoot,path.join(e.parentPath,e.name))).filter(p=>!p.startsWith('assets/')&&!p.startsWith('evidence/')).sort();
  for(const name of sourceFiles){hash.update(name+'\0');hash.update(await readFile(path.join(copyRoot,name)));}
  const sourceHash=hash.digest('hex'),dependencies=needs;
  const summary=()=>({date:new Date().toISOString(),method:'Disposable source copy; real battle model and generated bundle with simulated wx interfaces. Three independent test processes; generated-report dependencies finish first. No physical phone, human playability or real ad fill validation.',sourceHash,passed:checks.filter(c=>c.status==='passed').length,total:tests.length,checks:[...checks].sort((a,b)=>tests.indexOf(a.test.slice(8,-9))-tests.indexOf(b.test.slice(8,-9)))});
  async function check(test){
    const file=`citadel-${test}.test.mjs`,start=Date.now();
    const result=await new Promise(resolve=>{
      const child=spawn(process.execPath,[path.join(copyRoot,'tests',file)],{cwd:copyRoot,env:{...process.env,KINGDOM_GAME_MODE:'citadel',GIT_DIR:gitDir,GIT_WORK_TREE:copyRoot}});let output='';
      child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>output+=b);
      child.on('error',e=>resolve({exitCode:-1,output:output+e.message}));child.on('close',exitCode=>resolve({exitCode,output}));
    });
    await writeFile(path.join(reportDir,file+'.log'),result.output);
    const entry={test:file,status:result.exitCode===0?'passed':'failed',exitCode:result.exitCode,seconds:+((Date.now()-start)/1000).toFixed(2)};
    console.log(`${entry.status}: ${file}`);if(result.exitCode!==0)console.log(result.output.slice(-4000));return {test,entry};
  }
  const pending=[...tests],running=new Map(),completed=new Set();
  while(pending.length||running.size){
    while(running.size<3){const i=pending.findIndex(test=>(dependencies[test]??[]).every(d=>completed.has(d)));if(i<0)break;const [test]=pending.splice(i,1);running.set(test,check(test));}
    const {test,entry}=await Promise.race(running.values());running.delete(test);completed.add(test);checks.push(entry);
    await writeFile(path.join(reportDir,'checks.json'),JSON.stringify({...summary(),exportComplete:false},null,2)+'\n');
  }
  for(const name of await readdir(path.join(copyRoot,'evidence')))if(!baselines.includes(name))await cp(path.join(copyRoot,'evidence',name),path.join(reportDir,name),{recursive:true});
  const final=summary();await writeFile(path.join(reportDir,'checks.json'),JSON.stringify({...final,exportComplete:true},null,2)+'\n');
  console.log(`结果 ${final.passed}/${final.total}；${reportDir}`);if(final.passed!==final.total)process.exitCode=1;
}finally{await rm(temp,{recursive:true,force:true});}
