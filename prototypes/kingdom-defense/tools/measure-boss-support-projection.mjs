// Conditional 2D coordinate intervals for existing approximate annotations.
// Pixel quantization is bounded; semantic identification error is unknown.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const read=async p=>readFile(new URL(p,root));
const projection=JSON.parse(await read('evidence/boss-contact-projection-2026-12-05.json'));
const annotations=JSON.parse(await read('evidence/boss-contact-manual-estimates-2026-12-03.json'));
const sha=b=>createHash('sha256').update(b).digest('hex');
if(projection.rows.length!==64)throw Error('Expected 32 frames in both directions');
const rows=[];
for(const r of projection.rows){
 const mark=annotations.contacts[r.frame];
 if(!mark||mark.x!==r.source[0]||mark.y!==r.source[1])throw Error(`Annotation mismatch: ${r.frame}`);
 const png=await read(`assets/animation/${r.frame}.png`);
 if(sha(png)!==r.sha256)throw Error(`Asset hash mismatch: ${r.frame}`);
 const k=r.spriteSizeWorld/192, sign=r.facing;
 const x=sign*(mark.x/192-.5)*r.spriteSizeWorld, y=3+(mark.y-176)*k;
 if(Math.abs(x-r.estimatedPointRelativeToEntity[0])>.00051||Math.abs(y-r.estimatedPointRelativeToEntity[1])>.00051)throw Error(`Projection mismatch: ${r.frame}`);
 // Hypothesis: selected integer is a rounded continuous point. It is not a
 // measured bound on how far the human estimate is from actual support.
 rows.push({frame:r.frame,facing:r.facing,part:r.part,source:r.source,sourceSha256:r.sha256,
  projectedWorld:[+x.toFixed(6),+y.toFixed(6)],roundingOnlyHalfWidthWorld:+(k/2).toFixed(6),
  semanticUncertainty:'unknown; not bounded by rounding interval'});
}
const game=await read('game.js'), marks=await read('evidence/boss-contact-manual-estimates-2026-12-03.json');
const result={scope:'conditional 2D projection of approximate source marks, not physical ground contact',
 reference:'entity position; positive y down; 192x192 source; 1280x720, camera scale 1, fit false',
 assumption:'±0.5 source pixel applies only if the selected integer is a rounded continuous coordinate; it does not quantify semantic marking error, perspective, occlusion, or image uncertainty',
 units:'game world units; horizontal reflected by facing', gameJsSha256:sha(game),annotationsSha256:sha(marks),rows};
await writeFile(new URL('evidence/boss-support-2d-intervals-2026-12-05.json',root),JSON.stringify(result,null,2)+'\n');
console.log(`Validated ${rows.length} mirrored projections, source hashes and conditional pixel-rounding intervals`);
