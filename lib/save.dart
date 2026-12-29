import 'package:shared_preferences/shared_preferences.dart';

/// Прогресс игрока: открытые уровни, монеты, рекорды.
class Save {
  static late SharedPreferences _p;

  static Future<void> init() async {
    _p = await SharedPreferences.getInstance();
  }

  /// Сколько уровней открыто (минимум 1).
  static int get unlocked => _p.getInt('unlocked') ?? 1;
  static set unlocked(int v) {
    _p.setInt('unlocked', v);
  }

  static int get coins => _p.getInt('coins') ?? 0;
  static set coins(int v) {
    _p.setInt('coins', v);
  }

  static String get weapon => _p.getString('weapon') ?? 'pistol';
  static set weapon(String v) {
    _p.setString('weapon', v);
  }

  static List<String> get ownedWeapons =>
      List<String>.from(_p.getStringList('weapons') ?? const ['pistol']);
  static void addWeapon(String id) {
    final l = ownedWeapons;
    if (!l.contains(id)) {
      l.add(id);
      _p.setStringList('weapons', l);
    }
  }

  /// Купленные скины для конкретного оружия.
  static List<String> skinsOf(String w) =>
      List<String>.from(_p.getStringList('skins_$w') ?? const ['std']);
  static void addSkin(String w, String s) {
    final l = skinsOf(w);
    if (!l.contains(s)) {
      l.add(s);
      _p.setStringList('skins_$w', l);
    }
  }

  static String skin(String w) => _p.getString('skin_$w') ?? 'std';
  static void setSkin(String w, String s) {
    _p.setString('skin_$w', s);
  }

  /// Рекорд монет на уровне, -1 если не пройден.
  static int best(int level) => _p.getInt('best_$level') ?? -1;
  static void setBest(int level, int v) {
    _p.setInt('best_$level', v);
  }
}
