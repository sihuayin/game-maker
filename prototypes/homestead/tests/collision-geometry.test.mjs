import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const context = vm.createContext({});
vm.runInContext(await readFile(new URL('../collision-geometry.js', import.meta.url), 'utf8'), context);
const { pathSegmentsFor, segmentHitsHome, sweptCircleTime } = context;

// A fast monster can cross the entire home in one step: the segment must hit.
const end = [300, 120], size = 60, radius = 28;
assert.equal(segmentHitsHome({x: 200, y: 120}, {x: 400, y: 120}, end, size, radius), true);
assert.equal(segmentHitsHome({x: 100, y: 120}, {x: 241, y: 120}, end, size, radius), false);
assert.equal(segmentHitsHome({x: 241, y: 120}, {x: 242, y: 120}, end, size, radius), true, 'contact begins before the monster overlaps the house');
assert.equal(segmentHitsHome({x: 200, y: 61}, {x: 400, y: 61}, end, size, radius), false, 'parallel path outside the expanded box misses');

// A frame that crosses a corner is evaluated along the path, not its diagonal.
const segments = pathSegmentsFor([[0, 0], [120, 0], [120, 120]], 110, 200);
assert.equal(segments.length, 2);
assert.equal(segments[0].from.x, 110);
assert.equal(segments[0].to.x, 120);
assert.equal(segments[1].to.y, 80);
assert.equal(segments.some(segment => segmentHitsHome(segment.from, segment.to, [120, 120], 60, 28)), true);

// 90-pixel tiles use the same logical path and collision envelope; world
// positions are 1.5 times the logical values used by the renderer.
const scale = 1.5;
assert.equal(segmentHitsHome({x: 200 * scale, y: 120 * scale}, {x: 400 * scale, y: 120 * scale}, end.map(x => x * scale), size * scale, radius * scale), true);
assert.equal(segmentHitsHome({x: 100 * scale, y: 120 * scale}, {x: 241 * scale, y: 120 * scale}, end.map(x => x * scale), size * scale, radius * scale), false);

const hit = sweptCircleTime({x: 0, y: 0}, {x: 100, y: 0}, {x: 75, y: 0}, {x: 25, y: 0}, 10);
assert.ok(hit > 0 && hit < 1, 'opposing high-speed movement collides between frames');
assert.equal(sweptCircleTime({x: 0, y: 0}, {x: 100, y: 0}, {x: 50, y: 25}, {x: 50, y: 25}, 10), Infinity);
assert.equal(sweptCircleTime({x: 0, y: 0}, {x: 0, y: 0}, {x: 0, y: 0}, {x: 0, y: 0}, 10), 0);
console.log('家园、路径转角、不同瓦片尺寸及高速弹体连续碰撞检查通过');
