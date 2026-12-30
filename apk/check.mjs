// Проверка приложения на эмуляторе: установить, пройти по экранам, снять скриншоты и журнал
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
const APP = 'com.mygames.neoglyadyvaysya';
mkdirSync('shots', { recursive: true });
const log = (...a) => {
  const line = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ');
  console.log('CHECK', line);
  appendFileSync('shots/check.txt', line + '\n');
};
const adb = (...args) => spawnSync('adb', args, { timeout: 45000, maxBuffer: 1e8 });
const text = (...args) => String(adb(...args).stdout || '').trim();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => {
  const png = adb('exec-out', 'screencap', '-p').stdout;
  if (png?.length) writeFileSync(`shots/${name}.png`, png);
  else log('нет скриншота', name);
};
async function connect() {
  for (let i = 0; i < 30; i++) {
    const pid = text('shell', 'pidof', APP);
    adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + pid);
    try {
      const page = (await (await fetch('http://127.0.0.1:9222/json')).json()).find((t) => t.type === 'page');
      const ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = no)));
      let id = 0;
      return (expression, awaitPromise = false) =>
        new Promise((resolve) => {
          const mine = ++id,
            timer = setTimeout(() => resolve('НЕТ ОТВЕТА'), 40000);
          ws.addEventListener('message', (m) => {
            const d = JSON.parse(m.data);
            if (d.id !== mine) return;
            clearTimeout(timer);
            resolve(d.result?.exceptionDetails?.exception?.description ?? d.result?.result?.value);
          });
          ws.send(JSON.stringify({ id: mine, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise, userGesture: true } }));
        });
    } catch {
      await wait(2000);
    }
  }
  throw Error('приложение не отвечает');
}
async function launch() {
  await wait(5000);
  adb('shell', 'am', 'start', '-n', APP + '/.MainActivity');
  const run = await connect();
  let state;
  const t = Date.now();
  do {
    await wait(2000);
    state = await run('[ready, $("run").textContent, scr].join("|")');
  } while (!String(state).startsWith('true') && !String(state).includes('Повторить') && Date.now() - t < 90000);
  log('на экране', text('shell', 'dumpsys', 'activity', 'activities').match(/ResumedActivity.*/)?.[0] ?? '?');
  log('загрузка', state, Math.round((Date.now() - t) / 1000) + ' с');
  return run;
}
try {
  // Эмулятор рисует без видеокарты и на полном экране зависает
  adb('shell', 'wm', 'size', '540x1200');
  adb('shell', 'wm', 'density', '210');
  await wait(15000);
  adb('shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed');
  log('установка', text('install', 'ne-oglyadyvaysya.apk'));
  adb('logcat', '-c');
  let run = await launch();
  await wait(3000);
  shot('01-start');
  log('экран', await run('[innerWidth, innerHeight, devicePixelRatio, $("stage").clientWidth, $("stage").clientHeight, document.body.clientHeight, navigator.userAgent.match(/Chrome.[0-9]+/)[0], !!drawYard, Object.keys(art).length, Object.keys(gunArt).length].join("|")'));
  await run('$("open").click()');
  await wait(6000);
  shot('02-chest');
  log('после сундука', await run('[SV.coins, SV.chests.length, spinning].join("|")'));
  await run('rewardDone = null; $("loot").classList.remove("reward", "anim"); show("menu")');
  await wait(1500);
  shot('03-menu');
  await run('document.querySelector("#menu .cans-btn").click()');
  await wait(1500);
  shot('04-shop');
  await run('$("ad").click()');
  await wait(8000);
  shot('05-ad');
  log('ролик', await run('[$("clip-video").currentTime, $("clip-video").error?.message, $("clip-left").textContent].join("|")'));
  for (let i = 0; i < 25 && (await run('$("clip").hidden')) === false; i++) await wait(2000);
  log('после ролика банок', await run('[SV.cans, $("shop-note").textContent].join("|")'));
  adb('shell', 'input', 'keyevent', '4');
  await wait(1500);
  log('назад из магазина', await run('scr'));
  await run('start(0)');
  await wait(2500);
  shot('06-run');
  log('кадров за секунду', await run('new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t<2000?requestAnimationFrame(f):r(n/2)})()})', true));
  const lane = await run('game.lane');
  adb('shell', 'input', 'swipe', '400', '600', '80', '600', '300');
  await wait(1500);
  log('свайп: ряд был, стал', lane, await run('game.lane'), 'состояние', await run('[game.state, game.t.toFixed(1)].join("|")'));
  adb('shell', 'input', 'keyevent', '4');
  await wait(1500);
  shot('07-pause');
  log('назад в забеге: пауза', await run('paused'));
  await run('SV.coins = 777; save()');
  adb('shell', 'input', 'keyevent', '3');
  await wait(6000);
  adb('shell', 'am', 'force-stop', APP);
  await wait(1500);
  run = await launch();
  await wait(1500);
  shot('08-restart');
  log('прогресс после перезапуска', await run('[SV.coins, SV.cans].join("|")'));
} catch (e) {
  log('ОШИБКА', String(e?.stack || e));
}
const all = text('logcat', '-d');
writeFileSync('shots/log.txt', all.split('\n').filter((l) => / Game *:|FATAL|AndroidRuntime|lowmemory|lmkd/.test(l)).join('\n'));
process.exit(0);
