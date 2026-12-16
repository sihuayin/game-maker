import assert from 'node:assert/strict';
const copy=x=>JSON.parse(JSON.stringify(x));
export function assertConvoyBudget(plan,base,index,wave){
 assert.equal(index,18);assert.equal(plan.convoyVersion,1);assert.equal(plan.queue.length,base.queue.length);
 const expected=copy(base.queue);for(const q of expected.filter(q=>q.kind&&q.horn))Object.assign(q,{hp:15000+wave*1000,horn:1700+wave*200,spawnIn:2.4,reinforcementLead:100,reinforcement:{type:'runner',hp:800+wave*100,armor:0,elite:true}});
 const strength=queue=>copy(queue.map(({at,lane,stage,flank,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 assert.deepEqual(strength(plan.queue),strength(expected),'only documented map19 recruitment threat changes; all ordinary/gold infantry and shield carts stay fixed');
 assert.deepEqual(copy(plan.command??null),copy(base.command??null));
}
