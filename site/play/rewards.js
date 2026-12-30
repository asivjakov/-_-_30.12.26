'use strict';
const daily = [5, 8, 10, 12, 15, 20, 30];
const day = (date = new Date()) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
const nextDay = (t) => (t - SV.claim === 1 ? SV.streak % 7 : 0);
const pick = (items) => items[Math.floor(Math.random() * items.length)];
// Что лежит в сундуке: skin — шанс скина редкости tier, иначе монеты из списка
const CHESTS = {
  common: { skin: 0.1, tier: 'rare', coins: [5, 8, 12, 20, 30] },
  rare: { skin: 0.07, tier: 'rare', coins: [8, 12, 16, 25, 40] },
  epic: { skin: 0.05, tier: 'epic', coins: [15, 20, 30, 45, 60] },
  legendary: { skin: 0.1, tier: 'legendary', coins: [50, 75, 100, 150, 200] },
};
// Какой сундук выпадает за победу. Остаток до 100% — обычный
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
// Вызывать после записи победы в SV.best, first — уровень пройден впервые.
// За уровни 1–8 ровно один раз выпадает легендарный: шанс 1 к числу оставшихся уровней, поэтому
// на последнем из них он уже неизбежен. Повторы идут с шансами поздних уровней; легендарный они
// дают, только если все восемь пройдены, а он ещё не выдан (старые сохранения)
function rollChest(level, first) {
  const early = first && level < EARLY_LEVELS;
  if (level < EARLY_LEVELS && !SV.legend) {
    const left = LV.slice(0, EARLY_LEVELS).filter((l) => SV.best[l.index] == null).length;
    if ((first || !left) && Math.random() * (left + 1) < 1) {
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
function drawPrize() {
  const type = SV.chests.pop();
  if (!type) return null;
  const pool = lockedSkins(type),
    prize = pool.length && Math.random() < CHESTS[type].skin ? pick(pool) : coinPrize(type);
  if (prize.coins) SV.coins += prize.coins;
  else SV.skins[prize.w.id] = [...skinsOf(prize.w.id), prize.s.id];
  save();
  return prize;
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
function chestText(type) {
  const { skin, tier, coins } = CHESTS[type],
    range = `${coins[0]}–${coins.at(-1)} монет`;
  if (!lockedSkins(type).length) return 'Внутри ' + range + '\nСкины этой редкости для твоего оружия уже собраны';
  return `${RARITY[tier].name} скин ${Math.round(skin * 100)}%\nИначе ${range}`;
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
    $('slot').hidden = true;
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
        : 'Пройди уровень за сундук';
  $('info').className = result ? ('won ' + rarity).trim() : '';
  $('info').textContent =
    result ||
    (n ? chestText(type) : 'За каждую победу выпадает сундук');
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
  const type = SV.chests.at(-1),
    pool = lockedSkins(type),
    prize = drawPrize();
  opened = type;
  spinning = true;
  const strip = $('strip');
  $('open').disabled = $('claim').disabled = true;
  $('open').textContent = 'Открываем…';
  $('info').textContent = '';
  $('slot').hidden = false;
  $('chest').classList.remove('open');
  strip.replaceChildren();
  for (let i = 0; i < 23; i++) {
    const item = i === 18 ? prize : pool.length && i % 5 === 3 ? pick(pool) : coinPrize(type);
    const card = document.createElement('div');
    strip.append(card);
    if (item.coins) card.innerHTML = '<span class="star">★</span>+' + item.coins;
    else {
      const c = document.createElement('canvas');
      card.className = item.s.rarity.id;
      card.append(c, item.s.name);
      gunCanvas(c, item.w, item.s);
    }
  }
  $('chest').classList.add('open');
  vib(30);
  const at = (i) => 'translateX(' + (-39 - 84 * i) + 'px)';
  strip.style.transform = at(18);
  const roll = strip.animate([{ transform: at(2) }, { transform: at(18) }], {
    duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 2450,
    easing: 'cubic-bezier(.14,.66,.28,1)',
  });
  roll.onfinish = () => {
    spinning = false;
    if (scr !== 'loot') return;
    sound('coin');
    vib(45);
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
