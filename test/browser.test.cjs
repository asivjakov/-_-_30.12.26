const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function model(saved = {}) {
  let state = JSON.stringify(saved);
  const scope = vm.createContext({
    localStorage: { getItem: () => state, setItem: (_, s) => (state = s) },
    document: { getElementById: () => ({}) },
    setInterval: () => {},
    navigator: {},
  });
  for (const file of ['engine.js', 'rewards.js']) {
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
  assert.deepEqual(m.load(), { ...old, coins: 220, claim: 7, streak: 7, boxes: 9, sound: true });
  assert.equal(m.run('claim(6)'), false);
  m.run('claim(8);claim(9);claim(11)');
  assert.equal(m.load().streak, 1);
});
test('A chest grants only unowned skins of purchased weapons, then coins', () => {
  const m = model({ boxes: 6 });
  m.run('Math.random=()=>0');
  for (let i = 0; i < 5; i++) m.run('drawPrize(lockedSkins())');
  assert.equal(new Set(m.load().skins.pistol).size, 6);
  assert.equal(m.run('lockedSkins().length'), 0);
  m.run('drawPrize(lockedSkins())');
  assert.equal(m.load().coins, 5);
  assert.equal(m.run('drawPrize(lockedSkins())'), null);
  assert.equal(m.load().boxes, 0);
});
test('All levels and weapon configurations can start and reload', () => {
  const m = model();
  assert.equal(m.run('LV.length'), 15);
  assert.equal(m.run('WEAP.length'), 5);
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
