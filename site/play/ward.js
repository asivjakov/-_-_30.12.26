'use strict';
// Straitjacket patient in the original atlas: x, y, width, height, face X/Y and hip Y.
const patientFrame = [30, 5, 360, 617, 217, 80, 367];
function drawPatient(th, time, height) {
  const [x,y,w,h,face,,hip] = patientFrame;
  const stride = (time * (1.05 + th.v*.095) + th.seed) * tau;
  const step = Math.sin(stride), dead = cl(th.dieT/.5);
  ctx.globalAlpha *= 1-dead;
  disc(0,0,height*.22,height*.036,'#000a');
  ctx.rotate(dead*1.35 + th.hitT*1.3 + .03*step + (th.tx-th.x)*.13);
  const size = height / h;
  ctx.scale(size,size);
  const rise = 10*step*step;
  // Plant alternate feet. Pivot each lower leg independently from the coat.
  for (const dir of [-1,1]) {
    const swing = step*dir, start = dir < 0 ? x : x+w/2;
    ctx.save();
    ctx.translate(x+w/2-face,hip-y-h+rise);
    ctx.transform(1,0,.065*Math.cos(stride),1-(rise+Math.max(0,swing)*37)/(y+h-hip),0,0);
    ctx.drawImage(art.wardCast,start,hip,w/2,y+h-hip,dir<0?-w/2:0,0,w/2,y+h-hip);
    ctx.restore();
  }
  ctx.drawImage(art.wardCast,x,y,w,hip-y+3,x-face,-h+rise,w,hip-y+3);
}

function wardSprite(th, time, height, shot, width) {
  if (th.type === 'wardWalker') return drawPatient(th, time, height);
  const img = art[th.type];
  if (!img) return;
  const cw = img.width / 8, ch = img.height / 6;
  const speedRate = th.type === 'gurney' ? Math.min(3.0, 1.1 + th.v * .14) : Math.min(2.4, .82 + th.v * .11);
  const phase = (time * speedRate + th.seed) * 4;
  const frame = ((Math.floor(phase * 12) % 48) + 48) % 48;
  const dead = th.rolling ? 0 : cl(th.dieT / .5);
  const aim = shot?.owner === th && !shot.launched ? shot.age / shot.aim : 0;

  ctx.globalAlpha *= 1 - dead;
  const drawH = th.type === 'stretcher' ? height * .92 : th.type === 'gurney' ? height * .88 : height;
  const drawW = th.type === 'stretcher' ? Math.max(width || drawH * 1.25, drawH * (cw / ch)) : drawH * (cw / ch);

  disc(0, 0, drawW * (th.type === 'stretcher' ? .44 : .34), drawH * .042, '#000a');

  if (th.type === 'xray' && th.dieT < 0) {
    const glow = ctx.createRadialGradient(0, -drawH * .54, drawH * .05, 0, -drawH * .54, drawH * .58);
    glow.addColorStop(0, 'rgba(72,255,112,' + (.26 + .09 * Math.sin(time * 9 + th.seed * 6)) + ')');
    glow.addColorStop(1, 'rgba(20,255,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-drawW * .8, -drawH * 1.15, drawW * 1.6, drawH * 1.2);
  }

  const bank = th.bank || 0;
  ctx.rotate(dead * 1.32 + th.hitT * 1.25 + (th.rolling ? .14 * Math.sin(time * 18) : .025 * Math.sin(phase * Math.PI / 2)) + bank * .22 - aim * .14);
  if (th.rolling) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const sy = -drawH * (.18 + i * .22);
      const sx = (i % 2 ? 1 : -1) * drawW * .48;
      line(sx, sy, sx * 1.25, sy - drawH * .14, '#ff5c42cc', Math.max(1.5, drawH * .02));
    }
    ctx.restore();
  }

  const rise = th.rolling ? -drawH * .02 * Math.abs(Math.sin(time * 22)) : drawH * (.012 * Math.sin(phase * Math.PI) - aim * .03);
  ctx.translate(0, rise);

  const col = frame % 8, row = Math.floor(frame / 8);
  ctx.drawImage(img, col * cw + 1, row * ch + 1, cw - 2, ch - 2, -drawW / 2, -drawH, drawW, drawH * (1 + th.hitT * .4));

  if (th.type === 'defib' && th.dieT < 0) {
    ctx.save();
    const cy = -drawH * .56;
    for (let i = 0; i < 3; i++) {
      const a = time * 24 + i * 2.1;
      const sx = Math.cos(a) * drawW * .16, sy = cy + Math.sin(a * 1.7) * drawH * .04;
      line(sx - drawW * .08, sy, sx + drawW * .08, sy + Math.sin(a * 3) * drawH * .03, i % 2 ? '#c2fbff' : '#35d4ff', Math.max(1.2, drawH * .014));
    }
    ctx.restore();
  }
  if (th.rolling) {
    wardWarning(0, -drawH * 1.06, '⚠ КАТАЛКА!', '#ff7654');
  }
  if (th.revivedAt != null && time - th.revivedAt < .75 && th.dieT < 0) {
    const f = 1 - (time - th.revivedAt) / .75;
    ctx.save();
    ctx.globalAlpha = f;
    ctx.strokeStyle = '#6cf4ff';
    ctx.lineWidth = Math.max(1.5, drawH * .018);
    ctx.beginPath();
    ctx.ellipse(0, -drawH * .52, drawW * .45, drawH * .54, 0, 0, tau);
    ctx.stroke();
    ctx.restore();
  }
}

function wardScare(time, type, shake) {
  if (type === 'wardWalker') {
    const [x,y,w,h,fx,fy] = patientFrame;
    const k = Math.max(W/185,H/405)*(1.1+cl(time/.24)*1.12);
    ctx.drawImage(art.wardCast,x,y,w,h,W/2+shake-(fx-x)*k,H*.38-(fy-y)*k,w*k,h*k);
    return;
  }
  const img = art[type];
  if (!img) return;
  const cw = img.width / 8, ch = img.height / 6;
  const wide = type === 'stretcher' || type === 'gurney';
  const size = W * (wide ? 1.85 + cl(time / .24) * .95 : 1.5 + cl(time / .24) * .9);
  ctx.save();
  ctx.translate(W / 2 + shake, H * (wide ? .18 : .08));
  ctx.drawImage(img, 1, 1, cw - 2, ch * .68, -size / 2, 0, size, size * (ch * .68 / cw));
  ctx.restore();
}

function drawRag(w, h) {
  ctx.drawImage(art.wardProps, 199, 585, 870, 669, -w * .5, -h * .4, w, h * .8);
}

function wardProjectile(type, s) {
  if (type === 'addict') {
    ctx.scale(s, s);
    line(0, -.55, 0, -.24, '#edf4ff', .016);
    line(0, .12, 0, .42, '#a5bac1', .066);
    line(-.11, .42, .11, .42, '#e1e9ee', .04);
    line(-.16, .22, .16, .22, '#acb8b2', .04);
    ctx.shadowColor = '#adff24';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#bed2c8';
    ctx.fillRect(-.09, -.26, .18, .48);
    ctx.fillStyle = '#91ff13';
    ctx.fillRect(-.075, -.22, .15, .39);
    ctx.shadowBlur = 0;
    for (let i = 0; i < 6; i++) line(-.075, i * .06 - .18, -.02, i * .06 - .18, '#224831', .013);
  } else {
    drawRag(s * .7, s * .82);
    for (let i = 0; i < 8; i++) disc(Math.sin(i * 4) * s * .4, Math.cos(i * 3) * s * .42, s * .035, s * .06, '#dcc342cc');
  }
}

function wardWarning(x, y, text, color) {
  ctx.save();
  ctx.font = 'bold ' + Math.max(11, W * .034) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#090608de';
  const w = ctx.measureText(text).width + 20;
  ctx.fillRect(x - w / 2, y - 17, w, 25);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function wardFallenStretchers(g, depth, xAt, yAt, unit) {
  for (const s of g.fallenStretchers) {
    const z = s.wz - g.dist;
    if (z < 0.5 || z > 75) continue;
    const d = depth(z), x = xAt(s.x, d), y = yAt(d);
    const w = W * .46 * d, h = unit * d * .18;
    ctx.save();
    ctx.translate(x, y);
    disc(0, 0, w * .52, h * .55, '#0008');
    line(-w * .52, -h * .18, w * .52, -h * .18, '#6e7c7e', Math.max(1.5, h * .16));
    line(-w * .52, h * .18, w * .52, h * .18, '#556163', Math.max(1.5, h * .16));
    ctx.fillStyle = '#b9b4a4';
    ctx.beginPath();
    ctx.ellipse(0, 0, w * .38, h * .55, 0, 0, tau);
    ctx.fill();
    disc(w * .08, -h * .05, w * .12, h * .24, '#6e1d1acc');
    ctx.restore();
  }
}

function wardReviveArcs(g, depth, xAt, yAt, unit) {
  for (const arc of g.reviveArcs) {
    const age = g.t - arc.at;
    if (age < 0 || age >= .55) continue;
    const z1 = arc.fromZ - g.dist, z2 = arc.toZ - g.dist;
    if (z1 < .5 || z2 < .5) continue;
    const d1 = depth(z1), d2 = depth(z2);
    const x1 = xAt(arc.fromX, d1), y1 = yAt(d1) - unit * d1 * .56;
    const x2 = xAt(arc.toX, d2), y2 = yAt(d2) - unit * d2 * .48;
    const alpha = 1 - age / .55;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = '#3ce8ff';
    ctx.shadowBlur = 14;
    for (const [col, lw] of [['#28d2ff', 5], ['#e8feff', 2]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      for (let i = 1; i <= 6; i++) {
        const u = i / 7;
        const jx = Math.sin(g.t * 95 + i * 11.7) * W * .035 * alpha;
        const jy = Math.cos(g.t * 83 + i * 7.3) * H * .022 * alpha;
        ctx.lineTo(x1 + (x2 - x1) * u + jx, y1 + (y2 - y1) * u + jy);
      }
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    disc(x2, y2, unit * d2 * .28 * alpha, unit * d2 * .28 * alpha, '#7cf7ff88');
    ctx.restore();
  }
}

function drawSkeleton(h, stride, col, glow) {
  const lw = Math.max(1.4, h * .036);
  ctx.save();
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.shadowColor = glow;
  ctx.shadowBlur = Math.max(6, h * .11);
  ctx.lineCap = 'round';
  ctx.lineWidth = lw;
  const hy = -h * .86;
  ctx.beginPath();
  ctx.ellipse(0, hy, h * .095, h * .11, 0, 0, tau);
  ctx.fill();
  ctx.fillRect(-h * .055, hy + h * .06, h * .11, h * .065);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#01120a';
  disc(-h * .036, hy - h * .01, h * .024, h * .026, '#01120a');
  disc(h * .036, hy - h * .01, h * .024, h * .026, '#01120a');
  ctx.shadowBlur = Math.max(6, h * .11);
  ctx.fillStyle = col;
  line(0, hy + h * .12, 0, -h * .40, col, lw * 1.15);
  line(-h * .16, -h * .71, h * .16, -h * .71, col, lw);
  for (let i = 0; i < 4; i++) {
    const ry = -h * (.66 - i * .055);
    const rw = h * (.14 - i * .014);
    ctx.beginPath();
    ctx.moveTo(-rw, ry);
    ctx.quadraticCurveTo(0, ry - h * .025, rw, ry);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(0, -h * .40, h * .11, h * .045, 0, 0, tau);
  ctx.stroke();
  const s = Math.sin(stride);
  line(-h * .16, -h * .71, -h * .22, -h * (.52 + .04 * s), col, lw * .85);
  line(-h * .22, -h * (.52 + .04 * s), -h * .19, -h * (.36 + .05 * s), col, lw * .75);
  line(h * .16, -h * .71, h * .22, -h * (.52 - .04 * s), col, lw * .85);
  line(h * .22, -h * (.52 - .04 * s), h * .19, -h * (.36 - .05 * s), col, lw * .75);
  line(-h * .08, -h * .38, -h * .10, -h * (.20 - .04 * s), col, lw * .95);
  line(-h * .10, -h * (.20 - .04 * s), -h * .09, -h * (.02 - .04 * s), col, lw * .85);
  line(h * .08, -h * .38, h * .10, -h * (.20 + .04 * s), col, lw * .95);
  line(h * .10, -h * (.20 + .04 * s), h * .09, -h * (.02 + .04 * s), col, lw * .85);
  ctx.restore();
}

function wardXrayOverlay(g, depth, xAt, yAt, unit) {
  const left = g.xrayUntil - g.t;
  if (left <= 0) return;
  const flashAge = g.t - g.xrayFlashAt;
  const fade = cl(left * 3.5);
  ctx.save();
  ctx.fillStyle = 'rgba(1,9,5,' + (.94 * fade) + ')';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(42,255,112,' + (.045 * fade) + ')';
  for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);

  const list = g.things
    .filter(th => !th.coin && (th.dieT < 0 || th.rolling))
    .sort((a, b) => b.wz - a.wz);
  for (const th of list) {
    const z = th.wz - g.dist;
    if (z < .5 || z > 78) continue;
    const d = depth(z), x = xAt(th.x, d), y = yAt(d);
    const h = unit * d * (th.fat ? 1.38 : 1.19);
    const stride = (g.t * (1.2 + th.v * .14) + th.seed) * tau;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = fade;
    if (th.type === 'stretcher') {
      ctx.save(); ctx.translate(-h * .44, 0); drawSkeleton(h * .85, stride, '#9cffb4', '#26ff68'); ctx.restore();
      ctx.save(); ctx.translate(h * .44, 0); drawSkeleton(h * .85, stride + .6, '#9cffb4', '#26ff68'); ctx.restore();
      ctx.strokeStyle = '#4bff88';
      ctx.lineWidth = Math.max(1.5, h * .025);
      ctx.strokeRect(-h * .30, -h * .46, h * .60, h * .10);
      disc(0, -h * .44, h * .12, h * .06, '#b8ffd0');
    } else if (th.type === 'gurney') {
      ctx.strokeStyle = '#38ff7a';
      ctx.lineWidth = Math.max(1.5, h * .024);
      ctx.strokeRect(-h * .34, -h * .46, h * .68, h * .34);
      disc(-h * .36, -h * .22, h * .07, h * .18, '#38ff7a66');
      disc(h * .36, -h * .22, h * .07, h * .18, '#38ff7a66');
      ctx.translate(0, -h * .24);
      drawSkeleton(h * .64, stride, '#c8ffd8', '#2eff70');
    } else {
      drawSkeleton(h, stride, '#b6ffc9', '#25ff66');
    }
    ctx.restore();
  }

  if (flashAge >= 0 && flashAge < .22) {
    ctx.fillStyle = 'rgba(150,255,175,' + (.82 * (1 - flashAge / .22)) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
  wardWarning(W / 2, H * .25, '☢  РЕНТГЕН · ' + Math.ceil(left) + ' С', '#7dff9e');
}

const tripBuffer = document.createElement('canvas');
function wardSyringeEffect(g) {
  const left = g.tripUntil - g.t;
  if (left <= 0) return;
  const age = 5 - left;
  const f = cl(left * 1.4) * cl(age * 6);
  ctx.save();
  if (typeof reducedMotion === 'undefined' || !reducedMotion.matches) {
    // Snapshot once at half-res for psychedelic green/violet hallucination split
    const w = Math.max(1, Math.ceil(W * .6)), h = Math.max(1, Math.ceil(H * .6));
    if (tripBuffer.width !== w || tripBuffer.height !== h) {
      tripBuffer.width = w; tripBuffer.height = h;
    }
    const c = tripBuffer.getContext('2d');
    c.clearRect(0, 0, w, h);
    if (drawYard) c.drawImage(yard, 0, 0, w, h);
    c.drawImage(cv, 0, 0, w, h);
    ctx.globalCompositeOperation = 'screen';
    for (const sign of [-1, 1]) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = sign < 0 ? '#a818ff72' : '#32ff4578';
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = .38 * f;
      ctx.save();
      ctx.translate(W * .5, H * .5);
      ctx.rotate(sign * .058 * Math.sin(g.t * 4.4) * f);
      const zoom = 1 + f * (.15 + .07 * Math.cos(g.t * 5.2 + sign));
      ctx.scale(zoom, zoom);
      ctx.drawImage(tripBuffer, -W * .5 + sign * W * .048 * f, -H * .5 + Math.sin(g.t * 6 + sign) * H * .014 * f, W, H);
      ctx.restore();
    }
  }
  // Pulsing toxic green-violet border vignette + floating hallucination spots
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = f;
  const pulse = .5 + .5 * Math.sin(g.t * 8);
  const aura = ctx.createRadialGradient(W / 2, H * .52, W * .18, W / 2, H * .52, H * .58);
  aura.addColorStop(0, 'rgba(0,0,0,0)');
  aura.addColorStop(.62, 'rgba(92,255,44,' + (.28 + .14 * pulse) + ')');
  aura.addColorStop(1, 'rgba(155,28,255,' + (.62 + .18 * pulse) + ')');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 14; i++) {
    const a = g.t * (.8 + (i % 4) * .25) + i * 1.9;
    const rad = W * (.24 + (i % 5) * .085);
    const sx = W * .5 + Math.cos(a) * rad;
    const sy = H * .48 + Math.sin(a * 1.3) * H * .34;
    const r = W * (.014 + (i % 3) * .009);
    disc(sx, sy, r, r, i % 2 ? 'rgba(155,255,60,' + (.35 * f) + ')' : 'rgba(195,88,255,' + (.3 * f) + ')');
  }
  // Initial injection sting flash (0..0.2s)
  if (age >= 0 && age < .2) {
    ctx.fillStyle = 'rgba(158,255,54,' + (.55 * (1 - age / .2)) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
  wardWarning(W / 2, H * .195, '💉  ИНТОКСИКАЦИЯ · ' + Math.ceil(left) + ' С', '#b9ff52');
}

function wardEffects(g, depth, xAt, yAt, unit) {
  if (g.t < g.tripUntil) wardSyringeEffect(g);
  if (g.t < g.xrayUntil && depth) wardXrayOverlay(g, depth, xAt, yAt, unit);
}
