import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import 'game.dart';
import 'weapons.dart';

double hsh(int n) {
  final x = math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - x.floorToDouble();
}

double cl(double v, [double a = 0, double b = 1]) => v < a ? a : (v > b ? b : v);
Color fa(Color c, double o) => c.withAlpha((cl(o) * 255).round());

/// То, что светится в темноте: глаза зомби, монетки, вспышки.
class _Glow {
  _Glow(this.o, this.r, this.c, this.a, {this.halo = 0, this.oval, this.line});
  final Offset o;
  final double r, a, halo;
  final Color c;
  final Rect? oval;
  final Offset? line;

  void draw(Canvas cv) {
    if (halo > 0) {
      cv.drawCircle(o, halo,
          Paint()..shader = ui.Gradient.radial(o, halo, [fa(c, 0.5 * a), fa(c, 0)]));
    }
    final l = line;
    if (l != null) {
      cv.drawLine(o, l, Paint()
        ..color = fa(c, a)
        ..strokeWidth = math.max(1.5, r)
        ..strokeCap = StrokeCap.round);
      return;
    }
    final ov = oval;
    if (ov != null) {
      cv.drawOval(ov, Paint()..color = fa(c, a));
      cv.drawOval(ov.deflate(math.min(ov.width, ov.height) * 0.2),
          Paint()..color = fa(const Color(0xFFE09A1A), a));
    }
    if (r > 0) {
      cv.drawCircle(o, r, Paint()..color = fa(Color.lerp(c, Colors.white, 0.45)!, a));
    }
  }
}

/// Рисует весь мир: небо, пятиэтажки, гаражи, забор с колючкой, снег, зомби.
class WorldPainter extends CustomPainter {
  WorldPainter(this.g, Listenable repaint) : super(repaint: repaint);
  final Game g;

  static const double camH = 3.0, z0 = 1.0, zFar = 72.0, playerZ = Game.playerZ;
  double w = 0, h = 0, cx = 0, hor = 0, f = 0, camX = 0;
  Color fogC = Colors.black;
  final List<_Glow> glows = [];

  double k(double z) => f / (z + z0);
  Offset p(double x, double y, double z) {
    final s = k(z);
    return Offset(cx + (x - camX) * s, hor + (camH - y) * s);
  }

  double fz(double z) => cl((z - 5) / (zFar - 5)) * 0.93;
  Color fog(Color c, double z) => Color.lerp(c, fogC, fz(z))!;
  double lw(double m, double z) => math.max(0.6, m * k(z));

  Path quad(double x, double y0, double y1, double a, double b) {
    final p1 = p(x, y0, a), p2 = p(x, y1, a), p3 = p(x, y1, b), p4 = p(x, y0, b);
    return Path()
      ..moveTo(p1.dx, p1.dy)
      ..lineTo(p2.dx, p2.dy)
      ..lineTo(p3.dx, p3.dy)
      ..lineTo(p4.dx, p4.dy)
      ..close();
  }

  @override
  void paint(Canvas c, Size size) {
    w = size.width;
    h = size.height;
    cx = w / 2;
    hor = h * 0.34;
    f = w * 0.9;
    camX = g.playerX * 0.6;
    glows.clear();
    final dk = g.lv.dark;
    fogC = Color.lerp(const Color(0xFF7A3E1E), const Color(0xFF2A1018), dk)!;

    _sky(c, dk);
    _buildings(c);
    c.drawRect(Rect.fromLTWH(0, hor, w, h - hor),
        Paint()..color = Color.lerp(const Color(0xFF1C1412), fogC, 0.25)!);
    final zEnd = g.demo ? 1e9 : g.lv.length - g.dist + 6;
    _trees(c, zEnd);
    _road(c, zEnd);
    if (zEnd < zFar) _finish(c, zEnd);
    _sides(c, zEnd);
    _actors(c);
    _shots(c);
    _dark(c, dk);
    for (final gl in glows) {
      gl.draw(c);
    }
    _danger(c);
  }

  void _sky(Canvas c, double dk) {
    final top = Color.lerp(const Color(0xFF1A0E0C), const Color(0xFF07040A), dk)!;
    final mid = Color.lerp(const Color(0xFF5C2E16), const Color(0xFF2A1016), dk)!;
    c.drawRect(Rect.fromLTWH(0, 0, w, hor + 1),
        Paint()..shader = ui.Gradient.linear(Offset.zero, Offset(0, hor), [top, mid, fogC], const [0.0, 0.6, 1.0]));
  }

  // Пятиэтажки на горизонте
  void _buildings(Canvas c) {
    final col = Color.lerp(const Color(0xFF231614), fogC, 0.3)!;
    for (int i = 0; i < 10; i++) {
      final bw = w * (0.15 + hsh(i) * 0.1);
      final x = -w * 0.1 + i * w * 0.125 - camX * 4;
      final top = hor - h * (0.06 + hsh(i + 20) * 0.07);
      c.drawRect(Rect.fromLTRB(x, top, x + bw, hor + 1), Paint()..color = col);
      const fl = 5;
      final fh = (hor - top) / fl;
      final n = math.max(3, (bw / (w * 0.028)).floor());
      final cw = bw / n;
      for (int r = 0; r < fl; r++) {
        for (int q = 0; q < n; q++) {
          final hv = hsh(i * 131 + r * 17 + q * 3);
          if (hv > 0.78) {
            final on = (hv > 0.97 && math.sin(g.t * 13 + i) > 0.6) ? 0.15 : 0.8;
            c.drawRect(Rect.fromLTWH(x + q * cw + cw * 0.3, top + r * fh + fh * 0.3, cw * 0.4, fh * 0.42),
                Paint()..color = fa(const Color(0xFFFFC46A), on));
          }
        }
      }
    }
  }

  // Голые деревья за гаражами и за забором
  void _trees(Canvas c, double zEnd) {
    const sp = 4.5;
    final base = (g.dist / sp).floor();
    final pt = Paint()
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    for (int j = 17; j >= 0; j--) {
      final idx = base + j;
      for (int sd = 0; sd < 2; sd++) {
        final seed = idx * 2 + sd;
        final z = idx * sp - g.dist + hsh(seed + 5) * sp;
        if (z < 0.6 || z > zFar || z > zEnd) continue;
        final side = sd == 0 ? -1.0 : 1.0;
        final x = side * (4.0 + hsh(seed) * 4.0);
        final b = p(x, 0, z);
        final top = p(x - side * (0.5 + hsh(seed + 2) * 2.0), 7 + hsh(seed + 1) * 6, z);
        pt.color = fog(const Color(0xFF140D0C), z);
        pt.strokeWidth = lw(0.3, z);
        c.drawLine(b, top, pt);
        for (int i = 0; i < 8; i++) {
          final o = Offset.lerp(b, top, 0.3 + i * 0.085)!;
          final dir = (hsh(seed * 7 + i) - 0.5) * 2;
          final len = (1.2 + hsh(seed * 3 + i) * 2.6) * k(z);
          final e = o + Offset(dir * len, -len * 0.6);
          pt.strokeWidth = lw(0.09, z);
          c.drawLine(o, e, pt);
          pt.strokeWidth = lw(0.04, z);
          c.drawLine(e, e + Offset(dir * len * 0.5, -len * 0.45), pt);
          c.drawLine(e, e + Offset(-dir * len * 0.3, -len * 0.5), pt);
        }
      }
    }
  }

  // Снежная тропа
  void _road(Canvas c, double zEnd) {
    final zf = math.min(zFar, zEnd);
    final a = p(-3, 0, 0.05), b = p(3, 0, 0.05), cc = p(3, 0, zf), d = p(-3, 0, zf);
    final path = Path()
      ..moveTo(a.dx, a.dy)
      ..lineTo(b.dx, b.dy)
      ..lineTo(cc.dx, cc.dy)
      ..lineTo(d.dx, d.dy)
      ..close();
    c.drawPath(path, Paint()
      ..shader = ui.Gradient.linear(Offset(0, h), Offset(0, hor),
          [const Color(0xFFE2E6F0), const Color(0xFFA8A8B8), fogC], const [0.0, 0.5, 1.0]));
    const sp = 1.2;
    final base = (g.dist / sp).floor();
    final fp = Paint();
    for (int j = 60; j >= 0; j--) {
      final idx = base + j;
      final z = idx * sp - g.dist;
      if (z < 0.2 || z > zf) continue;
      final s = k(z);
      for (int q = 0; q < 3; q++) {
        final sd = idx * 5 + q;
        if (hsh(sd) < 0.4) continue;
        final o = p(-2.7 + hsh(sd + 1) * 5.4, 0, z);
        fp.color = fa(fog(const Color(0xFF5E6078), z), 0.35);
        c.drawOval(Rect.fromCenter(center: o, width: 0.4 * s, height: 0.13 * s), fp);
      }
    }
  }

  // Финиш: панельный дом со светящимся подъездом
  void _finish(Canvas c, double z) {
    if (z < 0.5) return;
    final s = k(z);
    c.drawRect(Rect.fromPoints(p(-9, 16, z), p(9, 0, z)), Paint()..color = fog(const Color(0xFF4A4448), z));
    final wp = Paint();
    for (int r = 0; r < 5; r++) {
      for (int q = 0; q < 8; q++) {
        final x = -8 + q * 2.0 + 0.6, y = 3.2 + r * 2.6;
        wp.color = hsh(r * 9 + q) > 0.6
            ? fog(const Color(0xFFFFC46A), z * 0.6)
            : fog(const Color(0xFF1A1418), z);
        c.drawRect(Rect.fromPoints(p(x, y + 1.2, z), p(x + 0.9, y, z)), wp);
      }
    }
    c.drawRect(Rect.fromPoints(p(-0.8, 2.3, z), p(0.8, 0, z)), Paint()..color = const Color(0xFFFFD98A));
    c.drawRect(Rect.fromPoints(p(-1.4, 2.7, z), p(1.4, 2.4, z)), Paint()..color = fog(const Color(0xFF2A2428), z));
    glows.add(_Glow(p(0, 2.6, z), 0, const Color(0xFFFFD98A), 0.6, halo: 3.5 * s));
  }

  void _sides(Canvas c, double zEnd) {
    const sp = 3.5;
    final base = (g.dist / sp).floor();
    for (int j = 21; j >= 0; j--) {
      final idx = base + j;
      final z1 = idx * sp - g.dist, z2 = z1 + sp;
      if (z2 < 0.15 || z1 > zFar || z1 > zEnd) continue;
      final za = math.max(z1, 0.15), zb = math.min(z2, zEnd);
      _garage(c, idx, za, zb, z1);
      _fence(c, idx, za, zb, z1);
    }
  }

  // Бетонные гаражи с железными дверями и граффити
  void _garage(Canvas c, int idx, double za, double zb, double z1) {
    const x = -3.0, ht = 2.6;
    final zm = (za + zb) / 2;
    final sh = 0.82 + hsh(idx) * 0.3;
    final base = Color.fromARGB(255, (112 * sh).round(), (110 * sh).round(), (104 * sh).round());
    c.drawPath(quad(x, 0, ht, za, zb), Paint()..color = fog(base, zm));
    final r1 = p(x, ht, za), r2 = p(x - 0.9, ht, za), r3 = p(x - 0.9, ht, zb), r4 = p(x, ht, zb);
    c.drawPath(Path()
      ..moveTo(r1.dx, r1.dy)
      ..lineTo(r2.dx, r2.dy)
      ..lineTo(r3.dx, r3.dy)
      ..lineTo(r4.dx, r4.dy)
      ..close(), Paint()..color = fog(const Color(0xFFC9CDD8), zm));
    c.drawPath(quad(x + 0.01, ht - 0.22, ht, za, zb), Paint()..color = fog(const Color(0xFF5A5652), zm));
    c.drawPath(quad(x, 0, 0.5, za, zb), Paint()..color = fa(fog(const Color(0xFF2A2420), zm), 0.5));
    c.drawLine(p(x, 1.3, za), p(x, 1.3, zb), Paint()
      ..color = fog(const Color(0xFF4E4A46), zm)
      ..strokeWidth = lw(0.03, zm));
    if (z1 > 0.15) {
      c.drawLine(p(x, 0, z1), p(x, ht, z1), Paint()
        ..color = fog(const Color(0xFF3E3A38), z1)
        ..strokeWidth = lw(0.05, z1));
    }
    final d1 = z1 + 0.9, d2 = z1 + 1.95;
    if (hsh(idx + 7) > 0.2 && d2 > 0.2 && d1 < zb) {
      final da = math.max(d1, 0.15), db = math.min(d2, zb), dm = (da + db) / 2;
      c.drawPath(quad(x + 0.02, 0, 2.05, da, db), Paint()..color = fog(const Color(0xFF1B1B22), dm));
      c.drawPath(quad(x + 0.03, 0.95, 1.05, da, db), Paint()..color = fog(const Color(0xFF2C2C36), dm));
      if (hsh(idx + 9) > 0.45 && d1 > 0.3 && d2 < zb) {
        final o = p(x + 0.04, 1.45, (d1 + d2) / 2);
        final ss = k((d1 + d2) / 2);
        final gp = Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = lw(0.025, dm)
          ..color = fog(const Color(0xFFB8BEC8), dm);
        for (int i = 1; i <= 3; i++) {
          c.drawOval(Rect.fromCenter(center: o, width: 0.045 * i * ss, height: 0.1 * i * ss), gp);
        }
      }
    }
    final gz = z1 + 2.25;
    if (hsh(idx + 11) > 0.35 && gz > 0.3 && gz + 0.9 < zb) {
      const cols = [Color(0xFF3A6AD0), Color(0xFFB03030), Color(0xFF202020)];
      final col = fog(cols[(hsh(idx + 12) * 2.99).floor()], gz);
      final path = Path();
      for (int i = 0; i < 9; i++) {
        final o = p(x + 0.02, 0.6 + hsh(idx * 3 + i) * 1.0, gz + i * 0.1);
        if (i == 0) {
          path.moveTo(o.dx, o.dy);
        } else {
          path.lineTo(o.dx, o.dy);
        }
      }
      c.drawPath(path, Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = lw(0.04, gz)
        ..color = col);
    }
  }

  // Сетка-забор с колючей проволокой
  void _fence(Canvas c, int idx, double za, double zb, double z1) {
    const x = 3.0, ht = 2.5;
    final zm = (za + zb) / 2;
    final s = k(zm);
    final col = fog(const Color(0xFF6A727C), zm);
    final pt = Paint()..color = col;
    if (0.22 * s < 3) {
      c.drawPath(quad(x, 0.1, ht, za, zb), Paint()..color = fa(col, 0.4));
    } else {
      pt.strokeWidth = math.max(0.6, 0.018 * s);
      for (int i = 0; i < 16; i++) {
        final z = z1 + i * 0.22;
        if (z < za || z > zb) continue;
        c.drawLine(p(x, 0.1, z), p(x, ht, z), pt);
      }
      for (double y = 0.4; y < ht; y += 0.5) {
        c.drawLine(p(x, y, za), p(x, y, zb), pt);
      }
    }
    pt.strokeWidth = lw(0.05, zm);
    c.drawLine(p(x, ht, za), p(x, ht, zb), pt);
    c.drawLine(p(x, 0.1, za), p(x, 0.1, zb), pt);
    if (z1 >= za - 0.001 && z1 > 0.15) {
      pt
        ..color = fog(const Color(0xFF3A4048), z1)
        ..strokeWidth = lw(0.1, z1);
      c.drawLine(p(x, 0, z1), p(x, ht + 0.55, z1), pt);
      c.drawLine(p(x, ht + 0.2, z1), p(x - 0.4, ht + 0.6, z1), pt);
    }
    final bw = Paint()
      ..style = PaintingStyle.stroke
      ..color = fog(const Color(0xFF9AA0AA), zm)
      ..strokeWidth = lw(0.018, zm);
    final path = Path();
    var first = true;
    for (double z = za; z <= zb; z += 0.1) {
      final a = (z + g.dist) * 10.0;
      final o = p(x - 0.15 + 0.2 * math.cos(a), ht + 0.35 + 0.2 * math.sin(a), z);
      if (first) {
        path.moveTo(o.dx, o.dy);
        first = false;
      } else {
        path.lineTo(o.dx, o.dy);
      }
    }
    c.drawPath(path, bw);
  }

  void _actors(Canvas c) {
    final list = g.things.where((t) => !t.taken).toList()..sort((a, b) => b.wz.compareTo(a.wz));
    var playerDrawn = false;
    for (final th in list) {
      final z = th.wz - g.dist;
      if (z > zFar) continue;
      if (!playerDrawn && z < playerZ) {
        _player(c);
        playerDrawn = true;
      }
      if (z < 0.3) continue;
      if (th.coin) {
        _coin(c, th, z);
      } else {
        _zombie(c, th, z);
      }
    }
    if (!playerDrawn) _player(c);
  }

  void _coin(Canvas c, Thing th, double z) {
    final s = k(z);
    final o = p(th.x, 0.6 + 0.07 * math.sin(g.t * 3 + th.seed * 6), z);
    final ww = math.max(1.0, 0.38 * s * (math.cos(g.t * 4 + th.seed * 6)).abs());
    final r = Rect.fromCenter(center: o, width: ww, height: 0.38 * s);
    final ff = fz(z) * 0.6;
    c.drawOval(r, Paint()..color = Color.lerp(const Color(0xFFFFC93C), fogC, ff)!);
    glows.add(_Glow(o, 0, const Color(0xFFFFC93C), 0.9 * (1 - ff), halo: 0.45 * s, oval: r));
  }

  void _zombie(Canvas c, Thing th, double z) {
    final s = k(z);
    final o = p(th.x, 0, z);
    final tp = th.type;
    final dying = th.dieT >= 0;
    final die = dying ? cl(th.dieT / 0.5) : 0.0;
    final spd = tp == ZType.runner ? 10.0 : (tp == ZType.babka ? 6.0 : (tp == ZType.fat ? 2.5 : 5.0));
    final double t = (dying ? 0.0 : g.t * spd) + th.seed * 20;
    final ff = fz(z);
    final hit = cl(th.hitT / 0.12);
    Color F(Color col) => Color.lerp(Color.lerp(col, Colors.white, hit * 0.7)!, fogC, ff)!;
    final bob = (math.sin(t * 2)).abs() * 0.05;
    final lean = math.sin(t) * 0.05 + (th.tx - th.x) * 0.15;

    c.save();
    c.translate(o.dx, o.dy);
    c.scale(s, s);
    if (th.fat) c.scale(2.3, 1.25); // толстый на два ряда
    if (dying) {
      // лужа крови и падение
      c.drawOval(Rect.fromCenter(center: Offset.zero, width: 1.1 * die, height: 0.22 * die),
          Paint()..color = F(const Color(0xFF4A0606)));
      c.scale(1 + die * 0.2, 1 - die * 0.85);
    }
    c.drawOval(Rect.fromCenter(center: Offset.zero, width: 0.9, height: 0.16),
        Paint()..color = fa(Colors.black, 0.35 * (1 - ff)));
    final ink = Paint()
      ..color = F(const Color(0xFF120E0C))
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.03
      ..strokeJoin = StrokeJoin.round;
    final coat = F(tp == ZType.walker
        ? const Color(0xFF41452F)
        : tp == ZType.runner
            ? const Color(0xFF233A7A)
            : const Color(0xFF5E3446));
    final skin = F(tp == ZType.babka ? const Color(0xFF9AA488) : const Color(0xFF7F9468));
    // ноги
    final lp = Paint()
      ..color = F(tp == ZType.runner ? const Color(0xFF233A7A) : const Color(0xFF242228))
      ..strokeWidth = 0.15
      ..strokeCap = StrokeCap.round;
    final sw = math.sin(t) * 0.1;
    c.drawLine(const Offset(-0.12, -0.85), Offset(-0.14 + sw, -0.06), lp);
    c.drawLine(const Offset(0.12, -0.85), Offset(0.14 - sw, -0.06), lp);
    final ft = Paint()..color = F(const Color(0xFF14110F));
    c.drawOval(Rect.fromCenter(center: Offset(-0.15 + sw, -0.04), width: 0.2, height: 0.09), ft);
    c.drawOval(Rect.fromCenter(center: Offset(0.15 - sw, -0.04), width: 0.2, height: 0.09), ft);
    // туловище
    final top = -1.42 - bob;
    final hem = tp == ZType.babka ? -0.4 : -0.76;
    final body = Path()
      ..moveTo(-0.29 + lean, top)
      ..lineTo(0.29 + lean, top)
      ..lineTo(0.3, hem)
      ..lineTo(0.12, hem + 0.07)
      ..lineTo(-0.02, hem - 0.03)
      ..lineTo(-0.16, hem + 0.06)
      ..lineTo(-0.3, hem)
      ..close();
    c.drawPath(body, Paint()..color = coat);
    if (tp == ZType.walker) {
      // телогрейка
      final q = Paint()
        ..color = F(const Color(0xFF2C2F20))
        ..strokeWidth = 0.02;
      for (int i = 1; i < 5; i++) {
        final y = top + i * 0.14;
        c.drawLine(Offset(-0.28 + lean * (1 - i / 5), y), Offset(0.28 + lean * (1 - i / 5), y), q);
      }
    } else if (tp == ZType.runner) {
      // спортивный костюм с лампасами
      final st = Paint()
        ..color = F(const Color(0xFFE8E8EE))
        ..strokeWidth = 0.025;
      for (final dx in [-0.25, -0.21, -0.17]) {
        c.drawLine(Offset(dx + lean, top + 0.05), Offset(dx - 0.02, hem), st);
        c.drawLine(Offset(-dx + lean, top + 0.05), Offset(-dx + 0.02, hem), st);
      }
    }
    c.drawOval(Rect.fromCenter(center: Offset(0.08 + lean * 0.5, top + 0.35), width: 0.16, height: 0.22),
        Paint()..color = F(const Color(0xFF5A0D0D)));
    c.drawPath(body, ink);
    // руки тянутся к тебе
    final ap = Paint()
      ..color = coat
      ..strokeWidth = 0.14
      ..strokeCap = StrokeCap.round;
    final r = math.sin(t * 0.7) * 0.06;
    final hl = Offset(-0.36 + lean, -1.18 + r), hr = Offset(0.36 + lean, -1.22 - r);
    c.drawLine(Offset(-0.25 + lean, top + 0.08), hl, ap);
    c.drawLine(Offset(0.25 + lean, top + 0.08), hr, ap);
    c.drawCircle(hl, 0.085, Paint()..color = skin);
    c.drawCircle(hr, 0.085, Paint()..color = skin);
    final fpn = Paint()
      ..color = skin
      ..strokeWidth = 0.03
      ..strokeCap = StrokeCap.round;
    for (int i = -1; i <= 1; i++) {
      c.drawLine(hl, hl + Offset(i * 0.05, -0.12), fpn);
      c.drawLine(hr, hr + Offset(i * 0.05, -0.12), fpn);
    }
    // голова
    final hx = lean * 1.3 + math.sin(t * 0.5) * 0.03, hy = top - 0.22;
    final head = Rect.fromCenter(center: Offset(hx, hy), width: 0.33, height: 0.4);
    c.drawOval(head, Paint()..color = skin);
    c.drawOval(head, ink);
    if (tp == ZType.babka) {
      final sc = Path()
        ..moveTo(hx - 0.21, hy + 0.08)
        ..quadraticBezierTo(hx - 0.22, hy - 0.3, hx, hy - 0.27)
        ..quadraticBezierTo(hx + 0.22, hy - 0.3, hx + 0.21, hy + 0.08)
        ..quadraticBezierTo(hx, hy - 0.12, hx - 0.21, hy + 0.08)
        ..close();
      c.drawPath(sc, Paint()..color = F(const Color(0xFF8E2A3A)));
      c.drawPath(sc, ink);
    } else if (tp == ZType.walker) {
      final hat = Paint()..color = F(const Color(0xFF3A2E26));
      c.drawRRect(RRect.fromRectAndRadius(
          Rect.fromCenter(center: Offset(hx, hy - 0.16), width: 0.38, height: 0.16),
          const Radius.circular(0.06)), hat);
      c.drawRect(Rect.fromLTWH(hx - 0.21, hy - 0.12, 0.07, 0.2), hat);
      c.drawRect(Rect.fromLTWH(hx + 0.14, hy - 0.12, 0.07, 0.2), hat);
    }
    final so = Paint()..color = F(const Color(0xFF1A1012));
    c.drawOval(Rect.fromCenter(center: Offset(hx - 0.07, hy - 0.02), width: 0.1, height: 0.08), so);
    c.drawOval(Rect.fromCenter(center: Offset(hx + 0.07, hy - 0.02), width: 0.1, height: 0.08), so);
    final mo = 0.06 + 0.05 * (math.sin(t * 1.5)).abs();
    c.drawOval(Rect.fromCenter(center: Offset(hx, hy + 0.11), width: 0.14, height: mo),
        Paint()..color = F(const Color(0xFF2A0606)));
    c.restore();
    if (!dying) {
      final eye = tp == ZType.runner ? const Color(0xFFFF3020) : const Color(0xFFFFE070);
      for (final ex in [hx - 0.07, hx + 0.07]) {
        final sx = th.fat ? 2.3 : 1.0, sy = th.fat ? 1.25 : 1.0;
        glows.add(_Glow(o + Offset(ex * s * sx, (hy - 0.02) * s * sy), math.max(1.2, 0.03 * s), eye, 1 - ff * 0.6,
            halo: math.max(3.0, 0.13 * s)));
      }
    }
  }

  // Герой со спины: пуховик, капюшон, оружие в руке
  void _player(Canvas c) {
    if (g.demo) return;
    const z = playerZ;
    final s = k(z);
    final o = p(g.playerX, 0, z);
    final running = g.state != GState.dead;
    final t = g.t * 13;
    final sw = running ? math.sin(t) : 0.0;
    final bob = running ? (math.sin(t * 2)).abs() * 0.05 : 0.0;
    final lean = (laneX(g.lane) - g.playerX) * 0.12;
    c.save();
    c.translate(o.dx, o.dy);
    c.scale(s, s);
    c.drawOval(Rect.fromCenter(center: Offset.zero, width: 0.8, height: 0.16), Paint()..color = fa(Colors.black, 0.5));
    final lp = Paint()
      ..color = const Color(0xFF263048)
      ..strokeWidth = 0.16
      ..strokeCap = StrokeCap.round;
    final hipY = -0.86 - bob;
    final lf = Offset(-0.12 + lean * 0.3, -0.07 - math.max(0.0, sw) * 0.3);
    final rf = Offset(0.12 + lean * 0.3, -0.07 - math.max(0.0, -sw) * 0.3);
    c.drawLine(Offset(-0.1 + lean, hipY), lf, lp);
    c.drawLine(Offset(0.1 + lean, hipY), rf, lp);
    final shoe = Paint()..color = const Color(0xFFD8D8DE);
    c.drawOval(Rect.fromCenter(center: lf + const Offset(0, 0.02), width: 0.17, height: 0.1), shoe);
    c.drawOval(Rect.fromCenter(center: rf + const Offset(0, 0.02), width: 0.17, height: 0.1), shoe);
    final top = -1.48 - bob;
    final jk = Path()
      ..moveTo(-0.27 + lean * 1.5, top)
      ..quadraticBezierTo(lean * 1.5, top - 0.05, 0.27 + lean * 1.5, top)
      ..lineTo(0.3 + lean, -0.8 - bob)
      ..quadraticBezierTo(lean, -0.74 - bob, -0.3 + lean, -0.8 - bob)
      ..close();
    c.drawPath(jk, Paint()..color = const Color(0xFF2F3A2A));
    final seam = Paint()
      ..color = const Color(0xFF222B1E)
      ..strokeWidth = 0.025;
    for (int i = 1; i < 4; i++) {
      final y = top + i * 0.17;
      c.drawLine(Offset(-0.28 + lean * 1.3, y), Offset(0.28 + lean * 1.3, y), seam);
    }
    c.drawPath(jk, Paint()
      ..color = const Color(0xFF0E120C)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.03);
    final ap = Paint()
      ..color = const Color(0xFF2F3A2A)
      ..strokeWidth = 0.13
      ..strokeCap = StrokeCap.round;
    c.drawLine(Offset(-0.27 + lean * 1.5, top + 0.1), Offset(-0.36 + lean, top + 0.55 + sw * 0.08), ap);
    final hand = Offset(0.36 + lean * 1.4, top + 0.3);
    c.drawLine(Offset(0.27 + lean * 1.5, top + 0.1), hand, ap);
    // оружие: вид сзади, ствол смотрит вперёд
    final sk = Paint()..color = const Color(0xFF1A1A1E);
    c.drawRRect(RRect.fromRectAndRadius(
        Rect.fromCenter(center: hand + const Offset(0, -0.08), width: 0.1, height: 0.2),
        const Radius.circular(0.02)), sk);
    final hx = lean * 1.8, hy = top - 0.2;
    c.drawOval(Rect.fromCenter(center: Offset(hx, hy), width: 0.34, height: 0.38), Paint()..color = const Color(0xFF252E21));
    c.drawOval(Rect.fromCenter(center: Offset(hx, hy + 0.04), width: 0.3, height: 0.3), Paint()..color = const Color(0xFF1B2218));
    c.restore();
  }

  Offset get _muzzle => p(g.playerX + 0.36, 1.45, playerZ + 0.5);

  // Вспышки выстрелов и трассеры
  void _shots(Canvas c) {
    if (g.demo) return;
    final flare = g.weapon.kind == GunKind.flare;
    final col = flare ? const Color(0xFFFF7A2A) : const Color(0xFFFFE08A);
    for (final tr in g.tracers) {
      final a = 1 - tr.age / 0.12;
      final end = p(tr.x, 1.2, tr.z);
      glows.add(_Glow(_muzzle, flare ? 4.0 : 2.0, col, a, line: end));
      if (tr.hit) {
        glows.add(_Glow(end, 0, flare ? col : const Color(0xFFB01010), a, halo: (flare ? 1.6 : 0.4) * k(tr.z)));
      }
    }
    final since = g.t - g.lastShot;
    if (since < 0.06) {
      glows.add(_Glow(_muzzle, 4, col, 1 - since / 0.06, halo: flare ? 60.0 : 34.0));
    }
  }

  // Темнота и пятно фонарика
  void _dark(Canvas c, double dk) {
    final rect = Offset.zero & Size(w, h);
    c.saveLayer(rect, Paint());
    c.drawRect(rect, Paint()
      ..shader = ui.Gradient.linear(Offset.zero, Offset(0, h), [
        fa(const Color(0xFF05030A), 0.2 + dk * 0.45),
        fa(const Color(0xFF05030A), 0.62 + dk * 0.3),
      ]));
    final lo = Offset(cx + (g.playerX - camX) * k(playerZ + 6), hor + (h - hor) * 0.35);
    c.drawCircle(lo, w * 0.95, Paint()
      ..blendMode = BlendMode.dstOut
      ..shader = ui.Gradient.radial(lo, w * 0.95,
          [fa(Colors.white, 1), fa(Colors.white, 0.75), fa(Colors.white, 0)], const [0.0, 0.35, 1.0]));
    c.restore();
  }

  // Красная пульсация, когда зомби в твоём ряду близко
  void _danger(Canvas c) {
    final d = g.danger;
    if (d <= 0.01 || g.state != GState.run) return;
    final beat = 0.6 + 0.4 * math.pow(math.sin(g.t * (5 + d * 5)).abs(), 4).toDouble();
    c.drawRect(Offset.zero & Size(w, h), Paint()
      ..shader = ui.Gradient.radial(Offset(w / 2, h / 2), h * 0.7,
          [fa(const Color(0xFF8A0000), 0), fa(const Color(0xFF8A0000), 0.55 * d * beat)], const [0.55, 1.0]));
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => true;
}

/// Скример при смерти: лицо зомби на весь экран.
class ScreamPainter extends CustomPainter {
  ScreamPainter(this.t);
  final double t;

  @override
  void paint(Canvas c, Size s) {
    final r = math.Random((t * 30).floor());
    final sh = Offset((r.nextDouble() - 0.5) * 30, (r.nextDouble() - 0.5) * 30);
    c.drawRect(Offset.zero & s, Paint()..color = const Color(0xFF120000));
    final sc = cl(0.6 + t * 2.2, 0, 1.25);
    c.save();
    c.translate(s.width / 2 + sh.dx, s.height * 0.48 + sh.dy);
    c.scale(s.width * 0.95 * sc);
    final face = Rect.fromCenter(center: Offset.zero, width: 0.82, height: 1.06);
    c.drawOval(face, Paint()..color = const Color(0xFF8FA07E));
    c.drawOval(face, Paint()
      ..shader = ui.Gradient.radial(const Offset(0, -0.1), 0.6, [fa(Colors.black, 0), fa(Colors.black, 0.6)]));
    for (final ex in [-0.17, 0.17]) {
      c.drawOval(Rect.fromCenter(center: Offset(ex, -0.12), width: 0.24, height: 0.2), Paint()..color = const Color(0xFF140808));
      c.drawCircle(Offset(ex, -0.11), 0.09, Paint()
        ..shader = ui.Gradient.radial(Offset(ex, -0.11), 0.09,
            [fa(const Color(0xFFFF2A10), 0.7), fa(const Color(0xFFFF2A10), 0)]));
      c.drawCircle(Offset(ex, -0.11), 0.035, Paint()..color = const Color(0xFFFF6A40));
    }
    c.drawOval(Rect.fromCenter(center: const Offset(-0.03, 0.05), width: 0.04, height: 0.06), Paint()..color = const Color(0xFF1A0A0A));
    c.drawOval(Rect.fromCenter(center: const Offset(0.03, 0.05), width: 0.04, height: 0.06), Paint()..color = const Color(0xFF1A0A0A));
    final m = Rect.fromCenter(center: const Offset(0, 0.27), width: 0.44, height: 0.36 + 0.04 * math.sin(t * 40));
    c.drawOval(m, Paint()..color = const Color(0xFF1A0303));
    final tooth = Paint()..color = const Color(0xFFD8CFA8);
    for (int i = -4; i <= 4; i++) {
      final x = i * 0.045;
      c.drawPath(Path()
        ..moveTo(x - 0.02, m.top + 0.04)
        ..lineTo(x + 0.02, m.top + 0.04)
        ..lineTo(x, m.top + 0.11 + (i.isEven ? 0.03 : 0))
        ..close(), tooth);
      c.drawPath(Path()
        ..moveTo(x - 0.02, m.bottom - 0.04)
        ..lineTo(x + 0.02, m.bottom - 0.04)
        ..lineTo(x, m.bottom - 0.1 - (i.isOdd ? 0.03 : 0))
        ..close(), tooth);
    }
    final blood = Paint()
      ..color = const Color(0xFF6A0808)
      ..strokeWidth = 0.02
      ..strokeCap = StrokeCap.round;
    for (final x in [-0.12, -0.02, 0.1]) {
      c.drawLine(Offset(x, m.bottom - 0.02), Offset(x, m.bottom + 0.06 + hsh((x * 100).round()) * 0.12), blood);
    }
    final crack = Paint()
      ..color = const Color(0xFF3A4430)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.008;
    c.drawPath(Path()
      ..moveTo(0.1, -0.5)
      ..lineTo(0.06, -0.38)
      ..lineTo(0.12, -0.3)
      ..lineTo(0.08, -0.24), crack);
    c.restore();
    c.drawRect(Offset.zero & s, Paint()..color = fa(const Color(0xFFFF0000), 0.5 * (1 - cl(t * 4))));
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => true;
}
