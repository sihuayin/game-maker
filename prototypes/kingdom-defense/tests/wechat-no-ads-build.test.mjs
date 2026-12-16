import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
const build=new URL('../wechat/build.mjs',import.meta.url);
const dir=await mkdtemp(path.join(tmpdir(),'kingdom-no-ads-'));
try{
execFileSync(process.execPath,[build.pathname],{env:{...process.env,KINGDOM_REWARDED_AD_UNIT_ID:'must-not-ship',KINGDOM_WECHAT_OUTPUT:dir},stdio:'pipe'});
const bundle=await readFile(path.join(dir,'game.js'),'utf8');
const match=bundle.match(/const platform=createKingdomWeChatPlatform\(wx,([^\n]*)\);/);
assert.ok(match);const config=JSON.parse(match[1]);
assert.equal(config.adsEnabled,false);assert.equal(config.wechatRewardedAdUnitId,undefined);
console.log('带广告位环境变量构建仍保持无广告');
}finally{await rm(dir,{recursive:true,force:true});}
