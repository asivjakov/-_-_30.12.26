'use strict';
const daily = [5, 8, 10, 12, 15, 20, 30];
const day = (date = new Date()) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
const nextDay = (t) => (t - SV.claim === 1 ? SV.streak % 7 : 0);
const pick = (items) => items[Math.floor(Math.random() * items.length)];
const coinPrize = () => ({ coins: pick([5, 8, 12, 20, 30]) });
function lockedSkins() {
  return WEAP.filter((w) => SV.weapons.includes(w.id)).flatMap((w) =>
    SKINS.filter((s) => !skinsOf(w.id).includes(s.id)).map((s) => ({ w, s })),
  );
}
const SKIN_CHANCE = 0.2;
// Сначала выбирается редкость по весу (из тех, что ещё не собраны), затем скин внутри неё
function tiersIn(pool) {
  const tiers = Object.values(RARITY).filter((r) => r.weight && pool.some((item) => item.s.rarity === r)),
    total = tiers.reduce((sum, r) => sum + r.weight, 0);
  return tiers.map((r) => ({ r, share: r.weight / total }));
}
function pickSkin(pool) {
  const tiers = tiersIn(pool);
  let roll = Math.random(),
    i = 0;
  while (i < tiers.length - 1 && roll >= tiers[i].share) roll -= tiers[i++].share;
  return pick(pool.filter((item) => item.s.rarity === tiers[i].r));
}
const oddsText = (pool) =>
  tiersIn(pool)
    .map(({ r, share }) => r.name + ' ' + Number((share * SKIN_CHANCE * 100).toFixed(1)).toString().replace('.', ',') + '%')
    .join(' · ');
function claim(t) {
  if (t <= SV.claim) return false;
  const i = nextDay(t);
  SV.claim = t;
  SV.streak = i + 1;
  SV.coins += daily[i];
  SV.boxes += i === 6 ? 3 : 1;
  save();
  return true;
}
function drawPrize(pool) {
  if (SV.boxes < 1) return null;
  SV.boxes--;
  const prize = pool.length && Math.random() < SKIN_CHANCE ? pickSkin(pool) : coinPrize();
  if (prize.coins) SV.coins += prize.coins;
  else SV.skins[prize.w.id] = [...skinsOf(prize.w.id), prize.s.id];
  save();
  return prize;
}
let spinning = false,
  rewardDone = null; // не null, пока идёт показ награды: сундук сразу, «Открыть», потом «Дальше»
// Показать награду: сундуки открываются по одному, без выбора, потом done()
function rewardFlow(title, sub, done) {
  rewardDone = done;
  $('loot').classList.add('reward');
  $('rtitle').textContent = title;
  $('rsub').textContent = sub;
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
  $('count').textContent = 'Сундуки   × ' + SV.boxes;
  $('open').disabled = spinning || (!SV.boxes && !rewardDone);
  $('open').textContent = spinning
    ? 'Открываем…'
    : SV.boxes
      ? rewardDone
        ? 'Открыть'
        : 'Открыть сундук'
      : rewardDone
        ? 'Дальше'
        : 'Пройди уровень за сундук';
  $('info').className = result ? ('won ' + rarity).trim() : '';
  $('info').textContent =
    result ||
    (lockedSkins().length
      ? '5–30 монет или скин для твоего оружия\n' + oddsText(lockedSkins())
      : 'Внутри от 5 до 30 монет');
}
$('claim').onclick = () => {
  if (!spinning && claim(day())) {
    sound('coin');
    renderLoot();
  }
};
$('open').onclick = () => {
  if (!spinning && !SV.boxes && rewardDone) {
    const done = rewardDone;
    rewardDone = null;
    $('loot').classList.remove('reward', 'anim');
    $('chest').classList.remove('drop');
    done();
    return;
  }
  if (spinning || !SV.boxes) return;
  const pool = lockedSkins(),
    prize = drawPrize(pool);
  spinning = true;
  const strip = $('strip');
  $('open').disabled = $('claim').disabled = true;
  $('open').textContent = 'Открываем…';
  $('info').textContent = '';
  $('slot').hidden = false;
  $('chest').classList.remove('open');
  strip.replaceChildren();
  for (let i = 0; i < 23; i++) {
    const item = i === 18 ? prize : pool.length && i % 5 === 3 ? pickSkin(pool) : coinPrize();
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
