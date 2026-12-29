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
async function loadArt() {
  await Promise.all(
    ['alley', 'zombie', 'runner', 'babka', 'sprinter'].map(async (name) => {
      const img = new Image();
      img.src = 'art/' + name + '.webp';
      await img.decode();
      art[name] = img;
    }),
  );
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
uniform float travel;
uniform float lane;
uniform float bob;
uniform sampler2D alley;

// Project the snow and both walls onto a repeating stretch of alley.
// Distance along the road is reciprocal to projected height below the horizon.
float tile(float d, float nearZ, float span) {
    return 1.0 / (nearZ + span * abs(mod((d+travel-nearZ)/span,2.0)-1.0));
}
void main() {
    vec2 uv=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size;
    vec2 center=vec2(0.5,0.44);
    vec2 p=(uv-center)*vec2(.91,.97)+vec2(.025*lane,-bob);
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
  gl.bindTexture(target, gl.createTexture());
  for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(target, edge, gl.CLAMP_TO_EDGE);
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art.alley);
  const [size, travel, lane, bob] = ['size', 'travel', 'lane', 'bob'].map((n) =>
    gl.getUniformLocation(program, n),
  );
  return (z, x, y) => {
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
function world(g) {
  const stride = g.dist * 1.25,
    bob = Math.sin(stride * 2) * 0.004,
    lane = g.px / 1.8;
  ctx.clearRect(0, 0, W, H);
  if (drawYard) drawYard(g.dist * 0.38, lane, bob);
  else ctx.drawImage(art.alley, -W * (0.05 + 0.03 * lane), H * (-0.05 + bob), W * 1.1, H * 1.1);
  const depth = (z) => 6 / (z - PZ + 6);
  const xAt = (x, d) => W * (0.5 - 0.025 * lane + ((x / 1.8) * 0.31 - lane * 0.05) * d);
  const yAt = (d) => H * (0.44 + bob + 0.37 * d);
  const unit = Math.min(W * 0.46, H * 0.218);
  for (const x of [-0.9, 0.9]) {
    line(xAt(x, 0.1), yAt(0.1), xAt(x, 1.6), yAt(1.6), '#fff3', 1);
    for (let i = 0; i < 36; i++) {
      const a = 4 + i * 1.6 - (g.dist % 1.6),
        d = 6 / a,
        e = 6 / (a + 0.52);
      line(xAt(x, d), yAt(d), xAt(x, e), yAt(e), '#fff6', d * 2);
    }
  }
  if (g.lv.length - g.dist < 70) {
    const d = depth(g.lv.length - g.dist + PZ);
    line(xAt(-3, d), yAt(d), xAt(3, d), yAt(d), '#ffedac', d * 6);
  }
  for (const th of [...g.things].sort((a, b) => b.wz - a.wz)) {
    const z = th.wz - g.dist;
    if (th.taken || z < 0.4) continue;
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
      const img = th.type === 'babka' ? art.babka : th.type === 'runner' ? art.sprinter : art.zombie;
      const death = cl(th.dieT / 0.5),
        h = unit * d * (th.fat ? 1.5 : 1.19),
        fw = th.fat ? W * 0.62 * d : (h * 2) / 3; // толстый на два ряда
      const beat = g.t * (th.type === 'runner' ? 19 : th.fat ? 5 : 10) + th.seed * 6;
      ctx.globalAlpha *= 1 - death;
      disc(0, 0, th.fat ? fw * 0.45 : h * 0.26, h * 0.04, '#0009');
      ctx.rotate((th.fat ? 0.025 : 0.045) * Math.sin(th.fat ? beat * 0.5 : beat) + death * 1.2);
      ctx.scale(th.seed > 0.5 ? -1 : 1, 1);
      ctx.drawImage(img, -fw / 2, -h + h * 0.02 * Math.cos(beat * 2), fw, h);
      if (th.hitT > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha *= 0.75;
        ctx.drawImage(img, -fw / 2, -h + h * 0.02 * Math.cos(beat * 2), fw, h);
      }
    }
    ctx.restore();
  }
  const px = xAt(g.px, 1),
    py = yAt(1),
    frame = Math.floor((stride * 2) / Math.PI) % 4,
    sw = art.runner.width / 4;
  const left = px - unit * 0.28 + Math.sin(stride) * unit * 0.018,
    top = py - unit - unit * 0.024 * Math.abs(Math.sin(stride * 2));
  disc(px, py, unit * 0.22, unit * 0.045, '#0009');
  ctx.drawImage(art.runner, sw * frame, 0, sw, art.runner.height, left, top, unit * 0.5, unit);
  const mx = left + unit * (frame === 0 ? 0.45 : 0.417),
    my = top + unit * 0.12;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(-0.8);
  drawGun(
    ctx,
    -unit * 0.06,
    -unit * 0.036,
    unit * (g.weapon.kind === 'pistol' ? 0.13 : 0.26),
    unit * 0.13,
    g.weapon,
    sById(skinOf(g.weapon.id)),
  );
  ctx.restore();
  for (const tr of g.tracers) {
    const d = depth(tr.z);
    line(mx, my, xAt(tr.x, d), yAt(d) - unit * d * 0.6, '#ffe693', 1.8);
    disc(mx, my, W * 0.035, W * 0.035, '#ffbe40cc');
  }
  const light = ctx.createRadialGradient(px, H * 0.57, W * 0.18, px, H * 0.57, H * 0.62);
  light.addColorStop(0, 'transparent');
  light.addColorStop(1, 'rgba(2,6,9,' + (0.55 + g.lv.dark * 0.48) + ')');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  if (g.danger > 0) {
    const pulse = ctx.createRadialGradient(W / 2, H / 2, W * 0.32, W / 2, H / 2, H * 0.57);
    pulse.addColorStop(0, 'transparent');
    pulse.addColorStop(1, 'rgba(193,0,0,' + g.danger * (0.4 + 0.22 * Math.sin(10 * g.t)) + ')');
    ctx.fillStyle = pulse;
    ctx.fillRect(0, 0, W, H);
  }
  for (let i = 1; i <= 88; i++) {
    const f = ((i % 7) + 2) / 9;
    disc(
      ((i * 0.618 + g.t * 0.016 + Math.sin(g.t + i) * 0.017) % 1) * W,
      ((i * 0.371 + g.t * 0.15 * f) % 1) * H,
      f * 1.5,
      f * 1.5,
      '#fff6',
    );
  }
}
function scream(t, w, h) {
  ctx.fillStyle = '#200306';
  ctx.fillRect(0, 0, w, h);
  const width = w * (1.55 + t * 0.8);
  ctx.drawImage(art.zombie, (w - width) / 2 + Math.sin(t * 90) * 9, 0, width, width * 1.5);
}
