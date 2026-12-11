import assert from 'node:assert/strict';
const copy=x=>JSON.parse(JSON.stringify(x));
export function assertRoyalBudget(plan,base,index,wave){
 assert.ok([10,11,12].includes(index));assert.equal(plan.royalVersion,1);assert.equal(plan.pacingVersion,1);if(index===10)assert.equal(plan.royalTempoVersion,1);assert.equal(plan.queue.length,base.queue.length);
 const expected=copy(base.queue);
 if(index===10&&wave===3)for(const q of expected.filter(q=>q.elite))q.hp=Math.round(q.hp*2.2);
 if(index===11&&wave===3){const q=expected.find(q=>q.kind);q.rush={windup:6,speed:110};q.impact=16;}
 if(index===12){
  for(const q of expected.filter(q=>!q.kind&&q.stage==='surge'&&q.type==='runner').slice(0,wave)){q.hp=1000+wave*250;q.elite=true;}
  let horn=0;for(const q of expected.filter(q=>q.kind&&q.horn)){q.hp=horn++?19000:32000;q.horn=2200+(wave-1)*250;q.spawnIn=1.6;q.reinforcementLead=100;q.reinforcement={...q.reinforcement,hp:1600+(wave-1)*250,elite:true};}
 }
 const strength=queue=>copy(queue.map(({at,lane,stage,flank,...q})=>q)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 assert.deepEqual(strength(plan.queue),strength(expected),'retained army with only authored gold/ram/horn exceptions');
 assert.deepEqual(copy(plan.command??null),wave===3?{version:1,seconds:4,charges:2}:null,'only the final wave reuses two bounded orders');
}
