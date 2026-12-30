import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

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

enum Rarity {
  common('Обычный', Color(0xFF9FABAE)),
  rare('Редкий', Color(0xFF55A8FF)),
  epic('Эпический', Color(0xFFC17BFF)),
  legendary('Легендарный', Color(0xFFFFB52E));

  const Rarity(this.label, this.color);
  final String label;
  final Color color;
}

/// Скин: только внешний вид, на силу не влияет.
class Skin {
  const Skin(this.id, this.name, this.price, this.body, this.metal, this.wood, this.pattern, this.rarity);
  final String id, name;
  final int price, pattern;
  final Color body, metal, wood;
  final Rarity rarity;
}

const skins = <Skin>[
  Skin('std', 'Заводской', 0, Color(0xFF34343A), Color(0xFF6E727A), Color(0xFF6A4226), 0, Rarity.common),
  Skin('rust', 'Ржавчина', 40, Color(0xFF7A3E1E), Color(0xFF8E5A36), Color(0xFF4A2A18), 1, Rarity.rare),
  Skin('camo', 'Камуфляж', 80, Color(0xFF4A5A34), Color(0xFF5C6650), Color(0xFF3A4428), 2, Rarity.epic),
  Skin('khokhloma', 'Хохлома', 150, Color(0xFF1A1414), Color(0xFFC8962A), Color(0xFF9E1A14), 3, Rarity.legendary),
  Skin('ice', 'Лёд', 250, Color(0xFF8CBCE0), Color(0xFFDDEFFA), Color(0xFF4A86B8), 4, Rarity.legendary),
  Skin('gold', 'Золото', 400, Color(0xFFD8A82A), Color(0xFFF2D06A), Color(0xFF8A6414), 5, Rarity.legendary),
];

Weapon weaponById(String id) =>
    weapons.firstWhere((w) => w.id == id, orElse: () => weapons.first);
Skin skinById(String id) =>
    skins.firstWhere((s) => s.id == id, orElse: () => skins.first);

/// Рисунки оружия, общие с браузерной версией. Ключ: `<оружие>_<скин>`.
final _gunArt = <String, ui.Image>{};

Future<void> loadGuns() => Future.wait([
      for (final w in weapons)
        for (final s in skins) _loadGun('${w.id}_${s.id}'),
    ]);

Future<void> _loadGun(String key) async {
  final data = await rootBundle.load('site/play/art/guns/$key.webp');
  final codec = await ui.instantiateImageCodec(data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes));
  _gunArt[key] = (await codec.getNextFrame()).image;
}

/// Рисует оружие в профиль (стволом вправо) по центру прямоугольника [r].
void drawGun(Canvas c, Rect r, Weapon w, Skin s) {
  final img = _gunArt['${w.id}_${s.id}'];
  if (img == null) return;
  final width = math.min(r.width, r.height * 2);
  c.drawImageRect(
    img,
    Rect.fromLTWH(0, 0, img.width.toDouble(), img.height.toDouble()),
    Rect.fromCenter(center: r.center, width: width, height: width / 2),
    Paint()..filterQuality = FilterQuality.medium,
  );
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
