import 'dart:math' as math;

import 'package:flutter/material.dart';

enum GunKind { pistol, shotgun, smg, rifle, flare }

/// Оружие. Чтобы добавить новое, допиши строку в [weapons].
class Weapon {
  const Weapon(this.id, this.name, this.price, this.damage, this.rate,
      this.mag, this.reload, this.range, this.kind);
  final String id, name;
  final int price, damage, mag;
  final double rate; // выстрелов в секунду
  final double reload; // перезарядка, секунды
  final double range; // дальность, метры
  final GunKind kind;
}

const weapons = <Weapon>[
  Weapon('pistol', 'Пистолет', 0, 1, 2.5, 8, 1.2, 32, GunKind.pistol),
  Weapon('sawn', 'Обрез', 120, 3, 1.2, 2, 1.5, 20, GunKind.shotgun),
  Weapon('smg', 'Пистолет-пулемёт', 250, 1, 8, 30, 1.8, 36, GunKind.smg),
  Weapon('rifle', 'Автомат', 450, 2, 6, 30, 1.7, 55, GunKind.rifle),
  Weapon('flare', 'Ракетница', 700, 6, 0.9, 1, 1.0, 60, GunKind.flare),
];

/// Скин: только внешний вид, на силу не влияет.
class Skin {
  const Skin(this.id, this.name, this.price, this.body, this.metal, this.wood, this.pattern);
  final String id, name;
  final int price, pattern;
  final Color body, metal, wood;
}

const skins = <Skin>[
  Skin('std', 'Заводской', 0, Color(0xFF34343A), Color(0xFF6E727A), Color(0xFF6A4226), 0),
  Skin('rust', 'Ржавчина', 40, Color(0xFF7A3E1E), Color(0xFF8E5A36), Color(0xFF4A2A18), 1),
  Skin('camo', 'Камуфляж', 80, Color(0xFF4A5A34), Color(0xFF5C6650), Color(0xFF3A4428), 2),
  Skin('khokhloma', 'Хохлома', 150, Color(0xFF1A1414), Color(0xFFC8962A), Color(0xFF9E1A14), 3),
  Skin('ice', 'Лёд', 250, Color(0xFF8CBCE0), Color(0xFFDDEFFA), Color(0xFF4A86B8), 4),
  Skin('gold', 'Золото', 400, Color(0xFFD8A82A), Color(0xFFF2D06A), Color(0xFF8A6414), 5),
];

Weapon weaponById(String id) =>
    weapons.firstWhere((w) => w.id == id, orElse: () => weapons.first);
Skin skinById(String id) =>
    skins.firstWhere((s) => s.id == id, orElse: () => skins.first);

Path _box(double l, double t, double r, double b, [double rad = 0.012]) =>
    Path()..addRRect(RRect.fromLTRBR(l, t, r, b, Radius.circular(rad)));

Path _poly(List<double> p) {
  final q = Path()..moveTo(p[0], p[1]);
  for (int i = 2; i < p.length; i += 2) {
    q.lineTo(p[i], p[i + 1]);
  }
  return q..close();
}

/// Рисует оружие в профиль (стволом вправо) в прямоугольнике [r].
void drawGun(Canvas c, Rect r, Weapon w, Skin s) {
  final sc = math.min(r.width, r.height * 2);
  c.save();
  c.translate(r.center.dx - sc / 2, r.center.dy - sc * 0.27);
  c.scale(sc);
  final body = <Path>[], metal = <Path>[], wood = <Path>[], dark = <Path>[];
  switch (w.kind) {
    case GunKind.pistol:
      body.add(_poly([0.24, 0.23, 0.62, 0.23, 0.62, 0.29, 0.44, 0.3, 0.38, 0.48, 0.22, 0.48, 0.28, 0.28]));
      metal.add(_box(0.2, 0.11, 0.86, 0.23));
      dark.add(_box(0.84, 0.14, 0.9, 0.2));
      dark.add(_box(0.6, 0.13, 0.74, 0.16));
      break;
    case GunKind.shotgun:
      metal.add(_box(0.32, 0.12, 1.0, 0.185, 0.02));
      metal.add(_box(0.32, 0.185, 1.0, 0.25, 0.02));
      body.add(_box(0.2, 0.11, 0.35, 0.27));
      wood.add(_poly([0.2, 0.13, 0.26, 0.27, 0.16, 0.45, 0.03, 0.42, 0.12, 0.2]));
      wood.add(_box(0.42, 0.25, 0.72, 0.3));
      dark.add(_box(0.985, 0.13, 1.0, 0.24));
      break;
    case GunKind.smg:
      body.add(_box(0.2, 0.12, 0.78, 0.25));
      body.add(_poly([0.28, 0.25, 0.37, 0.25, 0.34, 0.43, 0.24, 0.43]));
      metal.add(_box(0.78, 0.16, 0.96, 0.2));
      metal.add(_box(0.46, 0.25, 0.54, 0.47));
      metal.add(_poly([0.2, 0.13, 0.02, 0.15, 0.02, 0.3, 0.2, 0.24, 0.2, 0.21, 0.05, 0.26, 0.05, 0.18, 0.2, 0.17]));
      break;
    case GunKind.rifle:
      body.add(_box(0.25, 0.12, 0.72, 0.24));
      body.add(_poly([0.45, 0.24, 0.54, 0.24, 0.6, 0.43, 0.51, 0.46]));
      wood.add(_box(0.58, 0.115, 0.8, 0.225));
      wood.add(_poly([0.26, 0.14, 0.26, 0.24, 0.03, 0.33, 0.0, 0.21]));
      wood.add(_poly([0.36, 0.24, 0.43, 0.24, 0.39, 0.41, 0.31, 0.4]));
      metal.add(_box(0.8, 0.15, 1.0, 0.185));
      metal.add(_box(0.9, 0.09, 0.925, 0.15));
      break;
    case GunKind.flare:
      body.add(_box(0.25, 0.09, 0.84, 0.27, 0.05));
      metal.add(_box(0.82, 0.07, 0.9, 0.29, 0.02));
      wood.add(_poly([0.27, 0.25, 0.4, 0.25, 0.36, 0.48, 0.21, 0.48]));
      dark.add(_box(0.3, 0.16, 0.8, 0.2, 0.02));
      break;
  }
  final ink = Paint()
    ..color = const Color(0xFF0C0A0C)
    ..style = PaintingStyle.stroke
    ..strokeWidth = 0.008
    ..strokeJoin = StrokeJoin.round;
  void fill(List<Path> ps, Color col) {
    for (final p in ps) {
      c.drawPath(p, Paint()..color = col);
    }
  }

  fill(wood, s.wood);
  fill(body, s.body);
  fill(metal, s.metal);
  fill(dark, const Color(0xFF111114));
  // узор скина поверх корпуса
  if (s.pattern > 0) {
    final clip = Path();
    for (final p in [...body, ...wood]) {
      clip.addPath(p, Offset.zero);
    }
    c.save();
    c.clipPath(clip);
    _pattern(c, s);
    c.restore();
  }
  // блик на металле
  for (final p in metal) {
    final b = p.getBounds();
    c.drawLine(Offset(b.left + 0.01, b.top + 0.012), Offset(b.right - 0.01, b.top + 0.012),
        Paint()
          ..color = Colors.white.withAlpha(70)
          ..strokeWidth = 0.008);
  }
  for (final p in [...wood, ...body, ...metal]) {
    c.drawPath(p, ink);
  }
  if (w.kind == GunKind.pistol || w.kind == GunKind.rifle || w.kind == GunKind.smg) {
    c.drawArc(Rect.fromCircle(center: const Offset(0.43, 0.3), radius: 0.05), 0, math.pi, false, ink);
  }
  c.restore();
}

void _pattern(Canvas c, Skin s) {
  final r = math.Random(7);
  final p = Paint();
  switch (s.pattern) {
    case 1: // ржавчина
      for (int i = 0; i < 40; i++) {
        p.color = (i.isEven ? const Color(0xFFB0622A) : const Color(0xFF4A2414)).withAlpha(170);
        c.drawCircle(Offset(r.nextDouble(), r.nextDouble() * 0.5), 0.01 + r.nextDouble() * 0.025, p);
      }
      break;
    case 2: // камуфляж
      for (int i = 0; i < 26; i++) {
        p.color = [const Color(0xFF2E3A22), const Color(0xFF7A7048), const Color(0xFF1E2418)][i % 3];
        c.drawOval(Rect.fromCenter(center: Offset(r.nextDouble(), r.nextDouble() * 0.5),
            width: 0.06 + r.nextDouble() * 0.08, height: 0.03 + r.nextDouble() * 0.04), p);
      }
      break;
    case 3: // хохлома: красные цветы и золотые завитки
      final gold = Paint()
        ..color = const Color(0xFFE0B040)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.008;
      for (int i = 0; i < 9; i++) {
        final o = Offset(0.05 + i * 0.11, 0.12 + (i % 3) * 0.12);
        c.drawArc(Rect.fromCircle(center: o, radius: 0.05), 0.5, 4.2, false, gold);
        for (int k = 0; k < 5; k++) {
          final a = k * 1.256;
          c.drawOval(Rect.fromCenter(center: o + Offset(math.cos(a) * 0.022, math.sin(a) * 0.022),
              width: 0.024, height: 0.024), Paint()..color = const Color(0xFFC8241C));
        }
        c.drawCircle(o, 0.012, Paint()..color = const Color(0xFFE0B040));
      }
      break;
    case 4: // лёд: трещины
      final cr = Paint()
        ..color = Colors.white.withAlpha(200)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.005;
      for (int i = 0; i < 12; i++) {
        var o = Offset(r.nextDouble(), r.nextDouble() * 0.5);
        final path = Path()..moveTo(o.dx, o.dy);
        for (int k = 0; k < 4; k++) {
          o += Offset((r.nextDouble() - 0.5) * 0.08, (r.nextDouble() - 0.5) * 0.08);
          path.lineTo(o.dx, o.dy);
        }
        c.drawPath(path, cr);
      }
      break;
    case 5: // золото: блики
      for (int i = 0; i < 6; i++) {
        final x = i * 0.2;
        c.drawPath(_poly([x, 0, x + 0.06, 0, x - 0.14, 0.5, x - 0.2, 0.5]),
            Paint()..color = Colors.white.withAlpha(60));
      }
      break;
  }
}

class GunPainter extends CustomPainter {
  GunPainter(this.w, this.s);
  final Weapon w;
  final Skin s;

  @override
  void paint(Canvas canvas, Size size) => drawGun(canvas, Offset.zero & size, w, s);

  @override
  bool shouldRepaint(GunPainter old) => old.w != w || old.s != s;
}
