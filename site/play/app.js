'use strict';
let scr = 'menu',
  game = null,
  paused = false,
  ended = false,
  ready = false;
const sounds = {};
for (const name of ['shot', 'wind', 'coin', 'hit', 'whistle', 'roar', 'kick']) sounds[name] = new Audio('art/' + name + '.wav');
sounds.wind.loop = true;
sounds.wind.volume = 0.52;
function sound(name) {
  if (!SV.sound) return;
  const a = sounds[name];
  a.currentTime = 0;
  a.play().catch(() => {});
}
function wind() {
  if (SV.sound && scr === 'game' && !paused && game?.state === 'run') sounds.wind.play().catch(() => {});
  else sounds.wind.pause();
}
function shoot() {
  if (!game || paused || game.state !== 'run') return;
  const before = game.ammo;
  game.shoot();
  if (game.ammo < before) sound('shot');
}
function show(s) {
  scr = s;
  for (const [id, key] of Object.entries({
    menu: 'menu',
    levels: 'levels',
    loot: 'loot',
    arm: 'armory',
    game: 'game',
  })) {
    $(id).hidden = s !== key;
  }
  $('stage').classList.toggle('running', s === 'game');
  wind();
  renderCans();
  if (s === 'menu' || s === 'levels') renderMenu();
  if (s === 'levels') $('levels').scrollTop = 0;
  if (s === 'menu' && dailyCheck()) return;
  if (s === 'armory') renderArm();
  if (s === 'loot') {
    if (!spinning) opened = null;
    renderLoot();
  }
}
let area = 'alley';
$('routes').onclick = (event) => {
  const button = event.target.closest('button[data-area]');
  if (!button) return;
  area = button.dataset.area;
  renderMenu();
  $('levels').scrollTop = 0;
};
function renderMenu() {
  document.body.dataset.theme = area;
  const portrait = area === 'snow' ? 'art/ambush.webp'
    : area === 'forest' ? 'art/forestFace.webp?v=64' : 'art/zombie.webp?v=75';
  if ($('monster').getAttribute('src') !== portrait) $('monster').src = portrait;
  const { levels } = routes[area];
  const { best, unlocked } = progress(area);
  $('routes').innerHTML = Object.entries(routes).map(([id, route]) =>
    `<button data-area="${id}" aria-pressed="${id === area}" style="background-image:linear-gradient(90deg,#030608eb,#05080950),url(art/${id}.webp${id === "sand" ? "?v=81" : id === "snow" ? "?v=80" : ""})">${route.title}<small>${Object.keys(progress(id).best).length} / ${route.levels.length}</small></button>`
  ).join('');
  const n = Math.min(unlocked, levels.length);
  $('number').textContent =
    unlocked > levels.length ? 'Все уровни пройдены' : routes[area].title + ' · ' + String(n).padStart(2, '0') + ' / ' + levels.length;
  $('place').textContent = levels[n - 1].name;
  $('m-coins').textContent = $('l-coins').textContent = SV.coins;
  $('stash').classList.toggle('new', SV.chests.length > 0 || day() > SV.claim);
  $('waves').setAttribute('d', SV.sound ? 'M16 8q4 4 0 8M19 5q7 7 0 14' : 'M16 9l6 6m-6 0 6-6');
  $('sound').setAttribute('aria-pressed', String(SV.sound));
  $('run').disabled = !ready;
  if (ready) $('run').textContent = '▶  БЕЖАТЬ';
  $('lv').innerHTML = levels.map((l, i) => {
    const done = best[i] != null;
    return `<button data-i="${i}" ${ready && i < unlocked ? '' : 'disabled'} class="${done ? 'done' : ''}"><b>${String(i + 1).padStart(2, '0')}</b>${l.name}${done ? `<small>★ ${best[i]}</small>` : ''}</button>`;
  }).join('');
}
$('run').onclick = () => start(Math.min(progress(area).unlocked, routes[area].levels.length) - 1);
$('sound').onclick = () => {
  SV.sound = !SV.sound;
  save();
  renderMenu();
  sound('coin');
};
$('stash').onclick = () => show('loot');
$('levels-btn').onclick = () => show('levels');
document.querySelectorAll('.home').forEach((button) => (button.onclick = () => show('menu')));
$('lv').onclick = (e) => {
  const b = e.target.closest('button');
  if (b && !b.disabled) start(+b.dataset.i);
};
// Кнопка на экране результатов, когда обоймы заканчиваются
const magsButton = (id) =>
  magsOf(id) < 10
    ? [
        [
          'Купить обоймы',
          () => {
            game = null;
            $('panel').hidden = true;
            $('arm-btn').click();
          },
        ],
      ]
    : [];
function renderMags(own) {
  $('mags').innerHTML = `<svg class="mag" aria-hidden="true"><use href="#i-mag" /></svg>
 <div><b>Обоймы · ${magsOf(aw.id)} шт.</b><span>${own ? 'По ' + weaponStats(aw).mag + ' патр. Начатая обойма считается потраченной' : 'Сначала купи это оружие'}</span></div>
 ${magPacks
   .map((count) => {
     const price = magPackPrice(aw.id, count);
     return `<button data-mags="${count}" aria-label="${count} обойм за ${price} монет" ${own && SV.coins >= price ? '' : 'disabled'}>+${count}<i><span class="star">★</span>${price}</i></button>`;
   })
   .join('')}`;
}
$('mags').onclick = (e) => {
  const button = e.target.closest('[data-mags]');
  if (!button || button.disabled || !buyMags(aw.id, +button.dataset.mags)) return;
  sound('coin');
  vib(25);
  renderArm();
};
$('arm-btn').onclick = () => {
  aw = wById(SV.weapon);
  as = sById(skinOf(aw.id));
  selectSection('weapons');
  show('armory');
  $('arm').scrollTop = 0;
};
$('back').onclick = () => show('menu');
let aw = WEAP[0],
  as = SKINS[0];
function selectSection(section) {
  asked = null;
  for (const button of $('arm-tabs').children) {
    const active = button.dataset.section === section;
    $(button.dataset.section).hidden = !active;
    button.setAttribute('aria-pressed', String(active));
  }
}
$('arm-tabs').onclick = (e) => {
  const section = e.target.dataset.section;
  if (!section) return;
  selectSection(section);
  renderArm();
};
const modNames = { mag: 'Магазин', reload: 'Перезарядка', cooldown: 'Между выстрелами' };
function modValue(w, key) {
  if (key === 'mag') return String(w.mag);
  const seconds = key === 'reload' ? w.reload : 1 / w.rate;
  return Number(seconds.toFixed(3)).toString().replace('.', ',') + ' с';
}
function renderMods(stats, own) {
  $('mods').innerHTML = upgradeTypes
    .map((key) => {
      const level = upgradeLevel(aw.id, key),
        price = upgradePrice(aw.id, level);
      const current = modValue(stats, key);
      const next = price ? ' → <strong>' + modValue(weaponStats(aw, key), key) + '</strong>' : '';
      return `<div class="mod">
 <div><b>${modNames[key]}</b><span>${current}${next}</span>
 <div class="ranks" aria-label="Уровень ${level} из ${upgradePrices.length}">${upgradePrices.map((_, i) => '<i class="' + (i < level ? 'filled' : '') + '"></i>').join('')}</div></div>
 <button data-upgrade="${key}" aria-label="${modNames[key]} · ${price ? price + ' монет' : 'Максимум'}" ${!own || !price || SV.coins < price ? 'disabled' : ''}>${price ? '<span class="star">★</span>' + price : 'МАКС'}</button>
 </div>`;
    })
    .join('');
  $('mod-note').textContent = own
    ? 'Нажми на цену, чтобы улучшить выбранное оружие.'
    : 'Сначала купи это оружие.';
}
$('mods').onclick = (e) => {
  const button = e.target.closest('[data-upgrade]');
  if (!button || button.disabled) return;
  const key = button.dataset.upgrade;
  if (!buyUpgrade(aw.id, key)) return;
  sound('coin');
  vib(35);
  renderArm();
  $('mod-note').textContent =
    modNames[key] + ' · уровень ' + upgradeLevel(aw.id, key) + ' из ' + upgradePrices.length;
};
function renderArm() {
  $('a-coins').textContent = SV.coins;
  const own = SV.weapons.includes(aw.id),
    eq = SV.weapon === aw.id,
    ownS = skinsOf(aw.id).includes(as.id),
    wear = skinOf(aw.id) === as.id;
  $('wname').textContent = aw.name;
  $('wskin').innerHTML = `скин: ${as.name} · <span class="rarity ${as.rarity.id}">${as.rarity.name}</span>`;
  $('prev').className = as.rarity.id;
  const stats = weaponStats(aw);
  renderMods(stats, own);
  renderMags(own);
  $('stats').innerHTML = [
    ['Урон', stats.damage],
    ['Выстр./с', Number(stats.rate.toFixed(2)).toString().replace('.', ',')],
    ['Патроны', stats.mag],
    ['Дальность', stats.range + ' м'],
  ]
    .map(([label, value]) => `<div><b>${value}</b>${label}</div>`)
    .join('');
  const wb = $('wbuy');
  wb.textContent = eq
    ? 'В руках'
    : own
      ? 'Взять в руки'
      : SV.coins >= aw.price
        ? `Купить за ${aw.price}`
        : `Нужно ${aw.price} монет`;
  wb.disabled = eq || (!own && SV.coins < aw.price);
  wb.className = 'btn' + (own ? '' : ' main');
  const sb = $('sbuy');
  $('skin-note').textContent = ownS ? '' : 'Выпадает только из сундуков: ' + chestsWith(as.rarity.id).join(', ');
  sb.textContent = !own ? 'Сначала купи оружие' : wear ? 'Надет' : ownS ? 'Надеть скин' : 'К сундукам';
  sb.disabled = !own || wear;
  sb.className = 'btn' + (ownS ? '' : ' main');
  $('wlist').innerHTML = WEAP.map(
    (w, i) =>
      `<button class="card ${w.id === aw.id ? 'sel' : ''}" data-w="${i}"><canvas></canvas><b>${w.name}</b><em class="${SV.weapons.includes(w.id) ? 'own' : ''}">${SV.weapons.includes(w.id) ? (SV.weapon === w.id ? 'в руках' : 'куплено') : w.price + ' монет'}</em></button>`,
  ).join('');
  $('slist').innerHTML = SKINS.map((s, i) => {
    const has = skinsOf(aw.id).includes(s.id);
    return `<button class="card ${s.rarity.id} ${s.id === as.id ? 'sel' : ''} ${has ? '' : 'locked'}" data-s="${i}"><canvas></canvas>${has ? '' : lock}<b>${s.name}</b><span class="rarity">${s.rarity.name}</span><em>${skinOf(aw.id) === s.id ? 'надет' : has ? 'получен' : 'из сундука'}</em></button>`;
  }).join('');
  $('arm').classList.toggle('chests', !$('chests').hidden);
  renderShop();
  requestAnimationFrame(() => {
    gunCanvas($('prev'), aw, as);
    if (!$('weapons').hidden)
      $('wlist')
        .querySelectorAll('canvas')
        .forEach((c, i) => gunCanvas(c, WEAP[i], sById(skinOf(WEAP[i].id))));
    if (!$('finishes').hidden)
      $('slist')
        .querySelectorAll('canvas')
        .forEach((c, i) => gunCanvas(c, aw, SKINS[i]));
  });
}
$('wlist').onclick = (e) => {
  const b = e.target.closest('[data-w]');
  if (!b) return;
  aw = WEAP[+b.dataset.w];
  as = sById(skinOf(aw.id));
  renderArm();
};
$('slist').onclick = (e) => {
  const b = e.target.closest('[data-s]');
  if (!b) return;
  as = SKINS[+b.dataset.s];
  renderArm();
};
$('wbuy').onclick = () => {
  if (!SV.weapons.includes(aw.id)) {
    if (SV.coins < aw.price) return;
    SV.coins -= aw.price;
    SV.weapons.push(aw.id);
    SV.mags[aw.id] ??= START_MAGS;
    vib(40);
  }
  SV.weapon = aw.id;
  save();
  renderArm();
};
$('sbuy').onclick = () => {
  if (!SV.weapons.includes(aw.id)) return;
  if (!skinsOf(aw.id).includes(as.id)) {
    selectSection('chests');
    renderArm();
    return;
  }
  SV.skin[aw.id] = as.id;
  save();
  renderArm();
};

const powerBar = $('powers');
powerBar.innerHTML = powerIds.map(id =>
  `<button class="badge ${id}" data-power="${id}" title="${powers[id].name} · ${powers[id].tip}"><b></b></button>`
).join('');
function renderPowers() {
  powerBar.hidden = game.state !== 'run';
  for (const button of powerBar.children) {
    const id = button.dataset.power, left = game.until[id] - game.t;
    const wait = game.powerWait(id);
    const label = left > 0 ? (id === 'volley' ? '⚡' : Math.ceil(left) + 'с')
      : wait > 0 ? '↻' + Math.ceil(wait) + 'с' : '×' + charges(id);
    if (button.firstChild.textContent === label) continue;
    button.firstChild.textContent = label;
    button.classList.toggle('active', left > 0);
    button.disabled = wait > 0 || !charges(id);
    button.setAttribute('aria-label', powers[id].name + ' ' + label);
  }
}
function activatePower(id) {
  if (scr !== 'game' || paused || !game?.usePower(id)) return;
  renderPowers();
  sound(id === 'volley' ? 'shot' : 'coin');
}
powerBar.onclick = e => activatePower(e.target.closest('[data-power]')?.dataset.power);
// Счётчик обойм рядом с патронами: столбик показывает остаток в обойме, при перезарядке пустая
// выпадает и вставляется новая, число подпрыгивает при каждом списании
let magShown = null;
function renderMagbox(g) {
  const box = $('magbox'),
    n = magsOf(g.weapon.id),
    left = g.ammo / g.weapon.mag;
  $('clip-icon').style.setProperty('--left', g.reload > 0 ? 1 : left);
  $('clip-icon').style.setProperty('--time', g.weapon.reload + 's');
  $('clip-icon').classList.toggle('swap', g.reload > 0);
  box.lastElementChild.textContent = '×' + n;
  box.classList.toggle('low', n < 4);
  if (magShown !== null && n < magShown)
    box.lastElementChild.animate([{ transform: 'scale(1.7)', color: '#ff5a48' }, { transform: 'none' }], 350);
  magShown = n;
}
function start(i) {
  const w = wById(SV.weapon);
  game = new Game(routes[area].levels[i], false, w);
  renderPowers();
  paused = false;
  ended = false;
  shownEnd = '';
  fireOn(false);
  $('gunbox').hidden = $('gunc').hidden = $('magbox').hidden = false;
  magShown = null;
  show('game');
  $('panel').hidden = true;
  $('lname').textContent = `${i + 1}. ${routes[area].levels[i].name}`;
  $('hint').hidden = i !== 0;
  requestAnimationFrame(() => gunCanvas($('gunc'), w, sById(skinOf(w.id))));
  if (!magsOf(w.id)) {
    renderMagbox(game);
    $('ammo').textContent = 'ПУСТО';
    $('ammo').className = 'dry';
    paused = true;
    wind();
    panel('НЕТ ОБОЙМ', '#ff8a6a', [w.name + ' не заряжен', 'Можно бежать и уворачиваться, но стрелять нечем'], [
      ...magsButton(w.id),
      [
        'Бежать без патронов',
        () => {
          paused = false;
          $('panel').hidden = true;
          wind();
        },
      ],
      ['В меню', toMenu],
    ]);
  }
}
let adDue = false; // после этого проигрыша показать рекламу
function onEnd() {
  if (ended) return;
  ended = true;
  const g = game;
  SV.coins += g.coins;
  if (g.state === 'win') {
    const i = g.lv.index;
    const record = progress(g.lv.area);
    record.unlocked = Math.max(record.unlocked, i + 2);
    const first = record.best[i] == null;
    if (first || g.coins > record.best[i]) record.best[i] = g.coins;
    // Сундук только за первое прохождение уровня
    g.chest = first;
    if (first) SV.chests.push(rollChest(g.lv.area ? LV.length : i));
  } else {
    adDue = countLoss();
    vib([60, 40, 120]);
    sound('hit');
  }
  save();
  wind();
}
function panel(title, color, lines, btns) {
  $('panel').hidden = false;
  $('ptitle').textContent = title;
  $('ptitle').style.color = color;
  $('plines').innerHTML = lines.join('<br>');
  $('pbtns').innerHTML = btns
    .map(([t, , m], i) => `<button class="btn ${m ? 'main' : ''}" data-b="${i}">${t}</button>`)
    .join('');
  $('pbtns').onclick = (e) => {
    const b = e.target.closest('[data-b]');
    if (b) btns[+b.dataset.b][1]();
  };
}
const toMenu = () => {
  game = null;
  $('panel').hidden = true;
  show('menu');
};
function doPause() {
  if (!game || game.state !== 'run' || paused) return;
  paused = true;
  ps = null;
  fireOn(false);
  wind();
  panel(
    'ПАУЗА',
    '#fff',
    [`<div class="power-guide">${powerIds.map(id =>
      `<div><i class="badge ${id}"></i><span>${powers[id].name} ×${charges(id)}<small>${powers[id].tip}</small></span></div>`
    ).join('')}<small>После действия каждой ульты — ${powerCooldown} с на перезарядку. Заряды выпадают из сундуков.</small></div>`],
    [
      [
        'Продолжить',
        () => {
          paused = false;
          wind();
          $('panel').hidden = true;
        },
        1,
      ],
      ['Заново', () => start(game.lv.index)],
      ['В меню', toMenu],
    ],
  );
}
$('pause').onclick = doPause;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) doPause();
});

/* ================= УПРАВЛЕНИЕ ================= */
let ps = null;
cv.addEventListener('pointerdown', (e) => {
  if (scr !== 'game' || paused || ps) return;
  cv.setPointerCapture(e.pointerId);
  ps = { x: e.clientX, y: e.clientY, fired: false, id: e.pointerId };
});
cv.addEventListener('pointermove', (e) => {
  if (!ps || ps.fired || e.pointerId !== ps.id) return;
  const dx = e.clientX - ps.x;
  if (Math.abs(dx) > 22 && Math.abs(dx) > Math.abs(e.clientY - ps.y)) {
    ps.fired = true;
    game && !paused && game.move(dx > 0 ? 1 : -1);
  }
});
cv.addEventListener('pointerup', (e) => {
  if (!ps || e.pointerId !== ps.id) return;
  if (!ps.fired && game && !paused && Math.hypot(e.clientX - ps.x, e.clientY - ps.y) < 22) shoot();
  ps = null;
});
cv.addEventListener('pointercancel', () => (ps = null));
const fire = $('fire'),
  fireOn = (v) => {
    if (game) game.trigger = v && !paused && !game.disarmed;
    fire.classList.toggle('on', !!(game && game.trigger));
  };
fire.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  try {
    fire.setPointerCapture(e.pointerId);
  } catch (_) {}
  shoot();
  fireOn(true);
});
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'])
  fire.addEventListener(n, () => fireOn(false));
fire.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (scr !== 'game' || !game || game.state !== 'run') return;
  if (e.code === 'Escape') {
    paused ? ((paused = false), wind(), ($('panel').hidden = true)) : doPause();
    return;
  }
  if (paused) return;
  if (!e.repeat && /^Digit[1-4]$/.test(e.code)) activatePower(powerIds[Number(e.code.at(-1)) - 1]);
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    if (!e.repeat) game.move(-1);
    e.preventDefault();
  }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    if (!e.repeat) game.move(1);
    e.preventDefault();
  }
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    fireOn(true);
    e.preventDefault();
  }
});
addEventListener('keyup', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') fireOn(false);
});

/* ================= ЦИКЛ ================= */
// Menu weather runs on the existing animation clock, capped at 30 fps.
const storm = $('blizzard'), snowCtx = storm.getContext('2d');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const flakes = Array.from({length: 230}, (_, i) => ({
  x: Math.random(), y: Math.random(), near: i % 4 === 0,
  speed: .5 + Math.random(), ember: i < 24,
}));
const firelight = $('bonfire').getContext('2d');
const flame = firelight.createLinearGradient(0, 40, 0, 220);
flame.addColorStop(0, '#ff210000');
flame.addColorStop(.52, '#ff3b0a96');
flame.addColorStop(1, '#ffcb65');
function flicker(t) {
  const c = firelight;
  c.clearRect(0, 0, 160, 240);
  c.fillStyle = flame;
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 22; i++) {
    const x = (i * 37) % 135, phase = i * 7.3 + t * (6 + i % 5);
    const y = 55 + x * .87 + Math.sin(phase) * 28;
    const bend = 19 * Math.cos(phase * .73);
    c.globalAlpha = .58 * (1 - x / 150);
    c.beginPath();
    c.moveTo(x - 21, 240);
    c.bezierCurveTo(x + bend, 185, x - 30, y + 34, x - 22 + bend, y);
    c.bezierCurveTo(x - 18, y + 43, x + bend + 15, 173, x + 24, 240);
    c.fill();
  }
}
let lastStorm = -100;
function blizzard(now) {
  if (now - lastStorm < 33) return;
  if (reducedMotion.matches && lastStorm >= 0 && storm.width === storm.clientWidth && storm.height === storm.clientHeight) return;
  const dt = Math.min(.05, (now - lastStorm) / 1000);
  lastStorm = now;
  flicker(now / 1000);
  const w = storm.clientWidth, h = storm.clientHeight;
  if (!w || !h) return;
  if (storm.width !== w || storm.height !== h) {
    storm.width = w;
    storm.height = h;
  }
  const c = snowCtx, wind = .48 + .23 * Math.sin(now * .0024);
  c.clearRect(0, 0, w, h);
  c.lineCap = 'round';
  for (const f of flakes) {
    const speed = f.speed * (f.near ? 1 : .41);
    const vx = f.ember ? .09 : -wind * speed;
    const vy = f.ember ? -.19 * f.speed : .27 * speed;
    f.x = (1 + f.x + vx * dt) % 1;
    f.y = (1 + f.y + vy * dt) % 1;
    const x = f.x * w, y = f.y * h;
    c.strokeStyle = f.ember ? '#ff9a54' : '#e1f6ff';
    c.globalAlpha = f.ember ? Math.max(0, 1 - f.x * 3) : f.near ? .57 : .36;
    c.lineWidth = f.near ? 2.2 : 1.15;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + vx*w*.025, y + vy*h*.025);
    c.stroke();
  }
}
let last = 0,
  shownEnd = '';
function loop(n) {
  const dt = Math.min(0.05, (n - last) / 1000 || 0);
  last = n;
  if (scr === 'menu' && area === 'snow') blizzard(n);
  if (scr === 'game' && game && !paused) {
    const a = game.lastShot,
      b = game.coins,
      before = game.t;
    game.update(dt);
    renderPowers();
    if (game.state === 'run' && before < game.whistleAt && game.t >= game.whistleAt) sound('whistle');
    if (game.state === 'run' && game.roarAt > before) sound('roar');
    if (game.kick?.at > before) {
      fireOn(false);
      sound('kick');
    }
    if (a !== game.lastShot) sound('shot');
    if (b !== game.coins) sound('coin');
    const g = game;
    if (g.state === 'dead' && g.endT < 0.8) scream(g.endT, W, H, g.killer, g.lv.area);
    else world(g, W, H);
    $('g-coins').textContent = g.coins;
    $('baru').style.width = (g.state === 'win' ? 1 : cl(g.dist / g.lv.length)) * 100 + '%';
    const dry = !g.ammo && !magsOf(g.weapon.id) && g.reload <= 0;
    $('ammo').textContent = g.disarmed ? 'БЕЗ ОРУЖИЯ' : dry ? 'ПУСТО' : g.reload > 0 ? g.reload.toFixed(1) + ' с' : `${g.ammo} / ${g.weapon.mag}`;
    $('ammo').className = g.disarmed || dry ? 'dry' : g.reload > 0 ? 'wait' : '';
    renderMagbox(g);
    $('fire').classList.toggle('dry', dry);
    // По настоящим часам: если игра подтормаживает, надпись всё равно не задержится
    g.begAt ??= n;
    $('beg').hidden = !(g.state === 'run' && n - g.begAt < 1400);
    if (g.t > 4) $('hint').hidden = true;
    const run = g.state === 'run';
    $('gunbox').hidden = !run;
    $('gunc').hidden = g.disarmed;
    $('fire').hidden = $('magbox').hidden = !run || g.disarmed;
    const key = g.state + (g.state === 'dead' ? g.endT >= 0.8 : g.endT > 0.5);
    if (key !== shownEnd) {
      shownEnd = key;
      const i = g.lv.index;
      if (g.state === 'dead' && g.endT >= 0.8) {
        panel(
          g.killer === 'cracker' ? 'ПЕТАРДА ПОД НОГАМИ' : g.killer === 'firework' ? 'ПОПАЛ ПОД САЛЮТ' : g.killer === 'pack' ? 'ДОСТАВЛЕНО' : 'ТЕБЯ СОЖРАЛИ',
          '#e02020',
          [
            `Пробежал ${Math.round(g.dist)} из ${g.lv.length} м`,
            `Убито зомби: ${g.kills} · монет: ${g.coins}`,
            `Осталось обойм: ${magsOf(g.weapon.id)}`,
          ],
          [
            ['Ещё раз', () => start(i), 1],
            ...magsButton(g.weapon.id),
            ['В меню', toMenu],
          ],
        );
        if (adDue) {
          adDue = false;
          platform.interstitial().catch(console.error);
        }
      }
      if (g.state === 'win' && g.endT > 0.5) {
        const title = i === routes[area].levels.length - 1 ? (g.lv.area ? 'МАРШРУТ ПРОЙДЕН' : 'ТЫ ДОМА') : 'ВЫБРАЛСЯ';
        const results = () =>
          panel(
            title,
            '#ffd98a',
            [`Убито зомби: ${g.kills}`, `Монет за уровень: ${g.coins}`, `Осталось обойм: ${magsOf(g.weapon.id)}`],
            [
              ...(i < routes[area].levels.length - 1 ? [['Следующий уровень', () => start(i + 1), 1]] : []),
              ...magsButton(g.weapon.id),
              ['Заново', () => start(i)],
              ['В меню', toMenu],
            ],
          );
        // Сначала сундук за уровень, меню только после «Открыть» и «Дальше»
        if (g.chest)
          rewardFlow(title, `Убито зомби: ${g.kills} · монет: ${g.coins}`, () => {
            show('game');
            results();
          });
        else results();
      }
    }
  }

  requestAnimationFrame(loop);
}
addEventListener('resize', () => {
  if (scr === 'armory') renderArm();
  if (scr === 'game') gunCanvas($('gunc'), game.weapon, sById(skinOf(game.weapon.id)));
});
show('menu');
loadArt()
  .then(() => {
    ready = true;
    renderMenu();
    if (scr === 'menu') dailyCheck();
    if (scr === 'armory') renderArm();
    requestAnimationFrame(loop);
  })
  .catch(() => {
    $('run').textContent = 'Повторить загрузку';
    $('run').disabled = false;
    $('run').onclick = () => location.reload();
  });
window.__z = {
  get game() {
    return game;
  },
  start,
  show,
  SV,
  LV,
  world: (g) => world(g, W, H),
};
