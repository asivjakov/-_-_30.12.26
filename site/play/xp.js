'use strict';
/* ================= ОПЫТ, УРОВНИ ИГРОКА, ДОСТИЖЕНИЯ ================= */
// Опыт за первое прохождение: [основа, прибавка за номер уровня]
const LEVEL_XP = { alley: [50, 10], snow: [80, 12], forest: [120, 15], ward: [50, 10] };
const REPEAT_XP = 0.05; // доля опыта за повторное прохождение
const levelXP = (area, index, first) => {
  const [base, step] = LEVEL_XP[area || 'alley'],
    full = base + step * (index + 1);
  return first ? full : Math.max(1, Math.round(full * REPEAT_XP));
};
// Сколько опыта нужно, чтобы перейти с уровня n на следующий: каждый раз на 44 больше
const nextXP = (n) => 110 + 44 * (n - 1);
function rank(xp = SV.xp) {
  let level = 1;
  while (xp >= nextXP(level)) xp -= nextXP(level++);
  return { level, have: xp, need: nextXP(level) };
}

// Уровень игрока, на котором открывается оружие в магазине и локация. Локацию можно открыть и раньше
// за тушёнку. 11-й уровень набирается примерно к 17-му уровню кампании, 20-й — ко всей кампании и
// половине Зимника
const WEAPON_LEVEL = { pistol: 1, sawn: 3, smg: 6, flare: 9, rifle: 12, flame: 24 };
const AREA_LEVEL = { snow: 11, forest: 20 };
const AREA_CANS = { snow: 100, forest: 150 };
const passed = (id) => Object.keys((id === 'alley' ? SV : SV.routes?.[id])?.best ?? {}).length;
// null — локация открыта. Где уровни уже пройдены, остаётся открыто
function areaLock(id) {
  if (!AREA_LEVEL[id] || SV.opened[id] || passed(id) || rank().level >= AREA_LEVEL[id]) return null;
  return { level: AREA_LEVEL[id], cans: AREA_CANS[id] };
}
function openArea(id) {
  if (!areaLock(id) || SV.cans < AREA_CANS[id]) return false;
  SV.cans -= AREA_CANS[id];
  SV.opened[id] = true;
  save();
  return true;
}
const weaponLocked = (id) => !SV.weapons.includes(id) && rank().level < WEAPON_LEVEL[id];
function buyWeapon(id) {
  const w = wById(id);
  if (SV.weapons.includes(id) || weaponLocked(id) || SV.coins < w.price) return false;
  SV.coins -= w.price;
  SV.weapons.push(id);
  SV.mags[id] ??= START_MAGS;
  save();
  return true;
}

// Достижения: [id, название, условие, опыт, цель, сколько уже есть]
const st = (key) => SV.stat[key] ?? 0;
const killed = (...types) => types.reduce((sum, type) => sum + (SV.stat.kill?.[type] ?? 0), 0);
const ownedSkins = () => Object.values(SV.skins).flat().filter((id) => id !== 'std');
const ACH = [
  ['first', 'Первый пошёл', 'Выберись из гаражей живым', 40, 1, () => passed('alley')],
  ['road', 'Дорогу знаю', 'Пройди 10 уровней кампании', 100, 10, () => passed('alley')],
  ['home', 'Мам, я дома', 'Пройди всю кампанию', 400, 30, () => passed('alley')],
  ['boots', 'Валенки надеты', 'Пройди 5 уровней Зимника', 120, 5, () => passed('snow')],
  ['frozen', 'Вечная мерзлота', 'Пройди весь Зимник', 600, 30, () => passed('snow')],
  ['lost', 'Заблудился нарочно', 'Пройди 5 уровней Русского леса', 200, 5, () => passed('forest')],
  ['woods', 'Свой среди чужих', 'Пройди весь Русский лес', 800, 30, () => passed('forest')],
  ['night', 'Спокойной ночи', 'Уложи 50 зомби', 50, 50, () => st('kills')],
  ['medic', 'Санитар гаражей', 'Уложи 500 зомби', 200, 500, () => st('kills')],
  ['quiet', 'Тихий район', 'Уложи 3000 зомби', 500, 3000, () => st('kills')],
  ['granny', 'Бабушка, присядьте', 'Останови 25 бабок', 80, 25, () => killed('babka')],
  ['diet', 'Сел на диету', 'Останови 20 толстых', 100, 20, () => killed('fat')],
  ['courier', 'Доставка отменяется', 'Останови 15 курьеров', 120, 15, () => killed('courier')],
  ['sober', 'Закодировал', 'Останови 20 алкашей', 120, 20, () => killed('drunk')],
  ['whistle', 'Без протокола', 'Останови 10 зомби со свистком', 120, 10, () => killed('cop')],
  ['gifts', 'Подарков не будет', 'Останови 15 Дедов Морозов', 150, 15, () => killed('frost')],
  ['bear', 'Косолапый прилёг', 'Останови 10 белых медведей', 150, 10, () => killed('bear')],
  ['bigfoot', 'Бигфута не существует', 'Останови 15 Бигфутов', 150, 15, () => killed('bigfoot')],
  ['hut', 'Избушка опустела', 'Останови 10 Баб-ёг', 200, 10, () => killed('yaga')],
  ['wolf', 'Серебра не понадобилось', 'Останови 10 оборотней', 200, 10, () => killed('wolf', 'werewolf')],
  ['leshy', 'Кто в лесу хозяин', 'Останови 5 леших', 200, 5, () => killed('leshy')],
  ['peace', 'Просто мимо шёл', 'Пройди уровень без единого выстрела', 100, 1, () => st('silent')],
  ['last', 'Последний патрон', 'Выберись с пустым оружием и без обойм', 80, 1, () => st('dry')],
  ['row', 'Не оглядываясь', 'Выиграй 5 забегов подряд', 150, 5, () => st('bestRow')],
  ['run', 'Марафон до остановки', 'Пробеги 42 километра', 250, 42, () => Math.floor(st('dist') / 1000)],
  ['eaten', 'Шведский стол', 'Попадись зомби 25 раз', 60, 25, () => st('deaths')],
  ['rich', 'Карманы звенят', 'Вынеси 50 монет за один забег', 80, 50, () => st('bestCoins')],
  ['gun', 'Из-под полы', 'Купи первый ствол', 60, 1, () => SV.weapons.length - 1],
  ['arsenal', 'Гаражный арсенал', 'Собери все шесть стволов', 400, 6, () => SV.weapons.length],
  ['tuned', 'Доведено напильником', 'Улучши одно оружие до предела', 250, 15,
    () => Math.max(...WEAP.map((w) => upgradeTypes.reduce((sum, key) => sum + upgradeLevel(w.id, key), 0)))],
  ['stash', 'Кот в мешке', 'Открой 10 сундуков', 80, 10, () => st('chests')],
  ['style', 'Модник с района', 'Собери 5 скинов', 150, 5, () => ownedSkins().length],
  ['gold', 'Не всё то золото', 'Получи легендарный скин', 250, 1,
    () => ownedSkins().filter((id) => sById(id).rarity.id === 'legendary').length],
  ['ults', 'Крайние меры', 'Примени 20 ульт', 100, 20, () => st('powers')],
  ['week', 'Неделя без света', 'Заходи 7 дней подряд', 150, 7, () => SV.streak],
].map(([id, name, text, xp, goal, value]) => ({ id, name, text, xp, goal, value }));

// Начислить опыт и выдать выполненные достижения. Опыт достижения может поднять уровень.
// Возвращает, что изменилось, чтобы показать игроку
function gainXP(amount = 0) {
  const from = rank().level,
    closed = Object.keys(routes).filter(areaLock),
    earned = ACH.filter((a) => !SV.ach.includes(a.id) && a.value() >= a.goal);
  SV.xp += amount + earned.reduce((sum, a) => sum + a.xp, 0);
  SV.ach.push(...earned.map((a) => a.id));
  const level = rank().level;
  if (amount || earned.length) save();
  return {
    xp: amount,
    earned,
    level: level > from ? level : 0,
    areas: closed.filter((id) => !areaLock(id)),
    weapons: WEAP.filter((w) => WEAPON_LEVEL[w.id] > from && WEAPON_LEVEL[w.id] <= level && !SV.weapons.includes(w.id)),
  };
}
// Итоги забега: статистика и опыт. first — уровень пройден впервые
function finishRun(g, first) {
  const s = SV.stat,
    win = g.state === 'win';
  s.kill ??= {};
  for (const [type, n] of Object.entries(g.tally)) s.kill[type] = (s.kill[type] ?? 0) + n;
  s.kills = st('kills') + g.kills;
  s.dist = st('dist') + Math.round(g.dist);
  s.bestCoins = Math.max(st('bestCoins'), g.coins);
  s.row = win ? st('row') + 1 : 0;
  s.bestRow = Math.max(st('bestRow'), s.row);
  if (!win) s.deaths = st('deaths') + 1;
  else {
    if (g.lastShot < 0) s.silent = st('silent') + 1;
    if (g.lastShot >= 0 && !g.ammo && !magsOf(g.weapon.id)) s.dry = st('dry') + 1;
  }
  return gainXP(win ? levelXP(g.lv.area, g.lv.index, first) : 0);
}

// Старое сохранение: опыт за уже пройденные уровни. Локации, открытые по прежним правилам, остаются
let veteran = false;
if (SV.xp == null) {
  SV.xp = 0;
  for (const [id, { levels }] of Object.entries(routes))
    for (const i of Object.keys((id === 'alley' ? SV : SV.routes?.[id])?.best ?? {}))
      if (levels[i]) SV.xp += levelXP(id, +i, true);
  if (passed('alley') >= 20) SV.opened.snow = true;
  if (passed('snow') >= 20) SV.opened.forest = true;
  gainXP();
  veteran = SV.xp > 0;
  if (veteran) save();
}
