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
// Номер обстановки: на Зимнике повторяется по кругу, на других маршрутах совпадает с уровнем
const sceneOf = (g) => g.lv.scene ?? g.lv.index;
const winterSkies = ['frostworks', 'town', 'plant', 'radar', 'relay', 'redStar'];
const smooth48 = new Set(['janitor','bear','bearLeap','bigfoot','drunk','cop','frost','pyro','skier','maiden','snowWalker','forestWalker','yaga','hunter','wolf','werewolf','cannibal','leshy','wardWalker','addict','cleaner','warden','xray','stretcher','gurney','defib']);
async function loadArt() {
  paintBottle();
  await Promise.all([
    loadGuns(),
    ...[...Object.keys(routes).filter(id => id !== 'snow'), ...winterSkies, ...Object.keys(wardTypes), 'wardProps', 'ragSplat', 'ice', 'winterProps', 'forestProps', 'yaga', 'hunter', 'wolf', 'werewolf', 'cannibal', 'leshy', 'bearLeap', 'soil', 'maidenFace', 'kick', 'skierFace', 'pyroFace', 'sled', 'bearFace', 'bigfootFace', 'gift', 'frostFace', 'pack', 'signal', 'courierFace', 'drunkFace', 'splat', 'snowman', 'rime', 'snowFace', 'forestFace', 'zombie', 'babka', 'sprinter', ...Object.values(gaits).map((gait) => gait.sheet)].map(async (name) => {
      const img = new Image();
      img.src = routes[name]?.image || 'art/' + name + '.webp?v=' + (wardTypes[name] || name === 'ragSplat' ? 115 : smooth48.has(name) ? 109 : name === 'skierFace' ? 98 : name === 'forestProps' ? 90 : name === 'winterProps' ? 88 : name === 'frostworks' ? 83 : winterSkies.includes(name) ? 80 : name === 'zombie' ? 75 : 64);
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
uniform sampler2D alley, ice, soil;

// Project the snow and both walls onto a repeating stretch of alley.
// Distance along the road is reciprocal to projected height below the horizon.
float tile(float d, float nearZ, float span) {
    return 1.0 / (nearZ + span * abs(mod((d+travel-nearZ)/span,2.0)-1.0));
}
void main() {
    vec2 uv=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size;
    vec2 center=vec2(0.5,0.44);
    vec2 p=(uv-center)*vec2(.91,.97)+vec2(.025*lane,-bob);
    if (horizon > 1.) {
        // Inverse of xAt/yAt. One ray intersects the nearest of four planes.
        // All four meet at the same depth, even when the camera changes lane.
        vec2 ray=uv-center+vec2(.025*lane,-bob);
        float eye=.05*lane;
        float wallD=abs(ray.x)/(.50-sign(ray.x)*eye);
        float vertical=ray.y<0. ? .34 : .37;
        float d=max(.06,max(wallD,abs(ray.y)/vertical));
        float worldZ=travel+6./d;
        vec2 face=vec2((ray.x/d+eye)/.50,ray.y/d/vertical);
        // Trace a rectangular ring on the reference. Mirror at the end of
        // each section so the last and first texels always agree.
        float phase=abs(mod(worldZ,20.)-10.);
        float radius=.48/(1.+phase*.088);
        vec2 st=vec2(.49,.53)+face*radius*vec2(1.,ray.y<0.?1.06:.93);
        vec3 surface=texture2D(alley,st).rgb;
        float beam=1.-smoothstep(.2,1.15,length(ray*vec2(1.2,1.7)));
        surface*=mix(.88,1.65,beam)*(1.+.055*phase)*vec3(.94,1.,1.02);
        surface*=1.-.33*smoothstep(.45,1.,-face.y);
        // A red emergency fitting and its spill are anchored in world space.
        float dz=abs(mod(worldZ+5.,20.)-10.);
        float lamp=length(vec3(face.x*3.,(face.y+1.)*2.,dz*.72));
        float bulb=(1.-smoothstep(.10,.13,abs(face.x)))*(1.-smoothstep(.14,.22,dz))*step(face.y,-.99);
        surface+=vec3(1.,.09,.025)*(bulb+0.38/(1.+lamp*lamp*3.));
        vec3 fog=vec3(.047,.063,.071);
        gl_FragColor=vec4(mix(fog,surface,smoothstep(.085,.60,d)),1.);
        return;
    }
    if (horizon < 0.) {
        // Bleak post-apocalyptic winter road with dirty ash-grey snow and wide outer lanes.
        vec3 sky=texture2D(alley,vec2(uv.x,min(.94,uv.y*2.08))).rgb;
        float d=max(.001,(uv.y-.44-bob)/.37);
        float x=((uv.x-.5+.025*lane)/d+.05*lane)*1.8/.31;
        float z=6./d;
        vec2 snowUV=vec2(x/6.6+.5,(z+travel)/6.6);
        vec3 snow=texture2D(ice,snowUV).rgb;
        float verge=smoothstep(3.8,5.4,abs(x));
        float outer=smoothstep(6.8,14.5,abs(x));
        float rut=exp(-pow((abs(x)-.85)*2.5,2.))+exp(-pow((abs(x)-2.15)*2.4,2.));
        float drift=.04*sin((z+travel)*.38+sign(x)*1.7)*verge;
        vec3 roadTint=mix(vec3(.31,.35,.40),vec3(.19,.22,.27),smoothstep(.08,1.5,d));
        vec3 bankTint=mix(vec3(.38,.42,.47),vec3(.23,.27,.32),smoothstep(.08,1.5,d));
        snow*=mix(roadTint*(1.-.20*rut),bankTint+drift,verge);
        snow*=1.-.52*outer;
        float mist=1.-smoothstep(.02,.22,d);
        snow=mix(snow,vec3(.22,.28,.33),mist*.58);
        gl_FragColor=vec4(mix(sky,snow,smoothstep(.018,.15,d)),1.);
        return;
    }
    if (horizon > 0.) {
        // Rainy dark-autumn Russian forest: misty twilight sky + wide wet mud road with organic rain puddles.
        vec3 sky=texture2D(alley,vec2(uv.x,min(.43,uv.y*.95))).rgb;
        float d=max(.001,(uv.y-.44-bob)/.37);
        float x=((uv.x-.5+.025*lane)/d+.05*lane)*1.8/.31;
        float z=6./d;
        vec2 mudUV=vec2(x/5.6+.5,(z+travel)/5.6);
        vec3 mudTex=texture2D(soil,mudUV).rgb;
        float verge=smoothstep(3.8,5.4,abs(x));
        float outer=smoothstep(6.8,14.5,abs(x));
        float rut=exp(-pow((abs(x)-.85)*2.4,2.))+exp(-pow((abs(x)-2.15)*2.3,2.));
        vec3 mudCol=pow(mudTex,vec3(1.25))*mix(vec3(.36,.30,.24),vec3(.20,.16,.13),smoothstep(.08,1.5,d));
        mudCol*=1.-.30*rut;
        // Fallen wet autumn leaves & dark damp moss creeping along the wide forest verge.
        float leaf=smoothstep(.52,.70,mudTex.r)*smoothstep(.12,.80,verge+rut*.3);
        vec3 mossCol=mudTex*mix(vec3(.18,.26,.16),vec3(.09,.14,.09),smoothstep(.08,1.5,d));
        vec3 floorCol=mix(mudCol,mossCol,verge);
        floorCol=mix(floorCol,vec3(.38,.21,.09)*mix(.85,.45,smoothstep(.1,1.4,d)),leaf*.55);
        // Organic broken rain puddles pooled in muddy hollows across all three lanes.
        float pWave=sin((z+travel)*.48+x*1.1)*sin((z+travel)*.19-x*.7)+.45*cos((z+travel)*.83+x*1.8);
        float puddle=smoothstep(.42,.74,rut*.50+pWave*.52+(.52-mudTex.r)*.45)*(1.-smoothstep(3.0,3.9,abs(x)));
        float ripple=.03*sin(z*7.+travel*2.6+x*8.);
        vec3 skyRefl=mix(vec3(.25,.37,.38),vec3(.52,.45,.35),exp(-abs(x)*.45))+ripple;
        skyRefl*=mix(.92,.58,smoothstep(.12,1.4,d));
        floorCol=mix(floorCol,skyRefl,puddle*.68);
        floorCol*=1.-.58*outer;
        float mist=1.-smoothstep(.02,.24,d);
        floorCol=mix(floorCol,vec3(.22,.32,.31),mist*.68);
        gl_FragColor=vec4(mix(sky,floorCol,smoothstep(.016,.15,d)),1.);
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
  for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(target, edge, gl.MIRRORED_REPEAT);
  gl.uniform1i(gl.getUniformLocation(program, 'ice'), 2);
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
      gl.uniform1f(horizon, location === 'alley' ? 0 : location === 'snow' ? -1 : location === 'ward' ? 2 : 0.415);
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
// Core characters use 8 × 8 (64 frames); seasonal & special zombies use 8 × 6 (48 smooth frames).
const frames64 = Array.from({ length: 64 }, (_, i) => i);
const frames48 = Array.from({ length: 48 }, (_, i) => i);
const gaits = {
  janitor: { sheet: 'janitor', columns: 8, order: frames48 },
  bear: { sheet: 'bear', columns: 8, order: frames48 },
  maiden: { sheet: 'maiden', columns: 8, order: frames48 },
  skier: { sheet: 'skier', columns: 8, order: frames48 },
  pyro: { sheet: 'pyro', columns: 8, order: frames48 },
  frost: { sheet: 'frost', columns: 8, order: frames48 },
  drunk: { sheet: 'drunk', columns: 8, order: frames48 },
  cop: { sheet: 'cop', columns: 8, order: frames48 },
  bigfoot: { sheet: 'bigfoot', columns: 8, order: frames48 },
  fat: { sheet: 'heavy', columns: 8, order: frames64 },
  hero: { sheet: 'hero', columns: 8, order: frames64 },
  forestWalker: { sheet: 'forestWalker', columns: 8, order: frames48 },
  snowWalker: { sheet: 'snowWalker', columns: 8, order: frames48 },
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
    -width * (gait === gaits.bigfoot || gait === gaits.janitor || gait === gaits.snowWalker || gait === gaits.forestWalker || gait === gaits.skier || gait === gaits.maiden || gait === gaits.bear || gait === gaits.pyro || gait === gaits.fat || gait === gaits.cop || gait === gaits.frost ? 0.5 : 0.548),
    -h * (gait.feet?.[index] ?? 1),
    width,
    h,
  );
}
function enemyCycle(th, time) {
  // Cadence follows the actual speed roll but stays readable at its extremes.
  let hz;
  switch (th.type) {
    case 'bigfoot':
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
function drawSled(th, t, h) {
  const phase = t * th.v + th.seed * 10;
  const w = h * art.sled.width / art.sled.height;
  const death = cl(th.dieT / .5);
  ctx.globalAlpha *= 1 - death;
  disc(0, 0, w * .43, h * .06, '#09162699');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const u = (phase * .32 + i * .618) % 1;
      const x = side * w * (.28 + u * (.21 + (i % 3) * .06));
      const y = -h * (.02 + u * .19 + Math.sin(u * Math.PI) * .035 * (i % 4));
      disc(x, y, h * .025 * (1 - u), h * .013, '#e1f4ff99');
    }
  }
  ctx.translate(0, -h * (.016 * Math.abs(Math.sin(phase)) + th.hitT));
  ctx.rotate(.035 * Math.sin(phase * .48) + death * 1.6);
  ctx.drawImage(art.sled, -w / 2, -h, w, h);
}
function drawSkier(th, t, h) {
  const phase = th.seed + (t - Math.max(0, th.dieT)) * (.6 + th.v * .095);
  const stride = Math.sin(phase * tau), bank = th.bank || 0;
  const death = cl(th.dieT / .5);
  ctx.globalAlpha *= 1 - death;
  disc(0, -h * .06, h * .21, h * .036, '#091626aa');
  for (const side of [-1, 1]) {
    const x = h * side * .06;
    line(x, -h * .06, x - h * bank * .21, -h * .28, '#a3c4db66', h * .015);
    for (let i = 0; i < 10; i++) {
      const u = (phase * 3 + i * .618) % 1;
      const drift = side * (.09 + .08 * (i % 3)) - bank * .25;
      disc(x + h * u * drift, -h * (.04 + .14 * u + .035 * Math.sin(u * Math.PI)),
        h * .016 * (1 - u), h * .009, '#ecfaffad');
    }
  }
  ctx.translate(0, h * (.012 + th.hitT * .12));
  // Lean over the planted ski without lifting the ski tips off the snow.
  ctx.transform(1, 0, -.19 * bank - .032 * stride, 1 - .04 * Math.abs(bank), 0, 0);
  ctx.rotate(death * 1.3);
  const frame = pose(gaits.skier, phase);
  drawPose(gaits.skier, frame, h, h * .75);
  if (th.hitT > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= .7;
    drawPose(gaits.skier, frame, h, h * .75);
  }
}
// Tight sprite bounds in the 960px atlas. Keep each stage on the shovel edge.
const snowShapes = [
  [8, 177, 461, 172], [480, 0, 475, 355],
  [28, 492, 402, 464], [461, 355, 496, 604],
];
function drawPile(stage, x, y, width) {
  const [sx, sy, sw, sh] = snowShapes[stage-1];
  const h = width * sh / sw;
  ctx.drawImage(art.snowman, sx, sy, sw, sh, x-width/2, y-h, width, h);
}
const woodland = new Set(['yaga', 'hunter', 'wolf', 'werewolf', 'cannibal', 'leshy']);
function forestSprite(type, frame, w, h) {
  const img = art[type], cw = img.width / 8, ch = img.height / 6;
  ctx.drawImage(img, (frame % 8) * cw + 1, Math.floor(frame / 8) * ch + 1, cw - 2, ch - 2, -w / 2, -h, w, h);
}
function forestEffects(g, depth, xAt, yAt, unit) {
  ctx.save();
  const shot = g.hunterShot;
  if (shot && g.t-shot.at < .17) {
    const d = depth(shot.from-g.dist);
    const target = shot.to ? depth(Math.max(PZ,shot.to-g.dist)) : 1;
    const x = xAt(shot.x,d), y = yAt(d)-unit*d*.92;
    line(x,y,xAt(shot.x,target),yAt(target)-unit*target*.63,'#ffb048',4);
    disc(x,y,W*.043,W*.043,'#fff2bb');
  }
  if (g.t < g.curseUntil) {
    const age = 5-(g.curseUntil-g.t);
    const reach = cl(age*4)*cl((1.9-age)*3);
    if (reach>0) {
      const img = art.leshy, cw = img.width / 8, ch = img.height / 6;
      ctx.save();
      ctx.translate(W*(.5+g.curseSide*(.85-.44*reach)),H*.4);
      ctx.rotate(-g.curseSide*.23 + .035*Math.sin(age*20));
      ctx.drawImage(img, 1, 1, cw - 2, ch * .47, -W*.35, -W*.32, W*.7, W*.68);
      ctx.restore();
    }
  }
  const stunned = g.t < g.stunUntil;
  if (stunned || g.t < g.curseUntil) {
    const left = (stunned ? g.stunUntil : g.curseUntil) - g.t;
    ctx.fillStyle = stunned ? '#dd602a35' : '#63882522';
    ctx.fillRect(0,0,W,H);
    ctx.fillStyle = '#090f0cee';
    ctx.fillRect(W*.11,H*.255,W*.78,W*.09);
    ctx.fillStyle = stunned ? '#ffb280' : '#caff90';
    ctx.font = 'bold ' + W*.036 + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((stunned ? 'ОГЛУШЕНИЕ' : 'ЗОМБИ НЕУЯЗВИМЫ') + ' · ' + left.toFixed(1) + ' С',W/2,H*.255+W*.06);
    ctx.fillRect(W*.11,H*.255+W*.09,W*.78*left/(stunned?1:5),2);
  }
  ctx.restore();
}
function enemyGait(type, location) {
  if (type === 'vagrant') return gaits.walker;
  if (type === 'walker' && location === 'forest') return gaits.forestWalker;
  if (type === 'walker' && location === 'snow') return gaits.snowWalker;
  return type === 'courier' ? gaits.runner : gaits[type];
}
function drawEnemy(th, t, h, width, shot, location) {
  if (wardTypes[th.type]) return wardSprite(th, t, h, shot, width);
  if (th.type === 'skier') return drawSkier(th, t, h);
  if (th.type === 'sled') return drawSled(th, t, h * .74);
  if (woodland.has(th.type)) {
    const phase = (t * Math.min(2.6,.7+th.v*.07)+th.seed)*4;
    ctx.globalAlpha *= 1-cl(th.dieT/.5);
    disc(0,0,width*.37,h*.04,'#0009');
    ctx.rotate(.035*Math.sin(phase*Math.PI/2)+cl(th.dieT/.5)*1.3);
    const rise = .015*Math.sin(phase*Math.PI);
    ctx.translate(0,h*rise);
    forestSprite(th.type,((Math.floor(phase*12)%48)+48)%48,th.fat ? width : h*(th.type === 'werewolf' ? .65 : .5),h*(1+th.hitT));
    return;
  }
  const gait = enemyGait(th.type, location),
    death = cl(th.dieT / 0.5);
  const cycle = enemyCycle(th, t - Math.max(0, th.dieT));
  const index = th.raisingFoot ? 24 : th.stomped ? 36 : pose(gait, cycle);
  const sway = Math.sin(cycle * tau),
    turn = (th.tx - th.x) / 1.8;
  const limp = th.type === 'walker' ? 0.028 : th.type === 'babka' ? 0.04 : 0.014;
  ctx.globalAlpha *= 1 - death;
  disc(0, 0, width * (th.fat ? 0.45 : 0.33), h * 0.034, '#0009');
  ctx.translate(
    h * limp * sway * 0.45,
    h * (0.018 - 0.009 * Math.cos(2 * tau * cycle) + th.hitT * 0.12),
  );
  if (th.type === 'bear') {
    ctx.translate(0, -h * .34 * Math.sin(Math.PI * th.leap));
    if (th.windup > 0) ctx.scale(1, .78 + .22 * th.windup);
  }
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
  if (gait === gaits.janitor) {
    drawPose(gait, index, h, h);
    if (th.pile && th.dieT < 0) {
      const stage = shovelArmor.findIndex(armor => armor >= th.pile);
      const size = h * (.37 + stage * .055);
      drawPile(stage, 0, h*.045, size);
    }
    return;
  }
  if (gait === gaits.snowWalker) width = h * .5;
  const drawW = gait === gaits.forestWalker ? h * .5 : width;
  if (th.type === 'bear' && th.windup === 0) {
    ctx.drawImage(art.bearLeap, -drawW / 2, -h, drawW, h);
  } else {
    drawPose(gait, index, h, drawW);
  }
  if (th.type === 'frost' && !th.thrown) {
    const lift = shot?.owner === th ? shot.age / shot.aim : 0;
    for (const side of [-1, 1]) {
      ctx.drawImage(art.gift, side * width * .32 - h * .12,
        -h * (.56 + .32 * lift + side * sway * .045), h * .24, h * .24);
    }
  }
  if (th.hitT > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= 0.75;
    if (th.type === 'bear' && th.windup === 0) ctx.drawImage(art.bearLeap, -drawW / 2, -h, drawW, h);
    else drawPose(gait, index, h, drawW);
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
    if (g.weapon.kind === 'flame') burn(g);
    else if (!flare)
      parts.push({ k: 'shell', x: mx, y: my, vx: unit * (0.9 + Math.random() * 0.6), vy: -unit * (1.3 + Math.random() * 0.7), r: 0, vr: 12 + Math.random() * 14, t: 0, l: 0.6 });
    for (let i = 0; i < (g.weapon.kind === 'flame' ? 0 : big ? 7 : 3); i++)
      parts.push({ k: 'smoke', x: mx, y: my, vx: (Math.random() - 0.5) * unit * 0.4, vy: -unit * (0.15 + Math.random() * 0.35), t: 0, l: 0.45 + Math.random() * 0.4, s: unit * (0.03 + Math.random() * 0.03) });
  }
  for (const tr of g.weapon.kind === 'flame' ? [] : g.tracers) {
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
// Струя огнемёта: клубы летят от сопла к цели и растут. Рисуется поверх темноты, как вспышка
const blaze = [];
let puff;
function drawPuff() {
  puff = document.createElement('canvas');
  puff.width = puff.height = 64;
  const c = puff.getContext('2d'),
    grd = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,238,170,1)');
  grd.addColorStop(0.28, 'rgba(255,176,56,.85)');
  grd.addColorStop(0.62, 'rgba(226,74,14,.42)');
  grd.addColorStop(1, 'rgba(120,20,0,0)');
  c.fillStyle = grd;
  c.fillRect(0, 0, 64, 64);
}
let fireLast = 0;
function burn(g) {
  const tr = g.tracers.at(-1);
  if (!tr) return;
  // Клубы одного выстрела выходят по очереди до следующего, чтобы струя не рвалась
  const step = 1 / g.weapon.rate / 9;
  for (let i = 0; i < 9; i++)
    blaze.push({ x: tr.x + (Math.random() - 0.5) * 0.5, z: Math.min(tr.z, 24), t: -i * step, l: 0.3 + Math.random() * 0.08, s: Math.random(), r: Math.random() * 6 });
  if (tr.hit)
    for (let i = 0; i < 9; i++)
      blaze.push({ x: tr.x + (Math.random() - 0.5) * 3.4, z: Math.max(PZ + 0.4, tr.z + (Math.random() - 0.5) * 4), t: -0.2 - Math.random() * 0.14, l: 0.3 + Math.random() * 0.25, s: Math.random(), r: Math.random() * 6, blaze: true });
}
function flames(g, mx, my, unit, depth, xAt, yAt) {
  const now = performance.now() / 1000,
    dt = Math.min(0.05, now - fireLast || 0);
  fireLast = now;
  if (g.weapon.kind !== 'flame' || g.disarmed) blaze.length = 0;
  if (!blaze.length) return;
  if (!puff) drawPuff();
  // Сопло: ствол повёрнут на 0,8 радиана вверх
  const long = unit * 0.28 * 0.6,
    nx = mx + long * Math.cos(0.8),
    ny = my - long * Math.sin(0.8);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = blaze.length - 1; i >= 0; i--) {
    const o = blaze[i];
    o.t += dt;
    if (o.t < 0) continue;
    const u = o.t / o.l;
    if (u >= 1) {
      blaze.splice(i, 1);
      continue;
    }
    const d = depth(o.z),
      tx = xAt(o.x, d),
      ty = yAt(d) - unit * d * 0.5;
    let x, y, r;
    if (o.blaze) {
      x = tx;
      y = ty + unit * d * (0.42 - 0.75 * u - 0.3 * o.s);
      r = unit * d * (0.2 + 0.2 * o.s) * (0.5 + Math.sin(Math.PI * Math.min(1, u * 1.2)) * 0.8);
    } else {
      const q = 1 - (1 - u) ** 1.5;
      x = nx + (tx - nx) * q + Math.sin(o.r + u * 9) * unit * 0.022 * q;
      y = ny + (ty - ny) * q - Math.sin(Math.PI * u) * unit * 0.05 + (o.s - 0.5) * unit * 0.05 * q;
      r = unit * (0.028 + (0.1 + 0.05 * o.s) * Math.sin(Math.PI * Math.min(0.8, u)));
    }
    ctx.globalAlpha = o.blaze ? 0.75 * (1 - u) : Math.min(1, u * 14) * (1 - u * u) * 0.8;
    ctx.drawImage(puff, x - r, y - r * 1.15, r * 2, r * 2.3);
  }
  const glow = ctx.createRadialGradient(nx, ny, 0, nx, ny, unit * 0.9);
  glow.addColorStop(0, 'rgba(255,120,30,.22)');
  glow.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.globalAlpha = 0.8 + 0.2 * Math.sin(now * 40);
  ctx.fillStyle = glow;
  ctx.fillRect(nx - unit, ny - unit, unit * 2, unit * 2);
  ctx.restore();
}
function muzzleFlash(g, mx, my, unit) {
  if (g.weapon.kind === 'flame') return;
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

// Canvas 2D fallback for devices without WebGL: open snowy road below the winter skyline.
function drawWinterFallback(level, distance, lane, bob) {
  ctx.save();
  ctx.drawImage(art[winterSkies[level]], 0, 0, W, H / 2.08);
  const horizon = H * (.44 + bob);
  const step = Math.max(2, Math.round(H / 300));
  ctx.fillStyle = '#1b2229';
  ctx.fillRect(0, horizon, W, H - horizon);
  for (let y = horizon + .012 * H; y < H; y += step) {
    const d = (y - horizon) / (.37 * H);
    const span = W * .31 * 3.7 * d;
    const center = W * (.5 - .025 * lane - .05 * lane * d);
    const v = Math.abs(((6 / d + distance) / 6.6) % 2 - 1);
    ctx.globalAlpha = cl((d - .03) * 5) * .48;
    for (let x = center - span / 2 - Math.ceil(center / span) * span; x < W; x += span)
      ctx.drawImage(art.ice, 0, v * (art.ice.height - 3), art.ice.width, 3, x, y, span + 1, step + 1);
  }
  ctx.globalAlpha = 1;
  const mist = ctx.createLinearGradient(0, horizon - H * .04, 0, horizon + H * .14);
  mist.addColorStop(0, '#3f4d5700');
  mist.addColorStop(.38, '#3f4d57b0');
  mist.addColorStop(1, '#1b222900');
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizon - H * .04, W, H * .18);
  ctx.restore();
}

// Post-apocalyptic winter atlas rectangles in source pixels, followed by width in world units.
// Dying spruce, dead birch with crow, leaning pole, ruined bus stop, burned Lada, collapsed shack,
// dead bramble with frozen rat, dirty snowdrift with frozen stray dog, barbed-wire barricade + sign.
const winterProps = [
  [59, 4, 222, 333, 5.2], [368, 4, 287, 333, 5.0], [692, 4, 321, 333, 4.6],
  [4, 396, 333, 230, 4.4], [345, 424, 333, 175, 4.0], [686, 397, 333, 228, 5.0],
  [4, 732, 333, 240, 2.5], [345, 751, 333, 202, 3.0], [686, 715, 333, 274, 3.0],
];
const winterLandmarks = [
  [2, 0, 8, 2, 1, 8, 2, 0], // Сугробы: покосившиеся столбы, облезлые ели, колючка, вороны
  [5, 2, 3, 1, 4, 8, 5, 2], // Старые избы: обгоревшие избы, разбитая остановка, сгоревшие Жигули
  [2, 3, 4, 8, 0, 2, 4, 8], // За котельной: столбы, остановка, Жигули, колючая проволока
  [0, 1, 8, 0, 5, 1, 0, 2], // Белая мгла: облезлый мёртвый лес, покосившиеся избы, знак
  [2, 0, 5, 8, 3, 1, 4, 2], // Последний свет: столбы, разруха, мёртвые деревья, колючка
  [8, 2, 4, 3, 8, 1, 5, 2], // Красная звезда: колючая проволока, сгоревшие машины, разруха
];
function drawWinterProp(id, x, y, d, flip, scale = 1) {
  const [sx, sy, sw, sh, width] = winterProps[id];
  const w = W * (.31 / 1.8) * width * scale * d;
  const h = (w * sh) / sw;
  if (x + w / 2 < -20 || x - w / 2 > W + 20) return;
  if (id < 6) disc(x, y, w * .30, Math.max(1.5, w * .026), '#050a1038');
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(art.winterProps, sx, sy, sw, sh, -w / 2, -h * .96, w, h);
  ctx.restore();
}
function drawWinter(g, xAt, yAt) {
  const level = sceneOf(g);
  const marks = winterLandmarks[level % winterLandmarks.length];
  ctx.save();
  const step = 2.9;
  const first = Math.floor(g.dist / step);
  for (let i = first + 33; i >= first; i--) {
    const zBase = i * step + 1.2 - g.dist;
    if (zBase < 1.8 || zBase > 98) continue;
    // Outer bleak forest of scraggly dying spruces and gnarled dead crow trees.
    for (const side of [-1, 1]) {
      const seed = (i * 53 + level * 19 + (side > 0 ? 7 : 29)) % 97;
      if (seed % 5 === 0) continue; // uneven desolate gaps instead of a neat wall
      const z = zBase + (seed % 11) * .12;
      if (z < 2 || z > 98) continue;
      const d = 6 / z;
      const treeId = level === 1 && seed % 7 === 0 ? 5 : seed % 3 === 0 ? 1 : 0;
      const scale = .92 + (seed % 9) * .045;
      const offset = 7.2 + (seed % 17) * .22;
      const x = xAt(side * offset, d), y = yAt(d);
      ctx.globalAlpha = cl((98 - z) / 54);
      drawWinterProp(treeId, x, y, d, (seed & 1) === 1, scale);
    }
    // Near roadside shoulders: pushed clear of the wide outer lanes (matching Campaign width).
    for (const side of [-1, 1]) {
      const n = i + (side > 0 ? 0 : 1);
      const seed = (n * 41 + level * 23 + (side > 0 ? 3 : 17)) % 101;
      const z = zBase + (seed % 7) * .14;
      if (z < 2 || z > 94) continue;
      const d = 6 / z;
      const major = n % 3 === 0;
      let id;
      if (major) {
        id = marks[Math.floor(n / 3 + (side < 0 ? 5 : 1)) % 8];
      } else {
        const r = seed % 10;
        if (r < 4) id = 6;        // dead thorny bush + frozen rat
        else if (r < 6) id = 7;   // dirty snowdrift + frozen stray dog (spaced naturally)
        else if (r === 6) id = 8; // barbed wire barricade
        else continue;            // bleak open dirty snowbank
      }
      const [, , , , width] = winterProps[id];
      const offset = id === 7
        ? 5.15 + (seed % 5) * .18
        : id === 6 || id === 8
          ? 4.95 + (seed % 6) * .16
          : id === 2
            ? 5.2
            : 4.5 + width * .48 + (seed % 7) * .10;
      const x = xAt(side * offset, d), y = yAt(d);
      const flip = id === 2 || id === 3 || id === 4 ? side > 0 : (seed & 1) === 1;
      ctx.globalAlpha = cl((94 - z) / 48);
      drawWinterProp(id, x, y, d, flip, id === 7 ? .92 + (seed % 4) * .06 : 1);
    }
  }
  ctx.globalAlpha = 1;
  const haze = ctx.createLinearGradient(0, H * .34, 0, H * .56);
  haze.addColorStop(0, '#5a6b7500');
  haze.addColorStop(.45, level === 3 ? '#7c8e9958' : '#53636d32');
  haze.addColorStop(1, '#313d4600');
  ctx.fillStyle = haze;
  ctx.fillRect(0, H * .34, W, H * .22);
  ctx.restore();
}

// Russian forest atlas rectangles in source pixels, followed by width in world units.
// Double birch, lichen taiga spruce, hollow gnarled oak, forester's cabin, mossy well,
// hunting watchtower, mushroom stump, fallen mossy hollow log, broken fence + glowing lantern signpost.
const forestProps = [
  [60, 4, 220, 333, 5.2], [409, 4, 205, 333, 5.6], [703, 4, 298, 333, 5.8],
  [4, 380, 333, 263, 4.8], [348, 345, 326, 333, 3.2], [717, 345, 271, 333, 4.0],
  [4, 728, 333, 249, 2.3], [345, 748, 333, 209, 3.1], [686, 686, 333, 333, 3.1],
];
const forestLandmarks = [
  [0, 8, 6, 0, 7, 1, 8, 0], // Березняк: густые берёзы, указатели с фонарём, пни, поваленные стволы
  [7, 2, 6, 8, 4, 7, 2, 6], // Гнилая колея: коряги, поваленные стволы, колодец, пни с поганками
  [3, 4, 8, 5, 1, 3, 6, 8], // Дом лесника: избы со свечой в окне, колодец, вышка, фонарь
  [1, 2, 7, 1, 5, 2, 6, 1], // Глухая чаща: вековые ели, корявые дубы, вышка, бурелом
  [8, 2, 3, 5, 8, 4, 2, 7], // Без вести: фонари с лентой, вышки, заброшенные избы, коряги
];
function drawForestProp(id, x, y, d, flip, scale = 1, alpha = 1) {
  const [sx, sy, sw, sh, width] = forestProps[id];
  const w = W * (.31 / 1.8) * width * scale * d;
  const h = (w * sh) / sw;
  if (x + w / 2 < -24 || x - w / 2 > W + 24) return;
  if (id < 6) disc(x, y, w * .34, Math.max(1.5, w * .03), '#060c0b55');
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(art.forestProps, sx, sy, sw, sh, -w / 2, -h * .95, w, h);
  // Subtle eerie warm amber glow around the forester's candle window (3) and hanging trail lantern (8).
  if ((id === 3 || id === 8) && alpha > .18) {
    const gx = id === 8 ? w * .36 : w * .04;
    const gy = id === 8 ? -h * .52 : -h * .28;
    const gr = w * (id === 8 ? .28 : .22);
    const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    glow.addColorStop(0, 'rgba(255,180,76,' + (.26 * alpha) + ')');
    glow.addColorStop(.5, 'rgba(235,126,38,' + (.09 * alpha) + ')');
    glow.addColorStop(1, 'rgba(235,126,38,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  ctx.restore();
}
function drawForest(g, xAt, yAt) {
  const level = sceneOf(g);
  const marks = forestLandmarks[level % forestLandmarks.length];
  ctx.save();
  const step = 2.5;
  const first = Math.floor(g.dist / step);
  for (let i = first + 37; i >= first; i--) {
    const zBase = i * step + 1.1 - g.dist;
    if (zBase < 1.8 || zBase > 98) continue;
    // Dense towering dark woodland wall of birches, lichen spruces and gnarled hollow oaks.
    for (const side of [-1, 1]) {
      const seed = (i * 59 + level * 29 + (side > 0 ? 11 : 37)) % 97;
      const z = zBase + (seed % 9) * .12;
      if (z < 2 || z > 98) continue;
      const d = 6 / z;
      let treeId;
      if (level === 0) treeId = seed % 5 < 3 ? 0 : 1;      // Березняк: predominantly white birches
      else if (level === 3) treeId = seed % 4 === 0 ? 2 : 1; // Глухая чаща: dark taiga spruce + hollow oaks
      else treeId = seed % 5 === 0 ? 2 : seed % 2 === 0 ? 0 : 1;
      const scale = 1.05 + (seed % 9) * .05;
      const offset = 7.0 + (seed % 15) * .22;
      const alpha = cl((98 - z) / 50);
      ctx.globalAlpha = alpha;
      drawForestProp(treeId, xAt(side * offset, d), yAt(d), d, (seed & 1) === 1, scale, alpha);
    }
    // Near muddy forest edge: pushed clear of the wide outer lanes (matching Campaign width).
    for (const side of [-1, 1]) {
      const n = i + (side > 0 ? 0 : 1);
      const seed = (n * 43 + level * 19 + (side > 0 ? 5 : 23)) % 101;
      const z = zBase + (seed % 7) * .13;
      if (z < 2 || z > 92) continue;
      const d = 6 / z;
      const major = n % 4 === 0;
      let id;
      if (major) {
        id = marks[Math.floor(n / 4 + (side < 0 ? 3 : 1)) % 8];
      } else {
        const r = seed % 10;
        if (r < 4) id = 6;       // mushroom stump + wet ferns
        else if (r < 7) id = 7;  // fallen mossy hollow log
        else if (r === 7) id = 8; // lantern signpost
        else continue;
      }
      const [, , , , width] = forestProps[id];
      const offset = id === 6 || id === 7 || id === 8
        ? 4.9 + (seed % 6) * .16
        : 4.55 + width * .46 + (seed % 7) * .10;
      // Orient lantern signposts (8) & cabins (3) so the lantern/door faces inward toward the trail.
      const flip = id === 8 ? side > 0 : id === 3 ? side < 0 : (seed & 1) === 1;
      const alpha = cl((92 - z) / 46);
      ctx.globalAlpha = alpha;
      drawForestProp(id, xAt(side * offset, d), yAt(d), d, flip, 1, alpha);
    }
  }
  ctx.globalAlpha = 1;
  // Drifting low teal swamp-mist ribbon across the damp forest horizon.
  const drift = Math.sin(g.t * .45) * W * .04;
  const haze = ctx.createLinearGradient(0, H * .34, 0, H * .59);
  haze.addColorStop(0, '#5a7e7b00');
  haze.addColorStop(.45, level === 4 ? '#7ea39e60' : '#5e827f3c');
  haze.addColorStop(1, '#263a3800');
  ctx.fillStyle = haze;
  ctx.fillRect(0, H * .34, W, H * .25);
  // Subtle dark overhanging forest canopy vignette in the upper corners.
  for (const side of [-1, 1]) {
    const cx = side < 0 ? 0 : W;
    const canopy = ctx.createRadialGradient(cx + drift * .3, 0, W * .05, cx, H * .04, W * .62);
    canopy.addColorStop(0, 'rgba(6,13,11,.62)');
    canopy.addColorStop(.55, 'rgba(8,16,14,.22)');
    canopy.addColorStop(1, 'rgba(8,16,14,0)');
    ctx.fillStyle = canopy;
    ctx.fillRect(0, 0, W, H * .42);
  }
  ctx.restore();
}

function drawForestFallback(distance, lane, bob) {
  ctx.save();
  ctx.drawImage(art.forest, 0, 0, art.forest.width, art.forest.height * .45, 0, 0, W, H * .47);
  const horizon = H * (.44 + bob);
  const step = Math.max(2, Math.round(H / 300));
  ctx.fillStyle = '#181e1c';
  ctx.fillRect(0, horizon, W, H - horizon);
  for (let y = horizon + .012 * H; y < H; y += step) {
    const d = (y - horizon) / (.37 * H);
    const span = W * .31 * 3.5 * d;
    const center = W * (.5 - .025 * lane - .05 * lane * d);
    const v = Math.abs(((6 / d + distance) / 6.2) % 2 - 1);
    ctx.globalAlpha = cl((d - .03) * 5) * .45;
    for (let x = center - span / 2 - Math.ceil(center / span) * span; x < W; x += span)
      ctx.drawImage(art.soil, 0, v * 509, 512, 3, x, y, span + 1, step + 1);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// Canvas fallback: overlap two forward passes around the same vanishing
// point. The outgoing layer fades completely before its scale resets.
function drawRouteFallback(location, travel, lane, bob, level = 0) {
  if (location === 'snow') return drawWinterFallback(level, travel, lane, bob);
  if (location === 'forest') return drawForestFallback(travel, lane, bob);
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

// The standing foot stays planted as the other boot swings toward the belt.
function drawSideKick(frame, x, y, height, side) {
  const img = art.kick, cell = img.width / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side, 1);
  disc(0, 0, height * .16, height * .028, '#02071299');
  ctx.rotate([0, .06, .16, .21][frame]);
  const foot = [.21, .22, .26, .26][frame];
  ctx.drawImage(img, (frame % 2) * cell + 1, (frame >> 1) * cell + 1,
    cell - 2, cell - 2, -foot * height, -height, height, height);
  ctx.restore();
}

function drawDisarm(g, unit, xAt, py) {
  const age = g.t - g.kick.at;
  if (age > 1.8) return;
  const side = Math.sign(g.kick.playerX - g.kick.x);
  const x = xAt(g.kick.x, 1), belt = xAt(g.kick.playerX, 1);
  ctx.save();
  if (age < .4) {
    const u = age / .4;
    ctx.globalAlpha = cl((1 - u) * 2);
    drawSideKick(age < .12 ? 3 : age < .21 ? 2 : age < .29 ? 1 : 0,
      x - side * unit * .12 * u, py + unit * .7 * u * u, unit * (1 + .35 * u), side);
    ctx.save();
    ctx.translate(belt + side * unit * 1.6 * u, py - unit * (.49 + 1.9*u - 2.8*u*u));
    ctx.rotate(side * u * tau);
    drawHeldGun(g.weapon, unit * 1.65, 0);
    ctx.restore();
  }
  ctx.globalAlpha = cl((1.8 - age) * 3);
  ctx.fillStyle = '#19080bda';
  ctx.fillRect(W*.11, H*.37, W*.78, W*.1);
  ctx.fillStyle = '#ffac84';
  ctx.font = 'bold ' + W*.037 + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ОРУЖИЕ ВЫБИТО ДО ФИНИША', W/2, H*.37+W*.064);
  ctx.restore();
}

function drawStomp(x, y, d, u) {
  const radius = W * (.18*d + .72*u);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = (1-u)**2;
  ctx.strokeStyle = '#cff4ff';
  ctx.lineWidth = 2 + 5*u;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius, radius*.21, 0, 0, tau);
  ctx.stroke();
  for (let i=0; i<56; i++) {
    const a = i * 2.4, r = radius * (.5 + (i%9)*.08);
    const lift = W * u * (1-u) * (.22 + (i%7)*.09);
    const size = W * (.004 + (i%5)*.003);
    disc(Math.cos(a)*r, Math.sin(a)*r*.21 - lift, size, size*.78, '#e8faffdc');
  }
  ctx.restore();
}
// Canvas fallback. Draw nested rings far to near using the shader’s projection.
// Source and destination edges share d, so no separate wall/ceiling scrolling.
function drawWardFallback(travel, lane, bob) {
  const img = art.ward, w = img.width, h = img.height;
  const cx = W * (.5 - .025 * lane), cy = H * (.44 + bob);
  const left = W * (.5 + .05 * lane), right = W - left;
  const top = H * .34, bottom = H * .37;
  const step = 1.4 / Math.max(top, bottom, left, right);
  ctx.save();
  ctx.fillStyle = '#0c1012';
  ctx.fillRect(0, 0, W, H);
  for (let d = .085; d < 1.6; d += step) {
    const r = .48 / (1 + Math.abs((travel + 6 / d) % 20 - 10) * .088);
    const sx = (.49 - r) * w, sy = (.53 - 1.06 * r) * h;
    const sw = 2 * r * w, sh = 1.99 * r * h;
    const x = cx - left * d, y = cy - top * d;
    const dw = W * d, dh = (top + bottom) * d;
    ctx.drawImage(img, sx, sy, sw, 1, x, y, dw, top * step + 1);
    ctx.drawImage(img, sx, sy + sh - 1, sw, 1, x, y + dh - bottom * step - 1, dw, bottom * step + 1);
    ctx.drawImage(img, sx, sy, 1, sh, x, y, left * step + 1, dh);
    ctx.drawImage(img, sx + sw - 1, sy, 1, sh, x + dw - right * step - 1, y, right * step + 1, dh);
  }
  // Apply the distance haze once. Adjacent strips intentionally overlap.
  ctx.translate(cx, cy);
  ctx.scale(W * .50, H * .36);
  const haze = ctx.createRadialGradient(0, 0, .13, 0, 0, .68);
  haze.addColorStop(0, '#0c1012');
  haze.addColorStop(1, '#0c101200');
  ctx.fillStyle = haze;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}
function world(g) {
  const stomp = g.stomp ? cl((g.t - g.stomp.at) / .42) : 1;
  const shake = stomp < 1 && !reducedMotion.matches
    ? .011 * Math.sin(stomp * 23) * (1-stomp)**2 : 0;
  const cycle = (g.t - g.endT) * cl(1.36 + g.lv.speed * 0.04, 1.7, 2.25),
    stride = cycle * tau,
    bob = Math.cos(stride * 2) * 0.0026 + shake,
    lane = g.px / 1.8;
  ctx.clearRect(0, 0, W, H);
  const location = g.lv.area || 'alley';
  const travel = location === 'alley' ? g.dist * .38 : g.dist;
  if (drawYard) drawYard(travel, lane, bob, location, sceneOf(g));
  else if (location === 'ward') drawWardFallback(travel, lane, bob);
  else if (location !== 'alley') drawRouteFallback(location, travel, lane, bob, sceneOf(g));
  else ctx.drawImage(art[location], -W * (0.05 + 0.03 * lane), H * (-0.05 + bob), W * 1.1, H * 1.1);
  const depth = (z) => 6 / (z - PZ + 6);
  const xAt = (x, d) => W * (0.5 - 0.025 * lane + ((x / 1.8) * 0.31 - lane * 0.05) * d);
  const yAt = (d) => H * (0.44 + bob + 0.37 * d);
  const unit = Math.min(W * 0.46, H * 0.218);
  if (location === 'snow') {
    if (sceneOf(g) === 0) {
      // Bridge the fixed gap in the skyline and the moving vanishing point.
      const x = xAt(0, 0), y = yAt(0), radius = W * .15;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, '#e1f6ffff');
      glow.addColorStop(.32, '#b8daed99');
      glow.addColorStop(1, '#91bad600');
      ctx.fillStyle = glow;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    drawWinter(g, xAt, yAt);
  }
  if (location === 'forest') drawForest(g, xAt, yAt);
  for (const x of [-0.9, 0.9]) {
    line(xAt(x, 0.1), yAt(0.1), xAt(x, 1.6), yAt(1.6), '#fff3', 1);
    for (let i = 0; i < 36; i++) {
      const a = 4 + i * 1.6 - (g.dist % 1.6),
        d = 6 / a,
        e = 6 / (a + 0.52);
      line(xAt(x, d), yAt(d), xAt(x, e), yAt(e), '#fff6', d * 2);
    }
  }
  if (location === 'ward') wardFallenStretchers(g, depth, xAt, yAt, unit);
  drawOrder.length = 0;
  for (const trap of g.crackers) if (trap.wz - g.dist < 76) drawOrder.push(trap);
  for (const th of g.things) {
    const z = th.wz - g.dist;
    if (!th.taken && z >= 0.4 && z < 76 && (th.rolling || !(th.dieT >= 0.5))) drawOrder.push(th);
  }
  for (const th of drawOrder.sort(farFirst)) {
    const z = th.wz - g.dist;
    const d = depth(z),
      x = xAt(th.x, d),
      y = yAt(d);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = cl((76 - z) / 42);
    if (th.type === 'cracker') {
      const s = unit * d;
      disc(0, 0, s * .32, s * .08, '#ff351b77');
      ctx.strokeStyle = '#ffb440';
      ctx.lineWidth = Math.max(1, s * .015);
      ctx.stroke();
      for (let i = -1; i <= 1; i++) {
        ctx.save();
        ctx.translate(i * s * .065, -s * .11);
        ctx.rotate(i * .29);
        drawCracker(s * .23, g.t + i);
        ctx.restore();
      }
    } else if (th.coin) {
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
    } else if (th.type === 'maiden' && !g.disarmed && th.dieT < 0 && g.t >= g.until.slow &&
        g.t >= g.until.shield && z > PZ && z < PZ + 9 && Math.abs(th.x - g.px) < 2.7) {
      const frame = z - PZ > 6 ? 0 : z - PZ > 3 ? 1 : 2;
      drawSideKick(frame, 0, 0, unit * d * (1 + .19 * (z-PZ)/9), -Math.sign(th.x));
    } else {
      const h = unit * d * (th.type === 'bear' ? 1 : th.fat ? 1.5 : 1.19);
      if (th.aim > 0 && th.dieT<0) {
        const endX=xAt(th.x,1)-x, endY=yAt(1)-y;
        line(0,0,endX,endY,'#ff372d55',W*.13);
        line(0,-h*.75,endX,endY-unit*.6,'#ff7064',2);
      }
      if (th.emerged != null) {
        const u=cl((g.t-th.emerged)/.32);
        ctx.translate((xAt(th.origin,d)-x)*(1-u),0);
        ctx.scale(.35+.65*u,.35+.65*u);
      }
      if (g.t<g.curseUntil && th.dieT<0) {
        ctx.strokeStyle='#b9ff6ec9';
        ctx.lineWidth=2;
        ctx.beginPath();
        ctx.ellipse(0,-h*.51,h*.38,h*.56,0,0,tau);
        ctx.stroke();
      }
      if (th.changedAt != null && g.t-th.changedAt < .32) {
        const u = (g.t-th.changedAt)/.32;
        disc(0,-h*.55,h*.46,h*.56,'rgba(255,118,22,'+(.78*(1-u))+')');
        ctx.scale(1+u*.16,1+u*.16);
      }
      if (th.windup && th.dieT < 0) {
        line(0,0,xAt(th.x,1)-x,yAt(1)-y,'#fa3a2366',W*.13);
        wardWarning(0,-h*1.1,'РЫВОК','#ff785a');
      }
      if (g.t-th.healed < .65) {
        const cy=-h*(1.16+(g.t-th.healed)*.32);
        line(-h*.11,cy,h*.11,cy,'#5aff94',h*.065);
        line(0,cy-h*.11,0,cy+h*.11,'#5aff94',h*.065);
      }
      drawEnemy(th, g.t + g.extraStride, h, th.type === 'bear' ? h : th.fat ? W * 0.62 * d : (h * 2) / 3, g.delivery, location);
    }
    ctx.restore();
  }
  if (stomp < 1) {
    const d = depth(g.stomp.wz - g.dist);
    drawStomp(xAt(g.stomp.x, d), yAt(d), d, stomp);
  }
  if (location === 'ward') {
    wardGates(g, depth, xAt, yAt, unit);
    wardReviveArcs(g, depth, xAt, yAt, unit);
    wardDoor(g, depth, xAt, yAt, unit);
  }
  const shot = g.delivery;
  if (shot) {
    const gifts = shot.owner.type === 'frost';
    ctx.save();
    if (warningVisible(shot)) {
      ctx.fillStyle = '#ff370070';
      for (const target of shot.targets)
        ctx.fillRect(xAt(target, 1) - W * 0.135, H * 0.56, W * 0.27, H * 0.29);
    }
    ctx.fillStyle = '#ffcf36';
    ctx.font = 'bold ' + W * 0.043 + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(shot.owner.type === 'addict' ? '⚠  ШПРИЦ · УВЕРНИСЬ' : shot.owner.type === 'cleaner' ? '⚠  ТРЯПКА · УВЕРНИСЬ' : shot.owner.type === 'pyro' ? '⚠  ФЕЙЕРВЕРК · УВЕРНИСЬ' : gifts ? '⚠  ПОДАРКИ · УВЕРНИСЬ' : shot.owner.type === 'drunk' ? '⚠  БУТЫЛКА · УВЕРНИСЬ' : '⚠  РЮКЗАК · УВЕРНИСЬ', W / 2, H * 0.32);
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
  if (!g.disarmed) drawHeldGun(g.weapon, unit, recoil);
  ctx.restore();
  const mx = pivotX + handX * Math.cos(lean) - handY * Math.sin(lean),
    my = pivotY + handX * Math.sin(lean) + handY * Math.cos(lean);
  shots(g, mx, my, unit, depth, xAt, yAt);
  if (g.snowman) {
    const u = cl((g.t - g.snowman.start) / .55);
    const size = unit * (.57 + 4.6*u*u);
    const x = xAt(g.snowman.x, .79) * (1-u) + W*.5*u;
    const y = H*(.73 - .24*Math.sin(Math.PI*u) - .22*u) + size*.83*u;
    drawPile(4, x, y, size);
  }
  for (const ball of g.snowballs) {
    const u = cl(1 - (ball.impact - g.t) / .6);
    const d = depth(PZ + ball.distance);
    const x = (xAt(ball.from, d) - unit*d*.17) * (1-u) + ball.x*W*u;
    const y = (yAt(d) - unit*d*.73) * (1-u) + ball.y*H*u - H*.13*Math.sin(Math.PI*u);
    const r = unit * (.1*d + .29*u**4);
    if (ball.kind === 'rag') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(u * tau * 1.4);
      drawRag(r * 2.4, r * 2.7);
      for (let i = 0; i < 6; i++) disc(Math.sin(i * 4 + u * 8) * r * 1.1, Math.cos(i * 3) * r * 1.1, r * .14, r * .22, '#ccb034cc');
      ctx.restore();
    } else {
      disc(x, y, r, r, '#bdd6eb');
      disc(x-r*.1, y-r*.12, r*.86, r*.85, '#f4fbff');
      ctx.drawImage(art.splat, x-r*1.35, y-r*1.35, r*2.7, r*2.7);
    }
  }
  if (g.kick) drawDisarm(g, unit, xAt, py);
  if (shot?.launched) {
    const u = cl((shot.age - shot.aim) / shot.flight);
    const d = depth(PZ + shot.distance * (1 - u));
    const gifts = shot.owner.type === 'frost';
    const pyro = shot.owner.type === 'pyro';
    const y = pyro ? yAt(d) - unit * d * (.99 - .4 * u + .19 * Math.sin(u * 13))
      : yAt(d) - unit * d * ((gifts ? .91 : 1.24) - (gifts ? .32 : .65) * u + 1.6 * Math.sin(Math.PI * u));
    const size = unit * d * (gifts ? .3 + .24 * u : .64);
    for (const target of shot.targets) {
      const side = target === shot.targets[0] ? -1 : 1;
      const x = xAt(shot.owner.x * (1 - u) + target * u, d);
      ctx.save();
      ctx.translate(x + (gifts ? side * unit * d * .26 * (1 - u) : 0), y);
      if (pyro) {
        ctx.rotate(Math.sin(u * 15) * .35);
        for (let i = 0; i < 15; i++) {
          const f = (u * 5 + i * .618) % 1;
          const dx = Math.sin(i * 7) * size * f * .43;
          const dy = -size * (.45 + f * 1.24);
          line(dx, dy, dx * 1.1, dy - size * .14, i % 2 ? '#ff8029' : '#ffe992', size * .04 * (1-f));
        }
        drawCracker(size * .8, g.t);
      } else {
        ctx.rotate(u * tau * (gifts ? side : 1));
        if (wardTypes[shot.owner.type]) wardProjectile(shot.owner.type, size);
        else if (shot.owner.type === 'drunk') ctx.drawImage(vodka, -size / 6, -size / 2, size / 3, size);
        else ctx.drawImage(gifts ? art.gift : art.pack, -size / 2, -size / 2, size, size);
      }
      ctx.restore();
    }
  }
  drawPowers(g, px, py, unit, depth, xAt, yAt);
  const light = ctx.createRadialGradient(px, H * 0.57, W * 0.18, px, H * 0.57, H * 0.62);
  light.addColorStop(0, 'transparent');
  light.addColorStop(1, 'rgba(2,6,9,' + (0.55 + g.lv.dark * 0.48) + ')');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  muzzleFlash(g, mx, my, unit);
  flames(g, mx, my, unit, depth, xAt, yAt);
  if (g.danger > 0) {
    const pulse = ctx.createRadialGradient(W / 2, H / 2, W * 0.32, W / 2, H / 2, H * 0.57);
    pulse.addColorStop(0, 'transparent');
    pulse.addColorStop(1, 'rgba(193,0,0,' + g.danger * (0.4 + 0.22 * Math.sin(10 * g.t)) + ')');
    ctx.fillStyle = pulse;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.beginPath();
  const rain = location === 'forest';
  const indoor = location === 'ward';
  const windSpeed = indoor ? .008 : g.lv.area ? 0.07 + sceneOf(g) * 0.03 : 0.016;
  for (let i = 1; i <= (indoor ? 20 : g.lv.area ? 76 + 16 * sceneOf(g) : 88); i++) {
    const f = ((i % 7) + 2) / 9,
      r = f * 1.5;
    const x = ((i * 0.618 + g.t * windSpeed + Math.sin(g.t + i) * 0.017) % 1) * W;
    const y = ((i * 0.371 + g.t * (rain ? 1.3 : indoor ? .025 : 0.15) * f) % 1) * H;
    if (rain) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + 2 * f, y + 18 * f);
      continue;
    }
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, tau);
  }
  if (rain) {
    ctx.strokeStyle = '#c1d9e444';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else {
    ctx.fillStyle = '#fff6';
    ctx.fill();
  }
  if (location==='forest' && g.state==='run') forestEffects(g,depth,xAt,yAt,unit);
  if (location === 'ward' && g.state === 'run') wardEffects(g, depth, xAt, yAt, unit);
  else if (g.state === 'run' && g.t < g.laneLockUntil) {
    const left = g.laneLockUntil - g.t;
    ctx.save();
    ctx.fillStyle = '#061729da';
    ctx.fillRect(W * .19, H * .27, W * .62, W * .092);
    ctx.fillStyle = '#a0eaff';
    ctx.fillRect(W * .19, H * .27 + W * .092, W * .62 * left / 5, 3);
    ctx.font = 'bold ' + W * .038 + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('❄  СМЕНА ПОЛОСЫ ЧЕРЕЗ ' + Math.ceil(left) + ' С', W / 2, H * .27 + W * .06);
    ctx.restore();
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
function drawCracker(size, t) {
  ctx.save();
  ctx.scale(size, size);
  ctx.fillStyle = '#be1721';
  ctx.fillRect(-.17, -.5, .34, 1);
  ctx.fillStyle = '#ffca50';
  for (const y of [-.42, -.1, .22]) ctx.fillRect(-.17, y, .34, .12);
  line(0, -.5, .1, -.72, '#341912', .05);
  disc(.1, -.72, .24, .24, '#ff8b2966');
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4 + t * 5, r = .15 + (t * 6 + i * .38) % 1 * .44;
    line(.1, -.72, .1 + Math.cos(angle) * r, -.72 + Math.sin(angle) * r, '#ffdf62', .035);
  }
  disc(.1, -.72, .09, .09, '#fff');
  ctx.restore();
}
function scream(t, w, h, killer, location) {
  ctx.fillStyle = '#200306';
  ctx.fillRect(0, 0, w, h);
  const shake = Math.sin(t * 90) * 9;
  if (wardTypes[killer]) return wardScare(t,killer,shake);
  if (woodland.has(killer)) {
    const img = art[killer], cw = img.width / 8, ch = img.height / 6;
    const size = w*(1.55+cl(t/.25)*.87);
    ctx.save();
    ctx.translate(w/2+shake,h*.08);
    ctx.drawImage(img,1,1,cw-2,ch*.6,-size/2,0,size,size*1.2);
    ctx.restore();
    return;
  }
  if (killer === 'cracker' || killer === 'firework') {
    const y = h * (killer === 'cracker' ? .81 : .48);
    const r = h * (.05 + 1.3 * t);
    const burst = ctx.createRadialGradient(w / 2, y, 0, w / 2, y, r);
    burst.addColorStop(0, '#fffada');
    burst.addColorStop(.24, '#ffbb29');
    burst.addColorStop(.55, '#f5370b');
    burst.addColorStop(1, '#36030700');
    ctx.save();
    ctx.globalAlpha = cl(1 - t / .8);
    ctx.fillStyle = burst;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 82; i++) {
      const a = i * 2.4, len = r * (.6 + (i % 9) * .2);
      const x = Math.cos(a) * len, v = Math.sin(a) * len + t * t * h * .7;
      line(w/2+x*.72, y+v*.72, w/2+x, y+v, i%2 ? '#ffeb84' : '#ff6121', 1+i%4);
    }
    ctx.restore();
    return;
  }
  if (killer === 'bear') {
    // Spring forward from below, then recoil on impact and snap at the lens.
    const jump = cl(t / .16);
    const impact = Math.max(0, t - .16);
    const kick = Math.sin(impact * 38) * Math.exp(-impact * 5);
    ctx.save();
    ctx.translate(w * .5 + shake, h * (.52 + .26 * (1 - jump) - .1 * Math.sin(Math.PI * jump) + .05 * kick));
    ctx.rotate(.1 * kick - .13 * (1 - jump));
    if (jump < 1) {
      const size = w * (.84 + 2.2 * jump * jump);
      ctx.translate(0, size * .42);
      ctx.drawImage(art.bearLeap, -size / 2, -size, size, size);
    } else {
      const size = Math.max(w, h / 1.5) * (1.14 + .26 * kick + .8 * impact);
      ctx.drawImage(art.bearFace, -size / 2, -size * (.64 + .32 * impact), size, size * 1.5);
    }
    ctx.restore();
    return;
  }
  if (killer === 'sled') {
    const width = w * (1.3 + 2.8 * cl(t / .24));
    ctx.drawImage(art.sled, (w - width) / 2 + shake, h * .32 - width * .20,
      width, width * art.sled.height / art.sled.width);
    return;
  }
  if (killer === 'janitor') {
    const img = art.janitor, cw = img.width / 8, chh = img.height / 6;
    const size = w * (3.4 + 2.8 * cl(t/.24));
    ctx.drawImage(img, 1, 1, cw - 2, chh - 2, (w-size)/2+shake, h*.39-size*.18, size, size);
    return;
  }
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
  if (killer === 'bigfoot' || killer === 'courier' || killer === 'drunk' || killer === 'frost' || killer === 'pyro' || killer === 'skier' || killer === 'maiden') {
    const portrait = art[killer + 'Face'];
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
  const img = (killer === 'walker' && location === 'forest' && art.forestFace) ||
      (killer === 'walker' && location === 'snow' && art.snowFace) ||
      (killer === 'babka' && art.babka) || (killer === 'runner' && art.sprinter) || art.zombie,
    width = w * (1.55 + t * 0.8);
  ctx.drawImage(img, (w - width) / 2 + shake, 0, width, width * 1.5);
}
