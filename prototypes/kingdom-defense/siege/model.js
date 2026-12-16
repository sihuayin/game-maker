// Shared production model extracted from the validated first-battle sample.
'use strict';
const KingdomSiegeModel = (() => {
    const mounts = { front: { x: 890, y: 250, name: '城门弩台' } };
    const parts = { pierce: { name: '长臂弩架', slot: 'barrel', description: '沿一条箭路连续命中，木盾、车架与后方部件都占一次命中。' }, fan: { name: '三联弩架', slot: 'barrel', description: '三弩分别瞄准不同目标。优先号角台时，展开火力覆盖多个号角台。' }, return: { name: '回旋符文', slot: 'core', description: '重箭到达尽头或用完穿透次数后折返，回程以75%伤害再次碰撞。' }, split: { name: '裂箭符文', slot: 'core', description: '击中后分出两枚追踪副箭，寻找附近其他部件或敌人；木盾会截停副箭。' } };
    const investments = { main: { name: '锻钢重箭', description: '100工料：所有主箭伤害提高25%。强化已有箭路，不改变副箭伤害。' }, helper: { name: '部署支援连弩', description: '100工料：连弩每0.65秒清理一小片步兵。主弩可以继续破阵，连弩不攻击攻城车。' } };
    const evolutions = {
        'pierce-return': { name: '双轨回旋重弩', description: '双轨齐射，主箭最多6穿，折返再次命中。', change: '单轨4穿 → 双轨6穿' },
        'pierce-split': { name: '双轨裂箭重弩', description: '双轨贯穿，每次命中都能向附近其他目标分裂。', change: '单轨首击分裂 → 双轨逐次分裂' },
        'fan-return': { name: '五联回旋弩阵', description: '五弩覆盖不同目标，各自折返；完整木盾仍会挡住箭路。', change: '三弩往返 → 五弩往返' },
        'fan-split': { name: '五联裂箭弩阵', description: '五弩覆盖目标，每次主箭命中分出最多三枚追踪副箭。', change: '三弩×两副箭 → 五弩×三副箭' }
    };
    const names = { base: '守城弩炮', 'pierce-none': '长臂重弩', 'fan-none': '三联守城弩', 'pierce-return': '回旋重弩', 'pierce-split': '裂箭重弩', 'fan-return': '三联回旋弩', 'fan-split': '三联裂箭弩' };
    const paths = { north: [[25, 155], [705, 155], [850, 250], [990, 250]], middle: [[25, 250], [705, 250], [850, 250], [990, 250]], south: [[25, 345], [705, 345], [850, 250], [990, 250]] };
    const lengths = Object.fromEntries(Object.entries(paths).map(([id, p]) => [id, p.slice(1).reduce((a, q, i) => (a.push(a.at(-1) + Math.hypot(q[0] - p[i][0], q[1] - p[i][1])), a), [0])]));
    const guard = { x: 946, y: 250, range: 170, power: 12, interval: 1.25, posts: [{ x: 946, y: 196 }, { x: 946, y: 304 }] };
    const bodies = { light: { hp: 30, speed: 59, radius: 12 }, heavy: { hp: 140, speed: 40, radius: 18 } };
    function campaignWave(s, index) { const e = s.encounters[index]; return { name: e.title, spawns: e.queue }; }
    function metrics() { return { kills: 0, leaks: 0, damage: 0, shots: 0, projectiles: 0, hits: 0, returnHits: 0, fragmentHits: 0, pierceExtraHits: 0, maxShotKills: 0, helperKills: 0, helperDamage: 0, castleHits: 0, partsBroken: 0, podsBroken: 0, machinesKilled: 0, summoned: 0, shieldDamage: 0, hullDamage: 0, podDamage: 0, multiPartShots: 0, backHullHits: 0, fragmentPartHits: 0, axisPowder: 0, wingPowder: 0, blastTargetDamage: 0, powderBroken: 0, blastDamage: 0, chainExplosions: 0, guardShots: 0, guardKills: 0, guardDamage: 0 }; }
    function create({ levelIndex = 0, seed = 1, runId = 'run' } = {}) {
        const level = KingdomSiegeCampaign.prepare(levelIndex, seed);
        return { version: 1, levelIndex, levelId: level.id, seed: seed >>> 0, runId, encounters: level.encounters, variant: level.variant,
            natural: true, presentationSeconds: 0, smallLoop: true, wallGuard: true, tactics: false, loot: [], pendingLoot: null, transitionTime: 0, transitionDuration: 0, installBefore: null, cascades: [], firstPlay: true, aimChangedAt: -99,
            barrel: null, core: null, evolved: false, investment: null, materials: 0, mount: 'front', phase: 'intro', wave: 0, lives: level.lives, maxLives: level.lives, clock: 0, waveClock: 0, priority: 'hull', cooldown: 0, helperCooldown: 0, aim: Math.PI, recoil: 0, installFlash: 0, barrelAngles: null, queue: [], enemies: [], boss: null, bullets: [], effects: [], nextEnemy: 1, nextBullet: 1, nextShot: 1, shotKills: {}, shotPartHits: {}, traces: [], facts: [], events: [], results: [], stats: metrics(), waveStats: metrics() };
    }
    function log(s, text, kind = 'info', data = {}) { s.events.push({ at: +s.clock.toFixed(3), wave: s.wave, kind, text, ...data }); if (s.events.length > 400)
        s.events.shift(); }
    function add(s, key, n = 1) { s.stats[key] += n; s.waveStats[key] += n; }
    function fact(s, text) { s.facts.push({ at: +s.clock.toFixed(3), text }); s.facts = s.facts.slice(-5); }
    function effect(s, type, x, y, data = {}) { s.effects.push({ type, x, y, ttl: .3, life: .3, ...data }); }
    function weaponName(s) { return s.evolved ? evolutions[`${s.barrel}-${s.core}`]?.name || names.base : names[`${s.barrel || 'base'}-${s.core || 'none'}`] || names.base; }
    function begin(s) { if (s.phase !== 'intro')
        return false; s.phase = 'ready'; log(s, '城墙弓手就位，自动射击近城敌兵；主弩拆车回收零件', 'begin'); return true; }
    function equip(s, id) { const before = { barrel: s.barrel, core: s.core, evolved: s.evolved, investment: s.investment }; const p = parts[id]; if (!p || s.phase !== `choose-${p.slot}` || s[p.slot])
        return false; s[p.slot] = id; s.installFlash = 1.2; log(s, `装上${p.name}`, 'equip', { id }); if (p.slot === 'core') {
        s.materials = 100;
        s.phase = 'choose-investment';
        if (s.firstPlay) {
            invest(s, 'helper');
            log(s, s.wallGuard ? '城墙弓手升级为支援连弩，箭雨清理步兵' : '连弩随符文自动部署，负责清理步兵', 'auto-helper');
        }
    }
    else
        s.phase = s.replay ? 'choose-core' : 'ready'; if (s.smallLoop)
        installLoot(s, id, before); return true; }
    function invest(s, id) { if (s.phase !== 'choose-investment' || !investments[id] || s.materials < 100 || s.investment)
        return false; s.materials -= 100; s.investment = id; s.phase = s.replay ? 'choose-evolution' : 'ready'; log(s, `花100工料：${investments[id].name}`, 'investment', { id }); return true; }
    function evolve(s) { const before = { barrel: s.barrel, core: s.core, evolved: s.evolved, investment: s.investment }; if (s.phase !== 'choose-evolution' || s.evolved || !evolutions[`${s.barrel}-${s.core}`])
        return false; s.evolved = true; s.phase = 'ready'; s.installFlash = 1.2; log(s, `组合进化：${weaponName(s)}`, 'evolve'); if (s.smallLoop)
        installLoot(s, 'evolution', before); return true; }
    function position(lane, d) { const p = paths[lane], ls = lengths[lane]; for (let i = 1; i < ls.length; i++)
        if (d <= ls[i]) {
            const t = Math.max(0, (d - ls[i - 1]) / (ls[i] - ls[i - 1]));
            return { x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, y: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t };
        } return { x: p.at(-1)[0], y: p.at(-1)[1] }; }
    function spawn(s, q) { const spec = bodies[q.type], e = { id: `e${s.nextEnemy++}`, type: q.type, lane: q.lane, d: q.d, hp: q.hp ?? spec.hp, maxHp: q.hp ?? spec.hp, speed: spec.speed, radius: spec.radius, dead: false, hitFlash: 0, ...position(q.lane, q.d) }; s.enemies.push(e); return e; }
    function makeMachine(s, index) {
        const spec = s.encounters[index].machine, id = `m${s.nextEnemy++}`;
        const m = { ...spec, id, hp: spec.hull, maxHp: spec.hull, dead: false, fireIn: spec.fireEvery, parts: [], spawned: 0 };
        m.parts.push({ id: id + '-hull', kind: 'hull', name: '车架', x: spec.x, y: spec.y, w: 100, h: 76, hp: spec.hull, maxHp: spec.hull, dead: false, hitFlash: 0 });
        if (spec.shield)
            m.parts.push({ id: id + '-shield', kind: 'shield', name: '正面木盾', x: spec.x + 82, y: spec.y + (spec.shieldY || 0), w: 18, h: spec.shieldHeight || 120, hp: spec.shield, maxHp: spec.shield, dead: false, hitFlash: 0 });
        const offsets = spec.podOffsets || (spec.pods === 1 ? [[-35, -96]] : spec.pods === 2 ? [[-35, -96], [-35, 96]] : [[-35, -96], [-80, 0], [-35, 96]]);
        offsets.forEach(([x, y], i) => m.parts.push({ id: id + '-pod' + i, kind: 'pod', name: `号角台${i + 1}`, x: spec.x + x, y: spec.y + y, w: 38, h: 38, hp: spec.podHp, maxHp: spec.podHp, dead: false, hitFlash: 0, spawnIn: spec.firstSpawn ?? 1.4 + i * .8, spawned: 0, lane: ['north', 'middle', 'south'][spec.pods === 2 ? i * 2 : i] }));
        return m;
    }
    function machineParts(s) { return s.boss && !s.boss.dead ? s.boss.parts.filter(p => !p.dead) : []; }
    function activePods(s) { return machineParts(s).filter(p => p.kind === 'pod'); }
    function currentTargets(s) { const p = machineParts(s), kind = { pods: 'pod', shield: 'shield', ammo: 'ammo', hull: 'hull' }[s.priority], preferred = s.tactics && s.wave === 4 && s.priority === 'pods' ? p.filter(x => x.kind === 'pod' || x.kind === 'ammo' && x.site === 'wing') : p.filter(x => x.kind === kind); return preferred.length ? preferred : p.filter(x => x.kind === 'hull'); }
    function prioritize(s, id) { if (!['hull', 'pods', 'shield', 'ammo'].includes(id) || !['ready', 'approach', 'wave'].includes(s.phase))
        return false; const kind = { hull: 'hull', pods: 'pod', shield: 'shield', ammo: 'ammo' }[id]; if (['approach', 'wave'].includes(s.phase) && (!s.boss || s.boss.dead || !machineParts(s).some(p => p.kind === kind || s.tactics && id === 'pods' && p.kind === 'ammo' && p.site === 'wing')))
        return false; if (s.priority === id)
        return true; s.priority = id; s.aimChangedAt = s.clock; log(s, `优先瞄准：${{ hull: '车架', pods: '号角台', shield: '木盾', ammo: '火药架' }[id]}`, 'priority', { id }); return true; }
    function start(s) { if (s.phase !== 'ready' || s.wave >= s.encounters.length)
        return false; const index = s.wave, w = campaignWave(s, index); s.wave = index + 1; s.phase = 'wave'; s.waveClock = 0; s.waveStats = metrics(); s.queue = w.spawns.map(q => ({ ...q })); s.enemies = []; s.bullets = []; s.effects = []; s.traces = []; s.facts = []; s.cooldown = 0; s.helperCooldown = 0; s.shotKills = {}; s.shotPartHits = {}; s.boss = makeMachine(s, index); s.cascades = []; s.firstDetonation = null; s.aimChangedAt = s.clock; log(s, `${w.name}：${s.boss.parts.filter(p => p.kind === 'pod').length}座号角台独立呼援`, 'wave-start', { barrel: s.barrel, core: s.core, evolved: s.evolved, investment: s.investment, priority: s.priority }); if (s.natural) {
        s.phase = 'approach';
        s.transitionTime = 0;
        s.transitionDuration = index === 0 ? 1.8 : 2.2;
        log(s, `${s.boss.name}正在接近`, 'approach', { machine: s.boss.name });
    } return true; }
    function allTargets(s) { return [...machineParts(s), ...s.enemies.filter(e => !e.dead)]; }
    function damage(s, target, power, b) {
        if (target.dead)
            return;
        const actual = Math.min(target.hp, power);
        target.hp -= actual;
        target.hitFlash = .13;
        add(s, 'damage', actual);
        add(s, 'hits');
        if (target.kind)
            add(s, target.kind === 'shield' ? 'shieldDamage' : target.kind === 'pod' ? 'podDamage' : target.kind === 'ammo' ? 'blastTargetDamage' : 'hullDamage', actual);
        if (b.kind === 'blast')
            add(s, 'blastDamage', actual);
        if (b.kind === 'guard')
            add(s, 'guardDamage', actual);
        if (b.kind === 'helper')
            add(s, 'helperDamage', actual);
        if (b.phase === 'return')
            add(s, 'returnHits');
        if (b.kind === 'fragment') {
            add(s, 'fragmentHits');
            if (target.kind)
                add(s, 'fragmentPartHits');
        }
        if (target.kind === 'hull' && b.dx > 0)
            add(s, 'backHullHits');
        if (b.kind === 'main' && b.hits.length > 1)
            add(s, 'pierceExtraHits');
        if (target.kind) {
            effect(s, 'structure-hit', target.x, target.y, { kind: b.kind, returning: b.phase === 'return', ttl: .35, life: .35 });
            const hit = s.shotPartHits[b.shot] ??= [];
            if (!hit.includes(target.id)) {
                hit.push(target.id);
                if (hit.length === 2)
                    add(s, 'multiPartShots');
            }
        }
        effect(s, 'hit', b.x ?? target.x, b.y ?? target.y, { color: b.phase === 'return' ? '#8ed9ee' : b.kind === 'fragment' ? '#f0a06b' : '#ffe7a3' });
        if (target.kind === 'hull')
            s.boss.hp = target.hp;
        if (target.hp > 1e-6)
            return;
        target.hp = 0;
        target.dead = true;
        if (target.kind === 'ammo') {
            add(s, target.site === 'axis' ? 'axisPowder' : 'wingPowder');
            add(s, 'partsBroken');
            add(s, 'powderBroken');
            target.destroyedAt = +s.clock.toFixed(3);
            if (!s.firstDetonation)
                s.firstDetonation = { site: target.site || 'wing', at: +s.clock.toFixed(3) };
            s.cascades.push({ at: s.clock + (b.kind === 'blast' ? .42 : .16), x: target.x, y: target.y, id: target.id, site: target.site, shot: b.shot, chain: b.kind === 'blast' });
            log(s, `${target.name}被击燃`, 'powder-ignited', { id: target.id, site: target.site, by: b.kind });
            effect(s, 'powder-fuse', target.x, target.y, { ttl: .22, life: .22 });
            return;
        }
        if (target.kind && target.kind !== 'hull') {
            add(s, 'partsBroken');
            if (target.kind === 'pod') {
                add(s, 'podsBroken');
                target.destroyedAt = +s.clock.toFixed(3);
                if (s.firstPlay && s.wave === 1)
                    log(s, '首次号角台停工，后续呼援停止', 'first-pod-stopped', { spawned: target.spawned });
                fact(s, `${target.name}停工：增援来源 ${activePods(s).length + 1} → ${activePods(s).length}`);
            }
            else {
                target.destroyedAt = +s.clock.toFixed(3);
                fact(s, '木盾击碎：正面箭路打开');
            }
            log(s, target.kind === 'pod' ? `${target.name}击毁：此号角台停止呼援` : '木盾击碎：正面箭路已打开', 'part-destroyed', { part: target.kind, id: target.id, position: { x: target.x, y: target.y }, summoned: s.stats.summoned });
            effect(s, 'part-break', target.x, target.y, { part: target.kind, name: target.name, ttl: 1.2, life: 1.2 });
            return;
        }
        if (target.kind === 'hull') {
            s.boss.dead = true;
            s.boss.hp = 0;
            s.boss.defeatedAt = s.clock;
            if (s.smallLoop) {
                const rewards = [{ name: '敌军机括箱', items: ['重型机括', '联动弩架'] }, { name: '盾后符文匣', items: ['回旋符文', '裂箭符文'] }, { name: '联动绞盘', items: ['进化弩台'] }];
                if (s.wave < 4) {
                    s.pendingLoot = { wave: s.wave, machineId: s.boss.id, machine: s.boss.name, ...rewards[s.wave - 1], selected: null, installed: false };
                    log(s, `缴获${s.pendingLoot.name}`, 'loot-earned', { machineId: s.boss.id, reward: s.pendingLoot.name });
                }
            }
            fact(s, '车架解体：所有号角停止呼援，清理剩余步兵');
            add(s, 'machinesKilled');
            log(s, `${s.boss.name}解体，全部号角台停止工作`, 'machine-defeated', { remainingPods: s.boss.parts.filter(p => p.kind === 'pod' && !p.dead).length });
            effect(s, 'machine-break', target.x, target.y, { ttl: 1.45, life: 1.45 });
        }
        else {
            add(s, 'kills');
            if (b.kind === 'guard')
                add(s, 'guardKills');
            if (b.kind === 'helper')
                add(s, 'helperKills');
            effect(s, 'death', target.x, target.y, { ttl: .45, life: .45 });
        }
        const count = s.shotKills[b.shot] = (s.shotKills[b.shot] ?? 0) + 1;
        s.stats.maxShotKills = Math.max(s.stats.maxShotKills, count);
        s.waveStats.maxShotKills = Math.max(s.waveStats.maxShotKills, count);
        if (count >= 3) {
            const f = s.effects.find(f => f.type === 'multi' && f.shot === b.shot);
            if (f) {
                f.count = count;
                f.ttl = .8;
            }
            else
                effect(s, 'multi', target.x, target.y, { count, shot: b.shot, ttl: .8, life: .8 });
        }
    }
    function bullet(s, { x, y, angle, power, capacity = 1, kind = 'main', shot, target = null, range = 650, exclude = [] }) { const b = { id: s.nextBullet++, x, y, px: x, py: y, ox: x, oy: y, dx: Math.cos(angle), dy: Math.sin(angle), speed: kind === 'main' ? 640 : 470, power, capacity, maxCapacity: capacity, hits: [...exclude], kind, shot, target, phase: 'out', range, distance: 0, path: [{ x, y }], partContacts: [], canReturn: kind === 'main' && s.core === 'return', canSplit: kind === 'main' && s.core === 'split', splitDone: false, dead: false }; s.bullets.push(b); add(s, 'projectiles'); return b; }
    function fire(s) {
        const m = mounts.front, machine = currentTargets(s), mobs = s.enemies.filter(e => !e.dead).sort((a, b) => b.d - a.d);
        const desired = machine.length ? machine : mobs;
        if (!desired.length)
            return false;
        const aim = desired[0], angle = Math.atan2(aim.y - m.y, aim.x - m.x), shot = s.nextShot++, count = s.barrel === 'fan' ? (s.evolved ? 5 : 3) : s.evolved ? 2 : 1, power = (s.barrel === 'pierce' ? 28 : s.barrel === 'fan' ? 18 : 20) * (s.investment === 'main' ? 1.25 : 1);
        s.aim = angle;
        s.recoil = .12;
        s.barrelAngles = [];
        add(s, 'shots');
        for (let i = 0; i < count; i++) {
            let t = aim;
            if (s.barrel === 'fan') {
                if (machine.length > 1)
                    t = machine[i % machine.length];
                else if (!machine.length)
                    t = mobs[i % mobs.length];
            }
            const a = Math.atan2(t.y - m.y, t.x - m.x), rail = s.evolved && s.barrel === 'pierce' ? (i ? 8 : -8) : 0;
            s.barrelAngles.push(a);
            bullet(s, { x: m.x + Math.cos(a) * 34 - Math.sin(a) * rail, y: m.y + Math.sin(a) * 34 + Math.cos(a) * rail, angle: a, power, capacity: s.barrel === 'pierce' ? (s.evolved ? 6 : 4) : 1, shot });
        }
        return true;
    }
    function fireHelper(s) { const m = s.wallGuard ? { x: 946, y: 155 } : { x: 800, y: 105 }, t = s.enemies.filter(e => !e.dead).sort((a, b) => b.d - a.d)[0]; if (!t)
        return false; const shot = s.nextShot++; effect(s, 'helper-shot', m.x, m.y, { tx: t.x, ty: t.y, ttl: .16, life: .16 }); effect(s, 'helper-impact', t.x, t.y, { ttl: .35, life: .35 }); for (const e of s.enemies)
        if (!e.dead && Math.hypot(e.x - t.x, e.y - t.y) <= 68)
            damage(s, e, 22, { kind: 'helper', phase: 'out', hits: [], shot, dx: 0 }); return true; }
    function guardEnemies(s) { return s.enemies.filter(e => !e.dead && Math.hypot(e.x - guard.x, e.y - guard.y) <= guard.range).sort((a, b) => b.d - a.d); }
    function fireGuard(s) { const mobs = guardEnemies(s); if (!mobs.length)
        return false; const shot = s.nextShot++; for (let i = 0; i < guard.posts.length; i++) {
        const m = guard.posts[i], t = mobs[i % mobs.length];
        bullet(s, { x: m.x - 12, y: m.y, angle: Math.atan2(t.y - m.y, t.x - m.x), power: guard.power, kind: 'guard', shot, target: t.id, range: 300 });
        add(s, 'guardShots');
    } return true; }
    function segmentHit(ax, ay, bx, by, t, r = 3) {
        if (t.kind) {
            const dx = bx - ax, dy = by - ay;
            let lo = 0, hi = 1;
            for (const [origin, delta, min, max] of [[ax, dx, t.x - t.w / 2 - r, t.x + t.w / 2 + r], [ay, dy, t.y - t.h / 2 - r, t.y + t.h / 2 + r]]) {
                if (Math.abs(delta) < 1e-9) {
                    if (origin < min || origin > max)
                        return null;
                    continue;
                }
                let a = (min - origin) / delta, b = (max - origin) / delta;
                if (a > b)
                    [a, b] = [b, a];
                lo = Math.max(lo, a);
                hi = Math.min(hi, b);
                if (lo > hi)
                    return null;
            }
            return lo;
        }
        const dx = bx - ax, dy = by - ay, fx = ax - t.x, fy = ay - t.y, R = t.radius + r, a = dx * dx + dy * dy, c = fx * fx + fy * fy - R * R;
        if (c <= 0)
            return 0;
        if (a < 1e-12)
            return null;
        const b = 2 * (fx * dx + fy * dy), d = b * b - 4 * a * c;
        if (d < 0)
            return null;
        const hit = (-b - Math.sqrt(d)) / (2 * a);
        return hit >= 0 && hit <= 1 ? hit : null;
    }
    function split(s, b, hit, x, y) { if (!b.canSplit || b.splitDone && !(s.evolved && s.barrel === 'pierce'))
        return; b.splitDone = true; const choices = allTargets(s).filter(t => t.id !== hit.id && Math.hypot(t.x - x, t.y - y) < 215).sort((a, c) => Math.hypot(a.x - x, a.y - y) - Math.hypot(c.x - x, c.y - y) || String(a.id).localeCompare(String(c.id))).slice(0, s.evolved && s.barrel === 'fan' ? 3 : 2); for (const t of choices) {
        const angle = Math.atan2(t.y - y, t.x - x);
        bullet(s, { x, y, angle, power: 13, kind: 'fragment', shot: b.shot, target: t.id, range: 340, exclude: hit.kind === 'shield' ? [] : [hit.id] });
    } if (choices.length)
        effect(s, 'split', x, y, { ttl: .35, life: .35 }); }
    function advanceBullets(s, dt) {
        for (const b of [...s.bullets]) {
            if (b.dead)
                continue;
            b.px = b.x;
            b.py = b.y;
            if (b.kind === 'fragment' || b.kind === 'guard') {
                const t = allTargets(s).find(t => t.id === b.target);
                if (t) {
                    const a = Math.atan2(t.y - b.y, t.x - b.x);
                    b.dx = Math.cos(a);
                    b.dy = Math.sin(a);
                }
            }
            if (b.phase === 'return') {
                const dx = b.ox - b.x, dy = b.oy - b.y, len = Math.hypot(dx, dy);
                if (len < b.speed * dt + 5) {
                    b.dead = true;
                    continue;
                }
                b.dx = dx / len;
                b.dy = dy / len;
            }
            const nx = b.x + b.dx * b.speed * dt, ny = b.y + b.dy * b.speed * dt;
            const hits = allTargets(s).filter(t => (b.kind !== 'guard' || !t.kind) && !b.hits.includes(t.id)).map(t => ({ target: t, t: segmentHit(b.x, b.y, nx, ny, t, b.kind === 'fragment' ? 2 : 3) })).filter(x => x.t !== null).sort((a, c) => a.t - c.t || String(a.target.id).localeCompare(String(c.target.id)));
            let stopped = false;
            for (const h of hits) {
                const t = h.target;
                if (t.dead || !b.capacity || t.kind && s.boss.dead)
                    continue;
                const x = b.x + (nx - b.x) * h.t, y = b.y + (ny - b.y) * h.t;
                if (t.kind && b.kind === 'main') {
                    b.partContacts.push({ id: t.id, x, y, kind: t.kind });
                    const contacts = b.partContacts.filter((p, i, a) => a.findIndex(q => q.id === p.id) === i);
                    if (s.barrel === 'pierce' && contacts.length >= 2) {
                        const notice = s.effects.find(f => f.type === 'through-parts' && f.shot === b.shot && f.returning === (b.phase === 'return'));
                        if (notice) {
                            if (contacts.length > notice.contacts.length)
                                notice.contacts = contacts.map(p => ({ ...p }));
                        }
                        else
                            effect(s, 'through-parts', x, y, { shot: b.shot, contacts: contacts.map(p => ({ ...p })), returning: b.phase === 'return', ttl: .65, life: .65 });
                    }
                }
                b.hits.push(t.id);
                b.capacity--;
                damage(s, t, b.power, { ...b, x, y });
                split(s, b, t, x - b.dx * 2, y - b.dy * 2);
                if (!b.capacity) {
                    b.x = x;
                    b.y = y;
                    stopped = true;
                    break;
                }
            }
            if (!stopped) {
                b.x = nx;
                b.y = ny;
            }
            b.distance += b.speed * dt;
            b.path.push({ x: b.x, y: b.y });
            if (b.path.length > 80)
                b.path.shift();
            if ((b.distance >= b.range || !b.capacity) && b.phase === 'out') {
                if (b.canReturn) {
                    b.phase = 'return';
                    b.power *= .75;
                    b.hits = [];
                    b.partContacts = [];
                    b.capacity = b.maxCapacity;
                    b.distance = 0;
                    effect(s, 'turn', b.x, b.y, { ttl: .3, life: .3 });
                }
                else
                    b.dead = true;
            }
            else if (b.phase === 'return' && (!b.capacity || b.distance > 1400))
                b.dead = true;
        }
        for (const b of s.bullets)
            if (b.dead && b.path.length > 1)
                s.traces.push({ kind: b.kind, phase: b.phase, path: b.path, ttl: .55, life: .55 });
        s.traces = s.traces.slice(-90);
        s.bullets = s.bullets.filter(b => !b.dead);
    }
    function finishWave(s) { s.results.push({ wave: s.wave, name: weaponName(s), barrel: s.barrel, core: s.core, evolved: s.evolved, investment: s.investment, priority: s.priority, lives: s.lives, seconds: +s.waveClock.toFixed(3), stats: clone(s.waveStats), machine: machineSnapshot(s) }); log(s, `本波结束：漏怪${s.waveStats.leaks}、受投石${s.waveStats.castleHits}`, 'wave-end'); s.bullets = []; if (s.smallLoop && s.wave < 4) {
        s.phase = 'recover';
        s.transitionTime = 0;
        s.transitionDuration = 1.2;
        log(s, '工匠推车，将战利品拖回城墙', 'loot-recovery', { reward: s.pendingLoot.name });
        return;
    } s.phase = 'won'; }
    function machineSnapshot(s) { return s.boss ? { name: s.boss.name, hp: s.boss.hp, dead: s.boss.dead, parts: s.boss.parts.map(p => ({ id: p.id, kind: p.kind, hp: p.hp, dead: p.dead, spawned: p.spawned ?? 0, spawnIn: p.kind === 'pod' ? +p.spawnIn.toFixed(3) : null, destroyedAt: p.destroyedAt ?? null })) } : null; }
    function advance(s, dt) {
        if (s.natural && s.phase === 'approach') {
            const elapsed = Math.min(dt, s.transitionDuration - s.transitionTime);
            s.transitionTime += elapsed;
            s.presentationSeconds += elapsed;
            if (s.transitionTime >= s.transitionDuration) {
                s.phase = 'wave';
                s.aimChangedAt = s.clock;
                log(s, '敌军进入射界', 'engaged');
            }
            return;
        }
        if (s.natural && ['recover', 'installing'].includes(s.phase))
            s.presentationSeconds += Math.min(dt, s.transitionDuration - s.transitionTime);
        if (s.smallLoop && ['recover', 'installing'].includes(s.phase)) {
            s.transitionTime = Math.min(s.transitionDuration, s.transitionTime + dt);
            if (s.transitionTime >= s.transitionDuration) {
                if (s.phase === 'recover') {
                    s.phase = ['choose-barrel', 'choose-core', 'choose-evolution'][s.wave - 1];
                    log(s, `${s.pendingLoot.name}已送达`, 'loot-arrived');
                    if (s.natural && s.wave === 3)
                        evolve(s);
                }
                else {
                    if (s.pendingLoot) {
                        s.pendingLoot.installed = true;
                        s.loot.push(clone(s.pendingLoot));
                        log(s, `${s.pendingLoot.selected}装配完成`, 'loot-installed', { id: s.pendingLoot.selectionId });
                        s.pendingLoot = null;
                    }
                    s.phase = 'ready';
                    start(s);
                }
            }
            return;
        }
        if (s.phase !== 'wave')
            return;
        s.clock += dt;
        s.waveClock += dt;
        s.recoil = Math.max(0, s.recoil - dt);
        s.installFlash = Math.max(0, s.installFlash - dt);
        s.effects = s.effects.filter(f => (f.ttl -= dt) > 0);
        s.traces = s.traces.filter(f => (f.ttl -= dt) > 0);
        while (s.queue[0] && s.queue[0].at <= s.waveClock)
            spawn(s, s.queue.shift());
        if (s.boss && !s.boss.dead) {
            const m = s.boss;
            for (const p of m.parts)
                p.hitFlash = Math.max(0, p.hitFlash - dt);
            if (m.fireEvery) {
                m.fireIn -= dt;
                if (m.fireIn <= 0) {
                    m.fireIn = m.fireEvery;
                    add(s, 'castleHits');
                    s.lives--;
                    effect(s, 'bombard', m.x, m.y, { ttl: .45, life: .45 });
                    effect(s, 'leak', 990, 250, { ttl: .45, life: .45 });
                    log(s, '攻城车投石城堡：受损1点', 'castle-hit');
                }
            }
            for (const p of activePods(s)) {
                p.spawnIn -= dt;
                if (p.spawnIn <= 0) {
                    p.spawnIn = m.spawnEvery;
                    for (let i = 0; i < m.spawnCount; i++) {
                        const e = spawn(s, { type: 'light', lane: p.lane, d: 720 - i * 18, hp: m.spawnHp ?? 30 });
                        effect(s, 'summon', p.x, p.y, { tx: e.x, ty: e.y, ttl: .65, life: .65 });
                        p.spawned++;
                        m.spawned++;
                        add(s, 'summoned');
                    }
                    log(s, `${p.name}吹响号角，援兵到场`, 'summon', { id: p.id, spawned: p.spawned });
                }
            }
        }
        for (const e of s.enemies) {
            if (e.dead)
                continue;
            e.hitFlash = Math.max(0, e.hitFlash - dt);
            e.d += e.speed * dt;
            Object.assign(e, position(e.lane, e.d));
            if (e.d >= lengths[e.lane].at(-1)) {
                e.dead = true;
                add(s, 'leaks');
                s.lives--;
                effect(s, 'leak', e.x, e.y, { ttl: .4, life: .4 });
            }
        }
        if (s.lives <= 0) {
            s.lives = 0;
            s.phase = 'lost';
            log(s, '城堡失守', 'lost');
            return;
        }
        s.cooldown -= dt;
        if (s.cooldown <= 0 && fire(s))
            s.cooldown = s.barrel === 'pierce' ? .9 : s.barrel === 'fan' ? .76 : .62;
        if (s.investment === 'helper') {
            s.helperCooldown -= dt;
            if (s.helperCooldown <= 0 && fireHelper(s))
                s.helperCooldown = .65;
        }
        else if (s.wallGuard) {
            s.helperCooldown -= dt;
            if (s.helperCooldown <= 0 && fireGuard(s))
                s.helperCooldown = guard.interval;
        }
        advanceBullets(s, dt);
        advanceCascades(s);
        s.enemies = s.enemies.filter(e => !e.dead);
        if ((!s.boss || s.boss.dead) && !s.enemies.length && !s.queue.length && (!s.smallLoop || s.clock - s.boss.defeatedAt >= 1.45 && !s.cascades.length))
            finishWave(s);
    }
    function installLoot(s, id, before) { s.installBefore = before; s.phase = 'installing'; s.transitionTime = 0; s.transitionDuration = s.natural && id === 'evolution' ? 2.4 : 1.6; s.installFlash = 1.2; if (s.pendingLoot) {
        s.pendingLoot.selectionId = id;
        s.pendingLoot.selected = id === 'evolution' ? weaponName(s) : parts[id].name;
        log(s, `用${s.pendingLoot.name}改装：${s.pendingLoot.selected}`, 'loot-selected', { id, sourceMachineId: s.pendingLoot.machineId });
    } }
    function advanceCascades(s) { const due = s.cascades.filter(f => f.at <= s.clock); s.cascades = s.cascades.filter(f => f.at > s.clock); for (const f of due) {
        add(s, 'chainExplosions');
        effect(s, 'powder-blast', f.x, f.y, { ttl: 1.1, life: 1.1, chain: f.chain, radius: 195 });
        const targets = allTargets(s).filter(t => Math.hypot(t.x - f.x, t.y - f.y) <= 195);
        for (const t of targets)
            damage(s, t, 360, { kind: 'blast', phase: 'out', hits: [], shot: f.shot, dx: 0, x: f.x, y: f.y });
        log(s, f.chain ? '火药殉爆，周围结构继续崩解' : '火药炸开，伤及邻近结构', 'powder-explosion', { id: f.id, chain: f.chain, radius: 195, damage: 360, targets: targets.map(t => t.id) });
        fact(s, f.chain ? '邻近火药殉爆！' : '火药架引爆，邻近结构受损');
    } }
    function clone(value) { return JSON.parse(JSON.stringify(value)); }
    function snapshot(state) { return clone(state); }
    function validSnapshot(value) {
        const phases = ['intro', 'ready', 'approach', 'wave', 'recover', 'installing', 'choose-barrel', 'choose-core', 'won', 'lost'];
        if (!value || value.version !== 1 || !Number.isInteger(value.levelIndex) || value.levelIndex < 0 || value.levelIndex >= KingdomSiegeCampaign.levels.length || !phases.includes(value.phase))
            return false;
        const expected = KingdomSiegeCampaign.prepare(value.levelIndex, value.seed);
        if (value.levelId !== expected.id || JSON.stringify(value.encounters) !== JSON.stringify(expected.encounters) || !Number.isInteger(value.wave) || value.wave < 0 || value.wave > 4 || !Number.isInteger(value.lives) || value.lives < 0 || value.lives > expected.lives || value.maxLives !== expected.lives)
            return false;
        if (!value.stats || !value.waveStats || typeof value.runId !== 'string' || value.runId.length > 120 || !Number.isInteger(value.seed) || value.seed < 0 || value.seed > 4294967295 || !Number.isFinite(value.clock) || value.clock < 0 || !Number.isFinite(value.presentationSeconds) || value.presentationSeconds < 0)
            return false;
        for (const key of ['queue', 'enemies', 'bullets', 'effects', 'traces', 'events', 'results', 'loot', 'cascades'])
            if (!Array.isArray(value[key]) || value[key].length > 2000)
                return false;
        const finite = (n, min = -100000, max = 10000000) => Number.isFinite(n) && n >= min && n <= max;
        const point = p => p && finite(p.x) && finite(p.y);
        for (const key of ['waveClock', 'cooldown', 'helperCooldown', 'aim', 'recoil', 'installFlash', 'transitionTime', 'transitionDuration', 'aimChangedAt'])
            if (!finite(value[key]))
                return false;
        for (const key of ['nextEnemy', 'nextBullet', 'nextShot'])
            if (!Number.isSafeInteger(value[key]) || value[key] < 1)
                return false;
        for (const name of Object.keys(metrics()))
            if (!finite(value.stats[name], 0) || !finite(value.waveStats[name], 0))
                return false;
        if (!['hull', 'pods'].includes(value.priority) || value.investment !== null && value.investment !== 'helper' || typeof value.evolved !== 'boolean' || !value.shotKills || !value.shotPartHits)
            return false;
        if (!Array.isArray(value.facts) || value.facts.some(f => !f || !finite(f.at, 0) || typeof f.text !== 'string'))
            return false;
        if (value.queue.some(q => !q || !bodies[q.type] || !paths[q.lane] || !finite(q.at, 0) || !finite(q.d, 0)))
            return false;
        if (value.enemies.some(e => !point(e) || !bodies[e.type] || !paths[e.lane] || !finite(e.hp, 0) || !finite(e.maxHp, 1) || !finite(e.d, 0) || !finite(e.speed, 0) || !finite(e.radius, 1) || typeof e.id !== 'string' || typeof e.dead !== 'boolean'))
            return false;
        if (value.bullets.some(b => !point(b) || !finite(b.dx) || !finite(b.dy) || !finite(b.speed, 1) || !finite(b.power, 0) || !finite(b.capacity, 0) || !finite(b.maxCapacity, 1) || !finite(b.ox) || !finite(b.oy) || !finite(b.distance, 0) || !finite(b.range, 1) || !Array.isArray(b.hits) || !Array.isArray(b.path) || b.path.some(p => !point(p)) || !Array.isArray(b.partContacts)))
            return false;
        if (value.effects.some(e => !point(e) || !finite(e.ttl) || !finite(e.life, .001)) || value.traces.some(t => !t || !Array.isArray(t.path) || t.path.some(p => !point(p)) || !finite(t.ttl) || !finite(t.life, .001)))
            return false;
        if (value.barrel !== null && !['pierce', 'fan'].includes(value.barrel) || value.core !== null && !['return', 'split'].includes(value.core))
            return false;
        if (value.wave > 0 && (!value.boss || !Array.isArray(value.boss.parts) || !value.boss.parts.some(p => p.kind === 'hull')))
            return false;
        if (value.boss && (!point(value.boss) || !finite(value.boss.hp, 0) || !finite(value.boss.fireIn) || !finite(value.boss.fireEvery, 0) || !finite(value.boss.spawnEvery, .01) || typeof value.boss.name !== 'string' || typeof value.boss.dead !== 'boolean' || value.boss.parts.some(p => !point(p) || !['hull', 'shield', 'pod'].includes(p.kind) || !finite(p.hp, 0) || !finite(p.maxHp, 1) || !finite(p.w, 1) || !finite(p.h, 1) || typeof p.dead !== 'boolean' || p.kind === 'pod' && (!paths[p.lane] || !finite(p.spawnIn)))))
            return false;
        if (['recover', 'installing', 'choose-barrel', 'choose-core'].includes(value.phase) && (!value.pendingLoot || !Number.isFinite(value.transitionTime) || !Number.isFinite(value.transitionDuration)))
            return false;
        return true;
    }
    function restore(value) { if (!validSnapshot(value))
        throw new Error('战斗存档不完整，原始内容已保留'); return clone(value); }
    return { guard, guardEnemies, mounts, parts, evolutions, paths, lengths, bodies, weaponName, metrics, create, begin, equip, evolve, start, prioritize, currentTargets, machineParts, activePods, machineSnapshot, advance, segmentHit, position, snapshot, restore, validSnapshot };
})();
