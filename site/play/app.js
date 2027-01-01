'use strict';
let scr = 'menu',
  game = null,
  paused = false,
  ended = false,
  ready = false;
const sounds = {};
for (const name of ['shot', 'wind', 'coin', 'hit', 'whistle', 'roar', 'kick', 'stomp', 'leshy', 'flame']) sounds[name] = new Audio('art/' + name + '.wav');
sounds.wind.loop = true;
sounds.wind.volume = 0.52;
function sound(name) {
  if (!SV.sound) return;
  const a = sounds[name];
  a.currentTime = 0;
  a.play().catch(() => {});
}
// Unlock on the start gesture. Keep decoded clips ready for the first frame of the scare.
let scareContext;
const scareClips = new Map();
const scareUrl = id => 'art/scares/' + id + (id === 'walker' ? '.wav?v=3' : '.wav?v=2');
function prepareScares(area) {
  if (!SV.sound) return;
  const AudioAPI = window.AudioContext || window.webkitAudioContext;
  if (!AudioAPI) return;
  try {
    scareContext ??= new AudioAPI();
    scareContext.resume().catch(() => {});
  } catch { return; }
  const clips = area === 'ward' ? Object.values(wardTypes).map(e => e.sound) : area === 'snow'
    ? ['frost','sled','skier','bigfoot','bear','pyro','firework','cracker','maiden','janitor']
    : area === 'forest' ? ['runner','yaga','hunter','cannibal','wolf','werewolf','leshy','vagrant']
    : ['runner','babka','fat'];
  if (area === 'alley') clips.push('courier','pack','cop');
  if (area === 'snow' || area === 'alley') clips.push('superBabka','drunk');
  for (const id of [scareName('walker', area), ...clips]) {
    if (scareClips.has(id)) continue;
    scareClips.set(id, null);
    fetch(scareUrl(id))
      .then(r => r.arrayBuffer())
      .then(bytes => scareContext.decodeAudioData(bytes))
      .then(buffer => scareClips.set(id, buffer))
      .catch(() => scareClips.delete(id));
  }
}
let activeScare;
function stopScare() {
  if (!activeScare) return;
  if (activeScare.pause) activeScare.pause();
  else activeScare.stop();
  activeScare = null;
}
function playScare(id) {
  stopScare();
  if (!SV.sound) return;
  const clip = scareClips.get(id);
  if (!clip || scareContext.state !== 'running') {
    const key = 'scare-' + id;
    sounds[key] ??= new Audio(scareUrl(id));
    activeScare = sounds[key];
    sound(key);
    return;
  }
  const source = scareContext.createBufferSource();
  source.buffer = clip;
  source.connect(scareContext.destination);
  source.start();
  activeScare = source;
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
  stopScare();
  scr = s;
  for (const [id, key] of Object.entries({
    menu: 'menu',
    levels: 'levels',
    loot: 'loot',
    arm: 'armory',
    game: 'game',
    ach: 'ach',
  })) {
    $(id).hidden = s !== key;
  }
  $('stage').classList.toggle('running', s === 'game');
  wind();
  renderCans();
  celebrate(gainXP());
  if (s === 'ach') renderAch();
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
const menu = $('menu');
const routeOrder = Object.keys(routes);
let menuSwipe = null;
menu.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
  menu.setPointerCapture(e.pointerId);
  menuSwipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
menu.addEventListener('lostpointercapture', e => {
  if (menuSwipe?.id === e.pointerId) menuSwipe = null;
});
menu.addEventListener('pointerup', e => {
  if (menuSwipe?.id !== e.pointerId) return;
  const dx = e.clientX - menuSwipe.x, dy = e.clientY - menuSwipe.y;
  menuSwipe = null;
  if (scr !== 'menu' || Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
  const next = routeOrder[routeOrder.indexOf(area) - Math.sign(dx)];
  if (!next) return;
  area = next;
  askedArea = false;
  renderMenu();
  if (!reducedMotion.matches) {
    (area === 'snow' || area === 'ward' ? $('lunge') : $('monster')).animate([{opacity: .3, translate: (-Math.sign(dx)*30)+'px 0'}, {opacity: 1, translate: '0 0'}], {duration: 210, easing: 'ease-out'});
  }
});
$('routes').onclick = (event) => {
  const button = event.target.closest('button[data-area]');
  if (!button) return;
  area = button.dataset.area;
  askedArea = false;
  renderMenu();
  $('levels').scrollTop = 0;
};
function renderMenu() {
  document.body.dataset.theme = area;
  const portrait = area === 'ward' ? 'art/wardWalker.webp?v=115' : area === 'snow' ? 'art/ambush.webp?v=2'
    : area === 'forest' ? 'art/forestFace.webp?v=64' : 'art/zombie.webp?v=75';
  if ($('monster').getAttribute('src') !== portrait) $('monster').src = portrait;
  const { levels } = routes[area];
  const { best, unlocked } = progress(area);
  $('routes').innerHTML = Object.entries(routes).map(([id, route]) => {
    const locked = areaLock(id);
    return `<button data-area="${id}" class="${locked ? 'closed' : ''}" aria-pressed="${id === area}" style="background-image:linear-gradient(90deg,#030608eb,#05080950),url(${route.image || "art/" + id + ".webp"}${id === "snow" ? "?v=80" : ""})">${locked ? lock : ''}${route.title}<small>${locked ? `Уровень ${locked.level}` : `${passed(id)} / ${route.levels.length}`}</small></button>`;
  }).join('');
  const n = Math.min(unlocked, levels.length);
  $('number').textContent =
    unlocked > levels.length ? 'Все уровни пройдены' : routes[area].title + ' · ' + String(n).padStart(2, '0') + ' / ' + levels.length;
  $('place').textContent = levels[n - 1].name;
  $('m-coins').textContent = $('l-coins').textContent = SV.coins;
  $('stash').classList.toggle('new', SV.chests.length > 0 || day() > SV.claim);
  $('waves').setAttribute('d', SV.sound ? 'M16 8q4 4 0 8M19 5q7 7 0 14' : 'M16 9l6 6m-6 0 6-6');
  $('sound').setAttribute('aria-pressed', String(SV.sound));
  const gate = areaLock(area);
  $('run').disabled = !ready || !!gate;
  $('run').textContent = gate ? '🔒 Нужен уровень ' + gate.level
    : ready ? '▶  БЕЖАТЬ' : 'ЗАГРУЗКА…';
  $('rank').innerHTML = rankBar();
  renderUnlock(gate);
  $('lv').innerHTML = levels.map((l, i) => {
    const done = best[i] != null;
    return `<button data-i="${i}" ${ready && !gate && i < unlocked ? '' : 'disabled'} class="${done ? 'done' : ''}"><b>${String(i + 1).padStart(2, '0')}</b>${l.name}${done ? `<small>★ ${best[i]}</small>` : ''}</button>`;
  }).join('');
}
// Открыть локацию за тушёнку: первое нажатие спрашивает, второе покупает. Не хватает банок — в магазин
let askedArea = false;
const unlockButtons = document.querySelectorAll('.unlock');
function renderUnlock(gate) {
  for (const button of unlockButtons) {
    button.hidden = !gate;
    if (gate) button.innerHTML = askedArea ? 'Точно открыть?' : `Открыть сейчас · ${can} ${gate.cans}`;
  }
}
for (const button of unlockButtons)
  button.onclick = () => {
    const gate = areaLock(area);
    if (!gate) return;
    if (SV.cans < gate.cans) {
      openShop('chests');
      renderShop(`Нужно ${gate.cans} банок, есть ${SV.cans}`);
      $('packs').scrollIntoView({ block: 'center' });
      return;
    }
    if (!askedArea) {
      askedArea = true;
      renderUnlock(gate);
      return;
    }
    askedArea = false;
    if (!openArea(area)) return;
    sound('coin');
    vib(40);
    toast('Локация открыта', routes[area].title);
    renderCans();
    renderMenu();
  };

/* ---------- уровень и достижения ---------- */
const rankBar = (r = rank()) =>
  `<b>УР. ${r.level}</b><span class="xp"><u style="width:${(r.have / r.need) * 100}%"></u></span><i>${r.have} / ${r.need}</i>`;
const medal = '<svg class="medal" aria-hidden="true"><use href="#i-medal" /></svg>';
function renderAch() {
  $('ach-count').textContent = `${SV.ach.length} / ${ACH.length}`;
  const r = rank(),
    soon = [
      ...WEAP.filter((w) => weaponLocked(w.id)).map((w) => [WEAPON_LEVEL[w.id], w.name]),
      ...Object.keys(routes).filter(areaLock).map((id) => [AREA_LEVEL[id], routes[id].title]),
    ].sort((a, b) => a[0] - b[0])[0];
  $('ach-rank').innerHTML =
    `<div class="rank">${rankBar(r)}</div><p>${soon ? `На уровне ${soon[0]} откроется: ${soon[1]}` : 'Всё оружие и локации открыты'}</p>`;
  // Сначала самые близкие к выполнению, полученные внизу
  const list = ACH.map((a) => ({ ...a, done: SV.ach.includes(a.id), now: Math.min(a.goal, a.value()) }));
  list.sort((a, b) => a.done - b.done || b.now / b.goal - a.now / a.goal);
  $('ach-list').innerHTML = list
    .map(
      (a) => `<div class="ach ${a.done ? 'done' : ''}">${medal}<div><b>${a.name}</b><span>${a.text}</span>
 ${a.done ? '' : `<span class="xp"><u style="width:${(a.now / a.goal) * 100}%"></u></span>`}</div>
 <em>${a.done ? 'есть' : `+${a.xp}`}<small>${a.done ? '' : `${a.now} / ${a.goal}`}</small></em></div>`,
    )
    .join('');
}
$('rank').onclick = () => {
  show('ach');
  $('ach').scrollTop = 0;
};
// Всплывающие сообщения по очереди, поверх любого экрана
const toastQueue = [];
let toasting = false;
function toast(title, text) {
  toastQueue.push([title, text]);
  if (!toasting) nextToast();
}
function nextToast() {
  const next = toastQueue.shift();
  toasting = !!next;
  if (!next) return;
  const el = document.createElement('div');
  el.innerHTML = `${medal}<span><small>${next[0]}</small>${next[1]}</span>`;
  $('toasts').replaceChildren(el);
  setTimeout(() => {
    el.remove();
    nextToast();
  }, 2600);
}
function celebrate({ earned, level, areas, weapons }) {
  for (const a of earned) toast(`Достижение · +${a.xp} опыта`, a.name);
  if (!level) return;
  toast('Новый уровень', 'Уровень ' + level);
  for (const w of weapons) toast('Можно купить', w.name);
  for (const id of areas) toast('Открыта локация', routes[id].title);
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
            openShop('weapons');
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
// Магазин открывается на первой вкладке, из экрана результатов сразу на оружии с обоймами
function openShop(section) {
  aw = wById(SV.weapon);
  as = sById(skinOf(aw.id));
  selectSection(section);
  show('armory');
  $('arm').scrollTop = 0;
}
$('arm-btn').onclick = () => openShop('chests');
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
  celebrate(gainXP());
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
  $('wnote').textContent =
    aw.id === 'flame' ? `Задевает соседних зомби · в Зимнике урон ${damageIn(stats, 'snow')}` : '';
  const wb = $('wbuy'),
    shut = weaponLocked(aw.id);
  wb.textContent = eq
    ? 'В руках'
    : own
      ? 'Взять в руки'
      : shut
        ? `Откроется на уровне ${WEAPON_LEVEL[aw.id]}`
      : SV.coins >= aw.price
        ? `Купить за ${aw.price}`
        : `Нужно ${aw.price} монет`;
  wb.disabled = eq || (!own && (shut || SV.coins < aw.price));
  wb.className = 'btn' + (own ? '' : ' main');
  const sb = $('sbuy');
  $('skin-note').textContent = ownS ? '' : 'Выпадает только из сундуков: ' + chestsWith(as.rarity.id).join(', ');
  sb.textContent = !own ? 'Сначала купи оружие' : wear ? 'Надет' : ownS ? 'Надеть скин' : 'К сундукам';
  sb.disabled = !own || wear;
  sb.className = 'btn' + (ownS ? '' : ' main');
  // На витрине по порядку открытия
  const shelf = [...WEAP].sort((a, b) => WEAPON_LEVEL[a.id] - WEAPON_LEVEL[b.id]);
  $('wlist').innerHTML = shelf
    .map((w) => {
      const has = SV.weapons.includes(w.id),
        closed = weaponLocked(w.id);
      return `<button class="card ${w.id === aw.id ? 'sel' : ''} ${closed ? 'locked' : ''}" data-w="${WEAP.indexOf(w)}"><canvas></canvas>${closed ? lock : ''}<b>${w.name}</b><em class="${has ? 'own' : ''}">${has ? (SV.weapon === w.id ? 'в руках' : 'куплено') : closed ? 'уровень ' + WEAPON_LEVEL[w.id] : w.price + ' монет'}</em></button>`;
    })
    .join('');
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
        .forEach((c, i) => gunCanvas(c, shelf[i], sById(skinOf(shelf[i].id))));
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
    if (!buyWeapon(aw.id)) return;
    vib(40);
  }
  SV.weapon = aw.id;
  save();
  celebrate(gainXP());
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
  if (areaLock(area)) return;
  prepareScares(area);
  const w = wById(SV.weapon);
  $('rime').hidden = true;
  $('glass').replaceChildren($('rime'));
  snowMarks.clear();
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
  let first = false;
  if (g.state === 'win') {
    const i = g.lv.index;
    const record = progress(g.lv.area);
    record.unlocked = Math.max(record.unlocked, i + 2);
    first = record.best[i] == null;
    if (first || g.coins > record.best[i]) record.best[i] = g.coins;
    // Сундук только за первое прохождение уровня
    g.chest = first;
    if (first) SV.chests.push(rollChest(g.lv.area ? LV.length : i));
  } else {
    adDue = countLoss();
    vib([60, 40, 120]);
    playScare(g.scare);
  }
  g.gain = finishRun(g, first);
  celebrate(g.gain);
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
          prepareScares(area);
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
// Only the packed centre takes gestures. Transparent edges pass through to the game.
const snowMarks = new Map();
function renderSnow(g) {
  const ice = $('rime');
  const remaining = g.rimeUntil - g.t;
  ice.hidden = remaining <= 0 || g.state !== 'run';
  if (!ice.hidden) ice.style.opacity = .85 * Math.pow(remaining / 5, .72);
  for (const [mark, node] of snowMarks) {
    if (g.state === 'run' && g.splats.includes(mark)) continue;
    node.remove();
    snowMarks.delete(mark);
  }
  if (g.state !== 'run') return;
  for (const mark of g.splats) {
    if (snowMarks.has(mark)) continue;
    const node = document.createElement('div');
    node.className = mark.kind === 'rag' ? 'snow-mark rag-mark' : 'snow-mark';
    node.style.left = mark.x * 100 + '%';
    node.style.top = mark.y * 100 + '%';
    node.setAttribute('aria-label', mark.kind === 'rag' ? 'Смахните тряпку' : 'Смахните снег');
    const grip = document.createElement('div');
    node.append(grip);
    let touch;
    grip.onpointerdown = e => {
      if (paused || touch) return;
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      touch = e;
    };
    grip.onpointermove = grip.onpointerup = e => {
      if (touch?.pointerId !== e.pointerId || paused || game !== g) return;
      const dx = e.clientX - touch.clientX, dy = e.clientY - touch.clientY;
      if (Math.hypot(dx, dy) < 22) return;
      touch = null;
      g.wipeSnow(mark);
      snowMarks.delete(mark);
      grip.style.pointerEvents = 'none';
      node.style.setProperty('--swipe', Math.sign(dx) * 18 + 'cqw');
      node.classList.add('fall');
      node.onanimationend = () => node.remove();
    };
    grip.onlostpointercapture = () => { touch = null; };
    snowMarks.set(mark, node);
    $('glass').append(node);
  }
}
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
const storm = $('blizzard');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const snowLayers = [$('snowfall'), storm].map((canvas, near) => ({
  canvas, ctx: canvas.getContext('2d'), near,
  flakes: Array.from({length: near ? 115 : 290}, () => ({
    x: Math.random(), y: Math.random(), speed: .5 + Math.random(),
  })),
}));
let lastStorm = -100;
function blizzard(now) {
  if (now - lastStorm < 33) return;
  const w = storm.clientWidth, h = storm.clientHeight;
  if (!w || !h) return;
  if (reducedMotion.matches && lastStorm >= 0 && storm.width === w && storm.height === h) return;
  const dt = Math.min(.05, (now - lastStorm) / 1000);
  lastStorm = now;
  const wind = .68 + .36 * Math.sin(now * .0024);
  for (const {canvas, ctx: c, near, flakes} of snowLayers) {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    c.clearRect(0, 0, w, h);
    c.lineCap = 'round';
    c.strokeStyle = '#e1f6ff';
    for (const f of flakes) {
      const speed = f.speed * (near ? 1 : .39);
      const vx = -wind * speed;
      const vy = (.26 + .1 * Math.sin(f.y * 19 + now * .003)) * speed;
      f.x = (1 + f.x + vx * dt) % 1;
      f.y = (f.y + vy * dt) % 1;
      const x = f.x * w, y = f.y * h;
      c.globalAlpha = near ? .44 : .57;
      c.lineWidth = near ? 1.9 * f.speed : 1.25;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + vx*w*.021, y + vy*h*.021);
      c.stroke();
    }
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
    if (game.lv.area === 'snow' || game.lv.area === 'ward') renderSnow(game);
    renderPowers();
    if (game.state === 'run' && before < game.whistleAt && game.t >= game.whistleAt) sound('whistle');
    if (game.state === 'run' && game.roarAt > before) sound('roar');
    if (game.state === 'run' && game.stomp?.at > before) sound('stomp');
    if (game.hunterShot?.at > before) sound('shot');
    if (game.curseUntil > before+5) sound('leshy');
    if (game.stunUntil > before+1) fireOn(false);
    if (game.kick?.at > before || game.mop?.at > before) {
      fireOn(false);
      sound('kick');
    }
    if (a !== game.lastShot) sound(game.weapon.kind === 'flame' ? 'flame' : 'shot');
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
            [
              ...g.gain.areas.map((id) => `<b class="opens">Открыта локация «${routes[id].title}»</b>`),
              ...g.gain.weapons.map((w) => `<b class="opens">Можно купить: ${w.name}</b>`),
              `Убито зомби: ${g.kills}`,
              `Монет за уровень: ${g.coins}`,
              `Осталось обойм: ${magsOf(g.weapon.id)}`,
              `<b class="opens">Опыт +${g.gain.xp}</b>`,
              `<div class="rank">${rankBar()}</div>`,
            ],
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
if (veteran) toast('Опыт за прошлые победы', 'Ваш уровень: ' + rank().level);
