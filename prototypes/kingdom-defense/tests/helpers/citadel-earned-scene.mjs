import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const read=file=>readFile(new URL('../../'+file,import.meta.url),'utf8');
const files=await Promise.all(['config','model','progress'].map(f=>read('citadel/'+f+'.js')));
export const api=vm.compileFunction(files.join('\n;\n')+'\nreturn {C:CitadelConfig,M:CitadelModel,P:CitadelProgress}')();
const {C,M,P}=api;
// Use the trial's real sequence of battles rather than granting flags in fixtures.
const trial=(await read('expedition-finish-trial.html')).split('<script>').at(-1).split('</script>')[0];
const run=vm.compileFunction(trial+'\nreturn trialProfile;',[
  'location','document','window','Image','innerWidth','innerHeight','CitadelApp','CitadelConfig','CitadelModel','CitadelProgress']);
export function scene(id){
  const el=()=>({style:{},replaceChildren(){},append(){}});
  return run(new URL('http://localhost/?field=1&scene='+id),{getElementById:el,createTextNode:el,createElement:el},{},class{},568,320,{start(){}},C,M,P);
}
