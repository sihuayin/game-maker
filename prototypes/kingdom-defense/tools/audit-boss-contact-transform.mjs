// Report where existing approximate annotations land under the production
// renderer. This does not establish that an annotated point touches the ground.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const src=await readFile(new URL('game.js',root),'utf8');
const annotations=JSON.parse(await readFile(new URL('evidence/boss-contact-manual-estimates-2026-12-03.json',root),'utf8'));
const section=(start,end)=>{const a=src.indexOf(start),b=src.indexOf(end,a);if(a<0||b<0)throw Error(`Missing production renderer section ${start}`);return src.slice(a,b);};
// Execute the actual drawing and sizing functions with a canvas transform spy.
let current,draw;
const ctx={save(){},restore(){},translate(x,y){current.tx=x;current.ty=y;},scale(x,y){current.sx=x;current.sy=y;},drawImage(image,x,y,w,h){draw={image,x,y,w,h,...current};}};
const world=vm.createContext({ctx,images:{},game:{levelConfig:{}},screen:{width:1280,height:720},camera:{scale:1,fit:false},kingdomLandscape:()=>true});
vm.runInContext(section('const UNIT_GROUND_PIXELS=','function kingdomKeepsImage'),world);
vm.runInContext(section('function sprite(name,','function drawKingdomBossCrest'),world);
vm.runInContext(section('function kingdomTowerScale()','function kingdomEnemyTargetLift'),world);
const ids=Object.keys(annotations.contacts).sort();
if(ids.length!==32||annotations.sourceSize.join(',')!=='192,192')throw Error('Unexpected annotation set');
const rows=[];
for(const id of ids){
 const mark=annotations.contacts[id],note=annotations.notes[id];
 const image=await readFile(new URL(`assets/animation/${id}.png`,root));
 const digest=createHash('sha256').update(image).digest('hex');
 if(digest!==note.sha256)throw Error(`Asset changed since annotation: ${id}`);
 if(mark.confidence!=='approximate'||!Number.isFinite(mark.x)||!Number.isFinite(mark.y)||mark.x<0||mark.x>=192||mark.y<0||mark.y>=192)throw Error(`Invalid annotation ${id}`);
 const size=vm.runInContext("kingdomEnemySize('brute',kingdomSoldierSize())*kingdomEnemyVisualScale({visualSprite:'boss'})",world);
 world.images={[`animation/${id}`]:{id}};
 for(const facing of [-1,1]){
  current={};draw=null;world.drawKingdomUnit(`animation/${id}`,100,200,facing,size);
  if(!draw||draw.w!==size||draw.h!==size)throw Error(`Unexpected production draw ${id}`);
  // Source coordinates are expressed in 192×192 pixels. Anchor includes the
  // renderer's 3 world-unit offset; x is mirrored about the entity position.
  const x=draw.tx+(draw.x+mark.x/192*draw.w)*draw.sx;
  const y=draw.ty+(draw.y+mark.y/192*draw.h)*draw.sy;
  const expectedX=100+facing*(mark.x/192-.5)*size;
  const expectedY=200+3+(mark.y-176)/192*size;
  if(Math.abs(x-expectedX)>1e-9||Math.abs(y-expectedY)>1e-9)throw Error(`Renderer transform mismatch ${id}`);
  rows.push({frame:id,sha256:digest,facing,part:mark.part,confidence:mark.confidence,source:[mark.x,mark.y],spriteSizeWorld:size,estimatedPointRelativeToEntity:[+(x-100).toFixed(3),+(y-200).toFixed(3)]});
 }
}
const result={status:'approximate annotations projected through production renderer; not physical contact or visual acceptance',conditions:'1280×720, camera.scale=1, camera.fit=false; world units; entity at (100,200)',formula:'x = facing × (sourceX/192 − 0.5) × size; y = 3 + (sourceY − 176)/192 × size',rows};
const target=new URL('evidence/boss-contact-projection-2026-12-05.json',root);
await writeFile(target,JSON.stringify(result,null,2)+'\n');
console.log(`Validated 32 asset hashes and production transforms in both directions; wrote ${target.pathname}`);
