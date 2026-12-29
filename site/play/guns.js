function rrP(l, t, r, b, rad = 0.012) {
  const p = new Path2D();
  p.moveTo(l + rad, t);
  p.arcTo(r, t, r, b, rad);
  p.arcTo(r, b, l, b, rad);
  p.arcTo(l, b, l, t, rad);
  p.arcTo(l, t, r, t, rad);
  p.closePath();
  return p;
}
function polyP(a) {
  const p = new Path2D();
  p.moveTo(a[0], a[1]);
  for (let i = 2; i < a.length; i += 2) p.lineTo(a[i], a[i + 1]);
  p.closePath();
  return p;
}
function drawGun(c, x0, y0, wd, ht, w, s) {
  const sc = Math.min(wd, ht * 2);
  c.save();
  c.translate(x0 + wd / 2 - sc / 2, y0 + ht / 2 - sc * 0.27);
  c.scale(sc, sc);
  const B = [],
    M = [],
    Wd = [],
    D = [];
  if (w.kind === 'pistol') {
    B.push(polyP([0.24, 0.23, 0.62, 0.23, 0.62, 0.29, 0.44, 0.3, 0.38, 0.48, 0.22, 0.48, 0.28, 0.28]));
    M.push(rrP(0.2, 0.11, 0.86, 0.23));
    D.push(rrP(0.84, 0.14, 0.9, 0.2), rrP(0.6, 0.13, 0.74, 0.16));
  }
  if (w.kind === 'shotgun') {
    M.push(rrP(0.32, 0.12, 1, 0.185, 0.02), rrP(0.32, 0.185, 1, 0.25, 0.02));
    B.push(rrP(0.2, 0.11, 0.35, 0.27));
    Wd.push(
      polyP([0.2, 0.13, 0.26, 0.27, 0.16, 0.45, 0.03, 0.42, 0.12, 0.2]),
      rrP(0.42, 0.25, 0.72, 0.3),
    );
    D.push(rrP(0.985, 0.13, 1, 0.24, 0.004));
  }
  if (w.kind === 'smg') {
    B.push(rrP(0.2, 0.12, 0.78, 0.25), polyP([0.28, 0.25, 0.37, 0.25, 0.34, 0.43, 0.24, 0.43]));
    M.push(
      rrP(0.78, 0.16, 0.96, 0.2),
      rrP(0.46, 0.25, 0.54, 0.47),
      polyP([0.2, 0.13, 0.02, 0.15, 0.02, 0.3, 0.2, 0.24, 0.2, 0.21, 0.05, 0.26, 0.05, 0.18, 0.2, 0.17]),
    );
  }
  if (w.kind === 'rifle') {
    B.push(rrP(0.25, 0.12, 0.72, 0.24), polyP([0.45, 0.24, 0.54, 0.24, 0.6, 0.43, 0.51, 0.46]));
    Wd.push(
      rrP(0.58, 0.115, 0.8, 0.225),
      polyP([0.26, 0.14, 0.26, 0.24, 0.03, 0.33, 0, 0.21]),
      polyP([0.36, 0.24, 0.43, 0.24, 0.39, 0.41, 0.31, 0.4]),
    );
    M.push(rrP(0.8, 0.15, 1, 0.185), rrP(0.9, 0.09, 0.925, 0.15, 0.004));
  }
  if (w.kind === 'flare') {
    B.push(rrP(0.25, 0.09, 0.84, 0.27, 0.05));
    M.push(rrP(0.82, 0.07, 0.9, 0.29, 0.02));
    Wd.push(polyP([0.27, 0.25, 0.4, 0.25, 0.36, 0.48, 0.21, 0.48]));
    D.push(rrP(0.3, 0.16, 0.8, 0.2, 0.02));
  }
  const fill = (arr, col) => {
    c.fillStyle = col;
    for (const p of arr) c.fill(p);
  };
  fill(Wd, rgb(C(s.wood)));
  fill(B, rgb(C(s.body)));
  fill(M, rgb(C(s.metal)));
  fill(D, '#111114');
  if (s.pattern) {
    const clip = new Path2D();
    for (const p of [...B, ...Wd]) clip.addPath(p);
    c.save();
    c.clip(clip);
    pattern(c, s.pattern);
    c.restore();
  }
  // Highlights and wear follow the silhouette, including the selected finish.
  if (sc > 42) {
    const silhouette = new Path2D();
    for (const path of [...Wd, ...B, ...M]) silhouette.addPath(path);
    c.save();
    c.clip(silhouette);
    const metal = c.createLinearGradient(0, 0.1, 0, 0.49);
    for (const [at, color] of [
      [0, '#defaff99'],
      [0.11, '#ffffff08'],
      [0.18, '#03091388'],
      [0.27, '#badcef44'],
      [0.36, '#0008149c'],
      [0.47, '#d7f0ff33'],
      [1, '#01050ca8'],
    ])
      metal.addColorStop(at, color);
    c.fillStyle = metal;
    c.fillRect(0, 0, 1, 0.5);
    function groove(x, y, w, h) {
      c.fillStyle = '#ceeaff77';
      c.fillRect(x, y + 0.005, w, h);
      c.fillStyle = '#060b10d9';
      c.fillRect(x, y, w, h);
    }
    function screw(x, y) {
      c.fillStyle = '#aabec3';
      c.beginPath();
      c.arc(x, y, 0.009, 0, 7);
      c.fill();
      groove(x - 0.007, y - 0.003, 0.014, 0.004);
    }
    for (let i = 0; i < 190; i++) {
      c.fillStyle = i % 2 ? '#01131e44' : '#f8f2d444';
      c.fillRect(hsh(i * 8), hsh(i + 41) * 0.5, hsh(i + 18) * 0.019, 0.002);
    }
    if (w.kind === 'pistol') {
      for (let i = 0; i < 7; i++) groove(0.231 + i * 0.015, 0.124, 0.007, 0.084);
      groove(0.37, 0.191, 0.47, 0.008);
      groove(0.275, 0.31, 0.093, 0.132);
      for (let i = 0; i < 9; i++) groove(0.254, 0.32 + i * 0.014, 0.131, 0.009);
      screw(0.319, 0.29);
      screw(0.302, 0.432);
    } else if (w.kind === 'rifle' || w.kind === 'smg') {
      for (let i = 0; i < 6; i++) groove(0.591 + i * 0.03, 0.145, 0.018, 0.036);
      groove(0.285, 0.166, 0.223, 0.026);
      screw(0.29, 0.215);
      screw(0.397, 0.21);
      for (let i = 0; i < 9; i++) groove(0.22, 0.287 + i * 0.014, 0.35, 0.006);
    } else if (w.kind === 'shotgun') {
      for (let i = 0; i < 10; i++) groove(0.438 + i * 0.029, 0.247, 0.013, 0.055);
      groove(0.32, 0.177, 0.67, 0.011);
      screw(0.263, 0.18);
    } else {
      for (let i = 0; i < 6; i++) groove(0.55 + i * 0.041, 0.091, 0.012, 0.17);
      screw(0.323, 0.201);
      screw(0.29, 0.4);
    }
    c.restore();
  }
  c.lineWidth = 0.008;
  c.strokeStyle = '#0c0a0c';
  c.lineJoin = 'round';
  for (const p of [...Wd, ...B, ...M]) c.stroke(p);
  if (w.kind === 'pistol' || w.kind === 'rifle' || w.kind === 'smg') {
    c.beginPath();
    c.arc(0.43, 0.3, 0.05, 0, Math.PI);
    c.stroke();
  }
  c.restore();
}
function pattern(c, n) {
  let sd = 7;
  const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  if (n === 1)
    for (let i = 0; i < 40; i++) {
      c.fillStyle = i % 2 ? 'rgba(74,36,20,.67)' : 'rgba(176,98,42,.67)';
      c.beginPath();
      c.arc(r(), r() * 0.5, 0.01 + r() * 0.025, 0, 7);
      c.fill();
    }
  if (n === 2)
    for (let i = 0; i < 26; i++) {
      c.fillStyle = ['#2e3a22', '#7a7048', '#1e2418'][i % 3];
      c.beginPath();
      c.ellipse(r(), r() * 0.5, 0.03 + r() * 0.04, 0.015 + r() * 0.02, 0, 0, 7);
      c.fill();
    }
  if (n === 3)
    for (let i = 0; i < 9; i++) {
      const x = 0.05 + i * 0.11,
        y = 0.12 + (i % 3) * 0.12;
      c.strokeStyle = '#e0b040';
      c.lineWidth = 0.008;
      c.beginPath();
      c.arc(x, y, 0.05, 0.5, 4.7);
      c.stroke();
      c.fillStyle = '#c8241c';
      for (let q = 0; q < 5; q++) {
        c.beginPath();
        c.arc(x + Math.cos(q * 1.256) * 0.022, y + Math.sin(q * 1.256) * 0.022, 0.012, 0, 7);
        c.fill();
      }
      c.fillStyle = '#e0b040';
      c.beginPath();
      c.arc(x, y, 0.012, 0, 7);
      c.fill();
    }
  if (n === 4) {
    c.strokeStyle = 'rgba(255,255,255,.8)';
    c.lineWidth = 0.005;
    for (let i = 0; i < 12; i++) {
      let x = r(),
        y = r() * 0.5;
      c.beginPath();
      c.moveTo(x, y);
      for (let q = 0; q < 4; q++) {
        x += (r() - 0.5) * 0.08;
        y += (r() - 0.5) * 0.08;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  }
  if (n === 5) {
    c.fillStyle = 'rgba(255,255,255,.24)';
    for (let i = 0; i < 6; i++) {
      const x = i * 0.2;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 0.06, 0);
      c.lineTo(x - 0.14, 0.5);
      c.lineTo(x - 0.2, 0.5);
      c.fill();
    }
  }
}
function gunCanvas(el, w, s) {
  const r = el.getBoundingClientRect(),
    d = Math.min(2, devicePixelRatio || 1);
  el.width = Math.max(1, r.width * d);
  el.height = Math.max(1, r.height * d);
  const c = el.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  c.clearRect(0, 0, r.width, r.height);
  drawGun(c, 6, 4, r.width - 12, r.height - 8, w, s);
}
