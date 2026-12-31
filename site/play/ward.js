'use strict';
// Pixel bounds, face centre and leg split in the transparent 1254px atlas.
const wardFrames = {
  patient: [30, 5, 360, 617, 217, 80, 367],
  addict: [436, 0, 384, 623, 628, 111, 382],
  cleaner: [836, 0, 418, 617, 1047, 103, 491],
  doctor: [27, 627, 409, 627, 227, 728, 967],
  nurse: [446, 626, 368, 623, 637, 735, 1060],
  surgeon: [836, 626, 413, 628, 1047, 723, 1104],
};
function wardSprite(th, time, height, shot) {
  const [x,y,w,h,face,,hip] = wardFrames[th.type];
  const stride = (time * (1.05 + th.v*.095) + th.seed) * tau;
  const step = Math.sin(stride), dead = cl(th.dieT/.5);
  const aim = shot?.owner === th && !shot.launched ? shot.age/shot.aim : 0;
  ctx.globalAlpha *= 1-dead;
  disc(0,0,height*.22,height*.036,'#000a');
  ctx.rotate(dead*1.35 + th.hitT*1.3 + .03*step + (th.tx-th.x)*.13 - aim*.16);
  const size = height / h;
  ctx.scale(size,size);
  const rise = 10*step*step + (th.windup ? 45 : 0) - aim*25;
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
function wardScare(time, type, shake) {
  const [x,y,w,h,fx,fy] = wardFrames[type];
  const k = Math.max(W/185,H/405)*(1.1+cl(time/.24)*1.12);
  ctx.drawImage(art.wardCast,x,y,w,h,W/2+shake-(fx-x)*k,H*.38-(fy-y)*k,w*k,h*k);
}
function drawRag(w,h) {
  ctx.drawImage(art.wardProps,199,585,870,669,-w*.5,-h*.4,w,h*.8);
}
function drawMopHead(unit) {
  ctx.save();
  ctx.scale(unit,unit);
  ctx.beginPath();
  ctx.moveTo(-.05,.61); ctx.lineTo(.14,.61);
  ctx.lineTo(.14,.99); ctx.lineTo(-.14,.99);
  ctx.lineTo(-.14,.85);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(art.wardCast,1124,426,130,179,-.14,.61,.28,.38);
  ctx.restore();
}
function wardProjectile(type, s) {
  if (type === 'addict') {
    ctx.scale(s,s);
    line(0,-.55,0,-.24,'#edf4ff',.016);
    line(0,.12,0,.42,'#a5bac1',.066);
    line(-.11,.42,.11,.42,'#e1e9ee',.04);
    line(-.16,.22,.16,.22,'#acb8b2',.04);
    ctx.shadowColor='#adff24';
    ctx.shadowBlur=10;
    ctx.fillStyle='#bed2c8';
    ctx.fillRect(-.09,-.26,.18,.48);
    ctx.fillStyle='#91ff13';
    ctx.fillRect(-.075,-.22,.15,.39);
    ctx.shadowBlur=0;
    for(let i=0;i<6;i++) line(-.075,i*.06-.18,-.02,i*.06-.18,'#224831',.013);
  } else {
    drawRag(s*.7,s*.82);
    for(let i=0;i<8;i++) disc(Math.sin(i*4)*s*.4,Math.cos(i*3)*s*.42,s*.035,s*.06,'#dcc342cc');
  }
}
function wardWarning(x, y, text, color) {
  ctx.save();
  ctx.font='bold '+Math.max(11,W*.034)+'px sans-serif';
  ctx.textAlign='center';
  ctx.fillStyle='#090608de';
  const w = ctx.measureText(text).width + 20;
  ctx.fillRect(x-w/2,y-17,w,25);
  ctx.fillStyle=color;
  ctx.fillText(text,x,y);
  ctx.restore();
}
function wardDoor(g,depth,xAt,yAt,unit) {
  const hand = g.hand;
  if (!hand || g.t < g.until.slow) return;
  const gap = hand.door-g.dist-6, eta = gap/g.lv.speed;
  if (eta>1.45 || gap < -2.6) return;
  const d = depth(PZ+gap), side = hand.side;
  const reach = cl((1.25-eta)/.8);
  const wall = xAt(side*1.8*.50/.31,d), y=yAt(d)-unit*d*.58;
  if (!hand.passed) {
    ctx.fillStyle='#e6432338';
    ctx.fillRect(xAt(side*1.8,1)-W*.135,H*.58,W*.27,H*.26);
    wardWarning(W*.5,H*.23,side<0?'← РУКА СЛЕВА':'РУКА СПРАВА →','#ff946e');
  }
  ctx.save();
  ctx.translate(wall,y);
  ctx.scale(-side*unit*d,unit*d);
  const reachWidth=.84*reach;
  ctx.rotate(.09*Math.sin(g.t*11));
  // Reveal the fingers first, keeping the sleeve behind the jamb.
  if (reachWidth > 0) ctx.drawImage(art.wardProps,1229*(1-reach),0,1229*reach,580,
    0,-.21,reachWidth,.40);
  ctx.restore();
}
function wardMop(g,unit,xAt,py) {
  const u = (g.t-g.mop.at)/.46;
  if (u>1) return;
  const side=Math.sign(g.mop.playerX-g.mop.x);
  ctx.save();
  ctx.translate(xAt(g.mop.x,1),py-unit*.6);
  ctx.scale(side,1);
  ctx.rotate(-2.7+u*2.35);
  line(0,-unit*.35,0,unit*.68,'#946036',unit*.035);
  drawMopHead(unit);
  ctx.restore();
  ctx.save();
  ctx.translate(xAt(g.mop.playerX,1)+side*unit*1.4*u,py-unit*(.55+1.25*u-2.25*u*u));
  ctx.rotate(side*u*tau);
  drawHeldGun(g.weapon,unit*1.5,0);
  ctx.restore();
}
const tripBuffer = document.createElement('canvas');
function wardEffects(g) {
  if (g.t < g.tripUntil) {
    const f=cl(g.tripUntil-g.t)*cl((5-g.tripUntil+g.t)*5);
    ctx.save();
    if (!reducedMotion.matches) {
      // Snapshot at half resolution once. Do not feed previous frames back into the effect.
      const w=Math.ceil(W*.65),h=Math.ceil(H*.65);
      if (tripBuffer.width!==w || tripBuffer.height!==h) {
        tripBuffer.width=w; tripBuffer.height=h;
      }
      const c=tripBuffer.getContext('2d');
      c.clearRect(0,0,w,h);
      if (drawYard) c.drawImage(yard,0,0,w,h);
      c.drawImage(cv,0,0,w,h);
      ctx.globalCompositeOperation='screen';
      for(const sign of [-1,1]) {
        c.globalCompositeOperation='source-atop';
        c.fillStyle=sign<0?'#ab00ef65':'#00e7af75';
        c.fillRect(0,0,w,h);
        c.globalCompositeOperation='source-over';
        ctx.globalAlpha=.36*f;
        ctx.save();
        ctx.translate(W*.5,H*.5);
        ctx.rotate(sign*.064*Math.sin(g.t*4)*f);
        const zoom = 1+f*(.17+.08*Math.cos(g.t*5+sign));
        ctx.scale(zoom,zoom);
        ctx.drawImage(tripBuffer,-W*.5+sign*W*.05*f,-H*.5,W,H);
        ctx.restore();
      }
    }
    ctx.globalAlpha=f;
    const aura=ctx.createRadialGradient(W/2,H*.55,W*.18,W/2,H*.55,H*.57);
    aura.addColorStop(0,'#00000000');
    aura.addColorStop(.64,'#51fb62aa');
    aura.addColorStop(1,'#a722ffcf');
    ctx.fillStyle=aura;
    ctx.fillRect(0,0,W,H);
    ctx.restore();
    wardWarning(W/2,H*.18,'ИНТОКСИКАЦИЯ · '+Math.ceil(g.tripUntil-g.t)+' С','#b7ff54');
  }
  if (g.t < g.ragUntil) {
    const age=3+g.t-g.ragUntil;
    ctx.save();
    ctx.globalAlpha=.88*cl(3-age);
    ctx.translate(W*.54,H*(.38+.035*age*age));
    for(let i=0;i<32;i++) {
      const r=W*(.06+i%7*.05);
      disc(r*Math.cos(i*7),r*Math.sin(i*7),W*.029,W*(.032+age*.014),'#a18324aa');
    }
    ctx.rotate(.4);
    drawRag(W*.56,W*.67);
    ctx.restore();
  }
  if (g.mop) wardWarning(W/2,H*.87,'ОРУЖИЕ ВЫБИТО · '+Math.ceil(3+g.mop.at-g.t)+' С','#ffd679');
  if (g.t < g.laneLockUntil) wardWarning(W/2,H*.29,'СХВАТИЛИ!','#ff785a');
}
