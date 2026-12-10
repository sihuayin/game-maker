// Run the release regression suite in a disposable copy, keeping historical
// evidence, development builds and player saves untouched.
import {cp,mkdir,mkdtemp,readdir,readFile,writeFile,rm,symlink} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(fileURLToPath(new URL('../',import.meta.url))),destination=process.argv[2];
if(!destination)throw new Error('请指定一个不存在的报告目录：node wechat/validate-citadel.mjs /tmp/citadel-release-checks');
const reportDir=path.resolve(destination);await mkdir(reportDir);
const temp=await mkdtemp(path.join(tmpdir(),'kingdom-citadel-release-')),copyRoot=path.join(temp,'kingdom-defense');
const tests=['auto-growth','battery','campaign-loop','curved-roads','landscape','spawn-points','long-march','difficulty','assault','fifteen-levels','growth','onboarding','visual','growth-feedback','rewarded','chapter-balance','shared-assets','vehicles','view','rhythm','wechat','experience','difficulty-campaign','growth-cadence','replay','phone-timing','release','tempo','progression','expedition'];
const baselines=['citadel-loadout-baseline-2026-12-10.json','citadel-rhythm-baseline-2026-12-10.json','citadel-tempo-baseline-2026-12-10.json','citadel-difficulty-baseline-2026-12-10.json'];
const checks=[],hash=createHash('sha256');
try{
  await cp(root,copyRoot,{recursive:true,filter:source=>{
    const rel=path.relative(root,source);if(!rel)return true;
    const parts=rel.split(path.sep);return parts.length===1&&/\.(js|html|json)$/.test(rel)||['assets','citadel','tests','wechat','config','siege'].includes(parts[0]);
  }});
  await symlink(path.resolve(root,'../homestead'),path.join(temp,'homestead'),'dir');
  await mkdir(path.join(copyRoot,'evidence'));
  for(const name of baselines)await cp(path.join(root,'evidence',name),path.join(copyRoot,'evidence',name));
  const sourceFiles=(await readdir(copyRoot,{recursive:true,withFileTypes:true})).filter(e=>e.isFile()).map(e=>path.relative(copyRoot,path.join(e.parentPath,e.name))).filter(p=>!p.startsWith('assets/')&&!p.startsWith('evidence/')).sort();
  for(const name of sourceFiles){hash.update(name+'\0');hash.update(await readFile(path.join(copyRoot,name)));}
  for(const test of tests){
    const file=`citadel-${test}.test.mjs`,start=Date.now();
    const result=await new Promise(resolve=>{
      const child=spawn(process.execPath,[path.join(copyRoot,'tests',file)],{cwd:copyRoot,env:{...process.env,KINGDOM_GAME_MODE:'citadel'}});let output='';
      child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>output+=b);
      child.on('error',e=>resolve({exitCode:-1,output:output+e.message}));child.on('close',exitCode=>resolve({exitCode,output}));
    });
    await writeFile(path.join(reportDir,file+'.log'),result.output);
    checks.push({test:file,status:result.exitCode===0?'passed':'failed',exitCode:result.exitCode,seconds:+((Date.now()-start)/1000).toFixed(2)});
    console.log(`${checks.at(-1).status}: ${file}`);if(result.exitCode!==0)console.log(result.output.slice(-4000));
  }
  for(const name of await readdir(path.join(copyRoot,'evidence')))if(!baselines.includes(name))await cp(path.join(copyRoot,'evidence',name),path.join(reportDir,name));
  const summary={date:new Date().toISOString(),method:'Disposable source copy; real battle model and generated bundle with simulated wx interfaces. No physical phone, human playability or real ad fill validation.',sourceHash:hash.digest('hex'),passed:checks.filter(c=>c.status==='passed').length,total:checks.length,checks};
  await writeFile(path.join(reportDir,'checks.json'),JSON.stringify(summary,null,2)+'\n');
  console.log(`结果 ${summary.passed}/${summary.total}；${reportDir}`);if(summary.passed!==summary.total)process.exitCode=1;
}finally{await rm(temp,{recursive:true,force:true});}
