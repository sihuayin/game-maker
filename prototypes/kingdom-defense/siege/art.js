'use strict';
const KingdomSiegeArt = (() => {
    let art = {}, paused = false, reduced = false;
    function enemyFacts(s) { const m = s.boss; if (!m)
        return ''; return [m.parts.some(p => p.kind === 'shield') ? '包铁木盾' : '', `${m.parts.filter(p => p.kind === 'pod').length}座号角`, m.fireEvery ? '投石架' : ''].filter(Boolean).join(' · '); }
    function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
    function label(c, text, x, y, size = 18, color = '#f4f1d8', align = 'center') { c.font = `600 ${size}px "PingFang SC",sans-serif`; c.fillStyle = color; c.textAlign = align; c.fillText(text, x, y); }
    function sprite(c, name, x, y, w, h) { const im = art[name]; if (im?.width)
        c.drawImage(im, x - w / 2, y - h, w, h); }
    function crest(c, x, y, size, color = '#395970') { c.save(); c.translate(x, y); c.scale(size / 24, size / 24); c.fillStyle = color; c.strokeStyle = '#cbb575'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-10, -12); c.lineTo(10, -12); c.lineTo(9, 3); c.quadraticCurveTo(5, 11, 0, 14); c.quadraticCurveTo(-5, 11, -9, 3); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = '#e4d297'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -7); c.lineTo(0, 7); c.moveTo(-5, -2); c.lineTo(5, -2); c.stroke(); c.restore(); }
    function drawBolt(c, x, y, dx, dy, kind = 'main', returning = false) { c.save(); c.translate(x, y); c.rotate(Math.atan2(dy, dx)); const small = kind === 'fragment', len = small ? 15 : 27; c.strokeStyle = returning ? '#91d9da' : '#d8bd7a'; c.lineWidth = small ? 2 : 3; c.beginPath(); c.moveTo(-len, 0); c.lineTo(-4, 0); c.stroke(); c.fillStyle = returning ? '#b6f0e7' : '#d8ddd0'; c.strokeStyle = '#46544b'; c.lineWidth = 1; c.beginPath(); c.moveTo(3, 0); c.lineTo(-7, -(small ? 3 : 5)); c.lineTo(-4, 0); c.lineTo(-7, small ? 3 : 5); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = returning ? '#a2ded5' : small ? '#bb684a' : '#496c73'; c.lineWidth = 2; c.beginPath(); c.moveTo(-len + 6, 0); c.lineTo(-len - 2, -4); c.moveTo(-len + 6, 0); c.lineTo(-len - 2, 4); c.stroke(); c.restore(); }
    function drawWeapon(c, state, x, y, scale, angle, recoil = 0) {
        c.save();
        c.translate(x, y);
        c.scale(scale, scale);
        c.fillStyle = '#293b3544';
        c.beginPath();
        c.ellipse(0, 29, 52, 17, 0, 0, 7);
        c.fill();
        c.fillStyle = '#aaa78a';
        c.strokeStyle = '#4c5548';
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(0, 15, 43, 23, 0, 0, 7);
        c.fill();
        c.stroke();
        c.fillStyle = '#c4bea0';
        rr(c, -35, 3, 70, 27, 6);
        c.fill();
        c.stroke();
        c.strokeStyle = '#85876e';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(0, 5);
        c.lineTo(0, 28);
        c.moveTo(-30, 16);
        c.lineTo(30, 16);
        c.stroke();
        if (state.evolved) {
            c.fillStyle = '#78603e';
            c.strokeStyle = '#3b4c43';
            c.lineWidth = 3;
            for (const sign of [-1, 1]) {
                rr(c, -32, sign * 34 - 6, 64, 12, 3);
                c.fill();
                c.stroke();
            }
            crest(c, -25, -33, 17);
            crest(c, 25, 32, 17);
        }
        c.rotate(angle);
        c.translate(-recoil * 30, 0);
        c.fillStyle = '#805e38';
        c.strokeStyle = '#3d493e';
        c.lineWidth = 3;
        rr(c, -34, -21, 69, 42, 5);
        c.fill();
        c.stroke();
        c.strokeStyle = '#b28c53';
        c.lineWidth = 2;
        for (const yy of [-12, 0, 12]) {
            c.beginPath();
            c.moveTo(-27, yy);
            c.lineTo(28, yy);
            c.stroke();
        }
        const offsets = state.barrel === 'fan' ? (state.barrelAngles?.length === (state.evolved ? 5 : 3) ? state.barrelAngles.map(a => a - angle) : state.evolved ? [-.26, -.13, 0, .13, .26] : [-.2, 0, .2]) : state.evolved ? [0, 0] : [0];
        for (let i = 0; i < offsets.length; i++) {
            c.save();
            c.rotate(offsets[i]);
            const rail = state.barrel === 'fan' ? (i - (offsets.length - 1) / 2) * 12 : state.evolved ? (i ? 11 : -11) : 0;
            c.translate(0, rail);
            const spread = state.buildProgress ?? 1, len = (state.barrel === 'pierce' ? 105 : state.barrel === 'fan' ? 77 : 66) * (.65 + .35 * spread), arm = (state.barrel === 'fan' ? 23 : state.barrel === 'pierce' ? 38 : 32) * (.3 + .7 * spread);
            c.fillStyle = '#987145';
            c.strokeStyle = '#3c4c41';
            c.lineWidth = 2;
            rr(c, -8, -5, len, 10, 3);
            c.fill();
            c.stroke();
            c.fillStyle = '#d1b36d';
            c.fillRect(13, -7, 7, 14);
            c.fillRect(len - 17, -7, 5, 14);
            c.strokeStyle = '#463f2d';
            c.lineWidth = 7;
            c.beginPath();
            c.moveTo(len - 24, -arm);
            c.quadraticCurveTo(len + 5, -arm * .4, len - 5, 0);
            c.quadraticCurveTo(len + 5, arm * .4, len - 24, arm);
            c.stroke();
            c.strokeStyle = '#bd965c';
            c.lineWidth = 3;
            c.stroke();
            c.strokeStyle = '#ddd5ae';
            c.lineWidth = 1.7;
            c.beginPath();
            c.moveTo(len - 24, -arm);
            c.lineTo(len - 47 - recoil * 25, 0);
            c.lineTo(len - 24, arm);
            c.stroke();
            if (recoil <= 0)
                drawBolt(c, len - 4, 0, 1, 0, 'main', false);
            else {
                c.fillStyle = '#d6c392';
                c.beginPath();
                c.arc(len - 8, 0, 3, 0, 7);
                c.fill();
            }
            c.restore();
        }
        if (state.core) {
            c.fillStyle = state.core === 'return' ? '#6c9992' : '#b18a51';
            c.strokeStyle = '#d2bd7c';
            c.lineWidth = 2;
            c.beginPath();
            c.arc(-16, 0, 11, 0, 7);
            c.fill();
            c.stroke();
            c.strokeStyle = '#e1ecd1';
            c.lineWidth = 2;
            c.beginPath();
            if (state.core === 'return') {
                c.arc(-16, 0, 6, -2.4, 2.3);
                c.moveTo(-22, 1);
                c.lineTo(-24, -4);
                c.lineTo(-18, -3);
            }
            else {
                c.moveTo(-22, 6);
                c.lineTo(-16, 0);
                c.lineTo(-12, -7);
                c.moveTo(-16, 0);
                c.lineTo(-8, 2);
            }
            c.stroke();
        }
        if (state.investment === 'main') {
            c.fillStyle = '#c4a867';
            for (const yy of [-20, 13])
                c.fillRect(-26, yy, 54, 7);
        }
        c.restore();
    }
    function drawHelper(c, x, y, scale = 1) { c.save(); c.translate(x, y); c.scale(scale, scale); c.fillStyle = '#293d3544'; c.beginPath(); c.ellipse(0, 22, 40, 13, 0, 0, 7); c.fill(); c.fillStyle = '#8a643a'; c.strokeStyle = '#3d4b3d'; c.lineWidth = 3; rr(c, -28, -5, 56, 32, 4); c.fill(); c.stroke(); for (const xx of [-27, 27]) {
        c.fillStyle = '#665334';
        c.beginPath();
        c.arc(xx, 22, 10, 0, 7);
        c.fill();
        c.stroke();
        c.strokeStyle = '#b39762';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(xx - 7, 22);
        c.lineTo(xx + 7, 22);
        c.moveTo(xx, 15);
        c.lineTo(xx, 29);
        c.stroke();
        c.strokeStyle = '#3d4b3d';
        c.lineWidth = 3;
    } c.strokeStyle = '#bd965c'; c.lineWidth = 7; c.beginPath(); c.moveTo(-10, -26); c.quadraticCurveTo(-39, -19, -36, -8); c.quadraticCurveTo(-39, 2, -10, 9); c.stroke(); c.strokeStyle = '#ddd5ae'; c.lineWidth = 2; c.beginPath(); c.moveTo(-10, -26); c.lineTo(3, -8); c.lineTo(-10, 9); c.stroke(); for (const yy of [-15, -7, 1]) {
        c.strokeStyle = '#ceba7c';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(-41, yy);
        c.lineTo(7, yy);
        c.stroke();
    } crest(c, 13, 6, 16); c.restore(); }
    function drawSiege(c, s, m, { labels = false } = {}) {
        const selected = new Set(KingdomSiegeModel.currentTargets(s).map(p => p.id));
        c.save();
        c.fillStyle = '#293e3444';
        c.beginPath();
        c.ellipse(m.x, m.y + 49, 90, 18, 0, 0, 7);
        c.fill();
        for (const p of m.parts.filter(p => p.kind === 'pod')) {
            c.strokeStyle = '#493f2c';
            c.lineWidth = 13;
            c.beginPath();
            c.moveTo(m.x - 22, m.y);
            c.lineTo(p.x, p.y);
            c.stroke();
            c.strokeStyle = p.dead || m.dead ? '#6a6749' : '#a5844e';
            c.lineWidth = 7;
            c.stroke();
        }
        for (const yy of [m.y - 30, m.y + 31])
            for (const xx of [m.x - 47, m.x + 43]) {
                c.fillStyle = '#725a36';
                c.strokeStyle = '#38483d';
                c.lineWidth = 3;
                c.beginPath();
                c.arc(xx, yy, 16, 0, 7);
                c.fill();
                c.stroke();
                c.strokeStyle = '#b59a64';
                c.lineWidth = 3;
                for (let n = 0; n < 4; n++) {
                    const a = n * Math.PI / 2;
                    c.beginPath();
                    c.moveTo(xx, yy);
                    c.lineTo(xx + Math.cos(a) * 12, yy + Math.sin(a) * 12);
                    c.stroke();
                }
                c.fillStyle = '#c1b989';
                c.beginPath();
                c.arc(xx, yy, 4, 0, 7);
                c.fill();
            }
        for (const p of m.parts) {
            c.save();
            c.translate(p.x, p.y);
            const wreck = p.dead || m.dead;
            c.strokeStyle = '#3f4d3d';
            c.lineWidth = 3;
            if (p.kind === 'hull') {
                c.fillStyle = wreck ? '#6f7051' : '#937143';
                rr(c, -p.w / 2, -p.h / 2, p.w, p.h, 4);
                c.fill();
                c.stroke();
                c.strokeStyle = wreck ? '#505742' : '#c1a06b';
                c.lineWidth = 2;
                for (let yy = -26; yy <= 28; yy += 13) {
                    c.beginPath();
                    c.moveTo(-44, yy);
                    c.lineTo(44, yy);
                    c.stroke();
                }
                c.fillStyle = '#58624c';
                for (const xx of [-48, 39]) {
                    c.fillRect(xx, -35, 9, 70);
                    for (const yy of [-25, 22]) {
                        c.fillStyle = '#b4ac82';
                        c.beginPath();
                        c.arc(xx + 4, yy, 2.5, 0, 7);
                        c.fill();
                        c.fillStyle = '#58624c';
                    }
                }
                if (wreck) {
                    c.strokeStyle = '#343f32';
                    c.lineWidth = 5;
                    c.beginPath();
                    c.moveTo(-35, -23);
                    c.lineTo(-10, -4);
                    c.lineTo(-18, 18);
                    c.moveTo(12, -22);
                    c.lineTo(0, 2);
                    c.lineTo(24, 25);
                    c.stroke();
                }
                else {
                    c.fillStyle = '#6e5333';
                    rr(c, -26, -23, 52, 47, 4);
                    c.fill();
                    c.strokeStyle = '#3f4d3d';
                    c.stroke();
                    c.fillStyle = '#344936';
                    c.beginPath();
                    c.arc(0, 0, 15, 0, 7);
                    c.fill();
                    c.strokeStyle = '#d3ba76';
                    c.lineWidth = 2;
                    c.stroke();
                    c.strokeStyle = '#b08d54';
                    c.lineWidth = 9;
                    c.beginPath();
                    c.moveTo(-14, 14);
                    c.lineTo(35, -24);
                    c.stroke();
                    c.strokeStyle = '#4d4d37';
                    c.lineWidth = 3;
                    c.stroke();
                    c.fillStyle = '#ada68a';
                    c.beginPath();
                    c.arc(34, -25, 9, 0, 7);
                    c.fill();
                    c.stroke();
                    crest(c, -33, -17, 19, '#954b37');
                    if (p.hp < p.maxHp * .5) {
                        c.strokeStyle = '#3d432e';
                        c.lineWidth = 3;
                        c.beginPath();
                        c.moveTo(-24, -24);
                        c.lineTo(-8, -3);
                        c.lineTo(-18, 16);
                        c.stroke();
                    }
                }
            }
            else if (p.kind === 'shield') {
                if (wreck) {
                    for (const sign of [-1, 1]) {
                        c.save();
                        c.translate(sign * 13, sign * 27);
                        c.rotate(sign * .35);
                        c.fillStyle = '#7a704c';
                        rr(c, -8, -22, 16, 44, 2);
                        c.fill();
                        c.stroke();
                        c.restore();
                    }
                }
                else {
                    c.fillStyle = '#8d7650';
                    rr(c, -p.w / 2, -p.h / 2, p.w, p.h, 3);
                    c.fill();
                    c.stroke();
                    c.strokeStyle = '#485643';
                    c.lineWidth = 4;
                    for (const yy of [-p.h * .36, 0, p.h * .36]) {
                        c.beginPath();
                        c.moveTo(-9, yy);
                        c.lineTo(9, yy);
                        c.stroke();
                    }
                    c.strokeStyle = '#bda16c';
                    c.lineWidth = 2;
                    c.beginPath();
                    c.moveTo(-2, -p.h * .45);
                    c.lineTo(-2, p.h * .45);
                    c.stroke();
                }
            }
            else if (p.kind === 'ammo') {
                c.fillStyle = wreck ? '#696548' : '#735137';
                rr(c, -17, -20, 34, 40, 7);
                c.fill();
                c.stroke();
                c.strokeStyle = wreck ? '#454c36' : '#d2a759';
                c.lineWidth = 4;
                for (const yy of [-13, 12]) {
                    c.beginPath();
                    c.moveTo(-17, yy);
                    c.lineTo(17, yy);
                    c.stroke();
                }
                if (!wreck) {
                    c.fillStyle = '#e9c477';
                    c.beginPath();
                    c.moveTo(0, -10);
                    c.lineTo(9, 5);
                    c.lineTo(-9, 5);
                    c.closePath();
                    c.fill();
                    c.strokeStyle = '#552f23';
                    c.lineWidth = 2;
                    c.beginPath();
                    c.moveTo(0, -5);
                    c.lineTo(0, 0);
                    c.stroke();
                    label(c, '火药', 0, 30, 13, '#fff0be');
                }
                else {
                    c.strokeStyle = '#383e2c';
                    c.lineWidth = 3;
                    c.beginPath();
                    c.moveTo(-10, -13);
                    c.lineTo(12, 12);
                    c.stroke();
                }
            }
            else if (p.kind === 'pod') {
                c.fillStyle = wreck ? '#757454' : '#9d7b48';
                rr(c, -p.w / 2, -p.h / 2, p.w, p.h, 3);
                c.fill();
                c.stroke();
                c.strokeStyle = wreck ? '#525a42' : '#d1b77b';
                c.lineWidth = 2;
                for (const yy of [-11, 0, 11]) {
                    c.beginPath();
                    c.moveTo(-15, yy);
                    c.lineTo(15, yy);
                    c.stroke();
                }
                if (wreck) {
                    c.strokeStyle = '#414c36';
                    c.lineWidth = 3;
                    c.beginPath();
                    c.moveTo(-13, -9);
                    c.lineTo(13, 9);
                    c.moveTo(13, -9);
                    c.lineTo(-13, 9);
                    c.stroke();
                }
                else {
                    c.strokeStyle = '#d6c18a';
                    c.lineWidth = 3;
                    c.beginPath();
                    c.moveTo(-11, 6);
                    c.quadraticCurveTo(-6, -8, 11, -6);
                    c.stroke();
                    c.fillStyle = '#d8c48c';
                    c.beginPath();
                    c.moveTo(8, -11);
                    c.lineTo(15, -2);
                    c.lineTo(6, -2);
                    c.closePath();
                    c.fill();
                    c.strokeStyle = '#4b4d36';
                    c.lineWidth = 2;
                    c.beginPath();
                    c.moveTo(-11, 6);
                    c.lineTo(-15, 3);
                    c.stroke();
                    c.fillStyle = '#a54834';
                    c.beginPath();
                    c.moveTo(0, -7);
                    c.lineTo(7, -7);
                    c.lineTo(5, 5);
                    c.lineTo(0, 2);
                    c.closePath();
                    c.fill();
                }
            }
            if (!wreck && selected.has(p.id)) {
                c.strokeStyle = '#ffe4a2';
                c.lineWidth = 3;
                rr(c, -p.w / 2 - 3, -p.h / 2 - 3, p.w + 6, p.h + 6, 4);
                c.stroke();
                c.fillStyle = '#3f5141';
                c.fillRect(-p.w / 2, -p.h / 2 - 10, p.w, 4);
                c.fillStyle = '#e5c982';
                c.fillRect(-p.w / 2, -p.h / 2 - 10, p.w * p.hp / p.maxHp, 4);
            }
            if (!wreck && p.hitFlash > 0) {
                c.fillStyle = '#ffe8b844';
                rr(c, -p.w / 2, -p.h / 2, p.w, p.h, 4);
                c.fill();
            }
            c.restore();
        }
        if (s.smallLoop && s.wave < 4 && !m.dead) {
            c.save();
            c.translate(m.x + 10, m.y + 6);
            drawSalvage(c, s.wave, 0, 0, .8);
            c.restore();
        }
        if (s.tactics && s.wave === 4 && !m.dead) {
            c.strokeStyle = '#efdb9a77';
            c.lineWidth = 2;
            c.setLineDash([5, 7]);
            c.beginPath();
            c.moveTo(m.x + 110, m.y);
            c.lineTo(m.x - 110, m.y);
            c.stroke();
            c.setLineDash([]);
            label(c, '车架', m.x - 95, m.y + 56, 16, '#fff0be');
            for (const p of m.parts.filter(p => p.kind === 'ammo' && p.site === 'axis' && !p.dead))
                label(c, '盾后火药', p.x - 8, p.y - 35, 14, '#fff0be');
        }
        if (!m.dead) {
            const y = m.y - 77;
            c.strokeStyle = '#4b5139';
            c.lineWidth = 3;
            c.beginPath();
            c.moveTo(m.x + 6, y - 42);
            c.lineTo(m.x + 6, y + 26);
            c.stroke();
            c.fillStyle = '#a44934';
            c.beginPath();
            c.moveTo(m.x + 7, y - 39);
            c.lineTo(m.x + 49, y - 32);
            c.lineTo(m.x + 38, y - 18);
            c.lineTo(m.x + 7, y - 22);
            c.closePath();
            c.fill();
            c.stroke();
        }
        if (labels) {
            const shield = m.parts.find(p => p.kind === 'shield');
            if (shield)
                label(c, shield.dead || m.dead ? '木盾已碎' : '木盾', shield.x + 30, shield.y - shield.h / 2 - 8, 18, '#f5e3b7');
            if (selected.has(m.parts[0].id) || m.dead)
                label(c, m.dead ? '攻城车残骸' : '攻城车', m.x + 12, m.y + 68, 18, '#f4e5bf');
            const shown = m.parts.filter(p => p.kind === 'pod' && (selected.has(p.id) || s.firstPlay && s.wave === 1));
            for (const p of shown) {
                const stopped = p.dead || m.dead, xx = p.x - (p.y === m.y ? 65 : 0), yy = p.y < m.y ? p.y - 42 : p.y > m.y ? p.y + 45 : p.y - 52;
                c.fillStyle = '#3c4e3ce0';
                rr(c, xx - 48, yy - 19, 96, 26, 4);
                c.fill();
                label(c, stopped ? '号角台已毁' : '增援号角', xx, yy, 16, stopped ? '#c1cbb5' : '#ffe2a2');
            }
        }
        label(c, m.name, m.x, 60, 20, '#f4edce');
        c.restore();
    }
    function drawWallGuard(c, s) { const g = KingdomSiegeModel.guard, mobs = KingdomSiegeModel.guardEnemies(s); for (const [i, m] of g.posts.entries()) {
        c.save();
        c.translate(m.x, m.y);
        c.fillStyle = '#7b8065';
        c.strokeStyle = '#3b4f40';
        c.lineWidth = 2;
        rr(c, -16, -11, 32, 30, 3);
        c.fill();
        c.stroke();
        c.fillStyle = '#d6c49b';
        c.beginPath();
        c.arc(0, -16, 7, 0, 7);
        c.fill();
        c.stroke();
        c.fillStyle = '#526c7a';
        c.beginPath();
        c.arc(0, -18, 8, Math.PI, 0);
        c.fill();
        c.stroke();
        c.fillStyle = '#395d76';
        rr(c, -8, -9, 16, 20, 3);
        c.fill();
        c.stroke();
        c.fillStyle = '#c4ac76';
        c.fillRect(-6, 11, 4, 8);
        c.fillRect(3, 11, 4, 8);
        const t = mobs[i % mobs.length], angle = t ? Math.atan2(t.y - m.y, t.x - m.x) : Math.PI;
        c.rotate(angle);
        c.strokeStyle = '#c2a366';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(13, -16);
        c.quadraticCurveTo(24, 0, 13, 16);
        c.stroke();
        c.strokeStyle = '#e1dab7';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(13, -16);
        c.lineTo(6, 0);
        c.lineTo(13, 16);
        c.stroke();
        c.strokeStyle = '#c8b384';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(-3, 0);
        c.lineTo(23, 0);
        c.stroke();
        c.restore();
    } label(c, '城墙弓手', g.x - 35, 158, 16, '#fff0c6'); }
    function drawSalvage(c, wave, x, y, scale = 1) { c.save(); c.translate(x, y); c.scale(scale, scale); c.fillStyle = '#87633e'; c.strokeStyle = '#394b3d'; c.lineWidth = 3; rr(c, -28, -18, 56, 36, 4); c.fill(); c.stroke(); c.strokeStyle = '#c8a66a'; c.lineWidth = 4; for (const xx of [-19, 19]) {
        c.beginPath();
        c.moveTo(xx, -18);
        c.lineTo(xx, 18);
        c.stroke();
    } c.fillStyle = wave === 2 ? '#83b9ac' : '#e3c37b'; if (wave === 2) {
        c.beginPath();
        c.moveTo(0, -12);
        c.lineTo(10, 0);
        c.lineTo(0, 12);
        c.lineTo(-10, 0);
        c.closePath();
        c.fill();
    }
    else {
        c.strokeStyle = '#e3c37b';
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, 0, 10, 0, 7);
        c.stroke();
        for (let i = 0; i < 6; i++) {
            const a = i * Math.PI / 3;
            c.beginPath();
            c.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
            c.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
            c.stroke();
        }
    } c.restore(); }
    function drawWorkshop(c, s) { const t = reduced ? 1 : Math.min(1, s.transitionTime / s.transitionDuration), ease = t * t * (3 - 2 * t), recover = s.phase === 'recover', x = recover ? s.boss.x + (825 - s.boss.x) * ease : 835 + 45 * ease, y = recover ? s.boss.y + 70 : 300; if (recover) {
        c.strokeStyle = '#5a4930';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x - 40, y + 15);
        c.lineTo(x + 47, y + 15);
        c.lineTo(x + 63, y + 7);
        c.stroke();
        for (const xx of [-22, 22]) {
            c.fillStyle = '#625239';
            c.beginPath();
            c.arc(x + xx, y + 24, 9, 0, 7);
            c.fill();
        }
        drawSalvage(c, s.wave, x, y, 1);
        for (const offset of [-55, 58]) {
            c.fillStyle = '#c4bb8b';
            c.beginPath();
            c.arc(x + offset, y - 3, 7, 0, 7);
            c.fill();
            c.fillStyle = '#3e5970';
            c.fillRect(x + offset - 6, y + 4, 12, 20);
        }
        label(c, `回收：${s.pendingLoot.name}`, x, y - 38, 21, '#fff0be');
    }
    else {
        c.save();
        c.globalAlpha = 1 - t;
        drawSalvage(c, s.wave, x, y - 35 * ease, .9);
        c.restore();
        if (t > .45) {
            c.strokeStyle = '#ffe0a1';
            c.lineWidth = 4;
            c.beginPath();
            c.arc(890, 250, 40 + (t - .45) * 100, 0, 7);
            c.stroke();
            for (let i = 0; i < 8; i++) {
                const a = i * Math.PI / 4, r = 55 + (t - .45) * 70;
                c.fillStyle = '#ffe0a1';
                c.fillRect(890 + Math.cos(a) * r, 250 + Math.sin(a) * r, 6, 4);
            }
        }
        label(c, t < .48 ? '工匠装配中' : `${weaponNameForView(s)} · 装配完成`, 685, 410, 23, '#fff0be');
    } }
    function weaponNameForView(s) { return KingdomSiegeModel.weaponName(s); }
    function drawRampartBanner(c, x, y) { c.save(); c.translate(x, y); c.fillStyle = '#395970'; c.strokeStyle = '#293f38'; c.lineWidth = 2; c.beginPath(); c.moveTo(-3, 0); c.lineTo(23, 0); c.lineTo(23, 38); c.lineTo(10, 48); c.lineTo(-3, 38); c.closePath(); c.fill(); c.stroke(); crest(c, 10, 17, 17); c.fillStyle = '#8c7145'; c.fillRect(-8, -5, 37, 5); c.restore(); }
    function renderBattle(c, s, rect, options = {}) {
        paused = !!options.paused;
        reduced = !!options.reduced;
        const level = KingdomSiegeCampaign.levels[s.levelIndex];
        const k = Math.min(rect.w / 1040, rect.h / 450);
        c.save();
        c.translate(rect.x + (rect.w - 1040 * k) / 2, rect.y + (rect.h - 450 * k) / 2);
        c.scale(k, k);
        c.fillStyle = level.color;
        c.fillRect(0, 0, 1040, 450);
        if (art.ground?.complete && art.ground.naturalWidth) {
            c.globalAlpha = .17;
            c.fillStyle = c.createPattern(art.ground, 'repeat');
            c.fillRect(0, 0, 1040, 450);
            c.globalAlpha = 1;
        }
        c.fillStyle = '#a1b18d';
        for (let i = 0; i < 28; i++) {
            const x = (i * 179 + 47) % 960, y = (i * 113 + 29) % 450;
            c.beginPath();
            c.ellipse(x, y, 20 + i % 4 * 7, 7, 0, 0, 7);
            c.fill();
        }
        c.fillStyle = '#647052';
        c.fillRect(925, 0, 115, 450);
        c.fillStyle = '#9c9d7d';
        c.fillRect(929, 0, 17, 450);
        c.strokeStyle = '#697454';
        c.lineWidth = 2;
        for (let i = 0; i < 9; i++) {
            c.fillStyle = '#c0b994';
            c.fillRect(925, i * 55, 25, 29);
            c.strokeRect(925, i * 55, 25, 29);
        }
        drawRampartBanner(c, 944, 94);
        drawRampartBanner(c, 944, 348);
        for (const p of Object.values(KingdomSiegeModel.paths)) {
            c.lineJoin = 'round';
            c.lineCap = 'round';
            c.strokeStyle = '#566d59';
            c.lineWidth = 34;
            c.beginPath();
            p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
            c.stroke();
            c.strokeStyle = '#c1b990';
            c.lineWidth = 26;
            c.stroke();
            c.setLineDash([]);
        }
        const preview = !s.boss || s.phase === 'ready', machine = s.boss;
        if (!preview && machine) {
            c.save();
            if (s.phase === 'approach' && !reduced)
                c.translate(-165 * (1 - Math.min(1, s.transitionTime / s.transitionDuration)) ** 2, 0);
            drawSiege(c, s, machine, { labels: true });
            c.restore();
        }
        sprite(c, 'castle', 1002, 296, 102, 114);
        for (const e of [...s.enemies].sort((a, b) => a.y - b.y)) {
            const heavy = e.type === 'heavy', elite = e.maxHp > 30, walk = reduced ? 0 : Math.floor(s.clock * 9 + Number(e.id.slice(1))) % 4;
            c.fillStyle = '#2c434755';
            c.beginPath();
            c.ellipse(e.x, e.y + 5, heavy ? 17 : 12, 5, 0, 0, 7);
            c.fill();
            sprite(c, `${heavy || elite ? 'heavy' : 'light'}${walk}`, e.x, e.y + 6, heavy || elite ? 43 : 34, heavy || elite ? 48 : 39);
            if (e.hitFlash > 0) {
                c.strokeStyle = '#ffe6a4';
                c.lineWidth = 2;
                c.beginPath();
                c.arc(e.x, e.y - 15, heavy || elite ? 22 : 16, 0, 7);
                c.stroke();
            }
            if (elite || e.hp < e.maxHp) {
                c.fillStyle = '#334c4f';
                c.fillRect(e.x - 17, e.y - (elite ? 49 : 39), 34, 4);
                c.fillStyle = elite ? '#e4bf79' : '#d6e5a0';
                c.fillRect(e.x - 17, e.y - (elite ? 49 : 39), 34 * e.hp / e.maxHp, 4);
            }
        }
        for (const t of [...s.traces, ...s.bullets.map(b => ({ path: b.path, kind: b.kind, phase: b.phase, ttl: 1, life: 1 }))]) {
            if (!t.path || t.path.length < 2)
                continue;
            c.save();
            c.globalAlpha = (t.kind === 'fragment' ? .4 : .25) * (t.ttl / t.life);
            c.strokeStyle = t.phase === 'return' ? '#91d9cf' : t.kind === 'fragment' ? '#c69054' : '#dbc98b';
            c.lineWidth = t.kind === 'fragment' ? 2 : 3;
            c.lineJoin = 'round';
            c.beginPath();
            t.path.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
            c.stroke();
            c.restore();
        }
        for (const b of s.bullets)
            drawBolt(c, b.x, b.y, b.dx, b.dy, b.kind, b.phase === 'return');
        const showOldGuard = s.phase === 'installing' && s.installBefore?.investment !== 'helper' && s.transitionTime / s.transitionDuration < .48;
        if (s.investment === 'helper' && !showOldGuard) {
            drawHelper(c, s.wallGuard ? 946 : 800, s.wallGuard ? 155 : 105, s.wallGuard ? .9 : .95);
            label(c, '支援连弩', s.wallGuard ? 958 : 800, s.wallGuard ? 105 : 67, 17, '#f6e9c5');
        }
        else if (s.wallGuard)
            drawWallGuard(c, s);
        const mount = KingdomSiegeModel.mounts.front;
        const fitting = s.phase === 'installing', t = fitting && !reduced ? Math.min(1, s.transitionTime / s.transitionDuration) : 1, visual = fitting && t < .48 ? { ...s, ...s.installBefore } : fitting ? { ...s, buildProgress: Math.min(1, (t - .48) / .4) } : s;
        drawWeapon(c, visual, mount.x, mount.y, 1.08 * (fitting ? 1 + Math.sin(t * Math.PI) * .09 : 1), s.aim, s.recoil);
        if (fitting || s.phase === 'recover')
            drawWorkshop(c, s);
        for (const f of s.effects) {
            const p = 1 - f.ttl / f.life;
            c.globalAlpha = 1 - p;
            if (f.type === 'structure-hit') {
                c.strokeStyle = f.returning ? '#8ce5f1' : f.kind === 'fragment' ? '#f5b17b' : '#fff1b4';
                c.lineWidth = 2;
                c.beginPath();
                c.arc(f.x, f.y, 8 + p * 14, 0, 7);
                c.stroke();
            }
            else if (f.type === 'through-parts') {
                c.strokeStyle = f.returning ? '#8ce5f1' : '#ffe8a8';
                c.lineWidth = 3;
                c.beginPath();
                f.contacts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y));
                c.stroke();
                for (const q of f.contacts) {
                    c.fillStyle = '#fff8d6';
                    c.beginPath();
                    c.arc(q.x, q.y, 4, 0, 7);
                    c.fill();
                }
                label(c, `${f.returning ? '回程' : '贯穿'} · ${f.contacts.length}处命中`, f.x, f.y - 52 - p * 12, 18, '#fff1b4');
            }
            else if (f.type === 'helper-shot') {
                const a = Math.atan2(f.ty - f.y, f.tx - f.x), dx = Math.cos(a), dy = Math.sin(a), t = Math.min(1, p * 1.7);
                for (const sign of [-1, 0, 1])
                    drawBolt(c, f.x + (f.tx - f.x) * t - dy * sign * 9, f.y + (f.ty - f.y) * t + dx * sign * 9, dx, dy, 'fragment');
            }
            else if (f.type === 'helper-impact') {
                c.strokeStyle = '#f4d283';
                c.fillStyle = '#e3c27b55';
                c.lineWidth = 3;
                c.beginPath();
                c.arc(f.x, f.y, 15 + p * 53, 0, 7);
                c.fill();
                c.stroke();
            }
            else if (f.type === 'summon') {
                c.strokeStyle = '#e4d7a5';
                c.lineWidth = 2;
                for (let n = 0; n < 3; n++) {
                    c.beginPath();
                    c.arc(f.x, f.y, 12 + n * 12 + p * 13, -.85, .85);
                    c.stroke();
                }
                c.strokeStyle = '#bba77a';
                c.lineWidth = 2;
                c.setLineDash([4, 8]);
                c.beginPath();
                c.moveTo(f.x, f.y);
                c.lineTo(f.tx, f.ty);
                c.stroke();
                c.setLineDash([]);
            }
            else if (f.type === 'bombard') {
                const x = f.x + (990 - f.x) * p, y = f.y + (250 - f.y) * p - Math.sin(p * Math.PI) * 135;
                c.fillStyle = '#a49e80';
                c.strokeStyle = '#49503a';
                c.lineWidth = 2;
                c.beginPath();
                c.arc(x, y, 9, 0, 7);
                c.fill();
                c.stroke();
            }
            else if (f.type === 'powder-fuse') {
                c.fillStyle = '#ffe39d';
                c.beginPath();
                c.arc(f.x, f.y, 9 + p * 12, 0, 7);
                c.fill();
            }
            else if (f.type === 'powder-blast') {
                c.fillStyle = '#efb35e';
                c.beginPath();
                c.arc(f.x, f.y, 8 + Math.sin(Math.min(1, p * 2) * Math.PI / 2) * 48, 0, 7);
                c.fill();
                c.strokeStyle = '#ffe1a0';
                c.lineWidth = 6 * (1 - p);
                c.beginPath();
                c.arc(f.x, f.y, 15 + p * f.radius, 0, 7);
                c.stroke();
                for (let i = 0; i < 13; i++) {
                    const a = i * 2.4, r = p * 130;
                    c.fillStyle = i % 2 ? '#a37a43' : '#f5d28d';
                    c.fillRect(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 9, 6);
                }
                label(c, f.chain ? '火药殉爆！' : '火药引爆', f.x, f.y - 45 - p * 20, 25, '#fff0be');
            }
            else if (f.type === 'part-break') {
                c.strokeStyle = '#ffd28b';
                c.lineWidth = 4;
                c.beginPath();
                c.arc(f.x, f.y, 12 + p * 44, 0, 7);
                c.stroke();
                for (let i = 0; i < 5; i++) {
                    const a = i * 1.3;
                    c.fillStyle = '#d2ac65';
                    c.fillRect(f.x + Math.cos(a) * p * 60 - 4, f.y + Math.sin(a) * p * 60 - 4, 8, 8);
                }
                label(c, f.part === 'pod' ? '增援来源 −1' : '木盾击碎', f.x, f.y - 40 - p * 25, 21, '#fff0be');
            }
            else if (f.type === 'machine-break') {
                c.strokeStyle = '#ffd58b';
                c.lineWidth = 8;
                c.beginPath();
                c.arc(f.x, f.y, 20 + p * 110, 0, 7);
                c.stroke();
                for (let i = 0; i < 11; i++) {
                    const a = i * .9, r = 25 + p * 95;
                    c.fillStyle = i % 2 ? '#bd955b' : '#65704c';
                    c.fillRect(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 13, 10);
                }
                label(c, '攻城车解体 · 全体号角台停工', f.x, f.y - 90 - p * 20, 25, '#fff0be');
            }
            else if (f.type === 'multi')
                label(c, `连杀 ×${f.count}`, f.x, f.y - 45 - (reduced ? 0 : p * 14), 27, '#fff0b5');
            else if (f.type === 'death') {
                c.fillStyle = '#f8d383';
                c.beginPath();
                c.arc(f.x, f.y - 12, 5 + p * 18, 0, 7);
                c.fill();
            }
            else if (f.type === 'turn' || f.type === 'split') {
                c.strokeStyle = f.type === 'turn' ? '#8de9fa' : '#f8c689';
                c.lineWidth = 3;
                c.beginPath();
                c.arc(f.x, f.y, 8 + p * 20, 0, 7);
                c.stroke();
            }
            else if (f.type === 'leak') {
                c.strokeStyle = '#e98972';
                c.lineWidth = 5;
                c.beginPath();
                c.arc(f.x, f.y, 18 + p * 30, 0, 7);
                c.stroke();
            }
            else {
                c.fillStyle = f.color;
                c.beginPath();
                c.arc(f.x, f.y, 3 + p * 7, 0, 7);
                c.fill();
            }
            c.globalAlpha = 1;
        }
        if (s.installFlash > 0 && !reduced) {
            c.strokeStyle = '#ffe0a1';
            c.lineWidth = 4;
            c.beginPath();
            c.arc(mount.x, mount.y, 80 + (1.2 - s.installFlash) * 20, 0, 7);
            c.stroke();
        }
        if (!preview && s.boss && !s.boss.dead && s.boss.fireEvery) {
            const p = 1 - s.boss.fireIn / s.boss.fireEvery;
            c.strokeStyle = '#f0b577';
            c.lineWidth = 4;
            c.beginPath();
            c.arc(s.boss.x + 58, s.boss.y, 17, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
            c.stroke();
        }
        if (preview)
            label(c, level.name, 520, 421, 22, '#f7ebc3');
        if (s.phase === 'approach') {
            label(c, `第${s.wave}队 · ${s.boss.name}`, 520, 390, 25, '#fff0be');
            label(c, enemyFacts(s), 520, 421, 18, '#f3e6bd');
        }
        if (s.phase !== 'approach' && (paused || s.phase === 'wave' && s.clock - s.aimChangedAt < 1)) {
            c.fillStyle = '#253e4d16';
            c.fillRect(0, 0, 1040, 450);
            if (paused)
                label(c, '已暂停', 195, 55, 23, '#f7ebc3');
            if (machine && !machine.dead) {
                const m = KingdomSiegeModel.mounts.front;
                c.strokeStyle = '#eee5b999';
                c.lineWidth = 2;
                c.setLineDash([7, 9]);
                for (const t of KingdomSiegeModel.currentTargets(s)) {
                    c.beginPath();
                    c.moveTo(m.x, m.y);
                    c.lineTo(t.x, t.y);
                    c.stroke();
                    if (t.kind === 'hull') {
                        const shield = KingdomSiegeModel.machineParts(s).find(p => p.kind === 'shield');
                        if (shield) {
                            const hit = KingdomSiegeModel.segmentHit(m.x, m.y, t.x, t.y, shield, 0);
                            if (hit !== null) {
                                c.fillStyle = '#c9f5ef';
                                c.beginPath();
                                c.arc(m.x + (t.x - m.x) * hit, m.y + (t.y - m.y) * hit, 7, 0, 7);
                                c.fill();
                            }
                        }
                    }
                }
                c.setLineDash([]);
            }
        }
        c.restore();
    }
    return { setAssets(value) { art = value; }, battle: renderBattle, weapon: drawWeapon, crest, enemyFacts };
})();
