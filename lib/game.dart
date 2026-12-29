import 'dart:math' as math;

import 'levels.dart';
import 'weapons.dart';

enum ZType { walker, runner, babka, fat }

enum GState { run, dead, win }

double laneX(int lane) => (lane - 1) * 1.8;

/// Зомби или монетка на дороге. wz — расстояние от старта уровня, метры.
class Thing {
  Thing.coin(this.wz, this.lane, this.seed)
      : coin = true,
        type = ZType.walker,
        v = 0 {
    x = laneX(lane);
    tx = x;
  }

  Thing.zombie(this.wz, this.lane, this.type, this.v, this.seed, this.hp)
      : coin = false {
    x = laneX(lane);
    tx = x;
  }

  final bool coin;
  final ZType type;
  final double v; // собственная скорость зомби навстречу
  final double seed;
  double wz;
  int lane;
  late double x;
  late double tx;
  bool switched = false;
  bool taken = false;
  int hp = 0;
  double hitT = 0; // вспышка от попадания
  double dieT = -1; // >=0 — зомби падает
  bool get alive => !coin && dieT < 0;
  bool get fat => type == ZType.fat;
  /// Толстый стоит между двумя рядами и перекрывает оба.
  double get span => fat ? 0.9 : 0;
}

/// След пули для рисования.
class Tracer {
  Tracer(this.x, this.z, this.hit);
  final double x, z;
  final bool hit;
  double age = 0;
}

/// Вся логика забега, без рисования.
class Game {
  Game(this.lv, {this.demo = false, Weapon? weapon})
      : weapon = weapon ?? weapons.first,
        rnd = math.Random(DateTime.now().microsecondsSinceEpoch) {
    ammo = this.weapon.mag;
  }

  static const double playerZ = 2.6;

  final Level lv;
  final bool demo;
  final Weapon weapon;
  int ammo = 0, kills = 0;
  double reloadT = 0, _cd = 0, lastShot = -9;
  bool trigger = false; // кнопка огня зажата
  final List<Tracer> tracers = [];
  void Function()? onShot;
  void Function()? onKill;
  final math.Random rnd;

  double t = 0, dist = 0, playerX = 0, danger = 0, endT = 0;
  int lane = 1, coins = 0;
  GState state = GState.run;
  final List<Thing> things = [];
  double _nextRow = 34;
  double _clearT = 0;

  void Function()? onCoin;
  void Function()? onEnd;

  void move(int d) {
    if (state != GState.run) return;
    lane = math.max(0, math.min(2, lane + d));
  }

  void update(double dt) {
    t += dt;
    if (demo) {
      dist += 2.0 * dt;
      return;
    }
    if (state != GState.run) {
      endT += dt;
      return;
    }
    dist += lv.speed * dt;
    _cd -= dt;
    if (reloadT > 0) {
      reloadT -= dt;
      if (reloadT <= 0) {
        reloadT = 0;
        ammo = weapon.mag;
      }
    }
    if (trigger) _shoot();
    for (final tr in tracers) {
      tr.age += dt;
    }
    tracers.removeWhere((tr) => tr.age > 0.12);
    playerX += (laneX(lane) - playerX) * math.min(1.0, dt * 16);
    _spawn();

    danger = 0;
    for (final th in things) {
      if (th.coin) {
        final z = th.wz - dist;
        if (!th.taken &&
            z > playerZ - 1.2 &&
            z < playerZ + 0.6 &&
            (th.x - playerX).abs() < 0.9) {
          th.taken = true;
          coins++;
          onCoin?.call();
        }
        continue;
      }
      if (th.dieT >= 0) {
        th.dieT += dt;
        continue;
      }
      th.hitT = math.max(0.0, th.hitT - dt);
      th.wz -= th.v * dt;
      final z = th.wz - dist;
      if (th.type == ZType.babka && !th.switched && z < lv.speed * 2.0 + 8) {
        th.switched = true;
        final opts = <int>[];
        for (final d in [-1, 1]) {
          final nl = th.lane + d;
          if (nl < 0 || nl > 2) continue;
          final busy = things.any((o) =>
              o.alive && o != th && (o.lane == nl || (o.fat && o.lane + 1 == nl)) && (o.wz - th.wz).abs() < 10);
          if (!busy) opts.add(nl);
        }
        if (opts.isNotEmpty) {
          th.lane = opts[rnd.nextInt(opts.length)];
          th.tx = laneX(th.lane);
        }
      }
      th.x += (th.tx - th.x) * math.min(1.0, dt * 3.5);
      if (z > playerZ - 0.8 && z < playerZ + 0.5 && (th.x - playerX).abs() < 0.95 + th.span) {
        state = GState.dead;
        endT = 0;
        onEnd?.call();
        return;
      }
      if (z > playerZ && z < 28 && (th.x - laneX(lane)).abs() < 0.9 + th.span) {
        danger = math.max(danger, 1 - (z - playerZ) / (28 - playerZ));
      }
    }
    things.removeWhere((th) => th.taken || th.wz - dist < -2 || th.dieT > 1.2);

    // Все волны вышли и живых зомби впереди нет: через полсекунды финиш
    final cleared = dist > lv.length - 100 &&
        _nextRow >= lv.length - 22 &&
        !things.any((th) => th.alive && th.wz - dist > playerZ - 1.5);
    _clearT = cleared ? _clearT + dt : 0;
    if (dist >= lv.length || _clearT > 0.5) {
      dist = math.max(dist, lv.length);
      state = GState.win;
      endT = 0;
      onEnd?.call();
    }
  }

  void _spawn() {
    while (_nextRow < dist + 78 && _nextRow < lv.length - 22) {
      final z = _nextRow;
      if (lv.index >= 2 && rnd.nextDouble() < 0.06 + lv.index * 0.012) {
        // Толстый: медленный, живучий, занимает два ряда, третий свободен
        final l = rnd.nextBool() ? 0 : 1;
        final fat = Thing.zombie(z, l, ZType.fat, 0.3 + rnd.nextDouble() * 0.5, rnd.nextDouble(), 6 + lv.index ~/ 2);
        fat.x = fat.tx = (laneX(l) + laneX(l + 1)) / 2;
        things.add(fat);
        _coins(z, [l, l + 1]);
      } else if (rnd.nextDouble() < lv.babka) {
        final l = rnd.nextInt(3);
        things.add(Thing.zombie(z, l, ZType.babka, 4 * (0.7 + rnd.nextDouble() * 0.6), rnd.nextDouble(), 3 + lv.index ~/ 5));
        _coins(z, [l]);
      } else {
        final lanes = [0, 1, 2]..shuffle(rnd);
        final used = lanes.take(rnd.nextDouble() < lv.two ? 2 : 1).toList();
        for (final l in used) {
          final fast = rnd.nextDouble() < lv.runner;
          things.add(Thing.zombie(z + rnd.nextDouble() * 2, l,
              fast ? ZType.runner : ZType.walker, fast ? 8 * (0.75 + rnd.nextDouble() * 0.5) : 1.5 * (0.6 + rnd.nextDouble() * 0.8), rnd.nextDouble(),
              fast ? 1 + lv.index ~/ 7 : 2 + lv.index ~/ 5));
        }
        _coins(z, used);
      }
      _nextRow += lv.gap * (0.85 + rnd.nextDouble() * 0.45);
    }
  }

  void _shoot() {
    if (_cd > 0 || reloadT > 0 || state != GState.run) return;
    if (ammo <= 0) {
      reloadT = weapon.reload;
      return;
    }
    ammo--;
    _cd = 1 / weapon.rate;
    lastShot = t;
    onShot?.call();
    Thing? target;
    double best = 1e9;
    final width = weapon.kind == GunKind.shotgun ? 1.05 : 0.85;
    for (final th in things) {
      if (!th.alive) continue;
      final z = th.wz - dist;
      if (z < playerZ - 0.3 || z > weapon.range) continue;
      if ((th.x - playerX).abs() > width + th.span) continue;
      if (z < best) {
        best = z;
        target = th;
      }
    }
    if (target != null) {
      target.hp -= weapon.damage;
      target.hitT = 0.12;
      target.wz += 0.35; // отдача отбрасывает зомби
      tracers.add(Tracer(target.x, best, true));
      if (target.hp <= 0) {
        target.dieT = 0;
        kills++;
        coins++; // монета за зомби
        onKill?.call();
      }
    } else {
      tracers.add(Tracer(playerX, weapon.range, false));
    }
    if (ammo == 0) reloadT = weapon.reload;
  }

  void _coins(double z, List<int> used) {
    if (rnd.nextDouble() > 0.65) return;
    final free = [0, 1, 2].where((l) => !used.contains(l)).toList();
    final l = free[rnd.nextInt(free.length)];
    for (int i = 0; i < 5; i++) {
      things.add(Thing.coin(z - lv.gap * 0.55 + i * 1.6, l, rnd.nextDouble()));
    }
  }
}
