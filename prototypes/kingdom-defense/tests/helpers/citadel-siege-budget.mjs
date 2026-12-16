import assert from 'node:assert/strict';
const copy=x=>JSON.parse(JSON.stringify(x));
export function assertSiegeBudget(plan,base,index,wave){
 assert.ok([13,14].includes(index));assert.equal(plan.siegeVersion,1);assert.equal(plan.pacingVersion,1);assert.equal(plan.queue.length,base.queue.length);
 const expected=copy(base.queue);if(index===13)for(const q of expected.filter(q=>q.kind&&q.fire)){q.hp=18000+(wave-1)*1500;q.fireIn=2.4;}
 const strength=queue=>copy(queue.map(({at,lane,stage,flank,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 assert.deepEqual(strength(plan.queue),strength(expected),'siege lesson only strengthens its chassis and gives a readable first-shot delay; finale strength stays fixed');
 assert.deepEqual(copy(plan.command??null),copy(base.command??null),'no extra orders');
}
