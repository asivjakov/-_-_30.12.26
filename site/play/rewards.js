'use strict';
const daily = [5, 8, 10, 12, 15, 20, 30];
const day = (date = new Date()) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
const nextDay = (t) => (t - SV.claim === 1 ? SV.streak % 7 : 0);
const pick = (items) => items[Math.floor(Math.random() * items.length)];
// Что лежит в сундуке: skin — шанс скина редкости tier, coins — варианты монет
const CHESTS = {
  common: { skin: 0.1, tier: 'rare', coins: [5, 8, 12, 20, 30] },
  rare: { skin: 0.07, tier: 'rare', coins: [8, 12, 16, 25, 40] },
  epic: { skin: 0.05, tier: 'epic', coins: [15, 20, 30, 45, 60] },
  legendary: { skin: 0.1, tier: 'legendary', coins: [50, 75, 100, 150, 200] },
};
// Какой сундук выпадает за первое прохождение уровня. Остаток до 100% — обычный
const EARLY_LEVELS = 8;
const DROPS = {
  early: { epic: 0.35, rare: 0.5 },
  late: { legendary: 0.01, epic: 0.1, rare: 0.3 },
};
const coinPrize = (type) => ({ coins: pick(CHESTS[type].coins) });
// Скины, которые могут выпасть из сундука: их ещё нет у купленного оружия
function lockedSkins(type) {
  return WEAP.filter((w) => SV.weapons.includes(w.id)).flatMap((w) =>
    SKINS.filter((s) => s.rarity.id === CHESTS[type].tier && !skinsOf(w.id).includes(s.id)).map((s) => ({ w, s })),
  );
}
// Вызывать только за первое прохождение, после записи победы в SV.best.
// За уровни 1–8 ровно один раз выпадает легендарный: шанс 1 к числу оставшихся уровней, поэтому
// на последнем из них он уже неизбежен
function rollChest(level) {
  const early = level < EARLY_LEVELS;
  if (early && !SV.legend) {
    const left = LV.slice(0, EARLY_LEVELS).filter((l) => SV.best[l.index] == null).length;
    if (Math.random() * (left + 1) < 1) {
      SV.legend = true;
      return 'legendary';
    }
  }
  let roll = Math.random();
  for (const [type, chance] of Object.entries(early ? DROPS.early : DROPS.late)) {
    if (roll < chance) return type;
    roll -= chance;
  }
  return 'common';
}
// Старые сохранения: все восемь уровней пройдены до появления гарантии, выдать сундук сразу
if (!SV.legend && LV.slice(0, EARLY_LEVELS).every((l) => SV.best[l.index] != null)) {
  SV.legend = true;
  SV.chests.push('legendary');
  save();
}
function claim(t) {
  if (t <= SV.claim) return false;
  const i = nextDay(t);
  SV.claim = t;
  SV.streak = i + 1;
  SV.coins += daily[i];
  SV.chests.push(...Array(i === 6 ? 3 : 1).fill('common'));
  save();
  return true;
}
// [charges, weight] per chest tier.
const powerDrops = {
  common: [[1,20],[2,5]],
  rare: [[1,30],[2,10],[3,3]],
  epic: [[2,30],[3,20],[5,20],[10,10]],
  legendary: [[5,15],[10,30],[15,15],[25,5],[100,1]],
};
// Сколько разных ульт бывает в одном призе: [минимум, максимум]
const powerKinds = { common: [1, 2], rare: [1, 3], epic: [1, 4], legendary: [3, 4] };
const powerCap = type => Math.max(...powerDrops[type].map(([,weight]) => weight));
function pickCount(type) {
  const odds = powerDrops[type];
  let roll = Math.random() * odds.reduce((sum, [,weight]) => sum + weight, 0);
  for (const [count, weight] of odds) {
    if (roll < weight) return count;
    roll -= weight;
  }
  return odds.at(-1)[0];
}
function differentPowers(counts) {
  const ids = [...powerIds];
  return counts.map(count => {
    const [id] = ids.splice(Math.floor(Math.random() * ids.length), 1);
    return {id, count};
  });
}
function powerPrize(type) {
  const [min, max] = powerKinds[type],
    kinds = min + Math.floor(Math.random() * (max - min + 1));
  return { powers: differentPowers(Array.from({ length: kinds }, () => pickCount(type))) };
}
function drawPrize() {
  const type = SV.chests.pop();
  if (!type) return null;
  SV.stat.chests = (SV.stat.chests ?? 0) + 1;
  const roll = Math.floor(Math.random() * 100);
  const skinPct = Math.round(CHESTS[type].skin * 100);
  if (roll < skinPct) {
    const pool = lockedSkins(type);
    return grantPrize(pool.length ? pick(pool) : coinPrize(type));
  }
  if (roll < skinPct + powerCap(type)) return grantPrize(powerPrize(type));
  return grantPrize(coinPrize(type));
}
function grantPrize(prize) {
  if (prize.coins) SV.coins += prize.coins;
  else if (prize.s) SV.skins[prize.w.id] = [...skinsOf(prize.w.id), prize.s.id];
  else {
    SV.powers ??= {};
    for (const {id, count} of prize.powers) SV.powers[id] = charges(id) + count;
  }
  save();
  return prize;
}
// Reserve the stop for the actual prize. Count it toward the cap even in preview.
function reelItems(type, pool) {
  const slots = 20;
  const items = Array.from({length: slots}, (_, i) =>
    pool.length && i % 4 === 3 ? pick(pool) : coinPrize(type));
  const candidates = [2, 6, 10, 14, 18];
  const limit = Math.floor(slots * powerCap(type) / 100);
  for (const i of candidates.slice(0, limit - 1)) items[i] = powerPrize(type);
  return items;
}

let spinning = false,
  opened = null, // сундук, приз из которого сейчас на экране
  rewardDone = null; // не null, пока идёт показ награды: сундук сразу, «Открыть», потом «Дальше»
// Показать награду: сундуки открываются по одному, без выбора, потом done()
function rewardFlow(title, sub, done) {
  rewardDone = done;
  $('loot').classList.add('reward');
  $('rtitle').textContent = title;
  $('rsub').textContent = sub;
  opened = null;
  show('loot');
  // перезапуск анимации появления сундука
  const loot = $('loot'),
    chest = $('chest');
  loot.classList.remove('anim');
  chest.classList.remove('drop');
  void chest.offsetWidth;
  loot.classList.add('anim');
  chest.classList.add('drop');
  setTimeout(() => {
    vib(40);
    sound('hit');
  }, 420);
}
// Ежедневный бонус забирается сам при входе в меню
function dailyCheck() {
  if (!ready || rewardDone || spinning) return false;
  const t = day();
  if (t <= SV.claim) return false;
  const i = nextDay(t);
  claim(t);
  sound('coin');
  rewardFlow('ДЕНЬ ' + (i + 1), 'Ежедневный бонус: +' + daily[i] + ' монет', () => show('menu'));
  return true;
}
// Что может лежать в сундуке, без вероятностей. Скин указан, только если его ещё можно получить.
// Когда сундуки начнут продаваться за деньги, площадки могут потребовать показать шансы
function chestText(type) {
  const { tier, coins } = CHESTS[type];
  return [
    'Может выпасть:',
    lockedSkins(type).length && `${RARITY[tier].name} скин`,
    `${coins[0]}–${coins.at(-1)} монет`,
    `${powerKinds[type].join('–')} разные ульты`,
  ]
    .filter(Boolean)
    .join('\n');
}
const reelStart = 3, reelStop = 16;
const reelAt = i => 'translateX(' + (-39 - 84 * i) + 'px)';

function paintCard(card, item) {
  card.className = '';
  card.replaceChildren();
  if (item.coins) {
    card.innerHTML = '<span class="star">★</span>+' + item.coins;
  } else if (item.powers) {
    card.className = 'power-card' + (item.powers.length === 4 ? ' four' : '');
    card.innerHTML = item.powers.map(({id, count}) =>
      `<span><i class="badge ${id}"></i>×${count}</span>`
    ).join('');
    card.setAttribute('aria-label', powerText(item.powers));
  } else {
    const c = document.createElement('canvas');
    card.className = item.s.rarity.id;
    card.append(c, item.s.name);
    gunCanvas(c, item.w, item.s);
  }
}

function powerText(items) {
  return items.map(({id, count}) => powers[id].name + ' ×' + count).join(' · ');
}

function previewReel(type) {
  const strip = $('strip');
  strip.replaceChildren();
  strip.style.transform = reelAt(reelStart);
  $('slot').classList.add('preview');
  const pool = lockedSkins(type);
  for (const item of reelItems(type, pool)) {
    const card = document.createElement('div');
    strip.append(card);
    paintCard(card, item);
  }
}

function renderLoot(result = '', rarity = '') {
  const t = day(),
    available = t > SV.claim,
    index = available ? nextDay(t) : SV.streak - 1;
  $('calendar').innerHTML = daily
    .map(
      (n, i) =>
        '<div class="' +
        (i === index ? 'today' : i < index ? 'past' : '') +
        '">' +
        (i + 1) +
        '<span class="star">' +
        (i < index || (i === index && !available) ? '✓' : '★') +
        '</span>+' +
        n +
        '</div>',
    )
    .join('');
  $('balance').textContent = SV.coins;
  $('claim').disabled = !available || spinning;
  $('claim').textContent = available ? 'Забрать бонус' : 'Бонус получен · До завтра';
  const n = SV.chests.length,
    type = opened || SV.chests.at(-1) || 'common',
    more = opened ? n : n - 1;
  $('chest').classList.remove(...Object.keys(CHESTS));
  $('chest').classList.add(type);
  if (!opened) {
    $('chest').classList.remove('open');
    $('slot').hidden = !n;
    if (n) previewReel(type);
  }
  $('count').className = 'rarity ' + type;
  $('count').textContent =
    n || opened ? RARITY[type].name + ' сундук' + (more > 0 ? ' · ещё ' + more : '') : 'Сундуков нет';
  $('open').disabled = spinning || (!n && !rewardDone);
  $('open').textContent = spinning
    ? 'Открываем…'
    : n
      ? opened
        ? 'Следующий сундук'
        : 'Открыть сундук'
      : rewardDone
        ? 'Дальше'
        : 'Пройди новый уровень';
  $('info').className = result ? ('won ' + rarity).trim() : '';
  $('info').textContent =
    result ||
    (n ? chestText(type) : 'Сундук выпадает за каждый новый пройденный уровень');
}
$('claim').onclick = () => {
  if (!spinning && claim(day())) {
    sound('coin');
    renderLoot();
  }
};
$('open').onclick = () => {
  if (!spinning && !SV.chests.length && rewardDone) {
    const done = rewardDone;
    rewardDone = opened = null;
    $('loot').classList.remove('reward', 'anim');
    $('chest').classList.remove('drop');
    done();
    return;
  }
  if (spinning || !SV.chests.length) return;
  if (opened) {
    opened = null;
    renderLoot();
    return;
  }
  const type = SV.chests.at(-1);
  const prize = drawPrize();
  opened = type;
  spinning = true;
  const strip = $('strip');
  $('open').disabled = $('claim').disabled = true;
  $('open').textContent = 'Открываем…';
  $('info').textContent = '';
  $('slot').hidden = false;
  $('chest').classList.remove('open');
  // The result replaces only the off-screen stop card. The preview stays in place.
  $('slot').classList.remove('preview');
  paintCard(strip.children[reelStop], prize);
  $('chest').classList.add('open');
  vib(30);
  strip.style.transform = reelAt(reelStop);
  const roll = strip.animate([{ transform: reelAt(reelStart) }, { transform: reelAt(reelStop) }], {
    duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 2450,
    easing: 'cubic-bezier(.14,.66,.28,1)',
  });
  roll.onfinish = () => {
    spinning = false;
    if (scr !== 'loot') return;
    sound('coin');
    vib(45);
    if (prize.powers) {
      renderLoot(powerText(prize.powers));
      return;
    }
    renderLoot(
      prize.coins
        ? 'Получено +' + prize.coins + ' мон.'
        : prize.s.rarity.name + ' скин «' + prize.s.name + '»\n' + prize.w.name,
      prize.coins ? '' : prize.s.rarity.id,
    );
  };
};
let dateShown = day();
setInterval(() => {
  if (dateShown !== day()) {
    dateShown = day();
    if (scr === 'loot' && !spinning) renderLoot();
    if (scr === 'menu') renderMenu();
  }
}, 1000);
