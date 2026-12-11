import assert from 'node:assert/strict';
const copy=x=>JSON.parse(JSON.stringify(x));
export function assertMiddleBudget(plan,base,index,wave){
 assert.ok([7,8,9].includes(index));assert.equal(plan.middleVersion,1);assert.equal(plan.pacingVersion,1);assert.equal(plan.queue.length,base.queue.length);
 const expected=copy(base.queue);if(index===7)for(const q of expected.filter(q=>q.kind&&q.horn)){q.hp=10000;q.horn=1100+(wave-1)*150;q.burst=2;q.spawn=2.5;}
 const strength=queue=>copy(queue.map(({at,lane,stage,flank,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 assert.deepEqual(strength(plan.queue),strength(expected),'middle chapter retains the full army; only map-eight horns get authored durability and normal recruitment');
 assert.deepEqual(copy(plan.command??null),copy(base.command??null),'no extra commands or refit choices');
}
