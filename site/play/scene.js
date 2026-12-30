'use strict';
const cv = $('c'),
  ctx = cv.getContext('2d'),
  yard = $('yard'),
  art = {};
let W, H, DPR, drawYard;
function resize() {
  DPR = Math.min(2, devicePixelRatio || 1);
  W = cv.clientWidth;
  H = cv.clientHeight;
  cv.width = yard.width = W * DPR;
  cv.height = yard.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
resize();
addEventListener('resize', resize);
const winterSkies = ['frostworks', 'town', 'plant', 'radar', 'relay'];
async function loadArt() {
  paintBottle();
  await Promise.all([
    loadGuns(),
    ...[...Object.keys(routes).filter(id => id !== 'snow'), ...winterSkies, 'ice', 'fence', 'soil', 'roadside', 'pack', 'signal', 'courierFace', 'drunkFace', 'zombie', 'babka', 'sprinter', ...Object.values(gaits).map((gait) => gait.sheet)].map(async (name) => {
      const img = new Image();
      img.src = 'art/' + name + '.webp?v=' + (name === 'frostworks' ? 83 : name === 'sand' ? 81 : winterSkies.includes(name) || name === 'fence' ? 80 : name === 'zombie' ? 75 : 64);
      await img.decode();
      // Распакованная картинка: без паузы при первом появлении на экране
      art[name] = window.createImageBitmap ? await createImageBitmap(img).catch(() => img) : img;
    }),
  ]);
  try {
    drawYard = initYard();
  } catch (e) {
    console.error(e);
    yard.hidden = true;
  }
}
function initYard() {
  const gl = yard.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  function attach(type, src) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  attach(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){gl_Position=vec4(p,0.,1.);}');
  attach(
    gl.FRAGMENT_SHADER,
    `
precision highp float;
uniform vec2 size;
uniform float travel, horizon;
uniform float lane;
uniform float bob;
uniform sampler2D alley, fence, ice, soil;

// Project the snow and both walls onto a repeating stretch of alley.
// Distance along the road is reciprocal to projected height below the horizon.
float tile(float d, float nearZ, float span) {
    return 1.0 / (nearZ + span * abs(mod((d+travel-nearZ)/span,2.0)-1.0));
}
void main() {
    vec2 uv=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size;
    vec2 center=vec2(0.5,0.44);
    vec2 p=(uv-center)*vec2(.91,.97)+vec2(.025*lane,-bob);
    if (horizon < -1.5) {
        vec3 sky=texture2D(alley,vec2(uv.x,min(1.,uv.y/.53))).rgb;
        float d=max(.001,(uv.y-.44-bob)/.37);
        float x=((uv.x-.5+.025*lane)/d+.05*lane)*1.8/.31;
        vec2 groundUV=vec2(x/7.2+.5,(6./d+travel)/7.2);
        vec3 dirt=texture2D(soil,groundUV).rgb;
        float verge=smoothstep(2.55,3.4,abs(x));
        dirt*=mix(vec3(.81,.69,.66),vec3(.39,.34,.39),smoothstep(.1,1.6,d));
        dirt*=1.-.45*verge;
        gl_FragColor=vec4(mix(sky,dirt,smoothstep(.02,.20,d)),1.);
        return;
    }
    if (horizon < 0.) {
        // A fixed photographic skyline behind three moving planes.
        // No camera offsets or travel are applied to the distant landmarks.
        vec3 sky=texture2D(alley,vec2(uv.x,min(.94,uv.y*2.08))).rgb;
        float side=sign(p.x);
        float eye=.18*lane;
        float wall=abs(p.x)/(2.55-side*eye);
        float depth=max(.001,max(wall,p.y));
        float z=1./depth;
        float along=z+travel;
        float panel=fract(along/4.2 + side*.16);
        float height=(p.y*z+.80)/1.80;
        vec3 concrete=texture2D(fence,vec2(panel,height)).rgb;
        float lamp=pow(max(0.,cos(along*.37+side*1.6)),7.);
        concrete*=vec3(.39,.47,.55)+lamp*vec3(.58,.04,.015);
        float across=(p.x*z+eye)/5.1+.5;
        float snowUV=abs(mod(along/5.1,2.)-1.);
        vec3 ground=texture2D(ice,vec2(across,snowUV)).rgb;
        float shoulder=smoothstep(.33,.51,abs(across-.5));
        ground*=vec3(.46,.51,.56)*(1.-.44*shoulder);
        ground+=lamp*shoulder*vec3(.13,.01,.0);
        float seam=smoothstep(.95,1.04,p.y/max(.001,wall));
        vec3 corridor=mix(concrete,ground,seam);
        float mist=1.-smoothstep(.007,.088,depth);
        corridor=mix(corridor,vec3(.32,.405,.46),mist*.88);
        float mask=smoothstep(-.004,.003,height)*smoothstep(.001,.012,depth);
        gl_FragColor=vec4(mix(sky,corridor,mask),1.);
        return;
    }
    if (horizon > 0.) {
        vec2 origin=vec2(.5,horizon);
        // A roadside point moves away from the vanishing point as its
        // distance decreases. Use the same travel clock as the ground.
        float side=sign(p.x);
        float eye=.14*lane;
        float width=2.3-side*eye;
        float wall=max(.001,abs(p.x)/width);
        float floorZ=max(.001,p.y);
        // Overlap two consecutive sections instead of mirroring buildings
        // and pylons. Their screen velocity stays continuous across the seam.
        float phase=mod(1./wall+travel-4.7,8.);
        float a=1./(4.7+phase);
        float b=tile(1./floorZ,2.1,2.7);
        vec2 wallUV=origin+vec2(side*2.3,p.y/wall)*a;
        vec2 roadUV=origin+vec2((p.x/floorZ+eye)*.42,1.)*b;
        vec3 roadside=texture2D(alley,wallUV).rgb;
        float across=smoothstep(0.,2.15,phase);
        vec2 nextUV=origin+vec2(side*2.3,p.y/wall)/(12.7+phase);
        roadside=mix(texture2D(alley,nextUV).rgb,roadside,across);
        vec3 road=texture2D(alley,roadUV).rgb;
        vec2 farUV=origin+p*.92;
        farUV.x-=p.x*.18*smoothstep(.15,.38,-p.y);
        vec3 distant=texture2D(alley,farUV).rgb;
        float ground=smoothstep(-.012,.025,p.y-wall);
        float fade=smoothstep(.017,.065,max(wall,floorZ));
        float sky=smoothstep(-2.65,-1.65,p.y/wall);
        gl_FragColor=vec4(mix(distant,mix(roadside,road,ground),fade*sky),1.);
        return;
    }
    vec3 sky=texture2D(alley,center+p).rgb;
    float eye=.18*lane;
    float side=sign(p.x);
    float wall=abs(p.x)/(2.55-side*eye);
    float floorZ=max(p.y,0.001);
    float depth=max(floorZ,wall);
    float z=1.0/depth;
    float a=tile(z,5.25,5.5);
    float b=tile(z,2.05,2.4);
    vec2 wallUV=center+vec2(side*2.55,p.y*z)*a;
    vec2 floorUV=center+vec2((p.x*z+eye)*.40,1.0)*b;
    vec3 concrete=texture2D(alley,wallUV).rgb;
    vec3 snow=texture2D(alley,floorUV).rgb;
    float light=pow(max(0.0,cos((z+travel-5.25)*.571)),5.0);
    snow=mix(snow,vec3(dot(snow,vec3(.3,.6,.1)))*vec3(.82,.94,1.05),.78);
    snow+=vec3(.44,.008,.0)*light*smoothstep(-.1,1.8,-p.x*z);
    vec3 road=mix(concrete,snow,smoothstep(-.008,.012,p.y-wall));
    float mask=smoothstep(.017,.07,depth)*smoothstep(-1.32,-.86,p.y*z);
    gl_FragColor=vec4(mix(sky,road,mask),1.);
}
`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const target = gl.TEXTURE_2D;
  function bindImage(unit, image) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target, gl.createTexture());
    for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(target, edge, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (image === art.ice || image === art.soil) {
      gl.generateMipmap(target);
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
  }
  bindImage(3, art.soil);
  for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(target, edge, gl.MIRRORED_REPEAT);
  gl.uniform1i(gl.getUniformLocation(program, 'soil'), 3);
  bindImage(2, art.ice);
  gl.uniform1i(gl.getUniformLocation(program, 'ice'), 2);
  bindImage(1, art.fence);
  gl.uniform1i(gl.getUniformLocation(program, 'fence'), 1);
  bindImage(0, art.alley);
  const [size, travel, lane, bob] = ['size', 'travel', 'lane', 'bob'].map((n) =>
    gl.getUniformLocation(program, n),
  );
  const horizon = gl.getUniformLocation(program, 'horizon');
  let current = 'alley';
  return (z, x, y, location, level = 0) => {
    const backdrop = location === 'snow' ? winterSkies[level] : location;
    if (current !== backdrop) {
      gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art[backdrop]);
      gl.uniform1f(horizon, location === 'alley' ? 0 : location === 'snow' ? -1 : location === 'sand' ? -2 : 0.415);
      current = backdrop;
    }
    gl.viewport(0, 0, yard.width, yard.height);
    gl.uniform2f(size, yard.width, yard.height);
    gl.uniform1f(travel, z);
    gl.uniform1f(lane, x);
    gl.uniform1f(bob, y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
yard.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  drawYard = null;
});
yard.addEventListener('webglcontextrestored', () => (drawYard = initYard()));
function disc(x, y, w, h, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}
function line(x, y, u, v, c, width) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(u, v);
  ctx.lineWidth = width;
  ctx.strokeStyle = c;
  ctx.stroke();
}
// The officer uses a compact 4 × 2 sheet. Other characters use 8 × 8.
const frames64 = Array.from({ length: 64 }, (_, i) => i);
const gaits = {
  drunk: { sheet: 'drunk', columns: 4, order: [0,1,2,3,4,5,6,7] },
  cop: { sheet: 'cop', columns: 4, order: [0,1,2,3,4,5,6,7] },
  fat: { sheet: 'heavy', columns: 8, order: frames64 },
  hero: { sheet: 'hero', columns: 8, order: frames64 },
  walker: { sheet: 'walker', columns: 8, order: frames64 },
  runner: { sheet: 'dash', columns: 8, order: frames64 },
  babka: { sheet: 'granny', columns: 8, order: frames64 },
};
const tau = Math.PI * 2;
function pose(gait, cycle) {
  return gait.order[Math.floor((cycle - Math.floor(cycle)) * gait.order.length)];
}
function drawPose(gait, index, h, width = (h * 2) / 3) {
  const img = art[gait.sheet];
  const columns = gait.columns ?? 8,
    w = img.width / columns,
    row = (img.height * columns) / gait.order.length;
  // Slight inset keeps adjacent cells out of the bilinear filter at small sizes.
  ctx.drawImage(
    img,
    (index % columns) * w + 1,
    Math.floor(index / columns) * row + 1,
    w - 2,
    row - 2,
    -width * (gait === gaits.fat || gait === gaits.cop ? 0.5 : 0.548),
    -h,
    width,
    h,
  );
}
function enemyCycle(th, time) {
  // Cadence follows the actual speed roll but stays readable at its extremes.
  let hz;
  switch (th.type) {
    case 'fat':
      hz = cl(0.42 + th.v * 0.4, 0.5, 0.75);
      break;
    case 'courier':
    case 'runner':
      hz = cl(1.05 + th.v * 0.12, 1.48, 2.25);
      break;
    case 'babka':
      hz = cl(0.68 + th.v * 0.16, 0.85, 1.55);
      break;
    default:
      hz = cl(0.48 + th.v * 0.32, 0.6, 1.18);
  }
  return th.seed + time * hz;
}
// Cache the glass and paper label once for both the hand and the projectile.
const vodka = document.createElement('canvas');
vodka.width = 100;
vodka.height = 300;
function paintBottle() {
  const c = vodka.getContext('2d');
  const glass = c.createLinearGradient(8, 0, 92, 0);
  ['#173d49','#ecffff','#5390a4','#225364','#cdfaff'].forEach((color,i) => glass.addColorStop(i / 4,color));
  c.fillStyle = glass;
  c.strokeStyle = '#ccfaff';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(32,12); c.lineTo(32,79); c.quadraticCurveTo(8,92,8,115);
  c.lineTo(8,286); c.lineTo(92,286); c.lineTo(92,115);
  c.quadraticCurveTo(92,92,68,79); c.lineTo(68,12); c.closePath();
  c.fill(); c.stroke();
  c.fillStyle = '#cf2926'; c.fillRect(28,4,44,25);
  c.fillStyle = '#fcf2d5'; c.fillRect(8,133,84,108);
  c.fillStyle = '#1f406d'; c.fillRect(8,206,84,30);
  c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText('ВОДКА',50,175);
  c.fillStyle = '#fff'; c.font = 'bold 19px sans-serif'; c.fillText('40°',50,228);
}
function drawEnemy(th, t, h, width, shot) {
  const gait = th.type === 'courier' ? gaits.runner : gaits[th.type],
    death = cl(th.dieT / 0.5);
  const cycle = enemyCycle(th, t - Math.max(0, th.dieT));
  const index = pose(gait, cycle);
  const sway = Math.sin(cycle * tau),
    turn = (th.tx - th.x) / 1.8;
  const limp = th.type === 'walker' ? 0.028 : th.type === 'babka' ? 0.04 : 0.014;
  ctx.globalAlpha *= 1 - death;
  disc(0, 0, width * (th.fat ? 0.45 : 0.33), h * 0.034, '#0009');
  ctx.translate(
    h * limp * sway * 0.45,
    h * (0.018 - 0.009 * Math.cos(2 * tau * cycle) + th.hitT * 0.12),
  );
  // Попадание: зомби дёргается и отшатывается
  const stagger = th.hitT > 0 ? (th.seed > 0.5 ? 1 : -1) * th.hitT * 1.7 : 0;
  ctx.rotate(limp * sway + turn * 0.18 + death * 1.2 + stagger);
  if (th.hitT > 0) ctx.scale(1 + th.hitT * 0.5, 1 - th.hitT * 0.5);
  if (th.seed > 0.5) ctx.scale(-1, 1);
  if (th.type === 'courier' && !th.thrown) {
    const lift = shot?.owner === th ? shot.age / shot.aim : 0;
    ctx.save();
    ctx.translate(h * (0.06 + lift * 0.21), -h * (0.79 + lift * 0.28));
    ctx.rotate(-0.15 + lift * 0.6);
    ctx.drawImage(art.pack, -h * 0.27, -h * 0.26, h * 0.54, h * 0.52);
    ctx.restore();
  }
  if (th.type === 'drunk' && !th.thrown) {
    const lift = shot?.owner === th ? shot.age / shot.aim : 0;
    ctx.save();
    ctx.translate(-width * 0.39, -h * 0.8);
    ctx.rotate(-0.45 + lift);
    ctx.drawImage(vodka, -h * 0.055, -h * 0.26, h * 0.11, h * 0.33);
    ctx.restore();
  }
  drawPose(gait, index, h, width);
  if (th.hitT > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= 0.75;
    drawPose(gait, index, h, width);
  }
}

// Reuse the equipped weapon artwork instead of constructing paths on every step.
const handGun = document.createElement('canvas');
handGun.width = 192;
handGun.height = 96;
let cachedGun, cachedFinish;
function drawHeldGun(weapon, unit, recoil) {
  const skin = sById(skinOf(weapon.id));
  if (cachedGun !== weapon || cachedFinish !== skin) {
    const c = handGun.getContext('2d');
    c.clearRect(0, 0, 192, 96);
    drawGun(c, 0, 0, 192, 96, weapon, skin);
    cachedGun = weapon;
    cachedFinish = skin;
  }
  const width = unit * (weapon.kind === 'pistol' ? 0.15 : 0.28);
  ctx.rotate(-0.8 - 0.13 * recoil);
  const [gripX, gripY] = gunGrip[weapon.id];
  ctx.drawImage(handGun, -width * gripX, (-width / 2) * gripY, width, width / 2);
}
// ===== Выстрелы: вспышка, пуля-трассер, гильза, дым, кровь и искры =====
const parts = [];
let seenShot = -1,
  fxLast = 0;
function shots(g, mx, my, unit, depth, xAt, yAt) {
  const now = performance.now() / 1000,
    dt = Math.min(0.05, now - fxLast || 0);
  fxLast = now;
  const big = g.weapon.kind === 'shotgun' || g.weapon.kind === 'flare',
    flare = g.weapon.kind === 'flare',
    hot = flare ? '#ff7a2a' : '#ffd36b';
  if (g.lastShot !== seenShot && g.t - g.lastShot < 0.06) {
    seenShot = g.lastShot;
    if (!flare)
      parts.push({ k: 'shell', x: mx, y: my, vx: unit * (0.9 + Math.random() * 0.6), vy: -unit * (1.3 + Math.random() * 0.7), r: 0, vr: 12 + Math.random() * 14, t: 0, l: 0.6 });
    for (let i = 0; i < (big ? 7 : 3); i++)
      parts.push({ k: 'smoke', x: mx, y: my, vx: (Math.random() - 0.5) * unit * 0.4, vy: -unit * (0.15 + Math.random() * 0.35), t: 0, l: 0.45 + Math.random() * 0.4, s: unit * (0.03 + Math.random() * 0.03) });
  }
  for (const tr of g.tracers) {
    const d = depth(tr.z),
      tx = xAt(tr.x, d),
      ty = yAt(d) - unit * d * 0.62;
    // пуля летит, а не появляется сразу: яркая голова и тающий хвост
    const p = cl(tr.age / 0.045),
      q = cl(p - 0.45),
      a = 1 - cl(tr.age / 0.12);
    const hx = mx + (tx - mx) * p,
      hy = my + (ty - my) * p;
    const grd = ctx.createLinearGradient(mx + (tx - mx) * q, my + (ty - my) * q, hx, hy);
    grd.addColorStop(0, 'rgba(255,220,140,0)');
    grd.addColorStop(1, 'rgba(255,240,190,' + a + ')');
    line(mx + (tx - mx) * q, my + (ty - my) * q, hx, hy, grd, flare ? 4 : 2.2);
    if (p >= 1 && !tr.fx) {
      tr.fx = 1;
      const n = tr.hit ? (big ? 16 : 10) : 6;
      for (let i = 0; i < n; i++)
        parts.push({
          k: tr.hit && !flare ? 'blood' : 'spark',
          x: tx,
          y: ty,
          vx: (Math.random() - 0.5) * unit * 1.6 * d,
          vy: -unit * d * Math.random() * 1.3,
          t: 0,
          l: 0.35 + Math.random() * 0.35,
          s: unit * d * (0.012 + Math.random() * 0.022),
        });
    }
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const o = parts[i];
    o.t += dt;
    if (o.t > o.l) {
      parts.splice(i, 1);
      continue;
    }
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    const f = 1 - o.t / o.l;
    if (o.k === 'smoke') {
      o.vx *= 0.96;
      disc(o.x, o.y, o.s * (1 + o.t * 4), o.s * (1 + o.t * 4), 'rgba(190,190,200,' + 0.22 * f + ')');
    } else if (o.k === 'shell') {
      o.vy += unit * 6 * dt;
      o.r += o.vr * dt;
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.r);
      ctx.fillStyle = 'rgba(214,170,74,' + f + ')';
      ctx.fillRect(-unit * 0.012, -unit * 0.005, unit * 0.024, unit * 0.01);
      ctx.restore();
    } else {
      o.vy += unit * 4 * dt;
      disc(o.x, o.y, o.s * f + 0.5, o.s * f + 0.5, o.k === 'blood' ? 'rgba(120,8,8,' + f + ')' : 'rgba(255,200,110,' + f + ')');
    }
  }
}
// Вспышка у ствола рисуется поверх темноты, чтобы она освещала сцену
function muzzleFlash(g, mx, my, unit) {
  const since = g.t - g.lastShot;
  if (since > 0.07) return;
  const k = 1 - since / 0.07,
    flare = g.weapon.kind === 'flare',
    big = g.weapon.kind === 'shotgun' || flare,
    r = unit * (big ? 0.2 : 0.12) * (0.75 + 0.25 * k),
    c = flare ? '255,122,42' : '255,214,120';
  const glow = ctx.createRadialGradient(mx, my, 0, mx, my, r * 4.5);
  glow.addColorStop(0, 'rgba(' + c + ',' + 0.55 * k + ')');
  glow.addColorStop(1, 'rgba(' + c + ',0)');
  ctx.fillStyle = glow;
  ctx.fillRect(mx - r * 4.5, my - r * 4.5, r * 9, r * 9);
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(g.lastShot * 37);
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const rr = i % 2 ? r * 0.35 : r * (0.7 + ((i * 7) % 5) * 0.12);
    ctx.lineTo(Math.cos((i / 14) * tau) * rr, Math.sin((i / 14) * tau) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,245,210,' + k + ')';
  ctx.fill();
  ctx.restore();
}
const drawOrder = [];
const farFirst = (a, b) => b.wz - a.wz;

// Same three planes for devices without WebGL. Sample narrow strips in
// perspective, keeping the skyline outside the scrolling texture loop.
function drawWinterFallback(level, travel, lane, bob) {
  const x = W * (.5 - .025 * lane / .91), y = H * (.44 + bob / .97);
  const eye = .18 * lane;
  const { ice, fence } = art;
  ctx.save();
  ctx.drawImage(art[winterSkies[level]], 0, 0, W, H / 2.08);
  const step = Math.max(2, Math.round(H / 260));
  ctx.fillStyle = '#273748';
  ctx.fillRect(0, y, W, H - y);
  ctx.globalAlpha = .45;
  for (let row = 1; y + row < H; row += step) {
    const d = row * .97 / H;
    const v = Math.abs(((1 / d + travel) / 5.1) % 2 - 1);
    ctx.drawImage(ice, 0, v * (ice.height - 3), ice.width, 3,
      x - W * d * (2.55 + eye) / .91, y + row, 5.1 * W * d / .91, step + .5);
  }
  ctx.globalAlpha = 1;
  for (const side of [-1, 1]) {
    const scale = .91 / (W * (2.55 - side * eye));
    const end = side < 0 ? x : W - x;
    for (let col = 1; col < end; col += 2) {
      const wall = col * scale;
      const u = ((1 / wall + travel) / 4.2 + side * .16) % 1;
      const h = wall * H / .97;
      ctx.drawImage(fence, u * (fence.width - 4), 0, 4, fence.height,
        x + side * col - 1, y - .8 * h, 2.5, 1.8 * h);
    }
    const edge = x + side * end;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(edge, y - .8 * end * scale * H / .97);
    ctx.lineTo(edge, y + end * scale * H / .97);
    ctx.fillStyle = '#07152389';
    ctx.fill();
  }
  // Soften the compressed texture strips at the vanishing point.
  const mist = ctx.createRadialGradient(x, y, 0, x, y, H * .18);
  mist.addColorStop(0, '#647987');
  mist.addColorStop(.33, '#45596be0');
  mist.addColorStop(1, '#34485800');
  ctx.fillStyle = mist;
  ctx.fillRect(0, y - H * .18, W, H * .36);
  ctx.restore();
}

// Atlas rectangles in source pixels, followed by width in world units.
// Shelter, pylon, car, tree, warning sign, pole, grass, rocks, tumbleweed.
const steppeProps = [
  [5,78,420,322,4.2], [450,0,350,403,7], [817,154,435,241,3.8],
  [36,421,389,412,4], [530,421,200,412,1], [940,417,220,418,2.4],
  [10,870,409,348,.72], [426,899,402,297,1.1], [833,852,416,373,.68],
];
const landmarks = [
  [0,4,5,2,3,5,4,5], [7,3,4,7,2,3,7,5], [1,5,1,4,1,2,1,3],
  [2,3,5,2,4,3,0,5], [4,1,3,5,2,1,5,3],
];
function drawSteppe(g, xAt, yAt) {
  const level = g.lv.index;
  ctx.save();
  // Same world coordinates and perspective as the lane dashes.
  const first = Math.floor(g.dist / 3);
  for (let i = first + 34; i >= first; i--) {
    for (const side of [-1, 1]) {
      const n = i + (side > 0 ? 0 : 2);
      const seed = (n * 47 + level * 17 + side * 13 + 101) % 101;
      const z = i * 3 + 1.4 + seed * .02 - g.dist;
      if (z < 3 || z > 100) continue;
      const major = n % 4 === 0;
      const id = major ? landmarks[level][(n / 4 + (side < 0 ? 7 : 2)) % 8] : 6 + seed % 3;
      const [sx,sy,sw,sh,width] = steppeProps[id];
      const d = 6 / z;
      const offset = 2.75 + width * .5 + (id === 1 ? 2 : seed * (major ? .009 : .024));
      const x = xAt(side * offset, d), y = yAt(d);
      const w = W * (.31 / 1.8) * width * d, h = w * sh / sw * (id === 1 ? 1.65 : 1.12);
      if (x + w / 2 < 0 || x - w / 2 > W) continue;
      ctx.globalAlpha = cl((100 - z) / 65);
      disc(x, y, w * .52, w * .059, '#21130d88');
      ctx.drawImage(art.roadside, sx,sy,sw,sh, x-w/2,y-h*.97,w,h);
    }
  }
  ctx.globalAlpha = 1;
  const haze = ctx.createLinearGradient(0, H * .27, 0, H * .68);
  haze.addColorStop(0, '#c4783800');
  haze.addColorStop(.42, level === 4 ? '#db8944ba' : '#dc8c4838');
  haze.addColorStop(1, '#ac612200');
  ctx.fillStyle = haze;
  ctx.fillRect(0,0,W,H);
  ctx.restore();
}

function drawSteppeFallback(distance, lane, bob) {
  ctx.save();
  ctx.drawImage(art.sand,0,0,W,H*.53);
  const horizon = H * (.44 + bob);
  const step = Math.max(2, Math.round(H / 320));
  for (let y = horizon + .012 * H; y < H; y += step) {
    const d = (y - horizon) / (.37 * H);
    const span = W * .31 * 4 * d;
    const center = W * (.5 - .025 * lane - .05 * lane * d);
    const v = Math.abs(((6/d + distance)/7.2) % 2 - 1);
    ctx.globalAlpha = cl((d - .035) * 5);
    for (let x = center - span/2 - Math.ceil(center/span)*span; x < W; x += span)
      ctx.drawImage(art.soil,0,v*509,512,3,x,y,span+1,step+1);
  }
  ctx.globalAlpha = 1;
  const shade = ctx.createLinearGradient(0,horizon,0,H);
  shade.addColorStop(0,'#5d302400');
  shade.addColorStop(.15,'#381e1977');
  shade.addColorStop(1,'#180f18bc');
  ctx.fillStyle = shade;
  ctx.fillRect(0,horizon,W,H-horizon);
  ctx.restore();
}

// Canvas fallback: overlap two forward passes around the same vanishing
// point. The outgoing layer fades completely before its scale resets.
function drawRouteFallback(location, travel, lane, bob, level = 0) {
  if (location === 'sand') return drawSteppeFallback(travel, lane, bob);
  if (location === 'snow') return drawWinterFallback(level, travel, lane, bob);
  const phase = (travel / 14) % 1;
  const horizon = 0.415;
  const x = W * (0.5 - lane * 0.03), y = H * (0.44 + bob);
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const scale = 1.12 * Math.pow(1.48, phase + i);
    ctx.globalAlpha = i ? 1 - phase * phase * (3 - 2 * phase) : 1;
    ctx.drawImage(art[location], x - W * scale / 2, y - H * scale * horizon, W * scale, H * scale);
  }
  ctx.restore();
}

function world(g) {
  const cycle = (g.t - g.endT) * cl(1.36 + g.lv.speed * 0.04, 1.7, 2.25),
    stride = cycle * tau,
    bob = Math.cos(stride * 2) * 0.0026,
    lane = g.px / 1.8;
  ctx.clearRect(0, 0, W, H);
  const location = g.lv.area || 'alley';
  const travel = location === 'sand' ? g.dist : g.dist * .38;
  if (drawYard) drawYard(travel, lane, bob, location, g.lv.index);
  else if (location !== 'alley') drawRouteFallback(location, travel, lane, bob, g.lv.index);
  else ctx.drawImage(art[location], -W * (0.05 + 0.03 * lane), H * (-0.05 + bob), W * 1.1, H * 1.1);
  const depth = (z) => 6 / (z - PZ + 6);
  const xAt = (x, d) => W * (0.5 - 0.025 * lane + ((x / 1.8) * 0.31 - lane * 0.05) * d);
  const yAt = (d) => H * (0.44 + bob + 0.37 * d);
  const unit = Math.min(W * 0.46, H * 0.218);
  if (location === 'snow' && g.lv.index === 0) {
    // Bridge the fixed gap in the skyline and the moving vanishing point.
    const x = xAt(0, 0), y = yAt(0), radius = W * .15;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, '#e1f6ffff');
    glow.addColorStop(.32, '#b8daed99');
    glow.addColorStop(1, '#91bad600');
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  if (location === 'sand') drawSteppe(g, xAt, yAt);
  for (const x of [-0.9, 0.9]) {
    line(xAt(x, 0.1), yAt(0.1), xAt(x, 1.6), yAt(1.6), '#fff3', 1);
    for (let i = 0; i < 36; i++) {
      const a = 4 + i * 1.6 - (g.dist % 1.6),
        d = 6 / a,
        e = 6 / (a + 0.52);
      line(xAt(x, d), yAt(d), xAt(x, e), yAt(e), '#fff6', d * 2);
    }
  }
  drawOrder.length = 0;
  for (const th of g.things) {
    const z = th.wz - g.dist;
    if (!th.taken && z >= 0.4 && z < 76 && !(th.dieT >= 0.5)) drawOrder.push(th);
  }
  for (const th of drawOrder.sort(farFirst)) {
    const z = th.wz - g.dist;
    const d = depth(z),
      x = xAt(th.x, d),
      y = yAt(d);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = cl((76 - z) / 42);
    if (th.coin) {
      const radius = W * 0.057 * d;
      ctx.translate(0, -radius * 1.4);
      ctx.scale(0.8 + 0.2 * Math.cos(g.t * 6 + th.seed), 1);
      disc(0, 0, radius, radius, '#ffcb59');
      disc(0, 0, radius * 0.81, radius * 0.81, '#a85b0f');
      disc(0, 0, radius * 0.69, radius * 0.69, '#ffcb59');
      ctx.fillStyle = '#774200';
      ctx.font = radius * 1.27 + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, 0);
    } else {
      const h = unit * d * (th.fat ? 1.5 : 1.19);
      drawEnemy(th, g.t + g.extraStride, h, th.fat ? W * 0.62 * d : (h * 2) / 3, g.delivery);
    }
    ctx.restore();
  }
  const shot = g.delivery;
  if (shot) {
    const x = xAt(shot.target, 1);
    ctx.save();
    if (warningVisible(shot)) {
      ctx.fillStyle = '#ff370070';
      ctx.fillRect(x - W * 0.135, H * 0.56, W * 0.27, H * 0.29);
    }
    ctx.fillStyle = '#ffcf36';
    ctx.font = 'bold ' + W * 0.043 + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(shot.owner.type === 'drunk' ? '⚠  БУТЫЛКА · УВЕРНИСЬ' : '⚠  РЮКЗАК · УВЕРНИСЬ', W / 2, H * 0.32);
    ctx.restore();
  }
  const px = xAt(g.px, 1),
    py = yAt(1);
  const frame = pose(gaits.hero, cycle);
  const lean = cl((laneX(g.lane) - g.px) / 1.8, -1, 1) * 0.15;
  const recoil = 0; // отдачи нет: герой и оружие не дёргаются при выстреле
  const swing = Math.sin(stride) * unit * 0.011;
  const lift = unit * (0.018 + 0.009 * Math.cos(2 * stride));
  const pivotX = px + swing,
    pivotY = py + lift;
  disc(px, py, unit * 0.195, unit * 0.035, '#0009');
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(lean);
  drawPose(gaits.hero, frame, unit);
  // Anchor the weapon and tracers to the right hand in the same local space.
  const handX = unit * 0.185,
    handY = unit * (-0.88 - 0.022 * recoil);
  ctx.translate(handX, handY);
  drawHeldGun(g.weapon, unit, recoil);
  ctx.restore();
  const mx = pivotX + handX * Math.cos(lean) - handY * Math.sin(lean),
    my = pivotY + handX * Math.sin(lean) + handY * Math.cos(lean);
  shots(g, mx, my, unit, depth, xAt, yAt);
  if (shot?.launched) {
    const u = cl((shot.age - shot.aim) / shot.flight);
    const d = depth(PZ + shot.distance * (1 - u));
    const x = xAt(shot.owner.x * (1 - u) + shot.target * u, d);
    const y = yAt(d) - unit * d * (1.24 - 0.65 * u + 1.6 * Math.sin(Math.PI * u));
    const size = unit * d * 0.64;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(u * tau);
    if (shot.owner.type === 'drunk') ctx.drawImage(vodka, -size / 6, -size / 2, size / 3, size);
    else ctx.drawImage(art.pack, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
  drawPowers(g, px, py, unit, depth, xAt, yAt);
  const light = ctx.createRadialGradient(px, H * 0.57, W * 0.18, px, H * 0.57, H * 0.62);
  light.addColorStop(0, 'transparent');
  light.addColorStop(1, 'rgba(2,6,9,' + (0.55 + g.lv.dark * 0.48) + ')');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  muzzleFlash(g, mx, my, unit);
  if (g.danger > 0) {
    const pulse = ctx.createRadialGradient(W / 2, H / 2, W * 0.32, W / 2, H / 2, H * 0.57);
    pulse.addColorStop(0, 'transparent');
    pulse.addColorStop(1, 'rgba(193,0,0,' + g.danger * (0.4 + 0.22 * Math.sin(10 * g.t)) + ')');
    ctx.fillStyle = pulse;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.beginPath();
  const dust = location === 'sand', rain = location === 'forest';
  const windSpeed = g.lv.area ? 0.07 + g.lv.index * 0.03 : 0.016;
  for (let i = 1; i <= (g.lv.area ? 76 + 16 * g.lv.index : 88); i++) {
    const f = ((i % 7) + 2) / 9,
      r = f * 1.5;
    const x = ((i * 0.618 + g.t * windSpeed + Math.sin(g.t + i) * 0.017) % 1) * W;
    const y = ((i * 0.371 + g.t * (rain ? 1.3 : dust ? 0.024 : 0.15) * f) % 1) * H;
    if (rain || dust) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rain ? 2 : 9) * f, y + (rain ? 18 : 1) * f);
      continue;
    }
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, tau);
  }
  if (rain || dust) {
    ctx.strokeStyle = rain ? '#c1d9e444' : '#ffc58155';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else {
    ctx.fillStyle = '#fff6';
    ctx.fill();
  }
  if (g.state === 'run' && g.t < g.drunkUntil) doubleVision(g);
  if (g.state === 'run' && g.t >= g.whistleAt - 0.32 && g.t < g.whistleAt + 5) drawSignal(g);
}
function drawPowers(g, px, py, unit, depth, xAt, yAt) {
  const { shield, slow, volley, magnet } = g.until;
  if (g.t >= Math.max(shield, slow, volley, magnet)) return;
  ctx.save();
  if (slow > g.t) {
    ctx.fillStyle = '#ffae1912';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 16; i++) {
      const y = H * (0.39 + 0.029 * i);
      const len = (i % 4 ? 0.02 : 0.045) * W;
      line(0, y, len, y, '#ffd455a0', 2);
      line(W, y, W - len, y, '#ffd455a0', 2);
    }
  }
  if (magnet > g.t) {
    for (let i = 0; i < 3; i++) {
      const r = 1 - (g.t * 1.4 + i / 3) % 1;
      ctx.strokeStyle = '#56ff99';
      ctx.globalAlpha = 0.65 * (1 - r);
      ctx.beginPath();
      ctx.ellipse(px, py, W * r * 0.58, unit * r * 0.19, 0, 0, tau);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (shield > g.t) {
    ctx.strokeStyle = '#78f6ff';
    ctx.fillStyle = '#38dfff20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, py - unit * 0.5, unit * 0.36, unit * 0.57, 0, 0, tau);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = i * tau / 4 + g.t * 2;
      ctx.beginPath();
      ctx.ellipse(px, py - unit * 0.5, unit * 0.39, unit * 0.6, 0, a, a + 0.6);
      ctx.stroke();
    }
  }
  if (volley > g.t) {
    const age = 0.6 - (volley - g.t);
    for (let i = 0; i < 32; i++) {
      const t = (age - i * 0.01) / 0.28;
      if (t <= 0 || t >= 1) continue;
      const x = g.volleyX + Math.sin(i * 2.4) * 0.82;
      const d = depth(PZ + t * 57), tail = depth(PZ + Math.max(0, t - 0.055) * 57);
      const ex = xAt(x, d), ey = yAt(d) - unit * d * 0.58;
      line(xAt(x, tail), yAt(tail) - unit * tail * 0.58, ex, ey, '#ff9b38dc', 2);
      disc(ex, ey, 2, 2, '#fff0bd');
    }
  }
  ctx.restore();
}
function doubleVision(g) {
  const remaining = g.drunkUntil - g.t;
  const dx = W * (0.057 + 0.022 * Math.sin(g.t * 4));
  const dy = H * 0.009 * Math.cos(g.t * 3);
  ctx.save();
  ctx.globalAlpha = 0.41 * cl(remaining * 4);
  // Sample the composited actors once, then add a faint offset of the road.
  ctx.drawImage(cv, dx, dy, W, H);
  if (drawYard) {
    ctx.globalAlpha *= 0.42;
    ctx.drawImage(yard, dx, dy, W, H);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#072933ee';
  ctx.fillRect(W * 0.045, H * 0.115, W * 0.74, 32);
  ctx.fillStyle = '#acf4ff';
  ctx.font = 'bold ' + Math.min(W * 0.04, 19) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('←  УПРАВЛЕНИЕ НАОБОРОТ  →  ' + Math.ceil(remaining) + ' с', W * 0.415, H * 0.115 + 22);
  ctx.restore();
}
function drawSignal(g) {
  const age = g.t - g.whistleAt;
  const size = Math.min(W * 0.35, H * 0.19);
  ctx.save();
  if (age < 1.05) {
    const frame = Math.min(5, Math.floor(Math.max(0, age + 0.32) * 10));
    const cell = art.signal.width / 3;
    ctx.globalAlpha = cl((1.05 - age) * 4);
    const x = -size * (0.04 + cl(-age * 3) * 0.62);
    const y = H * 0.29 - size;
    ctx.drawImage(art.signal, frame % 3 * cell + 2, Math.floor(frame / 3) * cell + 2,
      cell - 4, cell - 4, x, y, size, size);
    if (age >= 0 && age < 0.7) {
      ctx.strokeStyle = '#ffdb84';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const r = size * (0.08 + i * 0.07 + (age % 0.22) * 0.25);
        ctx.beginPath();
        ctx.arc(x + size * 0.69, y + size * 0.55, r, -0.65, 0.65);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#310508e6';
  ctx.fillRect(W * 0.33, H * 0.205, W * 0.46, 34);
  ctx.fillStyle = '#ff4838';
  ctx.fillRect(W * 0.33, H * 0.205 + 32, W * 0.46 * cl(1 - age / 5), 3);
  ctx.fillStyle = '#ffedca';
  ctx.textAlign = 'center';
  ctx.font = 'bold ' + Math.min(W * 0.041, 20) + 'px sans-serif';
  ctx.fillText(age < 0 ? 'ЛЕГАВЫЙ' : 'ЗОМБИ ×2  ·  ' + Math.ceil(g.boostLeft) + ' с', W * 0.56, H * 0.205 + 22);
  ctx.restore();
}
function scream(t, w, h, killer) {
  ctx.fillStyle = '#200306';
  ctx.fillRect(0, 0, w, h);
  const shake = Math.sin(t * 90) * 9;
  if (killer === 'cop') {
    const cell = art.signal.width / 3, size = w * (1.65 + t);
    ctx.drawImage(art.signal, 2, 2, cell - 4, cell - 4, (w - size) / 2 + shake, 0, size, size);
    return;
  }
  if (killer === 'pack') {
    const size = w * (1.2 + t);
    ctx.drawImage(art.pack, (w - size) / 2 + shake, (h - size) / 2, size, size);
    return;
  }
  if (killer === 'courier' || killer === 'drunk') {
    const portrait = killer === 'drunk' ? art.drunkFace : art.courierFace;
    const width = Math.max(w + 18, h / 1.5) * (1 + t * .6);
    ctx.drawImage(portrait, (w - width) / 2 + shake, (h - width * 1.5) * .22, width, width * 1.5);
    return;
  }
  if (killer === 'fat') {
    // у гиганта нет портрета: берём крупно один кадр из его анимации
    const img = art.heavy,
      columns = gaits.fat.columns ?? 8,
      rows = gaits.fat.order.length / columns,
      cw = img.width / columns,
      chh = img.height / rows,
      size = w * (2.0 + t * 0.7);
    ctx.drawImage(img, 1, 1, cw - 2, chh - 2, (w - size) / 2 + shake, h * 0.07, size, size);
    return;
  }
  const img = (killer === 'babka' && art.babka) || (killer === 'runner' && art.sprinter) || art.zombie,
    width = w * (1.55 + t * 0.8);
  ctx.drawImage(img, (w - width) / 2 + shake, 0, width, width * 1.5);
}
