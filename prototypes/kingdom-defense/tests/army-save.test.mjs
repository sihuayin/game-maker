import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {A,Campaign} from './helpers/army-simulation.mjs';

const source=readFileSync(new URL('../army/save.js',import.meta.url),'utf8');
const Save=compileFunction(source+'\nreturn ArmySave;', ['ArmyCampaign'])(Campaign);
const key=Campaign.key,backup=key+'.backup',values=new Map();
let fail=false,readbackFails=false,readPending=false;
const storage={
  getItem(key){
    if(key===Campaign.key&&readPending){readPending=false;throw Error('readback failed');}
    return values.get(key)??null;
  },
  setItem(key,value){
    if(fail&&key===Campaign.key)throw Error('write failed');
    values.set(key,value);
    if(readbackFails&&key===Campaign.key)readPending=true;
  }
};
const file=Save.read(storage);
const s=A.start('campaign',264527,1,0,file.profile);
s.mode='play';
const checkpoint=Save.snapshot(s);
assert.ok(Save.write(storage,file,checkpoint,false));
const loaded=Save.read(storage);
assert.equal(loaded.sound,false);
const resumed=Save.resume(loaded.run,loaded.profile);
assert.equal(resumed.mode,'ready');
assert.equal(resumed.birth,s.birth);
assert.deepEqual(resumed.queue,checkpoint.state.queue);
assert.notEqual(resumed.units,s.units);
assert.equal(Save.resume({...checkpoint,version:2},file.profile),null);

file.profile.stars.push(3);
assert.ok(Save.write(storage,file,null,false));
assert.equal(Save.read(storage).run,null);
assert.equal(Save.write(storage,loaded,checkpoint,true),false,'a stale session cannot overwrite a win');
assert.equal(JSON.parse(values.get(backup)).run,undefined,'the backup cannot replay previously settled battles');
const cleared=values.get(key);
fail=true;
file.profile.scrap++;
assert.throws(()=>Save.write(storage,file,null,false),/write failed/);
assert.equal(values.get(key),cleared);
fail=false;
assert.ok(Save.write(storage,file,null,false));
readbackFails=true;
file.profile.scrap++;
assert.throws(()=>Save.write(storage,file,null,false),/readback failed/);
readbackFails=false;
assert.ok(Save.write(storage,file,null,false),'retry accepts an already committed settlement');
values.set(key,'broken');
const restored=Save.read(storage);
assert.equal(restored.recovered,true);
assert.equal(restored.problem,'damaged');
assert.deepEqual(restored.profile.stars,[3]);
assert.ok(Save.write(storage,restored,null,restored.sound));
assert.deepEqual(Save.read(storage).profile.stars,[3]);

values.delete(backup);values.set(key,'unreadable');
const broken=Save.read(storage);
assert.equal(broken.blocked,true);
assert.equal(broken.problem,'damaged');
assert.equal(Save.write(storage,broken,checkpoint,true),false);
assert.equal(values.get(key),'unreadable');
console.log('Army save passed: wave recovery, completed settlement, stale-session protection, backup and retry.');
