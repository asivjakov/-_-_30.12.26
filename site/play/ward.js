'use strict';
// All 8 Hospital (Медсанчасть) zombies use smooth 48-frame (8 × 6) sprite sheets.
function wardSprite(th, time, height, shot, width) {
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
    // Rolling unmanned/dead gurney warning aura & speed streaks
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
    // Subtle crackling spark accents on paddles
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

function wardDoor(g, depth, xAt, yAt, unit) {
  const hand = g.hand;
  if (!hand || g.t < g.until.slow) return;
  const gap = hand.door - g.dist - 6, eta = gap / g.lv.speed;
  if (eta > 1.45 || gap < -2.6) return;
  const d = depth(PZ + gap), side = hand.side;
  const reach = cl((1.25 - eta) / .8);
  const wall = xAt(side * 1.8 * .50 / .31, d), y = yAt(d) - unit * d * .58;
  if (!hand.passed) {
    ctx.fillStyle = '#e6432338';
    ctx.fillRect(xAt(side * 1.8, 1) - W * .135, H * .58, W * .27, H * .26);
    wardWarning(W * .5, H * .23, side < 0 ? '← РУКА СЛЕВА' : 'РУКА СПРАВА →', '#ff946e');
  }
  ctx.save();
  ctx.translate(wall, y);
  ctx.scale(-side * unit * d, unit * d);
  const reachWidth = .84 * reach;
  ctx.rotate(.09 * Math.sin(g.t * 11));
  if (reachWidth > 0) ctx.drawImage(art.wardProps, 1229 * (1 - reach), 0, 1229 * reach, 580, 0, -.21, reachWidth, .40);
  ctx.restore();
}

function wardGates(g, depth, xAt, yAt, unit) {
  for (const gate of g.gates) {
    const z = gate.wz - g.dist;
    if (z < 0.4 || z > 78) continue;
    const d = depth(z), x = xAt(gate.x, d), y = yAt(d);
    const slam = cl((g.t - gate.at) / .2);
    const w = W * .29 * d, h = unit * d * 1.42;
    ctx.save();
    // Red lane warning zone on floor
    if (z > PZ) {
      ctx.fillStyle = 'rgba(235,44,32,' + (.26 + .12 * Math.sin(g.t * 18)) + ')';
      ctx.fillRect(xAt(gate.x, 1) - W * .135, H * .57, W * .27, H * .28);
    }
    ctx.translate(x, y - h * (1 - slam) * 1.15);
    disc(0, 0, w * .54, h * .045, '#000b');
    // Heavy Soviet hospital metal grille frame
    ctx.strokeStyle = '#3a4648';
    ctx.lineWidth = Math.max(2, w * .065);
    ctx.strokeRect(-w / 2, -h, w, h);
    ctx.strokeStyle = '#738589';
    ctx.lineWidth = Math.max(1.5, w * .028);
    ctx.strokeRect(-w / 2 + 1, -h + 1, w - 2, h - 2);
    // Vertical steel bars
    for (let i = 1; i <= 5; i++) {
      const bx = -w / 2 + (w * i) / 6;
      line(bx, -h, bx, 0, '#273133', Math.max(1.5, w * .042));
      line(bx - w * .008, -h, bx - w * .008, 0, '#8ba0a4', Math.max(1, w * .014));
    }
    // Crossbars + red hazard stripe
    for (const fy of [-h * .72, -h * .36]) {
      line(-w / 2, fy, w / 2, fy, '#2f3a3c', Math.max(2, w * .05));
    }
    ctx.fillStyle = '#c83424cc';
    ctx.fillRect(-w * .44, -h * .58, w * .88, h * .11);
    ctx.fillStyle = '#f5d259';
    ctx.fillRect(-w * .08, -h * .40, w * .16, h * .10); // brass padlock
    ctx.restore();
  }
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
    // Metal handles
    line(-w * .52, -h * .18, w * .52, -h * .18, '#6e7c7e', Math.max(1.5, h * .16));
    line(-w * .52, h * .18, w * .52, h * .18, '#556163', Math.max(1.5, h * .16));
    // Rumpled stained white sheet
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
  // Skull
  const hy = -h * .86;
  ctx.beginPath();
  ctx.ellipse(0, hy, h * .095, h * .11, 0, 0, tau);
  ctx.fill();
  ctx.fillRect(-h * .055, hy + h * .06, h * .11, h * .065);
  // Dark hollow eye sockets
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#01120a';
  disc(-h * .036, hy - h * .01, h * .024, h * .026, '#01120a');
  disc(h * .036, hy - h * .01, h * .024, h * .026, '#01120a');
  ctx.shadowBlur = Math.max(6, h * .11);
  ctx.fillStyle = col;
  // Spine
  line(0, hy + h * .12, 0, -h * .40, col, lw * 1.15);
  // Collarbone & 4 rib pairs
  line(-h * .16, -h * .71, h * .16, -h * .71, col, lw);
  for (let i = 0; i < 4; i++) {
    const ry = -h * (.66 - i * .055);
    const rw = h * (.14 - i * .014);
    ctx.beginPath();
    ctx.moveTo(-rw, ry);
    ctx.quadraticCurveTo(0, ry - h * .025, rw, ry);
    ctx.stroke();
  }
  // Pelvis
  ctx.beginPath();
  ctx.ellipse(0, -h * .40, h * .11, h * .045, 0, 0, tau);
  ctx.stroke();
  // Arms & legs animated with stride
  const s = Math.sin(stride);
  line(-h * .16, -h * .71, -h * .22, -h * (.52 + .04 * s), col, lw * .85);
  line(-h * .22, -h * (.52 + .04 * s), -h * .19, -h * (.36 + .05 * s), col, lw * .75);
  line(h * .16, -h * .71, h * .22, -h * (.52 - .04 * s), col, lw * .85);
  line(h * .22, -h * (.52 - .04 * s), h * .19, -h * (.36 - .05 * s), col, lw * .75);
  // Left & right legs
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
  // Pitch-dark radioactive X-ray blackout: hides walls/clutter, leaves only zombie skeletons!
  ctx.fillStyle = 'rgba(1,9,5,' + (.94 * fade) + ')';
  ctx.fillRect(0, 0, W, H);
  // Subtle phosphor scanlines
  ctx.fillStyle = 'rgba(42,255,112,' + (.045 * fade) + ')';
  for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);

  // Project and render ONLY glowing skeletons of all active zombies (and rolling gurneys!)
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
      // Stretcher & prone skeleton between them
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

  // Also show Вахтёрша's slammed steel gate as bright X-ray metal silhouette so it's readable!
  for (const gate of g.gates) {
    const z = gate.wz - g.dist;
    if (z < .5 || z > 78) continue;
    const d = depth(z), x = xAt(gate.x, d), y = yAt(d);
    const w = W * .29 * d, h = unit * d * 1.42;
    ctx.save();
    ctx.strokeStyle = 'rgba(130,255,165,' + (.9 * fade) + ')';
    ctx.lineWidth = Math.max(2, w * .04);
    ctx.strokeRect(x - w / 2, y - h, w, h);
    for (let i = 1; i <= 5; i++) {
      const bx = x - w / 2 + (w * i) / 6;
      line(bx, y - h, bx, y, 'rgba(110,255,155,' + (.85 * fade) + ')', Math.max(1.5, w * .03));
    }
    ctx.restore();
  }

  // Initial radioactive flash burst (0..0.22s)
  if (flashAge >= 0 && flashAge < .22) {
    ctx.fillStyle = 'rgba(150,255,175,' + (.82 * (1 - flashAge / .22)) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
  wardWarning(W / 2, H * .18, '☢  РЕНТГЕН · ' + Math.ceil(left) + ' С', '#7dff9e');
}

function wardEffects(g, depth, xAt, yAt, unit) {
  if (g.t < g.xrayUntil && depth) wardXrayOverlay(g, depth, xAt, yAt, unit);
  if (g.t < g.wardenShoutUntil) wardWarning(W / 2, H * .25, '⚠  КУДА БЕЗ БАХИЛ?! · СМЕНИ РЯД', '#ffcf48');
  if (g.t < g.laneLockUntil) wardWarning(W / 2, H * .31, 'СХВАТИЛИ!', '#ff785a');
}
