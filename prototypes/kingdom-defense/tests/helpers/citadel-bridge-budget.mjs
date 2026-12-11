import assert from 'node:assert/strict';
const copy=x=>JSON.parse(JSON.stringify(x));
// The only early-chapter strength exceptions: two announced flank runners
// in map four, and the existing gold squad's 40% health step in map six.
export function assertBridgeBudget(plan,base,index,wave){
 assert.ok([3,4,5].includes(index));assert.equal(plan.bridgeVersion,1);assert.equal(plan.pacingVersion,1);assert.equal(plan.queue.length,base.queue.length);
 const expected=copy(base.queue);let guards=0;
 for(const q of expected){if(index===3&&wave>1&&q.stage==='surge'&&q.type==='runner'&&guards++<2){q.hp=wave===2?1200:2000;q.elite=true;}if(index===5&&q.elite)q.hp=Math.round(q.hp*1.4);}
 const strength=queue=>copy(queue.map(({at,lane,stage,flank,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 assert.deepEqual(strength(plan.queue),strength(expected),'full army strength changes only at the documented gold runners');
 assert.deepEqual(copy(plan.command??null),copy(base.command??null),'no extra orders');
}
