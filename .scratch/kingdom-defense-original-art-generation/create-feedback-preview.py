"""Create isolated feedback/depth experiment from the existing muzzle preview."""
from pathlib import Path
R=Path(__file__).resolve().parent
root=(R/'../..').resolve()
source=root/'.scratch/kingdom-defense-release-art-preview/game-archer-muzzle-study.js'
target=root/'.scratch/kingdom-defense-release-art-preview/game-archer-feedback-study.js'
text=source.read_text()
def replace_once(old,new):
 global text
 assert text.count(old)==1, (old[:80],text.count(old))
 text=text.replace(old,new)
replace_once("  const {tower,shot}=event;\n  if(shot.spearBonus)","""  const {tower,shot}=event;
  if(tower.type==='archer'&&!shot.spearBonus){
   const [x,y]=game.l.slots[tower.slot],angle=tower.angle,dx=Math.cos(angle),dy=Math.sin(angle);
   const direction=Math.abs(dx)>=Math.abs(dy)?(dx>=0?'east':'west'):(dy>=0?'south':'north');
   const bow={east:[119.96,30.7],west:[76.04,30.7],north:[98,19.72],south:[98,31.8]}[direction];
   const ground={east:179,west:179,north:179,south:174}[direction];
   const [w,h]=game.levelConfig.battleArt?HIGHLAND_TOWER_SIZE.archer:[88,88],scale=kingdomTowerScale();
   effects=effects.filter(effect=>effect.kind!=='archer-study-flash'||effect.sourceSlot!==tower.slot);
   effects.push({kind:'archer-study-flash',sourceSlot:tower.slot,x:x+(bow[0]-96)*w/192*scale,y:y+5+(bow[1]-ground)*h/192*scale,angle,life:.22,max:.22});
  }
  if(shot.spearBonus)""")
replace_once(" }else if(effect.kind==='breach'){", """ }else if(effect.kind==='archer-study-flash'){
  const radius=(3+3*progress)/camera.scale,ux=Math.cos(effect.angle),uy=Math.sin(effect.angle);
  ctx.fillStyle='#fff4c5';ctx.beginPath();ctx.arc(effect.x,effect.y,radius*.65,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#ffd77d';ctx.lineWidth=2/camera.scale;ctx.beginPath();
  ctx.moveTo(effect.x-ux*radius,effect.y-uy*radius);ctx.lineTo(effect.x+ux*radius*2,effect.y+uy*radius*2);ctx.stroke();
 }else if(effect.kind==='breach'){""")
# For this trial only, arrows fired toward south are drawn before foundations
# and tower art, then skipped in their usual over-tower draw pass.
replace_once(' game.l.slots.forEach(([x,y],slot)=>{', ''' const southArcherShot=shot=>{
  if(shot.type!=='archer'||!shot.visualOrigin||!Number.isInteger(shot.sourceSlot))return false;
  const slot=game.l.slots[shot.sourceSlot];if(!slot)return false;
  const dx=shot.visualOrigin.x-slot[0],dy=shot.visualOrigin.y-(slot[1]-7);
  return dy>0&&Math.abs(dy)>Math.abs(dx);
 };
 for(const shot of game.shots)if(southArcherShot(shot))drawKingdomShot(shot);
 game.l.slots.forEach(([x,y],slot)=>{''')
replace_once(' for(const shot of game.shots)drawKingdomShot(shot);',' for(const shot of game.shots)if(!southArcherShot(shot))drawKingdomShot(shot);')
target.write_text('// SCRATCH ONLY: feedback/depth visual comparison; no simulation rule changes.\n'+text)
print(target)
