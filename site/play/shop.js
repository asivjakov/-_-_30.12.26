'use strict';
/* ================= МАГАЗИН: сундуки за тушёнку ================= */
// Тушёнка — донатная валюта. В самой игре не выпадает: только покупка и немного за рекламу
const CHEST_PRICES = { common: 5, rare: 12, epic: 25, legendary: 60 };
const CAN_PACKS = [
  { id: 'cans10', cans: 10, price: '99 ₽' },
  { id: 'cans40', cans: 40, price: '299 ₽' },
  { id: 'cans100', cans: 100, price: '599 ₽' },
];
const AD_CANS = 1,
  AD_LIMIT = 3, // роликов в день
  LOSSES_PER_AD = 0, // реклама после каждого N-го проигрыша, 0 — выключена
  SKIP_AFTER = 5; // через сколько секунд её можно закрыть

// Оплата и реклама. Каждый метод возвращает Promise<boolean>: true — деньги получены или ролик
// досмотрен. Рекламой пока служит свой ролик art/ad.mp4, на площадке (например, Яндекс Игры) его
// заменит её реклама. Оплаты ещё нет, поэтому у пакетов «Скоро». В тестовом режиме (/play/?test)
// деньги не списываются, а прогресс хранится отдельно.
const platform = {
  buy: TEST
    ? async (pack) => confirm(`ТЕСТ. Деньги не списываются.\nКупить ${pack.cans} банок за ${pack.price}?`)
    : null,
  ad: () => showClip(), // за награду, нужно досмотреть
  interstitial: () => showClip(SKIP_AFTER), // после проигрышей, без награды
};
// Считать проигрыши. true — пора показать рекламу
function countLoss(every = LOSSES_PER_AD) {
  if (!every) return false;
  SV.losses++;
  const show = SV.losses >= every;
  if (show) SV.losses = 0;
  return show;
}
// Ролик на весь экран, перемотать нельзя. Без skip — за награду: закрыть можно сразу, но банки
// не будет. Со skip — обычная реклама: крестик появляется через столько секунд
function showClip(skip = 0) {
  return new Promise((resolve) => {
    const box = $('clip'),
      video = $('clip-video');
    const resume = () => {
      if (document.hidden) video.pause();
      else video.play().catch(() => {});
    };
    const opened = Date.now();
    const tick = () => {
      const wait = Math.ceil(skip - (Date.now() - opened) / 1000);
      $('clip-close').hidden = wait > 0;
      if (skip) $('clip-left').textContent = wait > 0 ? 'Реклама · пропустить через ' + wait : 'Реклама';
      else if (video.duration)
        $('clip-left').textContent = 'Банка через ' + Math.ceil(video.duration - video.currentTime) + ' с';
    };
    const finish = (watched) => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', resume);
      video.onended = video.onerror = video.onclick = null;
      video.pause();
      video.removeAttribute('src');
      video.load();
      box.hidden = true;
      resolve(watched);
    };
    $('clip-left').textContent = 'Загрузка…';
    const timer = setInterval(tick, 200);
    tick();
    video.onended = () => finish(true);
    video.onerror = () => finish(false);
    video.onclick = resume;
    $('clip-close').onclick = () => finish(false);
    document.addEventListener('visibilitychange', resume);
    box.hidden = false;
    video.muted = !SV.sound;
    video.src = 'art/ad.mp4?v=1';
    video.play().catch(() => {
      // браузер не дал включить звук без нажатия
      if (box.hidden) return;
      video.muted = true;
      video.play().catch(() => {});
    });
  });
}

const adsLeft = (t = day()) => AD_LIMIT - (SV.ads.day === t ? SV.ads.n : 0);
function addCans(n) {
  SV.cans += n;
  save();
}
function buyChest(type) {
  if (SV.cans < CHEST_PRICES[type]) return false;
  SV.cans -= CHEST_PRICES[type];
  SV.chests.push(type);
  save();
  return true;
}
async function buyPack(pack) {
  if (!platform.buy || !(await platform.buy(pack))) return false;
  addCans(pack.cans);
  return true;
}
async function watchAd() {
  if (adsLeft() < 1 || !(await platform.ad())) return false;
  const t = day();
  if (adsLeft(t) < 1) return false;
  SV.ads = { day: t, n: SV.ads.day === t ? SV.ads.n + 1 : 1 };
  addCans(AD_CANS);
  return true;
}
// Из каких сундуков выпадает скин этой редкости
const chestsWith = (rarity) =>
  Object.keys(CHESTS).filter((type) => CHESTS[type].tier === rarity).map((type) => RARITY[type].name.toLowerCase());

const can = '<svg class="can" aria-hidden="true"><use href="#i-can" /></svg>',
  lock = '<svg class="lock" aria-hidden="true"><use href="#i-lock" /></svg>';
let asked = null, // сундук, покупку которого ждём подтвердить вторым нажатием
  busy = false;
// Счётчики тушёнки на всех экранах, нажатие ведёт к сундукам и банкам
function renderCans() {
  document.querySelectorAll('.cans-btn span').forEach((el) => (el.textContent = SV.cans));
}
function renderShop(note = '') {
  renderCans();
  $('chest-shop').innerHTML = Object.keys(CHESTS)
    .map((type) => {
      const price = CHEST_PRICES[type],
        enough = SV.cans >= price,
        label = asked === type ? 'Точно купить?' : can + price;
      return `<div class="offer ${type}">
 <div class="mini"><div class="chest ${type}"><div class="lid"></div><div class="base"></div></div></div>
 <b class="rarity">${RARITY[type].name}</b><p>${chestText(type)}</p>
 <button data-chest="${type}" aria-label="${RARITY[type].name} сундук, ${price} банок тушёнки" ${enough && !busy ? '' : 'disabled'}>${label}</button>
 </div>`;
    })
    .join('');
  $('packs').innerHTML = CAN_PACKS.map(
    (pack, i) =>
      `<button data-pack="${i}" ${platform.buy && !busy ? '' : 'disabled'}><span>${can}</span><b>${pack.cans} банок</b><em>${platform.buy ? pack.price : 'Скоро'}</em></button>`,
  ).join('');
  const left = adsLeft();
  $('ad').disabled = busy || left < 1;
  $('ad').innerHTML = busy
    ? 'Подождите…'
    : left
      ? `Смотреть рекламу · +${AD_CANS} ${can} <span>· ещё ${left}</span>`
      : 'Реклама закончилась · До завтра';
  $('shop-note').textContent = note;
}
$('chest-shop').onclick = (e) => {
  const button = e.target.closest('[data-chest]');
  if (!button || button.disabled) return;
  const type = button.dataset.chest;
  if (asked !== type) {
    asked = type;
    renderShop();
    return;
  }
  asked = null;
  if (!buyChest(type)) return;
  sound('coin');
  vib(40);
  show('loot');
  $('loot').scrollTop = $('loot').scrollHeight;
};
async function pay(action, cans, failed) {
  if (busy) return;
  busy = true;
  asked = null;
  renderShop();
  let ok = false;
  try {
    ok = await action();
  } catch (e) {
    console.error(e);
  }
  busy = false;
  if (ok) sound('coin');
  renderShop(ok ? `Получено банок: ${cans}` : failed);
}
$('packs').onclick = (e) => {
  const button = e.target.closest('[data-pack]');
  if (!button || button.disabled) return;
  const pack = CAN_PACKS[+button.dataset.pack];
  pay(() => buyPack(pack), pack.cans, 'Не получилось. Банки не начислены');
};
$('ad').onclick = () => pay(watchAd, AD_CANS, 'Ролик не досмотрен, банка не начислена');
document.querySelectorAll('.cans-btn').forEach((button) => {
  button.onclick = () => {
    if (spinning) return;
    selectSection('chests');
    show('armory');
    $('arm').scrollTop = 0;
  };
});
$('test').hidden = !TEST;
