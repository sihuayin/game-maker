// Run with node army/pack.mjs from the prototype, or from the repository root.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const out=new URL('../../out/kingdom-army/',root);
mkdirSync(out,{recursive:true});
const src=read('army-trial.html');
const config=runInNewContext(read('citadel/config.js')+'\nCitadelConfig');
const manifest=src.slice(src.indexOf('  const files='),src.indexOf('  await Promise.all'));
const files=runInNewContext(manifest+'\nfiles',{C:config});
const images=Object.fromEntries(Object.values(files).map(path=>[
  path,'data:image/png;base64,'+readFileSync(new URL('assets/'+path,root)).toString('base64')
]));
if(!images['ground-valley.png']||!src.includes("im.src='assets/'+file;"))throw Error('Check the army image manifest');
const html=src.replace(/<script src="([^"?]+)(?:\?[^"]*)?"><\/script>/g,
  (_,path)=>'<script>\n'+read(path).replaceAll('</script>','<\\/script>')+'\n</script>')
  .replace(manifest,()=>manifest+'  const embedded='+JSON.stringify(images)+';\n')
  .replace("im.src='assets/'+file;",'im.src=embedded[file];');
writeFileSync(new URL('王国边境-军团攻城试玩.html',out),html);
console.log('Standalone army trial:',Object.keys(images).length,'images,',Buffer.byteLength(html),'bytes');
