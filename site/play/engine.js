'use strict';
/* ================= ДАННЫЕ ================= */
const LV = [
  ['Гаражи', 260, 10.4, 26, 0, 0, 0, 0.25],
  ['Теплотрасса', 300, 11.2, 24, 0.15, 0, 0, 0.3],
  ['Промзона', 340, 12.0, 23, 0.25, 0.15, 0, 0.35],
  ['Пустырь', 380, 12.7, 22, 0.3, 0.2, 0.08, 0.4],
  ['Котельная', 410, 13.5, 21, 0.35, 0.25, 0.12, 0.45],
  ['Стройка', 440, 14.3, 20, 0.4, 0.3, 0.15, 0.5],
  ['Железка', 470, 15.1, 20, 0.45, 0.3, 0.18, 0.55],
  ['Лесополоса', 500, 15.9, 19, 0.5, 0.35, 0.2, 0.6],
  ['Заброшка', 530, 16.6, 19, 0.5, 0.4, 0.22, 0.62],
  ['Старое кладбище', 560, 17.4, 18, 0.55, 0.4, 0.25, 0.66],
  ['Овраг', 590, 18.2, 18, 0.6, 0.45, 0.25, 0.7],
  ['Туман', 620, 18.9, 17, 0.6, 0.5, 0.28, 0.78],
  ['Без фонарей', 650, 19.5, 17, 0.65, 0.5, 0.3, 0.85],
  ['Последний гараж', 680, 20.2, 16, 0.7, 0.55, 0.3, 0.86],
  ['Окраина', 720, 20.8, 16, 0.75, 0.6, 0.32, 0.88],
  ['Автокооператив', 740, 21.1, 15.93, 0.758, 0.606, 0.325, 0.883],
  ['Свалка', 760, 21.4, 15.86, 0.766, 0.612, 0.33, 0.887],
  ['Подстанция', 780, 21.7, 15.79, 0.774, 0.618, 0.335, 0.89],
  ['Очистные', 800, 22.0, 15.72, 0.782, 0.624, 0.34, 0.893],
  ['Депо', 820, 22.3, 15.65, 0.79, 0.63, 0.345, 0.897],
  ['Больничный двор', 840, 22.6, 15.58, 0.798, 0.636, 0.35, 0.9],
  ['Карьер', 860, 22.9, 15.51, 0.806, 0.642, 0.355, 0.903],
  ['Тоннель', 880, 23.2, 15.44, 0.814, 0.648, 0.36, 0.907],
  ['Старый рынок', 900, 23.5, 15.37, 0.822, 0.654, 0.365, 0.91],
  ['Мясокомбинат', 920, 23.8, 15.3, 0.83, 0.66, 0.37, 0.913],
  ['Метель', 940, 24.1, 15.23, 0.838, 0.666, 0.375, 0.917],
  ['Мёртвый квартал', 960, 24.4, 15.16, 0.846, 0.672, 0.38, 0.92],
  ['Чужой двор', 980, 24.7, 15.09, 0.854, 0.678, 0.385, 0.923],
  ['Последний подъезд', 1000, 25.0, 15.02, 0.862, 0.684, 0.39, 0.927],
  ['Домой', 1020, 25.3, 14.95, 0.87, 0.69, 0.395, 0.93],
].map(([name, length, speed, gap, two, runner, babka, dark], index) => ({
  index,
  name,
  length,
  speed,
  gap,
  two,
  runner,
  babka,
  dark,
}));
const WEAP = [
  ['pistol', 'Пистолет', 0, 1, 2.5, 4, 1.2, 32, 'pistol'],
  ['sawn', 'Обрез', 350, 3, 1.2, 2, 1.5, 20, 'shotgun'],
  ['smg', 'Пистолет-пулемёт', 1100, 1, 8, 6, 1.8, 36, 'smg'],
  ['rifle', 'Автомат', 5500, 2, 6, 5, 1.7, 55, 'rifle'],
  ['flare', 'Ракетница', 3500, 6, 0.9, 2, 1.0, 60, 'flare'],
  ['flame', 'Огнемёт', 9000, 2, 6, 5, 1.7, 50, 'flame'],
].map(([id, name, price, damage, rate, mag, reload, range, kind]) => ({
  id,
  name,
  price,
  damage,
  rate,
  mag,
  reload,
  range,
  kind,
}));
// Огонь накрывает и тех, кто рядом с целью: соседний ряд и несколько метров вокруг, с тем же уроном
const SPLASH = { flame: { x: 2, z: 6 } };
const WINTER_DAMAGE = { flame: 1.5 }; // множитель урона в Зимнике
const damageIn = (w, area) => w.damage * ((area === 'snow' && WINTER_DAMAGE[w.id]) || 1);
// Редкость скинов и сундуков
const RARITY = {
  common: { id: 'common', name: 'Обычный' },
  rare: { id: 'rare', name: 'Редкий' },
  epic: { id: 'epic', name: 'Эпический' },
  legendary: { id: 'legendary', name: 'Легендарный' },
};
const SKINS = [
  ['std', 'Заводской', 0x34343a, 0x6e727a, 0x6a4226, 0, 'common'],
  ['rust', 'Ржавчина', 0x7a3e1e, 0x8e5a36, 0x4a2a18, 1, 'rare'],
  ['camo', 'Камуфляж', 0x4a5a34, 0x5c6650, 0x3a4428, 2, 'epic'],
  ['khokhloma', 'Хохлома', 0x1a1414, 0xc8962a, 0x9e1a14, 3, 'legendary'],
  ['ice', 'Лёд', 0x8cbce0, 0xddeffa, 0x4a86b8, 4, 'legendary'],
  ['gold', 'Золото', 0xd8a82a, 0xf2d06a, 0x8a6414, 5, 'legendary'],
].map(([id, name, body, metal, wood, pattern, rarity]) => ({
  id,
  name,
  body,
  metal,
  wood,
  pattern,
  rarity: RARITY[rarity],
}));
const wById = (id) => WEAP.find((w) => w.id === id) || WEAP[0],
  sById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];

/* ================= СОХРАНЕНИЕ ================= */
// /play/?test — проверка магазина без денег, на копии прогресса
const TEST = typeof location !== 'undefined' && new URLSearchParams(location.search).has('test');
const MAIN_KEY = 'ne-oglyadyvaysya-v1',
  KEY = MAIN_KEY + (TEST ? '-test' : '');
const START_MAGS = 20; // подарок к каждому купленному оружию
let SV = {
  unlocked: 1,
  coins: 0,
  cans: 0, // банки тушёнки, донатная валюта
  ads: { day: -1, n: 0 }, // просмотры рекламы за день
  losses: 0, // проигрыши с последней рекламы
  best: {},
  weapon: 'pistol',
  weapons: ['pistol'],
  mags: {}, // запас обойм по id оружия
  skins: {},
  skin: {},
  boxes: 0, // сундуки из старых сохранений, при загрузке становятся обычными
  chests: [], // id редкости каждого неоткрытого сундука, последний открывается первым
  legend: false, // выдан ли гарантированный легендарный сундук за уровни 1–8
  claim: -1,
  streak: 0,
  sound: true,
  xp: null, // опыт, null — сохранение до появления опыта
  ach: [], // id полученных достижений
  stat: {}, // счётчики для достижений
  opened: {}, // локации, открытые за тушёнку
};
try {
  Object.assign(SV, JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(MAIN_KEY) || '{}'));
} catch (e) {}
if (SV.boxes > 0) SV.chests = [...Array(SV.boxes).fill('common'), ...SV.chests];
SV.boxes = 0;
for (const id of SV.weapons) SV.mags[id] ??= START_MAGS;
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(SV));
  } catch {
    document.getElementById('storage').hidden = false;
  }
}
const skinsOf = (w) => SV.skins[w] || ['std'],
  skinOf = (w) => SV.skin[w] || 'std';

// Цены ступеней для пистолета. Для остального оружия они умножаются
const upgradePrices = [25, 40, 75, 110, 200];
const upgradeFactor = { pistol: 1, sawn: 1.5, smg: 2.5, rifle: 4, flare: 4.5, flame: 5.5 };
// undefined, если ветка уже на максимуме
function upgradePrice(id, level) {
  return level < upgradePrices.length ? Math.round((upgradePrices[level] * upgradeFactor[id]) / 5) * 5 : undefined;
}
const magazineStep = { pistol: 2, sawn: 1, smg: 5, rifle: 5, flare: 1, flame: 5 };
const upgradeTypes = ['mag', 'reload', 'cooldown'];
// Обоймы: на уровне есть только купленные. Обойма списывается с первым выстрелом из неё,
// поэтому после смерти или рестарта начатая не возвращается
const magPrices = { pistol: 1, sawn: 2, smg: 2, rifle: 3, flare: 3, flame: 4 }; // монет за одну
const magPacks = [10, 50];
const magPackPrice = (id, count) => magPrices[id] * (count >= 50 ? count * 0.9 : count); // большая пачка дешевле
const magsOf = (id) => SV.mags[id] ?? 0;
function buyMags(id, count) {
  const price = magPackPrice(id, count);
  if (!SV.weapons.includes(id) || !magPacks.includes(count) || SV.coins < price) return false;
  SV.coins -= price;
  SV.mags[id] = magsOf(id) + count;
  save();
  return true;
}
function upgradeLevel(id, key) {
  const n = SV.upgrades?.[id]?.[key];
  return Number.isInteger(n) && n >= 0 && n <= upgradePrices.length ? n : 0;
}
function weaponStats(base, preview = null) {
  const rank = (key) => upgradeLevel(base.id, key) + (preview === key ? 1 : 0);
  return {
    ...base,
    mag: base.mag + rank('mag') * magazineStep[base.id],
    reload: base.reload * (1 - 0.1 * rank('reload')),
    rate: base.rate / (1 - 0.08 * rank('cooldown')),
  };
}
function buyUpgrade(id, key) {
  if (!SV.weapons.includes(id) || !upgradeTypes.includes(key)) return false;
  const level = upgradeLevel(id, key),
    price = upgradePrice(id, level);
  if (price === undefined || SV.coins < price) return false;
  SV.coins -= price;
  SV.upgrades ??= {};
  SV.upgrades[id] ??= {};
  SV.upgrades[id][key] = level + 1;
  save();
  return true;
}

/* ================= УТИЛИТЫ ================= */
const $ = (i) => document.getElementById(i);
const hsh = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const C = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const laneX = (l) => (l - 1) * 1.8;
const vib = (ms) => {
  try {
    navigator.vibrate && navigator.vibrate(ms);
  } catch (e) {}
};

/* ================= ЛОГИКА ================= */
const PZ = 2.6;
const shovelArmor = [0, 1, 2, 4, 6];
function winterHP(level, first, base, every) {
  return base + Math.floor((level - first) / every);
}
const courierTiming = { aim: 0.52, flight: 0.48, approach: 1.32 };
const wardTypes = {
  wardWalker: {first:1, hp:3, v:3, sound:'walker'},
  addict:     {first:1, hp:4, v:4, sound:'drunk', at:55, interval:135},
  cleaner:    {first:1, hp:5, v:3, sound:'babka', at:100, interval:145},
  warden:     {first:3, hp:5, v:3.2, sound:'babka', at:85, interval:165},
  xray:       {first:10, hp:6, v:3, sound:'cop', at:115, interval:175},
  stretcher:  {first:14, hp:10, v:2.2, sound:'cannibal', fat:true, at:145, interval:195},
  gurney:     {first:16, hp:5, v:7.5, sound:'runner', at:165, interval:160},
  defib:      {first:24, hp:7, v:3, sound:'cop', at:185, interval:180},
};
// Door jambs sit at fixed phases of the same 20 m loop as the wall texture.
function nextWardDoor(after, length) {
  const side = Math.random() < .5 ? -1 : 1;
  const door = Math.ceil(after / 20) * 20 + (side < 0 ? 3 : 7);
  return door < length - 26 ? {door, side} : null;
}
const throws = {
  addict: courierTiming,
  courier: courierTiming,
  pyro: courierTiming,
  frost: courierTiming,
  drunk: { aim: 0.26, flight: 0.24, approach: 0.97 },
};
function warningVisible(shot) {
  return shot.owner.type === 'drunk' ? shot.age < shot.aim :
    shot.age < 0.09 || (shot.age >= 0.16 && shot.age < 0.25);
}
const powers = {
  shield: { name: 'Щит', seconds: 5, tip: 'Защита от зомби и бросков · 5 с' },
  slow: { name: 'Заморозка', seconds: 5, tip: 'Зомби замирают на месте · 5 с' },
  volley: { name: 'Град стрел', seconds: 0.6, tip: 'Залп по всему ряду впереди' },
  magnet: { name: 'Магнит', seconds: 15, tip: 'Монеты со всех полос · 15 с' },
};
const powerCooldown = 5;
const powerIds = Object.keys(powers);
const charges = id => SV.powers?.[id] ?? 0;

function scareName(type, area) {
  if (area === 'ward' && wardTypes[type]) return wardTypes[type].sound;
  if (type === 'walker' && (area === 'snow' || area === 'forest')) return area + 'Walker';
  return type;
}

class Game {
  constructor(lv, demo = false, baseWeapon = WEAP[0]) {
    const weapon = weaponStats(baseWeapon);
    Object.assign(this, {
      lv,
      demo,
      weapon,
      t: 0,
      dist: 0,
      px: 0,
      danger: 0,
      endT: 0,
      lane: 1,
      coins: 0,
      kills: 0,
      tally: {}, // убитые по типам
      state: 'run',
      things: [],
      tripUntil: 0, ragUntil: 0,
      gates: [],
      wardenShoutUntil: 0,
      xrayUntil: 0,
      xrayFlashAt: -9,
      fallenStretchers: [],
      reviveArcs: [],
      hand: lv.area === 'ward' && lv.index >= 2 ? nextWardDoor(60, lv.length) : null,
      encounters: lv.area === 'ward' ? Object.entries(wardTypes)
        .filter(([, e]) => e.at && lv.index+1 >= e.first)
        .map(([type,e]) => ({type, ...e})) : lv.area === 'forest' ? forestEncounters(lv.index+1) : [],
      curseUntil: 0, stunUntil: 0, hunterShot: null,
      next: 34,
      delivery: null,
      snowballs: [],
      snowman: null,
      rimeUntil: 0,
      splats: [],
      until: { shield: 0, slow: 0, volley: 0, magnet: 0 },
      laneLockUntil: 0,
      maidenAt: 180,
      disarmed: false,
      kick: null,
      crackers: [],
      frostAt: 95,
      bearAt: 150,
      roarAt: -1,
      stomp: null,
      drunkUntil: 0,
      drunkAt: 235,
      nextThrower: 0,
      grannyCount: 0,
      copAt: 165,
      whistleAt: Infinity,
      boostLeft: 0,
      extraStride: 0,
      courierAt: 90 + Math.random() * 45,
      ammo: demo || magsOf(weapon.id) > 0 ? weapon.mag : 0,
      fresh: true, // из заряженной обоймы ещё не стреляли
      reload: 0,
      cd: 0,
      lastShot: -9,
      trigger: false,
      tracers: [],
    });
  }
  powerWait(id) {
    const end = this.until[id];
    return end ? Math.max(0, end + powerCooldown - this.t) : 0;
  }
  usePower(id) {
    if (id === 'volley' && this.t < this.curseUntil) return false;
    if (this.t < this.stunUntil || this.demo || this.state !== 'run' || !powerIds.includes(id) ||
        charges(id) < 1 || this.powerWait(id) > 0) return false;
    SV.powers[id]--;
    SV.stat.powers = (SV.stat.powers ?? 0) + 1;
    save();
    this.until[id] = this.t + powers[id].seconds;
    // Interrupt aiming, but projectiles already in flight remain dangerous.
    if (id === 'slow' && !this.delivery?.launched) this.delivery = null;
    if (id === 'volley') {
      this.volleyX = laneX(this.lane);
      for (const th of this.things.slice()) {
        if (th.coin || th.dieT >= 0 || th.wz < this.dist + PZ - 0.3) continue;
        if (Math.abs(th.x - this.volleyX) <= (th.fat ? 1 : 0.9)) {
          th.hp = 0;
          th.hitT = 0.12;
          this.kill(th);
        }
      }
    }
    vib(35);
    return true;
  }
  kill(enemy, credited = true) {
    if (enemy.dieT >= 0) return;
    if (enemy.type === 'cannibal') {
      // Stagger the crowd along the two occupied lanes. Keep the third clear.
      for (let i=0; i<5; i++) {
        const lane = enemy.lane + i%2;
        const child = this.zombie(Math.max(enemy.wz, this.dist+PZ+13)+i*4,lane,'vagrant',3,6);
        child.emerged = this.t;
        child.origin = enemy.x;
        this.things.push(child);
      }
    }
    if (enemy.type === 'stretcher') {
      this.fallenStretchers.push({ x: enemy.x, wz: enemy.wz, at: this.t });
      const nl = this.lane === enemy.lane || this.lane === enemy.lane + 1
        ? this.lane
        : enemy.lane + (Math.random() < 0.5 ? 0 : 1);
      const risen = this.zombie(Math.max(enemy.wz, this.dist + PZ + 8), nl, 'wardWalker', 4.5, 3 + Math.floor(this.lv.index / 7));
      risen.maxHP = risen.hp;
      risen.emerged = this.t;
      risen.origin = enemy.x;
      this.things.push(risen);
    }
    if (enemy.type === 'gurney') {
      enemy.rolling = true;
    }
    enemy.dieT = 0;
    if (!credited) return;
    this.kills++;
    this.tally[enemy.type] = (this.tally[enemy.type] ?? 0) + 1;
    this.coins++;
  }
  move(d) {
    if (this.t < this.stunUntil || this.t < this.laneLockUntil) return;
    if (this.state === 'run') this.lane = Math.max(0, Math.min(2, this.lane + (this.t < this.drunkUntil ? -d : d)));
  }
  die(killer, superBabka = false) {
    this.scare = superBabka ? 'superBabka' : scareName(killer, this.lv.area);
    this.state = 'dead';
    this.killer = killer;
    this.endT = 0;
    this.trigger = false;
    onEnd();
  }
  advanceBear(bear, activeDt, enemyDt) {
    if (!activeDt) return;
    // Warn one second before the leap. The courier releases at 0.8 s to contact.
    const gap = bear.wz - this.dist - PZ;
    if (bear.windup == null) {
      bear.wz -= bear.v * enemyDt;
      const closing = this.lv.speed + bear.v * (this.boostLeft > 0 ? 2 : 1);
      const launch = courierTiming.approach - courierTiming.aim - .08;
      if (gap > 0 && gap - bear.v * enemyDt <= closing * (1 + launch)) {
        bear.windup = 1;
        if (this.lane === bear.lane) this.roarAt = this.t;
      }
    } else if (bear.windup > 0) {
      bear.wz -= bear.v * enemyDt;
      bear.windup = Math.max(0, bear.windup - activeDt);
      if (bear.windup < 1e-8) {
        bear.windup = 0;
        bear.leapSpeed = Math.max(bear.v, (gap - bear.v * enemyDt) / .24 - this.lv.speed);
      }
    } else {
      bear.wz -= bear.leapSpeed * activeDt;
      bear.leap = Math.min(1, bear.leap + activeDt / .24);
    }
  }
  advanceJanitor(th, gap) {
    if (th.thrown || gap < -.8) return;
    // Once the shovel is cleared, subsequent shots reach the janitor.
    const stage = gap <= 10 ? 4 : gap <= 18 ? 3 : gap <= 28 ? 2 : 1;
    if (th.pile > 0 && stage > th.stage) {
      th.pile += shovelArmor[stage] - shovelArmor[th.stage];
      if (stage === 4) th.hp = Math.min(th.hp, 2);
    }
    th.stage = Math.max(stage, th.stage);
    if (gap > .5) return;
    th.thrown = true;
    th.pile = 0;
    this.snowman = {x: th.x, start: this.t};
  }
  updateSnow() {
    if (this.snowman && this.t >= this.snowman.start + .55) {
      this.snowman = null;
      if (this.t >= this.until.shield) {
        this.rimeUntil = this.t + 5;
        vib([55, 30, 65]);
      }
    }
    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const ball = this.snowballs[i];
      if (this.t < ball.impact) continue;
      this.snowballs.splice(i, 1);
      if (this.t < this.until.shield) continue;
      this.splats.push({ x: ball.x, y: ball.y, until: this.t + 20, kind: ball.kind || 'snow' });
      vib(30);
    }
    while (this.splats.length && this.splats[0].until <= this.t) this.splats.shift();
  }
  wipeSnow(mark) {
    const i = this.splats.indexOf(mark);
    if (i >= 0) this.splats.splice(i, 1);
  }
  updateDelivery(dt) {
    const shot = this.delivery;
    if (!shot) return;
    if (!shot.launched && shot.owner.dieT >= 0) {
      this.delivery = null;
      return;
    }
    shot.age += dt;
    if (!shot.launched && shot.age >= shot.aim) {
      shot.launched = true;
      shot.owner.thrown = true;
      shot.distance = shot.owner.wz - this.dist - PZ;
    }
    if (shot.age >= shot.aim + shot.flight) {
      this.delivery = null;
      const hit = (shot.targets ?? [shot.target]).find(x => Math.abs(this.px - x) < 0.9);
      if (this.t >= this.until.shield && hit !== undefined) {
        if (shot.owner.type === 'addict' || shot.owner.type === 'drunk') {
          this.drunkUntil = this.t + 5;
          vib([45, 50, 45]);
        } else if (shot.owner.type === 'frost') {
          this.lane = Math.round(hit / 1.8) + 1;
          this.laneLockUntil = this.t + 5;
          vib([60, 50, 60]);
        } else this.die(shot.owner.type === 'pyro' ? 'firework' : 'pack');
      }
    }
  }
  update(dt) {
    this.t += dt;
    if (this.demo) {
      this.dist += 2 * dt;
      return;
    }
    if (this.state !== 'run') {
      this.endT += dt;
      return;
    }
    const lv = this.lv;
    // Use game time, so pauses freeze both the signal and the five-second sprint.
    const since = this.t - this.whistleAt;
    this.boostLeft = since >= 0 ? Math.max(0, 5 - since) : 0;
    // Only the unfrozen part of this frame can overlap the whistle boost.
    const activeDt = Math.max(0, Math.min(dt, this.t - this.until.slow));
    const boosted = Math.max(0, Math.min(5, since) - Math.max(0, since - activeDt));
    const enemyDt = activeDt + boosted;
    this.extraStride += enemyDt - dt;
    this.dist += lv.speed * dt;
    this.cd -= dt;
    if (this.reload > 0) {
      this.reload -= dt;
      if (this.reload <= 0) {
        this.reload = 0;
        // A fresh magazine is ready even if the previous shot had a longer cooldown.
        this.cd = 0;
        this.ammo = this.weapon.mag;
        this.fresh = true;
      }
    }
    if (lv.area === 'ward') this.updateWard(activeDt);
    if (this.trigger) this.shoot();
    for (const tr of this.tracers) tr.age += dt;
    this.tracers = this.tracers.filter((tr) => tr.age < 0.12);
    this.px += (laneX(this.lane) - this.px) * Math.min(1, dt * 16);
    this.updateDelivery(dt);
    if (this.state !== 'run') return;
    if (lv.area === 'snow' || lv.area === 'ward') this.updateSnow();
    this.spawn();
    // Slammed hospital gates cannot be shot; dodge into another lane.
    for (let i = this.gates.length - 1; i >= 0; i--) {
      const gate = this.gates[i];
      const gap = gate.wz - this.dist - PZ;
      if (gap > .45) continue;
      if (gap + lv.speed * dt >= -.45 && Math.abs(gate.x - this.px) < .9) {
        this.gates.splice(i, 1);
        if (this.t >= this.until.shield) {
          this.die('warden');
          return;
        }
      } else if (gap < -.45) this.gates.splice(i, 1);
    }
    // Traps stay on the road independently of the thrower and cannot be shot.
    for (let i = this.crackers.length - 1; i >= 0; i--) {
      const trap = this.crackers[i];
      const gap = trap.wz - this.dist - PZ;
      if (gap > .45) continue;
      if (gap + lv.speed * dt >= -.45 && Math.abs(trap.x - this.px) < .9) {
        this.crackers.splice(i, 1);
        if (this.t >= this.until.shield) {
          this.die('cracker');
          return;
        }
      } else if (gap < -.45) this.crackers.splice(i, 1);
    }
    this.danger = 0;
    for (const th of this.things) {
      if (th.coin) {
        const z = th.wz - this.dist;
        if (this.t < this.until.magnet && z < PZ + lv.speed * 0.45 && z > PZ - 1.2)
          th.pulled = true;
        if (th.pulled) th.x += (this.px - th.x) * Math.min(1, dt * 13);
        if (!th.taken && z > PZ - 1.2 && z < PZ + 0.6 && (th.pulled || Math.abs(th.x - this.px) < 0.9)) {
          th.taken = true;
          this.coins++;
          vib(8);
        }
        continue;
      }
      if (th.dieT >= 0) {
        th.dieT += dt;
        if (th.rolling) {
          const prevZ = th.wz - this.dist + lv.speed * dt;
          th.wz -= th.v * 0.9 * enemyDt;
          const rz = th.wz - this.dist;
          if (this.t >= this.until.shield && prevZ > PZ - 0.8 && rz < PZ + 0.5 && Math.abs(th.x - this.px) < 0.95) {
            this.die('gurney');
            return;
          }
          if (rz > PZ && rz < 28 && Math.abs(th.x - laneX(this.lane)) < 0.9)
            this.danger = Math.max(this.danger, 1 - (rz - PZ) / (28 - PZ));
        }
        continue;
      }
      th.hitT = Math.max(0, th.hitT - dt);
      const previousZ = th.wz - this.dist + lv.speed * dt;
      if (th.type === 'bear') this.advanceBear(th, activeDt, enemyDt);
      else th.wz -= th.v * enemyDt;
      const closingSpeed = lv.speed + th.v * (this.boostLeft > 0 ? 2 : 1);
      const z = th.wz - this.dist;
      if (lv.area === 'ward' && activeDt) this.wardAbility(th, z, previousZ, closingSpeed);
      // Screen attacks fly independently of lane-targeted projectiles.
      if (th.type === 'hunter' && !th.fired && activeDt > 0 && z > PZ) {
        if (th.aim == null && z-PZ <= closingSpeed*2.15) th.aim = .75;
        if (th.aim != null && (th.aim -= activeDt) <= 0) this.shootHunter(th);
      }
      if (th.type === 'bigfoot' && !th.stomped && activeDt > 0 && z > PZ) {
        const approach = (z - PZ) / closingSpeed;
        th.raisingFoot = approach < .78;
        if (approach <= .46) {
          th.raisingFoot = false;
          th.stomped = true;
          if (this.t >= this.until.shield) {
            this.stomp = {at: this.t, x: th.x, wz: th.wz};
            vib(45);
          }
        }
      }
      if (th.type === 'janitor' && activeDt > 0) this.advanceJanitor(th, z - PZ);
      if (th.snowball && activeDt > 0 && z > PZ && z - PZ <= closingSpeed * 1.65) {
        th.snowball = false;
        this.snowballs.push({
          from: th.x, distance: z - PZ, impact: this.t + .6,
          x: .25 + Math.random() * .5, y: .32 + Math.random() * .24,
        });
      }
      if (activeDt > 0 && throws[th.type] && !th.thrown && !this.delivery &&
          z > PZ && z - PZ <= closingSpeed * throws[th.type].approach) {
        const safeLane = th.type === 'frost' ? Math.floor(Math.random() * 3) : -1;
        const targets = safeLane < 0 ? [laneX(this.lane)] : [0, 1, 2].filter(l => l !== safeLane).map(laneX);
        this.delivery = { ...throws[th.type], owner: th, target: targets[0], targets, age: 0, launched: false };
        vib(35);
      }
      // Count down to the near edge of the hitbox, even on the fastest levels.
      const switchAt = th.superBabka ? PZ + 0.5 + closingSpeed * 0.48 : lv.speed * 2 + 8;
      const skiing = th.type === 'skier' || th.type === 'gurney';
      if (skiing) th.turnWait = Math.max(0, (th.turnWait || 0) - activeDt);
      const canCarve = skiing && !th.turnWait && z < 60 && z > PZ + .5 + closingSpeed * .82;
      if (activeDt > 0 && (canCarve || ((th.type === 'babka' || th.type === 'yaga') && !th.switched && z < switchAt))) {
        if (skiing) th.turnWait = .18; // Retry a blocked turn without rolling every frame.
        else th.switched = true;
        const o = [];
        for (const d of [-1, 1]) {
          const nl = th.lane + d;
          if (nl < 0 || nl > 2) continue;
          if (
            !this.things.some(
              (q) =>
                !q.coin && q.dieT < 0 && q !== th && (q.lane === nl || (q.fat && q.lane + 1 === nl)) && Math.abs(q.wz - th.wz) < 10,
            )
          )
            o.push(nl);
        }
        if (o.length) {
          th.lane = th.superBabka && o.includes(this.lane)
            ? this.lane
            : o[Math.floor(Math.random() * o.length)];
          th.tx = laneX(th.lane);
          if (skiing) {
            th.turnFrom = th.x;
            th.turnProgress = 0;
            th.turnWait = .76 + Math.random() * .18;
          }
        }
      }
      if (skiing && th.turnProgress < 1) {
        const u = th.turnProgress = Math.min(1, th.turnProgress + activeDt / .48);
        th.x = th.turnFrom + (th.tx - th.turnFrom) * u * u * (3 - 2 * u);
        th.bank = (th.tx - th.turnFrom) / 1.8 * 4 * u * (1 - u);
      } else if (!skiing) {
        th.x += (th.tx - th.x) * Math.min(1, activeDt * (th.superBabka ? 12 : 3.5));
      }
      const span = th.fat ? 0.9 : 0; // толстый занимает два ряда
      if (this.t >= this.until.shield && previousZ > PZ - 0.8 && z < PZ + 0.5 && Math.abs(th.x - this.px) < 0.95 + span) {
        this.die(th.type, th.superBabka);
        return;
      }
      // Resolve the side kick once at the player's belt, even on a long frame.
      if (th.type === 'maiden' && previousZ > PZ && z <= PZ && activeDt > 0 &&
          !this.disarmed && this.t >= this.until.shield && Math.abs(th.x - this.px) < 2.7) {
        this.disarmed = true;
        this.kick = { at: this.t, x: th.x, playerX: this.px };
        this.trigger = false;
        this.reload = 0;
        th.taken = true;
        vib([50, 25, 80]);
      }
      if (th.type === 'leshy' && previousZ > PZ && z <= PZ && activeDt > 0 && this.t >= this.until.shield) {
        this.curseUntil = this.t + 5;
        this.curseSide = th.x < this.px ? -1 : 1;
      }
      // Crossing the entire collision window alive is the only way to signal.
      if (th.type === 'cop' && !th.signalled && z <= PZ - 0.8) {
        th.signalled = true;
        if (activeDt > 0 && this.t >= this.until.shield) this.whistleAt = this.t + 0.32;
      }
      if (z > PZ && z < 28 && Math.abs(th.x - laneX(this.lane)) < 0.9 + span)
        this.danger = Math.max(this.danger, 1 - (z - PZ) / (28 - PZ));
    }
    const hasDefib = lv.area === 'ward' && this.things.some((q) => !q.coin && q.dieT < 0 && q.type === 'defib');
    this.things = this.things.filter((th) => !th.taken && th.wz - this.dist > -2 && (th.rolling || !(th.dieT > (hasDefib ? 2.4 : 1.2))));
    this.fallenStretchers = this.fallenStretchers.filter((s) => s.wz - this.dist > -4);
    this.reviveArcs = this.reviveArcs.filter((a) => this.t - a.at < 0.55);
    // Все волны уже вышли и живых зомби впереди нет: через полсекунды финиш, без долгой пробежки
    const cleared =
      this.dist > lv.length - 100 &&
      this.next >= lv.length - 22 && !this.crackers.length && !this.gates.length &&
      !this.things.some((th) => !th.coin && (th.dieT < 0 || th.rolling) && th.wz - this.dist > PZ - 1.5);
    this.clearT = cleared ? (this.clearT || 0) + dt : 0;
    if (this.dist >= lv.length || this.clearT > 0.5) {
      this.state = 'win';
      this.endT = 0;
      this.trigger = false;
      onEnd();
    }
  }
  zombie(wz, lane, type, v, hp) {
    v *= this.lv.rush ?? 1;
    return {
      coin: false,
      leap: 0,
      wz,
      lane,
      x: laneX(lane),
      tx: laneX(lane),
      type,
      v,
      hp,
      ...(type === 'janitor' ? {pile: 1, stage: 1} : {}),
      snowball: type === 'walker' && this.lv.area === 'snow' && Math.random() < .15,
      seed: Math.random(),
      switched: false,
      hitT: 0,
      dieT: -1,
    };
  }
  spawnWard() {
    const lv = this.lv;
    while (this.next < this.dist + 78 && this.next < lv.length - 22) {
      const z = this.next;
      const due = this.encounters.filter(e => e.at <= z).sort((a,b) => a.at-b.at)[0];
      const mainType = due?.type ?? 'wardWalker';
      const isWide = !!wardTypes[mainType].fat;
      const lane = isWide ? Math.floor(Math.random()*2) : Math.floor(Math.random()*3);
      const lanes = isWide ? [lane, lane + 1] : [lane];
      if (due) due.at = z + due.interval;
      const add = (type, l, wz = z) => {
        const {v, hp, first, fat} = wardTypes[type];
        const enemy = this.zombie(wz, l, type, v, hp + Math.floor((lv.index+1-first)/7));
        enemy.maxHP = enemy.hp;
        if (fat) {
          enemy.fat = true;
          enemy.x = enemy.tx = laneX(l) + .9;
        }
        this.things.push(enemy);
      };
      add(mainType, lane);
      if (mainType === 'defib') {
        const other = (lane + 1 + Math.floor(Math.random()*2)) % 3;
        lanes.push(other);
        add('wardWalker', other, z - 4);
      } else if (!isWide && Math.random() < lv.two) {
        const other = (lane + 1 + Math.floor(Math.random()*2)) % 3;
        lanes.push(other);
        add('wardWalker', other);
      }
      this.coinsAt(z, lanes);
      this.next += lv.gap * (.93 + .22 * Math.random());
    }
  }
  updateWard(activeDt) {
    const hand = this.hand;
    if (!hand) return;
    const gap = hand.door - this.dist - 6;
    if (gap <= 0 && !hand.passed) {
      hand.passed = true;
      if (activeDt && this.t >= this.until.shield && Math.abs(this.px - hand.side*1.8) < .9) {
        this.lane = hand.side + 1;
        this.laneLockUntil = this.t + .7;
        vib(65);
      }
    }
    if (gap < -3) this.hand = nextWardDoor(hand.door + 65, this.lv.length);
  }
  wardAbility(th, z, previousZ, closingSpeed) {
    const eta = (z - PZ) / closingSpeed;
    if (th.type === 'cleaner' && !th.thrown && z > PZ && z - PZ <= closingSpeed * 1.65) {
      th.thrown = true;
      this.snowballs.push({
        from: th.x, distance: z - PZ, impact: this.t + .6,
        x: .25 + Math.random() * .5, y: .32 + Math.random() * .24,
        kind: 'rag',
      });
      vib(25);
    }
    if (eta <= 0) return;
    if (th.type === 'warden' && !th.gated && eta < 2.0 && z > PZ + 8) {
      th.gated = true;
      const gl = this.lane;
      const gateZ = this.dist + PZ + Math.max(11, this.lv.speed * 1.05);
      this.gates.push({ lane: gl, x: laneX(gl), wz: gateZ, at: this.t });
      this.wardenShoutUntil = this.t + 1.8;
      vib([40, 25, 40]);
    }
    if (th.type === 'xray' && !th.flashed && eta < 2.2) {
      th.flashed = true;
      if (this.t >= this.until.shield) {
        this.xrayUntil = this.t + 2;
        this.xrayFlashAt = this.t;
        vib([45, 30, 45]);
      }
    }
    if (th.type === 'defib' && eta < 5.0 && this.t >= (th.nextShock ?? 0)) {
      const corpse = this.things.find(q =>
        q !== th && !q.coin && q.dieT >= 0 && !q.rolling && !q.revived &&
        q.type !== 'defib' && q.type !== 'stretcher' &&
        q.wz > this.dist + PZ + 3.5 && Math.abs(q.wz - th.wz) < 32
      );
      if (corpse) {
        corpse.dieT = -1;
        corpse.hp = Math.max(2, Math.ceil((corpse.maxHP || 3) * 0.65));
        corpse.revived = true;
        corpse.revivedAt = this.t;
        corpse.hitT = 0.14;
        th.nextShock = this.t + 1.6;
        this.reviveArcs.push({ fromX: th.x, fromZ: th.wz, toX: corpse.x, toZ: corpse.wz, at: this.t });
        vib([25, 20, 40]);
      }
    }
  }
  spawnForest() {
    const lv = this.lv;
    const randomLane = () => Math.floor(Math.random()*3);
    while (this.next < this.dist + 78 && this.next < lv.length-22) {
      const z = this.next;
      const due = this.encounters.find(e => e.at <= z);
      const used = [];
      if (due) {
        const {type, speed, hp, interval} = due;
        const lane = type === 'cannibal' ? Math.floor(Math.random()*2) : randomLane();
        const enemy = this.zombie(z, lane, type, speed, hp);
        used.push(lane);
        if (type === 'cannibal') {
          enemy.fat = true;
          enemy.x = enemy.tx = laneX(lane) + .9;
          used.push(lane+1);
        }
        this.things.push(enemy);
        due.at = z + interval + Math.random()*45;
        this.encounters.sort((a,b) => a.at-b.at);
      } else {
        const lanes = [0,1,2].sort(() => Math.random()-.5);
        for (const lane of lanes.slice(0, Math.random()<lv.two ? 2 : 1)) {
          const runner = Math.random() < lv.runner;
          const hp = runner ? 6 + Math.floor(lv.index/7) : 8 + Math.floor(lv.index/8);
          this.things.push(this.zombie(z+Math.random()*2,lane,runner?'runner':'walker',
            runner ? 6 + Math.random()*4 : .9 + Math.random()*1.2, hp));
          used.push(lane);
        }
      }
      this.coinsAt(z,used);
      this.next += lv.gap*(.9 + .3*Math.random()) + (due ? 6 : 0);
    }
  }
  shootHunter(hunter) {
    hunter.fired = true;
    let target;
    for (const z of this.things) {
      if (z.coin || z.dieT >= 0 || z.wz >= hunter.wz || z.wz <= this.dist+PZ) continue;
      if (Math.abs(z.x-hunter.x) > (z.fat ? 1.65 : .85)) continue;
      if (!target || z.wz > target.wz) target = z;
    }
    this.hunterShot = {at:this.t, x:hunter.x, from:hunter.wz, to:target?.wz};
    if (target) {
      if (this.t >= this.curseUntil) this.kill(target, false);
    } else if (Math.abs(this.px-hunter.x)<.9 && this.t >= this.until.shield) {
      this.stunUntil = this.t + 1;
      this.trigger = false;
      vib(65);
    }
  }
  spawn() {
    if (this.lv.area === 'ward') return this.spawnWard();
    if (this.lv.area === 'forest') return this.spawnForest();
    const lv = this.lv,
      R = Math.random;
    const levelNumber = lv.index + 1;
    // Keep side routes on their existing shared presets.
    const runnerChance = !lv.area && levelNumber === 2 ? 0.1 : lv.runner;
    const grannyChance = !lv.area && levelNumber === 3 ? 0.05 : lv.babka;
    const heavyStart = lv.area ? 3 : 5;
    const walkerHP = lv.area === 'snow' ? winterHP(levelNumber, 1, 5, 10) : 2 + Math.floor(lv.index / 5);
    while (this.next < this.dist + 78 && this.next < lv.length - 22) {
      const z = this.next;
      if (lv.area === 'snow' && z >= this.frostAt && z < lv.length - 45) {
        const lane = Math.floor(R() * 3);
        this.things.push(this.zombie(z, lane, 'frost', 4, winterHP(levelNumber, 1, 8, 10)));
        this.coinsAt(z, [lane]);
        this.frostAt = z + 180 + R() * 40;
        this.next += lv.gap + 22;
        continue;
      }
      if (lv.area === 'snow' && levelNumber >= 8 && z >= this.bearAt && z < lv.length - 45) {
        const lane = Math.floor(R() * 3);
        this.things.push(this.zombie(z, lane, 'bear', 7, winterHP(levelNumber, 8, 14, 10)));
        this.coinsAt(z, [lane]);
        this.bearAt = z + 210 + R() * 35;
        this.next += lv.gap + 14;
        continue;
      }
      // Always leave the opposite edge out of reach.
      if (lv.area === 'snow' && levelNumber >= 17 && z >= this.maidenAt && z < lv.length - 55) {
        const lane = R() < .5 ? 0 : 2;
        this.things.push(this.zombie(z, lane, 'maiden', 5, 6));
        this.coinsAt(z, [lane]);
        this.maidenAt = z + 300 + R() * 60;
        this.next += lv.gap + 14;
        continue;
      }
      // Space the officers beyond the duration of a whistle and leave a wave behind them.
      if (levelNumber >= (lv.area === 'snow' ? 21 : 20) && z >= this.copAt && z < lv.length - 110) {
        const lane = Math.floor(R() * 3);
        this.things.push(lv.area === 'snow'
          ? this.zombie(z, lane, 'janitor', 2, 3)
          : this.zombie(z, lane, 'cop', 4.5, 4));
        this.coinsAt(z, [lane]);
        this.copAt = z + 260;
        this.next += lv.gap + 9;
        continue;
      }
      // Keep ranged attacks apart even during a whistle sprint.
      if (levelNumber >= 13 && z >= this.drunkAt && z >= this.nextThrower && z < lv.length - 50) {
        const lane = Math.floor(R() * 3);
        this.things.push(this.zombie(z, lane, 'drunk', 4, 4));
        this.coinsAt(z, [lane]);
        this.drunkAt = z + 245;
        this.nextThrower = z + 65;
        this.next += lv.gap + 22;
        continue;
      }
      const ranged = levelNumber >= 10 && z >= this.courierAt && z >= this.nextThrower && z < lv.length - 36;
      if (ranged && lv.area !== 'snow') {
        const lane = Math.floor(R() * 3);
        this.things.push(this.zombie(z, lane, 'courier', 7, 2 + Math.floor(lv.index / 9)));
        this.coinsAt(z, [lane]);
        this.nextThrower = z + 65;
        this.courierAt = z + 190 + R() * 90;
        this.next += lv.gap + 22;
        continue;
      }
      let lanes;
      if (levelNumber >= heavyStart && R() < 0.06 + lv.index * 0.012) {
        // Толстый: медленный, живучий, перекрывает два ряда, третий всегда свободен
        const l = R() < 0.5 ? 0 : 1,
          hp = lv.area === 'snow' ? winterHP(levelNumber, 3, 14, 4) : 6 + Math.min(12, Math.floor(lv.index / 2)),
          fat = this.zombie(z, l, lv.area === 'snow' ? 'bigfoot' : 'fat', 0.3 + R() * 0.5, hp);
        fat.fat = true;
        fat.x = fat.tx = (laneX(l) + laneX(l + 1)) / 2;
        this.things.push(fat);
        lanes = [l, l + 1];
      } else if (R() < grannyChance) {
        const l = Math.floor(R() * 3);
        const superBabka = levelNumber >= 16 && ++this.grannyCount % 3 === 2;
        const type = lv.area === 'snow' && !superBabka ? 'skier' : 'babka';
        const speed = type === 'skier' ? 5 + R() * 2 : 4 * (.7 + R() * .6);
        const hp = type === 'skier' ? winterHP(levelNumber, 3, 6, 10) : 3 + Math.floor(lv.index / 5);
        const enemy = this.zombie(z, l, type, speed, hp);
        enemy.superBabka = superBabka;
        this.things.push(enemy);
        lanes = [l];
      } else {
        lanes = [0, 1, 2].sort(() => R() - 0.5).slice(0, R() < lv.two ? 2 : 1);
        for (const l of lanes) {
          const f = R() < runnerChance;
          const sled = f && lv.area === 'snow';
          this.things.push(
            this.zombie(
              z + R() * 2,
              l,
              sled ? 'sled' : f ? 'runner' : 'walker',
              sled ? 13 : f ? 8 * (0.75 + R() * 0.5) : 1.5 * (0.6 + R() * 0.8),
              f ? 1 + Math.floor(lv.index / 7) : walkerHP,
            ),
          );
        }
      }
      // Add the pyro to the rolled wave without replacing enemies or closing the escape lane.
      if (ranged) {
        const full = lanes.length === 2;
        const choices = full ? lanes : [0,1,2].filter(l => !lanes.includes(l));
        const lane = choices[Math.floor(R() * choices.length)];
        const at = full ? z - 5 : z;
        this.things.push(this.zombie(at, lane, 'pyro', 7, winterHP(levelNumber, 10, 4, 9)));
        this.crackers.push({ type: 'cracker', wz: at, x: laneX(lane) });
        if (!full) lanes.push(lane);
        this.nextThrower = z + 65;
        this.courierAt = z + 190 + R() * 90;
      }
      this.coinsAt(z, lanes);
      this.next += lv.gap * (0.85 + R() * 0.45);
    }
  }
  coinsAt(z, used) {
    if (Math.random() > 0.65) return;
    const free = [0, 1, 2].filter((l) => !used.includes(l)),
      l = free[Math.floor(Math.random() * free.length)];
    for (let i = 0; i < 5; i++)
      this.things.push({
        coin: true,
        wz: z - this.lv.gap * 0.55 + i * 1.6,
        lane: l,
        x: laneX(l),
        seed: Math.random(),
        taken: false,
      });
  }
  shoot() {
    const w = this.weapon;
    if (this.t < this.stunUntil || this.disarmed || this.cd > 0 || this.reload > 0 || this.state !== 'run') return;
    if (this.ammo <= 0) {
      this.startReload();
      return;
    }
    if (this.fresh) {
      this.fresh = false;
      SV.mags[w.id] = Math.max(0, magsOf(w.id) - 1);
      save();
    }
    this.ammo--;
    this.cd = 1 / w.rate;
    this.lastShot = this.t;
    vib(12);
    let tg = null,
      best = 1e9;
    const wd = w.kind === 'shotgun' ? 1.05 : 0.85;
    for (const th of this.things) {
      if (th.coin || th.dieT >= 0) continue;
      const z = th.wz - this.dist;
      if (z < PZ - 0.3 || z > w.range || Math.abs(th.x - this.px) > wd + (th.fat ? 0.9 : 0)) continue;
      if (z < best) {
        best = z;
        tg = th;
      }
    }
    if (tg) {
      if (this.t < this.curseUntil) {
        this.tracers.push({x:tg.x,z:best,hit:false,age:0});
        if (!this.ammo) this.startReload();
        return;
      }
      const area = SPLASH[w.id];
      if (area)
        for (const th of this.things.slice()) {
          // Волк, в которого не целились, от огня рядом не превращается
          if (th === tg || th.coin || th.dieT >= 0 || th.type === 'wolf' || th.wz - this.dist < PZ - 0.3) continue;
          if (Math.abs(th.wz - tg.wz) <= area.z && Math.abs(th.x - tg.x) <= area.x + (th.fat ? 0.9 : 0)) this.hit(th);
        }
      this.tracers.push({ x: tg.x, z: best, hit: true, age: 0 });
      this.hit(tg);
    } else this.tracers.push({ x: this.px, z: w.range, hit: false, age: 0 });
    if (this.ammo === 0) this.startReload();
  }
  hit(th) {
    const damage = damageIn(this.weapon, this.lv.area);
    if (th.type === 'wolf') {
      th.type = 'werewolf';
      th.v *= 5;
      th.changedAt = this.t;
      th.hp = 18;
    } else if (th.pile > 0) th.pile = Math.max(0, th.pile - damage);
    else th.hp -= damage;
    th.hitT = 0.12;
    th.wz += 0.35;
    if (th.hp <= 0) {
      this.kill(th);
      vib(30);
    }
  }
  startReload() {
    if (magsOf(this.weapon.id) > 0) this.reload = this.weapon.reload;
  }
}

// Separate routes share the inventory, but never campaign unlocks or records.
function forestRoute() {
  const names = [
    'Березняк','Гнилая колея','Дом лесника','Глухая чаща','Без вести',
    'Волчий след','Заросший тракт','Мёртвый ключ','Птичья тишина','Зимовье',
    'Тёмный лог','Хозяин леса','Гнилой мост','Забытый кордон','Край болота',
    'Сломанный компас','Звериная тропа','Первый выстрел','Пустая заимка','Красный овраг',
    'Осиновый крест','Чужие голоса','Волчья яма','Омут','Тридевятое царство',
    'Ржавый капкан','Последняя просека','Лес без неба','Зов из чащи','Ни тропы, ни следа',
  ];
  const lengths = [325,400,465,545,640];
  const levels = names.map((name,index) => {
    const base = LV[index < 5 ? index*2+2 : 10+Math.round((index-4)*19/25)];
    return {...base, index, name, area:'forest', scene:index%5,
      length:lengths[index] ?? 640+(index-4)*22,
      speed:index<5 ? base.speed+.3 : 18.5+(index-4)*.31,
      dark:Math.min(.95,.35+index*.12)};
  });
  return {title:'Русский лес',levels};
}
// First level, first encounter distance, repeat distance, speed, initial HP.
const forestEnemies = {
  yaga: [2,65,195,4,9],
  cannibal: [3,130,255,.65,10],
  wolf: [6,90,180,4,10],
  leshy: [12,185,305,3,12],
  hunter: [18,235,240,3,11],
};
function forestEncounters(n) {
  return Object.entries(forestEnemies).flatMap(([type,[first,at,interval,speed,hp]]) =>
    n < first ? [] : [{type,at,interval,speed,hp:hp+Math.floor((n-first)/5)}]
  ).sort((a,b)=>a.at-b.at);
}
// Зимник: 30 уровней. Состав волн первых шести прежний, дальше плавно идёт к концу кампании.
// Скорость бега и самих зомби растёт на каждом уровне на одинаковую величину
const WINTER_SCENES = 6; // дальние планы и обстановка идут по кругу: 7-й уровень как 1-й
function winterRoute(title, names) {
  const levels = names.map((name, index) => ({
    ...LV[index < 6 ? index * 2 : Math.round(10 + ((index - 5) * 19) / 24)],
    index,
    name,
    area: 'snow',
    scene: index % WINTER_SCENES,
    length: 285 + 25 * index,
    speed: 10.7 + 0.45 * index,
    rush: 1 + 0.01 * index, // множитель собственной скорости зомби
    dark: 0.35 + 0.02 * index,
  }));
  return { title, levels };
}
const routes = {
  alley: { title: 'Кампания', levels: LV },
  snow: winterRoute('Зимник', [
    'Сугробы', 'Старые избы', 'За котельной', 'Белая мгла', 'Последний свет', 'Красная звезда',
    'Ледяной цех', 'Мёрзлый посёлок', 'Холодная труба', 'Старый радар', 'Вышка', 'Звезда над снегом',
    'Наледь', 'Пустые дворы', 'Теплоцентраль', 'Помехи', 'Последний сигнал', 'Красный свет',
    'Стужа', 'Забитые окна', 'Остывший котёл', 'Мёртвый эфир', 'Обрыв связи', 'Парад мертвецов',
    'Минус сорок', 'Никого нет дома', 'Чёрный дым', 'Тишина в эфире', 'Гаснущий маяк', 'Вечная зима',
  ]),
  forest: forestRoute(),
  ward: {
    title: 'Медсанчасть',
    image: 'art/ward.jpg',
    levels: [
      'Приёмный покой', 'Гардероб', 'Пост охраны', 'Регистратура', 'Изолятор',
      'Санпропускник', 'Палата № 6', 'Сестринская', 'Перевязочная', 'Рентген',
      'Процедурная', 'Больничное крыло', 'Лаборатория', 'Карантин', 'Лифтовой холл',
      'Переход', 'Старый корпус', 'Белый кафель', 'Архив', 'Закрытый блок',
      'Хирургия', 'Ночная смена', 'Операционная', 'Реанимация', 'Чёрный ход',
      'Подвал', 'Холодная комната', 'Морг', 'Аварийный выход', 'Последняя дверь',
    ].map((name, index) => ({ ...LV[index], name, area: 'ward' })),
  },
};
function progress(area) {
  if (!area || area === 'alley') return SV;
  SV.routes ??= {};
  return SV.routes[area] ??= { unlocked: 1, best: {} };
}
