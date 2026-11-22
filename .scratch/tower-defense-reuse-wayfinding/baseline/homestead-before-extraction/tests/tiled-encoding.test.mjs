import { strict as assert } from 'node:assert';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { gzipSync, deflateSync } from 'node:zlib';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const ctx = vm.createContext({atob, Uint8Array, DataView, DecompressionStream, Blob,
  makeLevel:(name,route,builds,obstacles,waves,width,height,tile)=>({name,route,builds,obstacles,waves,width,height,tile})});
vm.runInContext(readFileSync(join(root,'tiled-slice.js'),'utf8'),ctx);
const original = JSON.parse(readFileSync(join(root,'maps/forest.json'),'utf8'));
original.layers.find(l=>l.name==='ground').data[0] = (17 + 0x80000000) >>> 0;
const encode = (layer, format) => {
  const bytes = Buffer.alloc(layer.data.length * 4);
  layer.data.forEach((gid, index) => bytes.writeUInt32LE(gid >>> 0, index * 4));
  const encoded = format === 'gzip' ? gzipSync(bytes) : format === 'zlib' ? deflateSync(bytes) : bytes;
  layer.data = encoded.toString('base64'); layer.encoding = 'base64';
  if (format) layer.compression = format;
};
const tmp = mkdtempSync(join(tmpdir(),'tiled-encoding-'));
try {
  for (const format of ['', 'gzip', 'zlib']) {
    const map = structuredClone(original);
    for (const layer of map.layers.filter(l=>l.type==='tilelayer')) encode(layer,format);
    const normalized = await ctx.decodeTiledLayers(map,'encoded.json',ctx.decompressTiledBrowser);
    for (const name of ['ground','road']) {
      const actual = normalized.layers.find(l=>l.name===name);
      assert.deepEqual(Array.from(actual.data), original.layers.find(l=>l.name===name).data);
    }
    assert.doesNotThrow(()=>ctx.importSliceMap(normalized,'encoded.json'));
    assert.equal(typeof map.layers[0].data,'string', 'input must remain unchanged');
    const file = join(tmp,`map-${format || 'plain'}.json`);
    writeFileSync(file, JSON.stringify(map));
    const cli = spawnSync('node',[join(root,'tools/check-map.mjs'),file],{encoding:'utf8'});
    assert.equal(cli.status,0,cli.stderr);
  }
  const invalid = structuredClone(original); const layer=invalid.layers[0];
  layer.encoding='base64'; layer.data='not valid!';
  await assert.rejects(()=>ctx.decodeTiledLayers(invalid,'bad.json',ctx.decompressTiledBrowser),/base64 数据无效/);
  layer.data='AAAA';
  await assert.rejects(()=>ctx.decodeTiledLayers(invalid,'bad.json',ctx.decompressTiledBrowser),/解码后应有/);
  layer.compression='zstd';
  await assert.rejects(()=>ctx.decodeTiledLayers(invalid,'bad.json',ctx.decompressTiledBrowser),/不支持压缩方式 zstd/);
  layer.compression='gzip'; layer.data=Buffer.from('bad').toString('base64');
  await assert.rejects(()=>ctx.decodeTiledLayers(invalid,'bad.json',ctx.decompressTiledBrowser),/解压失败/);
  layer.data=gzipSync(Buffer.alloc(original.width * original.height * 4 + 1)).toString('base64');
  await assert.rejects(()=>ctx.decodeTiledLayers(invalid,'bad.json',ctx.decompressTiledBrowser),/数据过大/);
  console.log('Base64、gzip、zlib、翻转标记、CLI 和异常数据检查通过');
} finally { rmSync(tmp,{recursive:true,force:true}); }
