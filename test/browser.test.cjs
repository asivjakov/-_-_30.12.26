const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function model(saved = {}) {
  let state = JSON.stringify(saved);
  const scope = vm.createContext({
    localStorage: { getItem: () => state, setItem: (_, s) => (state = s) },
    document: { querySelectorAll: () => [], getElementById: () => ({ classList: { toggle() {} } }) },
    setInterval: () => {},
    navigator: {},
  });
  for (const file of ['engine.js', 'xp.js', 'rewards.js', 'shop.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../site/play', file), 'utf8'), scope);
  }
  return { run: (src) => vm.runInContext(src, scope), load: () => JSON.parse(state) };
}
test('Legacy save survives daily claims, missed days and reloads', () => {
  const old = {
    coins: 120,
    unlocked: 7,
    weapon: 'sawn',
    weapons: ['pistol', 'sawn'],
    best: { 0: 14 },
    skins: { sawn: ['std', 'gold'] },
    skin: { sawn: 'gold' },
  };
  const m = model(old);
  for (let i = 1; i <= 7; i++) {
    assert.equal(m.run('claim(' + i + ')'), true);
    assert.equal(model(m.load()).run('claim(' + i + ')'), false);
  }
  assert.deepEqual(m.load(), {
    ...old,
    cans: 0,
    ads: { day: -1, n: 0 },
    losses: 0,
    mags: { pistol: 20, sawn: 20 },
    coins: 220,
    claim: 7,
    streak: 7,
    boxes: 0,
    chests: Array(9).fill('common'),
    legend: false,
    sound: true,
    xp: 410,
    ach: ['first', 'gun', 'gold'],
    stat: {},
    opened: {},
  });
  assert.equal(m.run('claim(6)'), false);
  m.run('claim(8);claim(9);claim(11)');
  assert.equal(m.load().streak, 1);
});
test('A chest grants only unowned skins of its rarity for purchased weapons, then coins', () => {
  const m = model({ boxes: 1, chests: ['legendary', 'legendary', 'legendary', 'legendary', 'epic', 'rare'] });
  assert.equal(m.run('SV.chests[0]'), 'common');
  m.run('Math.random=()=>0');
  for (let i = 0; i < 5; i++) m.run('drawPrize()');
  assert.deepEqual(m.load().skins.pistol, ['std', 'rust', 'camo', 'khokhloma', 'ice', 'gold']);
  assert.equal(m.load().coins, 0);
  m.run('drawPrize()');
  assert.equal(m.load().coins, 50);
  m.run('drawPrize()');
  assert.equal(m.load().coins, 55);
  assert.equal(m.run('drawPrize()'), null);
});
test('All levels and weapon configurations can start and reload', () => {
  const m = model({ weapons: ['pistol', 'sawn', 'smg', 'rifle', 'flare', 'flame'] });
  m.run('for(const w of WEAP)SV.mags[w.id]=99');
  assert.equal(m.run('LV.length'), 30);
  assert.equal(m.run('WEAP.length'), 6);
  assert.equal(m.run('SKINS.length'), 6);
  assert.equal(
    m.run(`LV.every(l=>WEAP.every(w=>{
 const g=new Game(l,false,w)
 g.update(.01)
 if(!g.things.length)return false
 g.things=[];g.next=Infinity;g.ammo=1;g.shoot()
 if(g.reload!==w.reload)return false
 g.update(w.reload+.001)
 return g.ammo===w.mag
 }))`),
    true,
  );
});
test('Upgrades require ownership, funds and a remaining rank', () => {
  const m = model({ coins: 24 });
  assert.equal(m.run("buyUpgrade('pistol','mag')"), false);
  m.run('SV.coins=1500');
  assert.equal(m.run("buyUpgrade('rifle','mag')"), false);
  assert.equal(m.run("buyUpgrade('pistol','damage')"), false);
  assert.equal(m.run("upgradePrices.every(()=>buyUpgrade('pistol','mag'))"), true);
  assert.equal(m.run("buyUpgrade('pistol','mag')"), false);
  assert.equal(m.load().coins, 1050);
  assert.equal(m.run("[0,1,2,3,4,5].map(n=>upgradePrice('flare',n)).join()"), '115,180,340,495,900,');
  const loaded = model(m.load());
  assert.equal(loaded.run('new Game(LV[0]).ammo'), 14);
  assert.equal(loaded.run("weaponStats(wById('rifle')).mag"), 5);
  assert.equal(loaded.run('new Game(LV[0]).weapon.reload'), 1.2);
});
test('Each weapon gains ammo, faster reload and a shorter shot interval after reload of save', () => {
  for (const id of ['pistol', 'sawn', 'smg', 'rifle', 'flare', 'flame']) {
    const m = model({ coins: 0, weapons: [id], weapon: id });
    m.run('SV.coins=3*upgradePrice(SV.weapon,0)');
    assert.equal(m.run('upgradeTypes.every(key=>buyUpgrade(SV.weapon,key))'), true);
    assert.equal(m.load().coins, 0);
    const loaded = model(m.load());
    loaded.run('const base=wById(SV.weapon),g=new Game(LV[0],false,base);g.next=Infinity');
    assert.equal(
      loaded.run('g.ammo>base.mag && g.weapon.damage===base.damage && g.weapon.range===base.range'),
      true,
    );
    loaded.run('g.shoot();g.shoot()');
    assert.equal(loaded.run('g.ammo===g.weapon.mag-1 && g.cd<1/base.rate'), true);
    loaded.run('g.update(g.cd+.001);g.shoot()');
    assert.equal(loaded.run('g.ammo===g.weapon.mag-2'), true);
    loaded.run('g.update(g.cd+.001);g.ammo=1;g.shoot()');
    assert.equal(loaded.run('g.reload>0 && g.reload<base.reload'), true);
    loaded.run('g.update(g.reload-.01);g.shoot()');
    assert.equal(loaded.run('g.ammo'), 0);
    loaded.run('g.update(.011);g.shoot()');
    assert.equal(loaded.run('g.ammo===g.weapon.mag-1'), true);
  }
});
test('Each gait uses 64 cells, loops, and stays in bounds across different refresh rates', () => {
  const canvas = {
    clientWidth: 390,
    clientHeight: 844,
    getContext: () => ({ setTransform() {} }),
    addEventListener() {},
  };
  const scope = vm.createContext({
    document: { querySelectorAll: () => [], getElementById: () => canvas, createElement: () => canvas },
    devicePixelRatio: 2,
    addEventListener() {},
  });
  for (const file of ['engine.js', 'scene.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../site/play', file), 'utf8'), scope);
  }
  const run = (source) => vm.runInContext(source, scope);
  for (const gait of ['hero', 'runner', 'walker', 'babka', 'fat']) {
    const sheet = run('gaits.' + gait + '.sheet');
    assert.ok(fs.existsSync(path.join(__dirname, '../site/play/art', sheet + '.webp')));
    const poses = run('Array.from({length:64},(_,i)=>pose(gaits.' + gait + ',(i+.5)/64))');
    assert.deepEqual(
      [...poses].sort((a, b) => a - b),
      Array.from({ length: 64 }, (_, i) => i),
    );
    for (const fps of [30, 60, 120]) {
      const frames = run(
        'Array.from({length:1+2*' + fps + '},(_,i)=>pose(gaits.' + gait + ',i/' + fps + '))',
      );
      assert.equal(frames[0], frames.at(-1));
      assert.ok(frames.every((n) => n >= 0 && n < 64));
    }
  }
  assert.ok(
    run(
      "[['walker',.9,2.1],['runner',6,10],['babka',2.8,5.2],['fat',.3,.8]].every(([type,a,b])=>enemyCycle({type,v:a,seed:0},1)<enemyCycle({type,v:b,seed:0},1))",
    ),
  );
});
test('Every weapon has a picture for every skin and a grip point', () => {
  const scope = vm.createContext({ localStorage: { getItem: () => null }, document: {}, navigator: {} });
  for (const file of ['engine.js', 'guns.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../site/play', file), 'utf8'), scope);
  }
  const keys = vm.runInContext("WEAP.flatMap(w=>SKINS.map(s=>w.id+'_'+s.id)).join()", scope).split(',');
  for (const key of keys) {
    assert.ok(fs.existsSync(path.join(__dirname, '../site/play/art/guns', key + '.webp')), key);
  }
  assert.equal(vm.runInContext('WEAP.every(w=>gunGrip[w.id]?.length===2)', scope), true);
});
test('Skin rarities and chest odds', () => {
  const m = model();
  assert.equal(m.run('SKINS.map(s=>s.rarity.id).join()'), 'common,rare,epic,legendary,legendary,legendary');
  const near = (got, want, name) => assert.ok(Math.abs(got - want) < 0.012, name + ' ' + got);
  const N = 40000;
  for (const [type, skin, tier] of [
    ['common', 0.1, 'rare'],
    ['rare', 0.07, 'rare'],
    ['epic', 0.05, 'epic'],
    ['legendary', 0.1, 'legendary'],
  ]) {
    const got = m.run(
      `var n=0;for(let i=0;i<${N};i++){SV.skins={};SV.chests=['${type}'];const p=drawPrize();if(p.s){n++;if(p.s.rarity.id!=='${tier}')throw 1}}n`,
    );
    near(got / N, skin, type);
  }
  m.run('SV.legend=true');
  for (const [level, want] of [
    [0, { common: 0.15, rare: 0.5, epic: 0.35, legendary: 0 }],
    [7, { common: 0.15, rare: 0.5, epic: 0.35, legendary: 0 }],
    [8, { common: 0.59, rare: 0.3, epic: 0.1, legendary: 0.01 }],
  ]) {
    const got = m.run(`var h={};for(let i=0;i<${N};i++){const c=rollChest(${level});h[c]=(h[c]||0)+1}h`);
    for (const type in want) near((got[type] || 0) / N, want[type], level + type);
  }
});
test('Levels 1-8 give exactly one legendary chest, evenly spread', () => {
  const m = model();
  const at = m.run(`var at=Array(8).fill(0);for(let k=0;k<8000;k++){SV.best={};SV.legend=false;let n=0;
    for(let i=0;i<8;i++){SV.best[i]=1;if(rollChest(i)==='legendary'){n++;at[i]++}}if(n!==1)throw new Error('got '+n)}at`);
  for (const n of at) assert.ok(n > 850 && n < 1150, String(at));
  // старое сохранение без гарантированного сундука получает его один раз
  const old = model({ best: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1 } });
  assert.deepEqual(old.load().chests, ['legendary']);
  assert.deepEqual(model(old.load()).load().chests, ['legendary']);
});
test('Every level is a little harder than the previous one and matches the app', () => {
  const m = model();
  assert.equal(
    m.run(`LV.every((l,i)=>{const p=LV[i-1];return !p||l.speed>p.speed&&l.length>p.length&&l.gap<=p.gap&&
      ['two','runner','babka','dark'].every(k=>l[k]>=p[k])})`),
    true,
  );
  const dart = fs.readFileSync(path.join(__dirname, '../lib/levels.dart'), 'utf8');
  const app = [...dart.matchAll(/Level\((\d+), '(.+?)', (.+?)\)/g)].map((r) => [r[2], ...r[3].split(',').map(Number)]);
  const web = m.run('JSON.stringify(LV.map(l=>[l.name,l.length,l.speed,l.gap,l.two,l.runner,l.babka,l.dark]))');
  assert.deepEqual(app, JSON.parse(web));
});

test('Side routes keep independent progress and leave the campaign intact', () => {
  const { run, load } = model({ unlocked: 7, best: { 0: 12 } });
  for (const id of ['snow', 'forest']) {
    assert.equal(run(`routes.${id}.levels.length`), 30);
    assert.equal(run(`progress('${id}').unlocked`), 1);
    assert.ok(run(`routes.${id}.levels.every((l,i) => l.area === '${id}' && l.index === i &&
      new Game(l,false,WEAP[0]).lv === l)`));
    run(`progress('${id}').unlocked = 2; save()`);
  }
  assert.equal(load().unlocked, 7);
  assert.deepEqual(load().best, { 0: 12 });
  assert.equal(model(load()).run("progress('forest').unlocked"), 2);
});

test('Courier locks a lane, can be interrupted only before release and throws once', () => {
  for (const [action, result] of [['', 'pack'], ['g.move(1)', 'run'],
    ['enemy.dieT=0', 'run'], ['advance(55); enemy.dieT=0', 'pack']]) {
    const { run } = model();
    run(`function onEnd() {}
      const g = new Game(LV[2]), enemy = g.zombie(PZ + 24, 0, 'courier', 7, 2);
      g.things.push(enemy);
      g.next = 500;
      function advance(n) { while(n--) g.update(0.01); }
      advance(2);`);
    assert.equal(run('g.delivery.target'), 0);
    run(action + '; advance(155)');
    assert.equal(run('g.killer || g.state'), result);
    assert.equal(run('g.delivery'), null);
  }
});

test('Super granny lunges once into the adjacent player lane just before impact', () => {
  for (const index of [3, 29]) {
    const { run } = model();
    run(`function onEnd() {}
      const g = new Game(LV[${index}]), speed = g.lv.speed + 4;
      const b = g.zombie(PZ + 0.5 + speed, 1, 'babka', 4, 3);
      b.superBabka = true;
      g.things = [b];
      g.next = 2000;
      g.lane = 2; g.px = laneX(2);
      function tick(n) { while(n--) g.update(0.01); }
      tick(50);`);
    assert.equal(run('b.switched'), false);
    assert.equal(run('tick(8); b.lane'), 2);
    assert.equal(run('tick(20); b.x > 1.6'), true);
    assert.equal(run('g.move(-1); tick(40); g.state'), 'run');
    assert.equal(run('b.lane'), 2);
  }
});

test('Super granny avoids both lanes of a nearby heavy zombie', () => {
  const { run } = model();
  assert.equal(run(`
    const g = new Game(LV[3]);
    const b = g.zombie(PZ+6, 0, 'babka', 4, 3);
    b.superBabka = true;
    const heavy = g.zombie(PZ+12, 1, 'fat', 0.5, 6);
    heavy.fat = true;
    g.things = [b, heavy];
    g.next = 2000;
    g.update(0.01);
    b.switched && b.lane === 0;
  `), true);
});

test('Pyro replaces the courier in winter, other routes keep their thresholds', () => {
  const { run } = model();
  // Force eligible granny waves so random rolls cannot hide a threshold error.
  run('Math.random = () => 0.5');
  for (const [area, index, courier, pyro, superGranny] of run(`
    Object.entries(routes).flatMap(([area, route]) => route.levels.map(lv => {
      const g = new Game({ ...lv, babka: 1 });
      g.dist = lv.length;
      g.spawn();
      return [area, lv.index, g.things.some(t => t.type === 'courier'),
        g.things.some(t => t.type === 'pyro'), g.things.some(t => t.superBabka)];
    }))
  `)) {
    assert.equal(pyro, area === 'snow' && index >= 9, area + ' pyro ' + index);
    assert.equal(courier, area === 'alley' && index >= 9, area + ' courier ' + index);
    assert.equal(superGranny, (area === 'alley' || area === 'snow') && index >= 15, area + ' granny ' + index);
  }
});

test('Officers start at level 20 and a dead officer cannot signal', () => {
  const { run } = model();
  run('function onEnd() {}');
  for (const index of [18, 19, 29]) {
    assert.equal(run(`(() => {
      const g = new Game(LV[${index}]);
      g.dist = g.lv.length;
      g.spawn();
      return g.things.some(t => t.type === 'cop');
    })()`), index >= 19);
  }
  assert.equal(run(`
    SV.mags.flare = 5;
    const g = new Game(LV[19],false,WEAP[4]);
    g.next = 2000;
    g.things = [g.zombie(9,1,'cop',4.5,4)];
    g.shoot();
    for(let i=0;i<80;i++) g.update(.01);
    g.kills === 1 && g.whistleAt === Infinity && g.state === 'run';
  `), true);
});

test('Passing a living officer doubles zombie movement for exactly five seconds', () => {
  const { run } = model();
  run(`
    function onEnd() {}
    const g = new Game(LV[19]), enemy = g.zombie(400,0,'runner',8,1);
    g.next = 2000;
    g.things = [g.zombie(4,0,'cop',4.5,4),enemy];
    function tick(n) { while(n--) g.update(.01); }
    tick(50);
  `);
  assert.ok(run('g.boostLeft > 4.8 && g.boostLeft < 5'));
  run("const late = g.zombie(350,2,'walker',2,1); g.things.push(late); const pos = enemy.wz; tick(100)");
  assert.ok(run('Math.abs(pos - enemy.wz - 16) < 1e-8 && Math.abs(350 - late.wz - 4) < 1e-8'));
  run('tick(450)');
  assert.ok(run('g.boostLeft === 0 && Math.abs(400 - enemy.wz - 8 * (6 + 5)) < 1e-8'));
  assert.ok(run('Math.abs(g.dist - g.lv.speed * 6) < 1e-8'));
});

test('A boosted runner cannot skip the player at 20 fps', () => {
  assert.equal(model().run(`
    function onEnd() {}
    const g = new Game(LV[29]);
    g.whistleAt = 0;
    g.things = [g.zombie(PZ + .6,1,'runner',10,1)];
    g.update(.05);
    g.killer;
  `), 'runner');
});

test('Bottle throwers appear only from level 13', () => {
  const { run } = model();
  for (const index of [11,12,29]) {
    assert.equal(run(`(() => {
      const g = new Game(LV[${index}]);
      g.dist = g.lv.length;
      g.spawn();
      return g.things.some(t => t.type === 'drunk');
    })()`), index >= 12);
  }
});

test('Courier flashes twice then pauses, bottle hits in half the time', () => {
  const { run } = model();
  assert.ok(run(`
    [0,.08,.12,.19,.24,.28,.45,.75].map(age =>
      Number(warningVisible({age, owner:{type:'courier'}}))).join('') === '11011000'
  `));
  assert.ok(run('throws.drunk.aim * 2 === throws.courier.aim && throws.drunk.flight * 2 === throws.courier.flight'));
});

test('Bottle reverses movement for five seconds only on hit, including after thrower dies', () => {
  for (const action of ['hit','dodge','interrupt','late']) {
    const { run } = model();
    run(`function onEnd() {}
      const g = new Game(LV[24]), enemy = g.zombie(28,0,'drunk',4,4);
      g.things.push(enemy); g.next=2000;
      function tick(n) { while(n--) g.update(.01); }
      tick(2);`);
    if (action === 'dodge') run('g.move(1)');
    if (action === 'interrupt') run('enemy.dieT=0');
    run('tick(30)');
    if (action === 'late') run('enemy.dieT=0');
    run('tick(22)');
    assert.equal(run('g.state'), 'run');
    if (action === 'dodge' || action === 'interrupt') {
      assert.equal(run('g.drunkUntil'), 0);
    } else {
      assert.ok(run('g.drunkUntil - g.t > 4.95 && g.drunkUntil - g.t <= 5'));
      assert.equal(run('g.move(-1); g.lane'), 2);
      assert.equal(run('tick(500); g.move(-1); g.lane'), 1);
      assert.equal(run('g.state'), 'run');
    }
  }
});

test('Chests cost canned stew, cans come only from the platform', async () => {
  const m = model({ coins: 9999, cans: 64 });
  assert.equal(m.run("buyChest('legendary')"), true);
  assert.equal(m.run("buyChest('common')"), false);
  assert.equal(m.load().cans, 4);
  assert.equal(m.load().coins, 9999);
  assert.deepEqual(m.load().chests, ['legendary']);
  // без площадки банки не начисляются
  assert.equal(await m.run('buyPack(CAN_PACKS[0])'), false);
  // недосмотренный ролик не даёт ничего, досмотренный — одну банку, не больше трёх в день
  m.run('platform.ad = async () => false');
  assert.equal(await m.run('watchAd()'), false);
  assert.equal(m.load().cans, 4);
  m.run('platform.ad = async () => true');
  for (let i = 0; i < 5; i++) assert.equal(await m.run('watchAd()'), i < 3);
  assert.equal(m.load().cans, 7);
  // ни победы, ни сундуки, ни ежедневный бонус банок не дают
  m.run("claim(1);SV.chests=['common','rare','epic','legendary'];for(let i=0;i<4;i++)drawPrize()");
  assert.equal(m.load().cans, 7);
  assert.equal(m.run('SKINS.some((s) => "price" in s)'), false);
});
test('Campaign introduces runners at 2, grannies at 3 and heavies at 5', () => {
  const { run } = model();
  run(`Math.random = () => 0.01;
    function firstEnemy(level) {
      const game = new Game(level);
      game.spawn();
      return game.things[0].type;
    }`);
  assert.equal(run("LV.slice(0,5).map(firstEnemy).join(',')"), 'walker,runner,babka,babka,fat');
  assert.equal(run("routes.snow.levels.slice(0,3).map(firstEnemy).join(',')"), 'walker,sled,bigfoot');
  assert.equal(run("firstEnemy(routes.forest.levels[0])"), 'runner');
});

test('Loss ads are off, but can follow every third loss across reloads', () => {
  const m = model();
  assert.equal(m.run('Array.from({ length: 9 }, () => countLoss()).some(Boolean)'), false);
  assert.equal(m.run('Array.from({ length: 7 }, () => countLoss(3)).map(Number).join("")'), '0010010');
  m.run('save()');
  assert.equal(model(m.load()).run('[countLoss(3), countLoss(3)].map(Number).join("")'), '01');
});
test('Preview always contains powers and respects the cap even with a winning power card', () => {
  const {run}=model({chests:['rare']});
  for (const [type,cap] of Object.entries({common:20,rare:30,epic:30,legendary:30})) {
    const reel=run(`reelItems('${type}',lockedSkins('${type}'))`);
    assert.ok(reel.slice(2,5).some(item=>item.powers));
    assert.ok(reel.slice(2,5).some(item=>item.s));
    assert.ok(reel.slice(2,5).some(item=>item.coins));
    assert.ok((reel.filter(item=>item.powers).length+1)*100<=cap*reel.length);
    assert.equal(run('SV.powers'),undefined);
    assert.equal(run('SV.chests.join()'),'rare');
  }
});
test('Shield prevents body and projectile hits and cannot be stacked', () => {
  const {run} = model({powers:{shield:2}});
  run(`function onEnd() {}
    const g = new Game(LV[0]); g.next=500;
    const z = g.zombie(PZ,1,'fat',1,5);
    z.fat = true; g.things.push(z);
    g.usePower('shield')`);
  assert.equal(run("g.usePower('shield')"),false);
  for (const type of ['drunk','courier']) {
    run(`g.delivery={owner:{type:'${type}'},launched:true,age:1,target:0,...throws.${type}};g.update(.01)`);
  }
  assert.equal(run('g.state'), 'run');
  assert.equal(run('g.drunkUntil'),0);
  assert.equal(run("charges('shield')"),1);
  assert.equal(run("g.t=5;g.things=[g.zombie(g.dist+PZ,1,'walker',1,2)];g.update(.01);g.state"),'dead');
});
test('Freeze stops movement and gait for five seconds even during a whistle', () => {
  for (const whistle of [0, 2, Infinity]) {
    const {run}=model({powers:{slow:1}});
    run(`
      const g=new Game(LV[0]), z=g.zombie(200,2,'runner',8,3);
      z.tx=0; g.things=[z];g.next=500;g.whistleAt=${whistle};
      g.usePower('slow');for(let i=0;i<39;i++)g.update(.125);
    `);
    assert.ok(run('z.wz===200 && z.x===1.8 && g.t+g.extraStride===0'));
    run('g.update(.25)');
    assert.equal(run('z.wz'), whistle === 2 ? 198 : 199);
    assert.ok(run('z.x<1.8 && Math.abs(g.dist-5.125*g.lv.speed)<.001'));
  }
});
test('Freeze interrupts aiming and prevents throws, lane switches and new whistles', () => {
  const {run}=model({powers:{slow:1}});
  run(`const g=new Game(LV[0]); g.next=500;
    const c=g.zombie(PZ+2,0,'courier',2,2), b=g.zombie(PZ+5,2,'babka',2,1);
    g.things=[c,b,g.zombie(PZ-1,0,'cop',1,1)];
    g.delivery={owner:c,launched:false,age:0,...throws.courier};
    g.usePower('slow'); g.update(.01)`);
  assert.ok(run('!g.delivery && !b.switched && !c.thrown && g.whistleAt===Infinity'));
});
test('Volley clears only the forward lane and magnet collects across all lanes', () => {
  const {run}=model({powers:{magnet:1,volley:1}});
  run(`const g=new Game(LV[0]); g.next=500;
    const heavy=g.zombie(45,0,'fat',1,10); heavy.fat=true; heavy.x=-.9;
    g.things=[heavy,g.zombie(22,1,'cop',4,4),g.zombie(18,2,'walker',1,1),
      ...[-1.8,0,1.8].map(x=>({coin:true,wz:6,x}))];
    g.usePower('volley');g.usePower('magnet');for(let i=0;i<40;i++)g.update(.01)`);
  assert.equal(run('g.kills'),2);
  assert.equal(run('g.coins'),5);
  assert.equal(run('g.ammo === g.weapon.mag'),true);
  assert.equal(run("g.t=16;g.things=[{coin:true,wz:g.dist+PZ,x:1.8}];g.update(.01);g.coins"),5);
});

test('A power prize never exceeds the total of its tier, persists and excludes other rewards', () => {
  for (const [type, range] of Object.entries({ common: [1, 2], rare: [1, 3], epic: [1, 4], legendary: [3, 4] })) {
    const m = model({ coins: 99 });
    const totals = new Set();
    for (let i = 0; i < 400; i++) {
      const p = m.run(`powerPrize('${type}')`);
      assert.deepEqual(Object.keys(p), ['powers']);
      assert.equal(new Set(p.powers.map((x) => x.id)).size, p.powers.length);
      totals.add(p.powers.reduce((sum, x) => sum + x.count, 0));
    }
    assert.deepEqual([Math.min(...totals), Math.max(...totals)], range, type);
    assert.equal(totals.size, range[1] - range[0] + 1);
    const shown = m.run(`Array.from({length:200},()=>reelItems('${type}',[])).flat().filter(x=>x.powers)
      .map(x=>x.powers.reduce((n,y)=>n+y.count,0))`);
    assert.ok(shown.every((n) => n >= range[0] && n <= range[1]));
    m.run(`SV.chests=['${type}'];var rolls=[.12];var old=Math.random;Math.random=()=>rolls.shift()??old();var won=drawPrize();Math.random=old`);
    const restored = model(m.load());
    assert.equal(m.load().coins, 99);
    assert.equal(m.load().chests.length, 0);
    for (const { id, count } of m.run('won.powers')) {
      assert.equal(restored.run(`charges('${id}')`), count);
      assert.equal(restored.run(`new Game(LV[0]).usePower('${id}')`), true);
      assert.equal(restored.load().powers[id], count - 1);
    }
  }
});

test('Exactly 20/30/30/30 of 100 rolls grant powers, unaffected by skin ownership', () => {
  for (const [type,skin,power] of [['common',10,20],['rare',7,30],['epic',5,30],['legendary',10,30]]) {
    for (const allOwned of [false,true]) {
      const {run}=model();
      const counts={coins:0, skin:0, powers:0};
      for(let i=0;i<100;i++) {
        const p=run(`SV.chests=['${type}'];SV.skins=${allOwned?'{pistol:SKINS.map(s=>s.id)}':'{}'};
          Math.random=()=>${(i+.5)/100}; drawPrize()`);
        counts[p.powers?'powers':p.s?'skin':'coins']++;
      }
      assert.equal(counts.powers,power);
      assert.equal(counts.skin,allOwned?0:skin);
      assert.equal(counts.coins,100-counts.skin-power);
    }
  }
});
test('Each power independently locks for five seconds after its effect ends', () => {
  for (const id of ['shield', 'slow', 'volley', 'magnet']) {
    const {run} = model({powers:{shield:2, slow:2, volley:2, magnet:2}});
    assert.ok(run(`const g = new Game(LV[0]), id = '${id}'; g.usePower(id)`));
    assert.ok(run('g.t = g.until[id]; g.powerWait(id) === 5 && !g.usePower(id)'));
    assert.ok(run('g.usePower(powerIds.find(key => key !== id))'));
    assert.ok(run('g.t += 4.999; !g.usePower(id) && charges(id) === 1'));
    assert.ok(run('g.t = g.until[id] + 5; g.usePower(id) && charges(id) === 0'));
  }
});

test('Jump scares distinguish courier contact from a lethal backpack throw', () => {
  const ctx = {setTransform() {}, fillRect() {}, drawImage(image) { this.images.push(image.name); }};
  const canvas = {clientWidth:390, clientHeight:844, getContext:()=>ctx, addEventListener() {}};
  const scope = vm.createContext({
    document: {querySelectorAll:()=>[], getElementById:()=>canvas, createElement:()=>canvas},
    devicePixelRatio:2, addEventListener() {},
  });
  for (const file of ['engine.js','scene.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../site/play', file), 'utf8'), scope);
  const portraits = {walker:'zombie', runner:'sprinter', babka:'babka', cop:'signal', janitor:'janitor',
    fat:'heavy', bigfoot:'bigfootFace', maiden:'maidenFace', skier:'skierFace', pyro:'pyroFace', sled:'sled', courier:'courierFace', pack:'pack', drunk:'drunkFace', frost:'frostFace'};
  for (const name of [...Object.values(portraits), 'snowWalker', 'snowFace', 'snowMenu', 'forestWalker', 'forestFace', 'forestMenu']) {
    assert.ok(fs.existsSync(path.join(__dirname, '../site/play/art', name + '.webp')));
    vm.runInContext(`art.${name} = {name:'${name}', width:640, height:960}`, scope);
  }
  for (const [killer, name] of Object.entries(portraits)) {
    ctx.images = [];
    vm.runInContext(`scream(.2, W, H, '${killer}')`, scope);
    assert.deepEqual(ctx.images, [name], killer);
    for (const area of ['snow', 'forest']) {
      ctx.images = [];
      vm.runInContext(`scream(.2, W, H, '${killer}', '${area}')`, scope);
      assert.deepEqual(ctx.images, [killer === 'walker' ? area + 'Face' : name], killer);
    }
  }
  for (const id of vm.runInContext('Object.keys(routes)', scope)) {
    assert.ok(vm.runInContext(`routes.${id}.levels.every(l =>
      enemyGait('walker', l.area).sheet === '${['snow','forest'].includes(id) ? id + 'Walker' : 'walker'}')`, scope));
  }
});

test('A magazine is spent by its first shot, so dying does not refund it', () => {
  const m = model({ coins: 100, weapons: ['pistol', 'rifle'], mags: { pistol: 2 } });
  m.run('function onEnd(){} var g=new Game(LV[0]);g.next=Infinity;');
  assert.equal(m.load().mags.pistol, 2);
  // один выстрел, смерть и рестарт
  m.run("g.shoot();g.state='dead';g=new Game(LV[0]);g.next=Infinity");
  assert.equal(m.load().mags.pistol, 1);
  assert.equal(m.run('g.ammo'), 4);
  // последняя обойма: списывается один раз, перезаряжать нечем
  m.run('for(let i=0;i<4;i++){g.cd=0;g.shoot()}g.update(5);g.cd=0;g.shoot()');
  assert.equal(m.run('[g.ammo,g.reload].join()'), '0,0');
  assert.equal(m.load().mags.pistol, 0);
  assert.equal(m.run('new Game(LV[0]).ammo'), 0);
  // перезарядка сама обойму не тратит, тратит первый выстрел из новой
  m.run("var r=new Game(LV[0],false,wById('rifle'));r.next=Infinity;for(let i=0;i<5;i++){r.cd=0;r.shoot()}r.update(r.reload+.001)");
  assert.equal(m.run('[r.ammo,SV.mags.rifle].join()'), '5,19');
  m.run('r.shoot();SV.mags.rifle=20;SV.mags.pistol=0;save()');
  assert.equal(m.load().mags.rifle, 20);
  assert.equal(m.run("buyMags('rifle',10)"), true);
  assert.equal(m.run("buyMags('pistol',50)"), true);
  assert.equal(m.run("buyMags('pistol',50)"), false);
  assert.equal(m.run("buyMags('sawn',10)"), false);
  assert.deepEqual([m.load().coins, m.load().mags.rifle, m.load().mags.pistol], [25, 30, 50]);
});

test('Ded Moroz spawns from the first winter level and only in winter', () => {
  const {run} = model();
  assert.ok(run(`Object.values(routes).every(route => route.levels.every(lv => {
    const g = new Game(lv);
    g.dist = lv.length;
    g.spawn();
    return g.things.some(z => z.type === 'frost') === (lv.area === 'snow');
  }))`));
});

test('Gifts share courier timing and lock only the two targeted lanes for five seconds', () => {
  for (const safe of [0,1,2]) for (const lane of [0,1,2]) {
    const {run} = model();
    run(`const g = new Game(routes.snow.levels[0]);
      g.next = Infinity;
      const z = g.zombie(PZ + 14, 0, 'frost', 4, 3);
      g.things = [z];
      g.lane = ${lane}; g.px = laneX(g.lane);
      Math.random = () => (${safe} + .5) / 3;
      g.update(.01);
      const shot = g.delivery;`);
    assert.ok(run(`shot.targets.length === 2 && new Set(shot.targets).size === 2 &&
      !shot.targets.includes(laneX(${safe})) &&
      ['aim','flight','approach'].every(key => shot[key] === throws.courier[key])`));
    assert.ok(run('g.updateDelivery(.51); !shot.launched'));
    assert.ok(run('g.updateDelivery(.01); shot.launched && z.thrown'));
    assert.ok(run('g.updateDelivery(.48); !g.delivery && g.state === "run"'));
    if (lane === safe) {
      assert.equal(run('g.laneLockUntil'), 0);
    } else {
      assert.ok(run(`g.t += 4.999; g.move(${lane === 2 ? -1 : 1}); g.lane === ${lane}`));
      assert.ok(run(`g.t = g.laneLockUntil; g.move(${lane === 2 ? -1 : 1}); g.lane !== ${lane}`));
    }
  }
});

test('Shield blocks gifts and killing Ded Moroz before release interrupts both throws', () => {
  for (const action of ['g.until.shield = 5', 'z.dieT = 0']) {
    const {run} = model();
    assert.ok(run(`const g = new Game(routes.snow.levels[0]);
      const z = g.zombie(PZ + 14, 0, 'frost', 4, 3);
      g.delivery = {...throws.frost, owner:z, targets:[0,1.8], age:0, launched:false};
      ${action};
      g.updateDelivery(1);
      g.laneLockUntil === 0 && !g.delivery && !!z.thrown === (z.dieT < 0)`));
  }
});

test('Chest descriptions list contents without odds', () => {
  const m = model();
  for (const type of ['common', 'rare', 'epic', 'legendary']) assert.doesNotMatch(m.run(`chestText('${type}')`), /%|шанс/i);
  assert.equal(m.run("chestText('common')"), 'Может выпасть:\nРедкий скин\n5–30 монет\n1–2 ульты');
  m.run("SV.skins.pistol=['std','rust']");
  assert.equal(m.run("chestText('common')"), 'Может выпасть:\n5–30 монет\n1–2 ульты');
});

test('Winter has 30 levels with cycling scenes and evenly rising speed', () => {
  const { run } = model();
  const levels = JSON.parse(run('JSON.stringify(routes.snow.levels)'));
  assert.equal(new Set(levels.map((l) => l.name)).size, 30);
  levels.forEach((l, i) => {
    assert.equal(l.scene, i % 6);
    if (!i) return;
    assert.ok(Math.abs(l.speed - levels[i - 1].speed - 0.45) < 1e-9);
    assert.ok(Math.abs(l.rush - levels[i - 1].rush - 0.01) < 1e-9);
    assert.ok(l.length > levels[i - 1].length);
  });
  assert.equal(run("new Game(routes.snow.levels[29]).zombie(0,0,'runner',10,1).v"), 12.9);
  assert.equal(run("new Game(LV[29]).zombie(0,0,'runner',10,1).v"), 10);
});

test('Polar bears spawn only in winter starting at level eight', () => {
  const {run} = model();
  assert.ok(run(`Object.values(routes).every(route => route.levels.every(lv => {
    const g = new Game(lv);
    g.dist = lv.length;
    g.spawn();
    return g.things.some(z => z.type === 'bear') === (lv.area === 'snow' && lv.index >= 7);
  }))`));
});
test('Bear warns only its lane, leaps one second later and can be dodged or shielded', () => {
  for (const index of [7,29]) for (const action of ['stay','sidestep','shield','other']) {
    const {run} = model();
    run(`function onEnd() {}
      const g = new Game(routes.snow.levels[${index}]);
      const b = g.zombie(74, ${action === 'other' ? 0 : 1}, 'bear', 7, 4);
      g.things=[b]; g.next=Infinity;
      function advance(n){while(n--)g.update(.01)}
      for(let i=0;i<500 && b.windup == null;i++) advance(1);
      const start=g.t;`);
    assert.equal(run('b.windup'),1);
    assert.equal(run('g.roarAt === start'),action !== 'other');
    run('advance(99)');
    assert.ok(run('b.windup > 0 && !b.leapSpeed'));
    if(action === 'sidestep') run('g.move(1)');
    if(action === 'shield') run('g.until.shield=g.t+5');
    run('advance(1)');
    assert.ok(run('b.windup === 0 && b.leapSpeed > b.v && b.wz-g.dist-PZ < (g.lv.speed+b.v)*.8'));
    run('advance(30)');
    assert.equal(run('g.killer || g.state'),action === 'stay' ? 'bear' : 'run');
  }
});

test('Winter swaps runner rolls for sleds, without independent sled waves', () => {
  const {run} = model();
  assert.ok(run(`routes.snow.levels.every(lv => [0,1].every(runner => {
    const g = new Game({...lv, runner, babka:0});
    Math.random = () => .55;
    g.dist = lv.length; g.spawn();
    return !g.things.some(t => t.type === 'runner' || t.type === 'courier') &&
      g.things.some(t => t.type === 'sled' && t.v > 10 * lv.rush) === !!runner;
  }))`));
});
test('Pyro drops a stationary lethal trap that survives its owner and respects shields', () => {
  for (const action of ['hit','dodge','shield']) {
    const {run}=model();
    run(`function onEnd() {}
      const g = new Game(routes.snow.levels[9]);
      g.next=160; g.dist=100; g.frostAt=g.bearAt=Infinity;
      g.spawn();
      const p=g.things.find(t=>t.type==='pyro'), trap=g.crackers[0];
      g.next=Infinity; g.things=[p];`);
    assert.ok(run('trap.wz === p.wz && trap.x === p.x'));
    run(`g.kill(p); g.dist=trap.wz-PZ-.7;
      g.lane=${action==='dodge'?'(p.lane+1)%3':'p.lane'}; g.px=laneX(g.lane);
      g.until.shield=${action==='shield'?5:0};
      g.update(.05);g.update(.05)`);
    assert.equal(run('g.killer || g.state'),action==='hit'?'cracker':'run');
  }
});
test('Firework aims like a courier and hits only its original lane', () => {
  for (const dodge of [true,false]) {
    const {run}=model();
    run(`function onEnd() {}
      const g=new Game(routes.snow.levels[9]);g.next=Infinity;
      g.things=[g.zombie(PZ+28,0,'pyro',7,3)];
      g.update(.01);`);
    assert.ok(run('g.delivery.target===0 && g.delivery.aim===throws.courier.aim'));
    if(dodge) run('g.move(1)');
    run('for(let i=0;i<105;i++)g.update(.01)');
    assert.equal(run('g.killer || g.state'),dodge?'run':'firework');
  }
});

test('Winter replaces only ordinary grannies with skiers from level 3', () => {
  const {run} = model();
  assert.ok(run(`Object.values(routes).every(route => route.levels.every(lv => {
    Math.random = () => .5;
    const g = new Game({...lv, babka: lv.babka > 0 ? 1 : 0});
    g.dist = lv.length;
    g.spawn();
    return g.things.some(z => z.type === 'skier') === (lv.area === 'snow' && lv.index >= 2)
      && !g.things.some(z => lv.area === 'snow' && z.type === 'babka' && !z.superBabka);
  }))`));
});
test('Skier carves repeatedly, freezes mid-turn and holds the final approach', () => {
  for (const index of [2,29]) {
    const {run} = model();
    run(`Math.random = () => .5;
      const g=new Game(routes.snow.levels[${index}]), s=g.zombie(60,0,'skier',6,3);
      g.things=[s]; g.next=Infinity; g.until.shield=10;
      function advance(n){while(n--)g.update(.01)}
      advance(20);`);
    assert.ok(run('s.x > -1.8 && s.x < 0 && s.bank > 0'));
    assert.ok(run('const x=s.x; g.until.slow=g.t+.11; advance(10); s.x===x'));
    assert.ok(run('advance(85); s.lane===2 && s.x>0'));
    assert.ok(run('while(s.wz-g.dist>PZ+6)advance(1);const last=s.lane;advance(25);s.lane===last'));
  }
});
test('Skier waits when the adjacent lane is occupied by a heavy', () => {
  const {run}=model();
  assert.ok(run(`const g=new Game(routes.snow.levels[3]),s=g.zombie(46,2,'skier',6,3);
    const heavy=g.zombie(46,0,'fat',.5,8); heavy.fat=true;
    g.things=[s,heavy];g.next=Infinity;g.update(.05);
    s.lane===2 && s.x===1.8`));
});

test('Snow Maiden appears on outer lanes only in winter from level 17', () => {
  const {run}=model();
  assert.ok(run(`Object.values(routes).every(route=>route.levels.every(lv=>{
    const g=new Game(lv);g.dist=lv.length;g.spawn();
    const maidens=g.things.filter(t=>t.type==='maiden');
    return !!maidens.length === (lv.area==='snow' && lv.index>=16) && maidens.every(t=>t.lane!==1);
  }))`));
});
test('A kick from either side blocks every shot until restart but leaves powers and upgrades intact', () => {
  for (const lane of [0,2]) {
    const {run}=model({mags:{pistol:4},powers:{magnet:1},upgrades:{pistol:{mag:2}}});
    run(`const g=new Game(routes.snow.levels[16]);g.next=Infinity;
      g.things=[g.zombie(PZ+.3,${lane},'maiden',5,4)];
      g.update(.05)`);
    assert.ok(run('g.disarmed && g.kick && g.state==="run"'));
    assert.ok(run(`g.move(1);g.trigger=true;g.shoot();g.t+=10;g.update(.05);
      g.lane===2 && g.ammo===g.weapon.mag && magsOf("pistol")===4 && g.usePower("magnet")`));
    assert.ok(run(`const fresh=new Game(g.lv);fresh.shoot();
      !fresh.disarmed && fresh.weapon.mag===g.weapon.mag && fresh.ammo===fresh.weapon.mag-1`));
  }
});
test('Maiden cannot steal through a shield, freeze, death or two lanes. Direct contact is lethal', () => {
  for (const action of ['g.until.shield=1','g.until.slow=1','m.dieT=0','g.lane=2;g.px=1.8','g.lane=0;g.px=-1.8']) {
    const {run}=model();
    run(`function onEnd(){} const g=new Game(routes.snow.levels[29]);g.next=Infinity;
      const m=g.zombie(PZ+.3,0,'maiden',5,4);g.things=[m];${action};g.update(.05)`);
    assert.equal(run('g.disarmed'),false);
    assert.equal(run('g.killer || g.state'), action.includes('lane=0') ? 'maiden':'run');
  }
});

test('Only winter walkers roll a 15% snowball chance once at spawn', () => {
  const {run} = model();
  run("const g=new Game(routes.snow.levels[0]); Math.random=()=>.14999");
  assert.ok(run("g.zombie(18,0,'walker',1,1).snowball"));
  assert.ok(run("!g.zombie(18,0,'sled',1,1).snowball && !new Game(LV[0]).zombie(18,0,'walker',1,1).snowball"));
  assert.ok(run("Math.random=()=>.15; !g.zombie(18,0,'walker',1,1).snowball"));
});

test('Snow survives flight independently, wipes separately and expires after 20 seconds', () => {
  const {run} = model();
  run(`const g=new Game(routes.snow.levels[0]); g.next=Infinity; Math.random=()=>0;
    const z=g.zombie(PZ+12,0,'walker',1,1); g.things=[z];
    g.until.slow=.1; g.update(.05)`);
  assert.equal(run('g.snowballs.length'),0);
  assert.equal(run('g.update(.1); g.update(.05); g.snowballs.length'),1);
  run('g.kill(z); g.t=g.snowballs[0].impact; g.updateSnow(); const mark=g.splats[0]');
  assert.ok(run('mark.until===g.t+20 && !g.snowballs.length'));
  run('g.splats.push({until:g.t+30});g.wipeSnow(g.splats[1]);g.t+=19.999;g.updateSnow()');
  assert.ok(run('g.splats.length===1 && g.splats[0]===mark'));
  assert.equal(run('g.t=mark.until;g.updateSnow();g.splats.length'),0);
  assert.equal(run('g.until.shield=g.t+1;g.snowballs.push({impact:g.t});g.updateSnow();g.splats.length'),0);
});

test('Winter has no cops and replaces them with janitors from 21', () => {
  const {run} = model();
  assert.ok(run(`routes.snow.levels.every(lv => {
    const g = new Game(lv); g.dist = lv.length; g.spawn();
    return !g.things.some(t => t.type === 'cop') &&
      g.things.some(t => t.type === 'janitor') === (lv.index >= 20);
  })`));
});
test('Snow grows in four stages and absorbs even a flare without damage spilling through', () => {
  const {run} = model();
  run(`const g = new Game(routes.snow.levels[20],false,wById('flare'));
    const j = g.zombie(12,1,'janitor',2,3); g.things=[j];g.next=Infinity;g.ammo=2`);
  assert.equal(run('[35,25,15,8].map(x=>{g.advanceJanitor(j,x);return j.pile}).join()'),'1,2,4,6');
  assert.ok(run('g.shoot(); j.pile===0 && j.hp===2'));
  assert.ok(run('g.cd=0;g.shoot();g.update(.01);j.dieT>=0 && !g.snowman'));
});
test('Passing a janitor launches one snowman, ice lasts five seconds and shield blocks it', () => {
  const {run} = model();
  run(`const g=new Game(routes.snow.levels[20]);g.next=Infinity;
    const j=g.zombie(PZ+.6,0,'janitor',2,2);g.things=[j];g.update(.01)`);
  assert.ok(run('j.thrown && g.snowman && !g.rimeUntil'));
  assert.ok(run('g.t+=.56;g.updateSnow();!g.snowman && g.rimeUntil===g.t+5'));
  assert.ok(run('g.rimeUntil=0;g.until.shield=g.t+1;g.snowman={start:g.t-.6};g.updateSnow();!g.rimeUntil'));
});

test('Bigfoot keeps winter heavy stats and collision width, leaving one safe lane', () => {
  const {run} = model();
  run(`Math.random=()=>.01;
    function onEnd() {}
    function heavyRun(lane) {
      const g=new Game(routes.snow.levels[2]); g.spawn(); g.next=Infinity;
      const b=g.things[0]; g.things=[b]; b.wz=PZ+.1;
      g.lane=lane;g.px=laneX(lane);g.update(.01);return g;
    }`);
  assert.ok(run('const b=heavyRun(2).things[0]; b.fat && b.hp===14 && b.v===.305*1.02 && b.x===-.9'));
  assert.equal(run('[0,1,2].map(l=>heavyRun(l).state).join()'),'dead,dead,run');
});
test('Bigfoot stomps only once, respecting shield and freeze', () => {
  const {run} = model();
  run(`function setup(power) {
    const g=new Game(routes.snow.levels[2]); g.next=Infinity;
    g.things=[g.zombie(PZ+5,0,'bigfoot',.5,7)];
    if(power)g.until[power]=1;g.update(.01);return g;
  }`);
  assert.ok(run('const g=setup();const first=g.stomp;g.update(.05);first && g.stomp===first && g.lane===1'));
  assert.ok(run("!setup('shield').stomp && !setup('slow').stomp"));
});

test('Winter health changes preserve the other routes and untouched enemies', () => {
  const {run} = model();
  run(`let seed=77;
    Math.random = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296;
    function spawnedHP(lv) {
      const byType = {};
      for (let i=0; i<80; i++) {
        const g=new Game(lv);
        g.dist=lv.length;
        g.spawn();
        for (const z of g.things) if (!z.coin) byType[z.type]=z.hp;
      }
      return byType;
    }`);
  for (const area of ['alley','forest','snow']) {
    const levels = run(`routes.${area}.levels.map(spawnedHP)`);
    levels.forEach((hp,i) => {
      const snow = area === 'snow';
      assert.equal(hp.walker, area==='forest' ? 8+Math.floor(i/8) : snow ? 5+Math.floor(i/10) : 2+Math.floor(i/5));
      if (hp.fat) assert.equal(hp.fat,6+Math.min(12,Math.floor(i/2)));
      if (hp.babka) assert.equal(hp.babka,3+Math.floor(i/5));
      if (hp.courier) assert.equal(hp.courier,2+Math.floor(i/9));
      if (hp.drunk) assert.equal(hp.drunk,4);
      if (!snow) return;
      assert.equal(hp.frost,8+Math.floor(i/10));
      if (i>=16) assert.equal(hp.maiden,6);
      if (i>=20) assert.equal(hp.janitor,3);
      if (i>=2) {
        assert.equal(hp.bigfoot,14+Math.floor((i-2)/4));
        assert.equal(hp.skier,6+Math.floor((i-2)/10));
      }
      if (i>=7) assert.equal(hp.bear,14+Math.floor((i-7)/10));
      if (i>=9) assert.equal(hp.pyro,4+Math.floor((i-9)/9));
      if (i>=1) assert.equal(hp.sled,1+Math.floor(i/7));
    });
  }
});

test('Pyro joins a complete winter wave without changing its rolls or blocking all lanes', () => {
  const {run}=model();
  run(`function wave(roll, two, runner, babka, withPyro) {
    Math.random=()=>roll;
    const g=new Game({...routes.snow.levels[9], two, runner, babka});
    g.next=160; g.dist=83; g.frostAt=g.bearAt=Infinity;
    g.courierAt=withPyro ? 160 : Infinity;
    g.spawn();
    return g;
  }`);
  for (const params of ['.1,1,1,1','.5,0,0,1','.5,1,1,0','.5,1,0,0','.5,0,0,0']) {
    assert.ok(run(`(() => {
      const g=wave(${params},true), ref=wave(${params},false);
      const p=g.things.find(t=>t.type==='pyro');
      const other=g.things.filter(t=>!t.coin && t!==p);
      const used=new Set(g.things.filter(t=>!t.coin).flatMap(t=>t.fat?[t.lane,t.lane+1]:[t.lane]));
      return p && JSON.stringify(other)===JSON.stringify(ref.things.filter(t=>!t.coin)) &&
        used.size===2 && g.crackers[0].x===p.x && g.crackers[0].wz===p.wz &&
        g.things.filter(t=>t.coin).every(t=>!used.has(t.lane)) && g.next===ref.next;
    })()`),params);
  }
});

test('Scares distinguish every enemy, seasonal walker, super granny and projectile', () => {
  const {run}=model();
  const ids = run(`function onEnd() {}
  (() => {
    function cause(area,type,superBabka=false) {
      const g=new Game(routes[area].levels[0]);
      g.die(type,superBabka);
      return g.scare;
    }
    return [
      ...['walker','runner','fat','babka','cop','courier','drunk','pack'].map(t=>cause('alley',t)),
      ...['walker','frost','sled','skier','bigfoot','bear','pyro','maiden','janitor','firework','cracker'].map(t=>cause('snow',t)),
      cause('forest','walker'),cause('snow','babka',true)
    ];
  })();`);
  assert.equal(new Set(ids).size,21);
  const files=ids.map(id=>fs.readFileSync(path.join(__dirname,'../site/play/art/scares',id+'.wav')));
  assert.equal(new Set(files.map(w=>w.toString('base64'))).size,21);
  for(const w of files) assert.equal(w.toString('ascii',8,12),'WAVE');
});

test('Forest schedules all five debuts, scales HP and preserves five looping scenes',()=>{
  const {run}=model();
  assert.ok(run(`routes.forest.levels.every((lv,i)=>{
    const g=new Game(lv);g.dist=lv.length;g.spawn();
    const seen=g.things.filter(t=>!t.coin);
    return seen.filter(t=>t.type==='cannibal').every(t=>t.hp===10+Math.floor((i-2)/5)) &&
      lv.scene===i%5 && lv.index===i &&
      (!i || lv.length>routes.forest.levels[i-1].length && lv.speed>routes.forest.levels[i-1].speed) &&
      !seen.some(t=>['babka','fat','cop','courier','drunk'].includes(t.type)) &&
      Object.entries({yaga:2,cannibal:3,wolf:6,leshy:12,hunter:18}).every(([id,n])=>
        seen.some(t=>t.type===id)===(i+1>=n));
  })`));
});
test('Wolf transforms once and a slain cannibal releases five enemies in its two lanes',()=>{
  const {run}=model({mags:{pistol:3}});
  run(`const g=new Game(routes.forest.levels[5]);g.next=Infinity;
    const w=g.zombie(18,1,'wolf',4,10);g.things=[w];g.shoot()`);
  assert.ok(run("w.type==='werewolf' && w.v===20 && w.hp===18"));
  assert.ok(run("g.cd=0;g.shoot();w.v===20 && w.hp===17"));
  assert.ok(run(`const b=g.zombie(19,1,'cannibal',1,10);g.things=[b];g.kill(b);g.kill(b);
    g.things.length===6 && g.things.slice(1).every(t=>t.type==='vagrant' && t.lane>=1)`));
});
test('Passing Leshy protects new arrivals from gunfire, hunter and volley for five seconds',()=>{
  const {run}=model({mags:{pistol:3},powers:{volley:1}});
  run(`const g=new Game(routes.forest.levels[11]);g.next=Infinity;
    g.things=[g.zombie(PZ+.05,0,'leshy',3,12)];g.update(.01);
    const z=g.zombie(17,1,'walker',1,9);g.things=[z];g.shoot();
    g.shootHunter(g.zombie(28,1,'hunter',3,11))`);
  assert.ok(run("g.curseUntil===g.t+5 && z.hp===9 && z.dieT<0 && !g.usePower('volley')"));
  assert.ok(run("g.t=g.curseUntil;g.usePower('volley') && z.dieT===0"));
});
test('Hunter hits the closest intervening enemy first and stuns an exposed player for one second',()=>{
  const {run}=model({mags:{pistol:3},powers:{shield:1}});
  run(`const g=new Game(routes.forest.levels[17]);g.next=Infinity;
    const h=g.zombie(40,1,'hunter',3,11), a=g.zombie(17,1,'walker',1,8), b=g.zombie(23,1,'walker',1,8);
    g.things=[a,b,h];g.shootHunter(h)`);
  assert.ok(run('b.dieT===0 && a.dieT<0 && g.kills===0 && !g.stunUntil'));
  assert.ok(run(`g.things=[h];g.shootHunter(h);g.move(1);g.shoot();
    g.stunUntil===1 && g.lane===1 && g.lastShot<0 && !g.usePower('shield')`));
  assert.ok(run("g.t=1;g.move(1);g.shoot();g.lane===2 && g.lastShot===1 && g.usePower('shield')"));
});
test('The first clear pays full XP, repeats pay about 5% and each level needs more', () => {
  const m = model();
  assert.equal(m.run('SV.xp'), 0);
  for (const area of ['alley', 'snow', 'forest'])
    for (const i of [0, 10, 29]) {
      const full = m.run(`levelXP('${area}',${i},true)`),
        again = m.run(`levelXP('${area}',${i},false)`);
      assert.ok(Math.abs(again / full - 0.05) < 0.01, area + i);
    }
  let last = 0;
  for (let n = 1; n < 60; n++) {
    const need = m.run(`nextXP(${n})`);
    assert.ok(need > last);
    last = need;
  }
  assert.equal(m.run('rank(109).level'), 1);
  assert.equal(m.run('rank(110).level'), 2);
});
test('Only a win gives level XP and a run feeds the achievements', () => {
  const m = model();
  m.run(`const run=(state,first)=>finishRun({state,tally:{cop:2},kills:2,dist:400,coins:9,lastShot:-9,ammo:4,weapon:WEAP[0],lv:LV[0]},first)`);
  assert.equal(m.run(`run('dead',false).xp`), 0);
  assert.equal(m.run('SV.xp'), 0);
  m.run('SV.best[0]=9');
  const gain = m.run(`run('win',true)`);
  assert.equal(gain.xp, 60);
  assert.deepEqual([...gain.earned].map((a) => a.id), ['first', 'peace']);
  assert.equal(m.run('SV.xp'), 200);
  assert.equal(gain.level, 2);
  assert.equal(m.run(`run('win',false).xp`), 3);
  assert.equal(m.run('SV.xp'), 203);
  assert.equal(m.run('SV.stat.kill.cop'), 6);
});
test('Achievements are unique and each can be reached', () => {
  const m = model();
  assert.equal(m.run('new Set(ACH.map(a=>a.id)).size'), m.run('ACH.length'));
  assert.equal(m.run('ACH.filter(a=>a.value()>=a.goal).length'), 0);
});
test('Weapons need the player level first and coins second', () => {
  const m = model({ coins: 99999, xp: 0 });
  for (const [id, level] of Object.entries({ sawn: 3, smg: 6, flare: 9, rifle: 12, flame: 24 })) {
    const need = m.run(`{let s=0;for(let n=1;n<${level};n++)s+=nextXP(n);s}`);
    m.run('SV.xp=' + (need - 1));
    assert.equal(m.run(`buyWeapon('${id}')`), false, id);
    m.run('SV.xp=' + need);
    assert.equal(m.run(`buyWeapon('${id}')`), true, id);
  }
  m.run("SV.coins=0;SV.weapons=['pistol'];");
  assert.equal(m.run("buyWeapon('sawn')"), false);
  assert.equal(m.run("SV.mags.sawn"), 20);
});
test('Locations open by player level or for cans at any time', () => {
  const m = model({ cans: 260, xp: 0 });
  assert.equal(m.run("areaLock('alley')"), null);
  assert.ok(m.run("areaLock('snow')") && m.run("areaLock('forest')"));
  assert.equal(m.run("openArea('forest')"), true);
  assert.equal(m.load().cans, 110);
  assert.equal(m.run("areaLock('forest')"), null);
  assert.equal(m.run("openArea('snow')"), true);
  assert.equal(m.run("openArea('snow')"), false);
  assert.equal(m.load().cans, 10);
  const poor = model({ cans: 99, xp: 0 });
  assert.equal(poor.run("openArea('snow')"), false);
  assert.equal(poor.load().cans ?? 99, 99);
  const cleared = (n, area) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += poor.run(`levelXP('${area}',${i},true)`);
    return s;
  };
  // Одного прохождения без достижений чуть не хватает, с обычным набором хватает
  assert.ok(poor.run(`rank(${cleared(17, 'alley') + 550}).level`) >= 10);
  assert.ok(poor.run(`rank(${cleared(12, 'alley') + 550}).level`) < 11);
  assert.ok(poor.run(`rank(${cleared(30, 'alley') + 960}).level`) < 20);
  assert.ok(poor.run(`rank(${cleared(30, 'alley') + cleared(15, 'snow') + 960}).level`) >= 20);
});
test('An old save gets XP for cleared levels and keeps its open locations', () => {
  const best = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i, 5]));
  const m = model({ best, unlocked: 21 });
  assert.ok(m.run('SV.xp') >= 3100);
  assert.equal(m.run("areaLock('snow')"), null);
  const again = model(m.load());
  assert.equal(again.run('SV.xp'), m.run('SV.xp'));
});
test('The flamethrower burns neighbours like a rifle round and 50% harder in winter', () => {
  const m = model({ weapons: ['pistol', 'flame'], mags: { flame: 9 } });
  const left = (area, level) =>
    m.run(`{const g=new Game(${level},false,wById('flame'));g.next=Infinity;
      const z=(at,lane,type='fat')=>{const e=g.zombie(g.dist+at,lane,type,1,20);g.things.push(e);return e};
      const all=[z(12,1,'walker'),z(16,2,'walker'),z(11,0,'walker'),z(25,1,'walker'),z(13,2,'wolf')];
      g.shoot();all.map(e=>e.hp+e.type[0]).join()}`);
  assert.equal(left('alley', 'LV[4]'), '18w,18w,18w,20w,20w');
  assert.equal(left('snow', 'routes.snow.levels[4]'), '17w,17w,17w,20w,20w');
  assert.equal(m.run("damageIn(wById('rifle'),'snow')"), 2);
  assert.equal(m.run("wById('flame').price"), 9000);
});
test('Page scripts share one scope without clashing names', () => {
  const dir = path.join(__dirname, '../site/play');
  const files = [...fs.readFileSync(path.join(dir, 'index.html'), 'utf8').matchAll(/<script src="([\w.]+\.js)/g)].map((x) => x[1]);
  assert.ok(files.length >= 7);
  assert.doesNotThrow(() => new vm.Script(files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n')));
});

test('Ward introduces zombies one by one and sends special ones alone',()=>{
  const {run}=model();
  const first={wardWalker:1,cleaner:3,addict:5,xray:10,stretcher:14,gurney:16,defib:24};
  const timed=['addict','xray','stretcher','gurney','defib'];
  const met=new Set();
  for(let round=0;round<6;round++)
    for(const [index,gap,list] of run(`routes.ward.levels.map(lv=>{
      const g=new Game(lv); g.dist=lv.length; g.spawn();
      return [lv.index, lv.gap, g.things.filter(z=>!z.coin).map(z=>({type:z.type,at:z.wz,v:z.v}))];
    })`)) {
      const types=new Set(list.map(z=>z.type));
      for(const type of types){met.add(type);assert.ok(index+1>=first[type],type+' '+(index+1));}
      for(const type of timed)if(index+1>=first[type])assert.ok(types.has(type),type+' '+(index+1));
      list.sort((a,b)=>a.at-b.at);
      for(let i=1;i<list.length;i++){
        const [a,b]=[list[i-1],list[i]];
        assert.ok(b.at-a.at>=gap*.14,'side by side on '+(index+1));
        assert.ok(!(timed.includes(a.type)&&timed.includes(b.type)));
        if(timed.includes(a.type))assert.ok(b.at-a.at>=gap+15);
      }
    }
  assert.equal(met.size,7);
});
test('Addict syringe applies drunk + toxic visual effect, respects shield and dodge',()=>{
  for(const action of ['hit','shield','dodge','interrupt']){
    const {run}=model();
    run(`const g=new Game(routes.ward.levels[0]);g.next=Infinity;
      const z=g.zombie(PZ+17,1,'addict',4,4);g.things=[z];g.update(.02);`);
    assert.ok(run('g.delivery'));
    if(action==='interrupt') run('g.kill(z)');
    if(action==='dodge') run('g.move(1)');
    if(action==='shield') run('g.until.shield=5');
    run('for(let i=0;i<51;i++)g.update(.02)');
    assert.equal(run('g.drunkUntil>g.t'),action==='hit');
    assert.equal(run('g.tripUntil>g.t'),action==='hit');
    if(action==='hit')assert.ok(Math.abs(run('g.drunkUntil-g.t')-5)<.04);
  }
});
test('Cleaner throws wipeable rag splats with 10% chance, lasting 20s like snowballs',()=>{
  for(const shield of [0,5]){
    const {run}=model();
    run(`const g=new Game(routes.ward.levels[0]);g.next=Infinity;g.until.shield=${shield};
      const z=g.zombie(PZ+18,1,'cleaner',3,5);z.ragThrow=true;g.things=[z];g.update(.02);`);
    assert.equal(run('g.snowballs.length'),1);
    assert.equal(run('g.snowballs[0].kind'),'rag');
    run('for(let i=0;i<35;i++)g.update(.02)');
    assert.equal(run('g.splats.length'),shield?0:1);
    if(!shield){
      assert.equal(run('g.splats[0].kind'),'rag');
      assert.ok(Math.abs(run('g.splats[0].until-g.t')-20)<.2);
      assert.equal(run('g.wipeSnow(g.splats[0]);g.splats.length'),0);
    }
  }
  const {run}=model();
  run(`const g=new Game(routes.ward.levels[0]);g.next=Infinity;
    const z=g.zombie(PZ+18,1,'cleaner',3,5);z.ragThrow=false;g.things=[z];g.update(.02);`);
  assert.equal(run('g.snowballs.length'),0);
});
test('X-ray triggers 2s blackout, stretcher spawns third zombie, gurney rolls after death and defib revives',()=>{
  const {run}=model();
  run('function onEnd() {}');
  // X-ray flashes for 2s
  run(`const gx=new Game(routes.ward.levels[9]);gx.next=Infinity;
    const xr=gx.zombie(PZ+22,0,'xray',3,6);gx.things=[xr];gx.update(.02)`);
  assert.ok(run('gx.xrayUntil>gx.t && Math.abs(gx.xrayUntil-gx.t-2)<.05'));
  // Stretcher occupies 2 lanes and spawns wardWalker on death
  run(`const gs=new Game(routes.ward.levels[13]);gs.next=Infinity;
    const sr=gs.zombie(PZ+20,0,'stretcher',2.2,10);sr.fat=true;sr.x=sr.tx=-.9;gs.things=[sr];gs.kill(sr)`);
  assert.equal(run('gs.fallenStretchers.length'),1);
  assert.ok(run("gs.things.some(z=>z.type==='wardWalker' && z.dieT<0)"));
  // Gurney keeps rolling after death and kills player if not dodged
  run(`const gg=new Game(routes.ward.levels[15]);gg.next=Infinity;
    const gu=gg.zombie(PZ+4,1,'gurney',7.5,5);gg.things=[gu];gg.kill(gu)`);
  assert.ok(run('gu.rolling'));
  run('for(let i=0;i<25;i++)gg.update(.02)');
  assert.equal(run('gg.state'),'dead');
  assert.equal(run('gg.killer'),'gurney');
  // Defib revives killed hospital zombie
  run(`const gd=new Game(routes.ward.levels[23]);gd.next=Infinity;
    const df=gd.zombie(PZ+30,0,'defib',3,7), dead=gd.zombie(PZ+24,2,'wardWalker',3,3);
    dead.maxHP=3;gd.things=[df,dead];gd.kill(dead);gd.update(.02)`);
  assert.equal(run('dead.dieT'),-1);
  assert.ok(run('dead.revived && gd.reviveArcs.length===1'));
});
