import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createFordsReplay, fordEngine } from './fords-late-model.mjs';

const baseline = 'cf2b4d259de22ba766c60322c54f95c4fa479fe5';
const fromBaseline = path => execFileSync('git', ['show', `${baseline}:${path}`], { encoding: 'utf8' });
const content = JSON.parse(fromBaseline('prototypes/kingdom-defense/config/game.json'));
const base = content.levels.find(level => level.id === 'double-fords');
const engine = vm.createContext({});
const modules = [
  'wave-schedule.js', 'collision-geometry.js', 'enemy-animation.js', 'home-damage.js',
  ...['combat-rules', 'tower-actions', 'wave-rules', 'projectile-rules', 'outcome-rules',
    'enemy-rules', 'tower-fire', 'barracks-rules', 'game-runtime'].map(name => `core/${name}.js`)
];
const sources = modules.map(file => fromBaseline(`prototypes/homestead/${file}`));
const loadEngine = vm.runInContext(`(() => {
  ${sources.join('\n')}
  return (${fordEngine.toString()})();
})()`,engine);
const { formations, plans, simulate } = createFordsReplay(loadEngine, content, base);



function summary(result) {
  if (!result) return '—';
  const {budget, turn, lives, leaks, peak, maxAttack, ideal, openThrough, arrivals} = result;
  const firstArrivals = [false, true].map(fixed => Object.fromEntries(['north','south'].map(route => {
    const times = arrivals.filter(unit => unit.fixed === fixed && unit.route === route && unit.bridge !== undefined).map(unit => unit.bridge);
    return [route[0], times.length ? Math.min(...times).toFixed(1) : '—'];
  })));
  return `${budget.before}/${budget.spent}漏${leaks.north}${leaks.south}余${lives} 拨${turn ? (turn.rejected ? '关闭' : `${turn.t.toFixed(2)}(${turn.locked}/${turn.movable})`) : '—'} 清${peak}/${maxAttack?.count ?? 1}${maxAttack?.type?.[0] ?? ''} 窗${ideal.map(pair=>pair.map(t=>t.toFixed(1)).join('–')).join(',')}/${openThrough?.toFixed(1)} 桥${firstArrivals.map(group=>Object.values(group).join('/')).join('·')}`;
}

const cases = [
  ['现行合流火炮', 'current', 'merge', ['keep','keep']],
  ['合流火炮保留', 'opposed', 'merge', ['keep','keep']],
  ['合流火炮分流', 'opposed', 'merge', ['split','split']],
  ['北桥重点，保留', 'opposed', 'north', ['keep','keep']],
  ['北桥重点，提前', 'opposed', 'north', ['early','early']],
  ['北桥重点，分流', 'opposed', 'north', ['split','split']],
  ['北桥重点，过后队首兵', 'opposed', 'north', ['late','late']],
  ['末波同局，保留', 'opposed', 'north', ['split','keep']],
  ['末波同局，提前', 'opposed', 'north', ['split','early']],
  ['末波同局，轻兵过线后拨', 'opposed', 'north', ['split','late']],
  ['末波窗口中点', 'opposed', 'north', ['split',13.1]],
  ['南桥重点，保留', 'opposed', 'south', ['keep','keep']],
  ['南桥重点，提前', 'opposed', 'south', ['early','early']],
  ['南桥重点，分流', 'opposed', 'south', ['keep','split']],
  ['南桥重点，过后队首兵', 'opposed', 'south', ['late','late']],
  ['两桥覆盖，原路', 'opposed', 'both', ['keep','keep']],
  ['两桥覆盖，分流', 'opposed', 'both', ['split','split']],
  ['失误后不补', 'opposed', 'lean', ['keep','keep']],
  ['失误后补北侧箭塔', 'opposed', 'repair', ['keep','keep']],
  ['密队冲锋，北桥重点', 'compact', 'north', ['split','split']],
  ['密队冲锋，南桥重点', 'compact', 'south', ['keep','split']],
  ['末波确认超时', 'opposed', 'north', ['split',18]]
];
if (process.argv[2] === '--report') {
  const matrix = cases.map(([name, formation, plan, choices]) =>
    ({ name, formation, plan, choices, ...simulate(formation, plan, choices, { debug: true }) }));
  const speeds = [
    ['1×', { speed: 1 }],
    ['2×', { speed: 2 }],
    ['9 秒打开 0.5× 预览', { previews: [9,9] }]
  ].map(([name, opts]) => ({
    name,
    window: simulate('opposed','north',['keep','keep'],opts),
    switch: simulate('opposed','north',['split','split'],opts)
  }));
  console.log(JSON.stringify({ matrix, speeds }, null, 2));
} else if (process.argv[2] === '--html') {
  const data = JSON.stringify({ ...content, levels: undefined, base });
  const path = name => new URL(name, import.meta.url);
  const template = await readFile(path('fords-late-template.html'), 'utf8');
  const ui = await readFile(path('fords-late-ui.js'), 'utf8');
  const bundle = `const MODEL = (() => {
    ${sources.join('\n')}
    const content = ${data};
    return (${createFordsReplay.toString()})( (${fordEngine.toString()})(), content, content.base);
  })();`;
  await writeFile(path('fords-late-waves.html'), template.replace('/* BUNDLE */', () => [bundle, ui].join('\n')));
} else {
  const selection = process.argv.slice(2);
  for (const formation of Object.keys(formations)) {
    if (selection.length && !selection.includes(formation)) continue;
    for (const plan of Object.keys(plans)) {
      if (process.env.FORDS_PLANS && !process.env.FORDS_PLANS.split(',').includes(plan)) continue;
      for (const choice of ['keep','early','split','late']) {
        const result = simulate(formation, plan, [choice,choice], { debug: true });
        console.log(formation, plan, choice.padEnd(5), '|', summary(result.fourth), '|', summary(result.fifth));
      }
    }
  }
}
