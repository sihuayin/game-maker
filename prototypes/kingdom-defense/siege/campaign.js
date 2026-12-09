'use strict';

// Chapter-one encounters are authored configurations, not independent random stats.
const KingdomSiegeCampaign = (() => {
  const lanes = ['north', 'middle', 'south'];
  const march = (count, spacing = .5, hp = 30, distance = 380) =>
    Array.from({length: count}, (_, i) => ({at: Math.floor(i / 3) * spacing, type: 'light', lane: lanes[i % 3], d: distance, hp}));
  const cart = (name, hull, shield, pods, options = {}) => ({
    name, x: 550, y: 250, hull, shield, pods, podHp: 65,
    spawnEvery: 4.5, spawnCount: 1, spawnHp: 30, fireEvery: 0,
    ...options,
  });
  const encounter = (title, machine, queue = []) => ({title, machine, queue});
  const levels = [
    {
      id: 'greenvale', name: '绿谷第一战', subtitle: '拆下机括，把小弩拼成守城兵器', lives: 14,
      theme: 'valley', color: '#789171', clearText: '绿谷守住了，前往山道迎击盾车。',
      encounters: [
        encounter('辎重先行', cart('机括辎重车', 120, 0, 1, {x: 590, podHp: 40, firstSpawn: .8, spawnEvery: 5})),
        encounter('木盾来袭', cart('木盾攻城车', 340, 210, 2), march(6)),
        encounter('号角增援', cart('号角军车', 540, 0, 2, {podHp: 100, spawnEvery: 4, fireEvery: 10}), march(12)),
        encounter('重车压境', cart('绿谷攻城重车', 1150, 440, 2, {podHp: 115, spawnHp: 60, fireEvery: 8}), march(18, .5, 40)),
      ],
    },
    {
      id: 'shield-pass', name: '盾车坡道', subtitle: '木盾遮住车架，箭路会先碰到它', lives: 14,
      theme: 'highlands', color: '#89917a', clearText: '山道畅通，号角营地仍在召集援军。',
      encounters: [
        encounter('盾前机括', cart('轻盾辎重车', 150, 65, 1, {podHp: 48, spawnEvery: 5}), march(3)),
        encounter('双翼护送', cart('双翼盾车', 420, 300, 2, {podHp: 85}), march(12)),
        encounter('窄盾重车', cart('窄盾攻城车', 720, 320, 2, {shieldHeight: 74, podHp: 120, fireEvery: 9}), march(18, .5, 40)),
        encounter('山口铁盾', cart('山口铁盾车', 1450, 700, 2, {podHp: 120, spawnHp: 75, fireEvery: 7}), march(21, .55, 45)),
      ],
    },
    {
      id: 'horn-camp', name: '号角营地', subtitle: '号角一座座停下，守军才能喘口气', lives: 14,
      theme: 'valley', color: '#72896c', clearText: '号角营地安静了，去截下敌军辎重。',
      encounters: [
        encounter('前哨呼援', cart('前哨号角车', 160, 0, 1, {podHp: 55, spawnEvery: 3.4, firstSpawn: 1}), march(6)),
        encounter('分列号角', cart('分列号角车', 440, 160, 2, {podHp: 95, spawnEvery: 3.2}), march(15, .45, 35)),
        encounter('三路援兵', cart('三角号角阵', 760, 0, 3, {podHp: 115, spawnHp: 65, spawnEvery: 3}), march(21, .5, 40)),
        encounter('营地主力', cart('号角营地主力', 1500, 380, 3, {podHp: 135, spawnHp: 90, spawnEvery: 2.8, fireEvery: 7}), march(24, .5, 50)),
      ],
    },
    {
      id: 'supply-train', name: '辎重车队', subtitle: '让成型弩阵在车队里痛快发挥', lives: 15,
      theme: 'valley', color: '#87946f', clearText: '辎重车队已散，绿谷合围主力即将到达。',
      encounters: [
        encounter('缴获车队', cart('机括运输车', 145, 0, 1, {podHp: 45, spawnEvery: 5}), march(6)),
        encounter('护送木盾', cart('护送盾车', 420, 200, 2, {podHp: 85, spawnEvery: 5}), march(15)),
        encounter('密集护兵', cart('满载辎重车', 650, 0, 2, {podHp: 105, spawnEvery: 4.5}), march(30, .3, 30, 440)),
        encounter('车队尾阵', cart('辎重队尾阵', 1250, 350, 2, {podHp: 110, spawnHp: 55, fireEvery: 9}), march(36, .3, 35, 440)),
      ],
    },
    {
      id: 'greenvale-siege', name: '绿谷合围', subtitle: '盾、号角与投石同时压来，守住这一战', lives: 14,
      theme: 'highlands', color: '#7f8771', clearText: '绿谷合围已破！第一章完成。',
      encounters: [
        encounter('合围前锋', cart('先锋机括车', 185, 55, 1, {podHp: 55, spawnEvery: 4}), march(6)),
        encounter('盾阵集结', cart('合围盾阵', 510, 300, 2, {podHp: 100, spawnEvery: 3.8}), march(18, .5, 35)),
        encounter('号角齐鸣', cart('合围号角车', 880, 220, 3, {podHp: 130, spawnHp: 80, spawnEvery: 3, fireEvery: 8}), march(24, .5, 45)),
        encounter('绿谷主力', cart('铁脊攻城重车', 1800, 900, 2, {podHp: 130, podOffsets: [[5, -120], [5, 120]], spawnHp: 105, spawnCount: 2, spawnEvery: 2.8, fireEvery: 5.5}), march(27, .45, 55)),
      ],
    },
  ];
  const assets = {
    ground: 'ground-valley.png', castle: 'castle.png',
    ...Object.fromEntries(Array.from({length: 4}, (_, i) => [
      [`light${i}`, `animation/goblin-walk-${i + 1}.png`],
      [`heavy${i}`, `animation/brute-walk-${i + 1}.png`],
    ]).flat()),
  };
  function prepare(index, seed) {
    const level = JSON.parse(JSON.stringify(levels[index]));
    if (!level) throw new Error('关卡不存在');
    // Only the relief level varies in chapter one. Both layouts have fixed stats.
    level.variant = index === 3 ? (seed >>> 0) % 2 : 0;
    if (level.variant) {
      const final = level.encounters[3].machine;
      final.name = '辎重队尾阵 · 偏翼盾';
      final.shieldY = -78;
      final.shieldHeight = 110;
      level.encounters[3].title = '偏翼护送';
    }
    return level;
  }
  return {version: 1, title: '王国边境 · 绿谷守城', levels, assets, prepare};
})();
