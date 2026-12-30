import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';

import 'game.dart';
import 'levels.dart';
import 'painter.dart';
import 'save.dart';
import 'weapons.dart';

const _red = Color(0xFFB01818);
const _gold = Color(0xFFFFC93C);
const _paper = Color(0xFFE8E2D8);

Widget coinsBadge(int n) => Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
      decoration: BoxDecoration(color: const Color(0xAA000000), borderRadius: BorderRadius.circular(20)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Container(
            width: 18,
            height: 18,
            decoration: BoxDecoration(
                color: _gold, shape: BoxShape.circle, border: Border.all(color: const Color(0xFF8A5A08), width: 2))),
        const SizedBox(width: 8),
        Text('$n', style: const TextStyle(color: _gold, fontSize: 18, fontWeight: FontWeight.w900)),
      ]),
    );

Widget bigButton(String t, VoidCallback? onTap, {bool main = false, double width = 250}) => Padding(
      padding: const EdgeInsets.only(top: 10),
      child: SizedBox(
        width: width,
        height: 54,
        child: ElevatedButton(
          style: ElevatedButton.styleFrom(
            backgroundColor: main ? const Color(0xFF8A0F0F) : const Color(0xFF2A2228),
            foregroundColor: Colors.white,
            disabledBackgroundColor: const Color(0xFF1C1A1C),
            disabledForegroundColor: const Color(0xFF666066),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
          onPressed: onTap,
          child: Text(t, textAlign: TextAlign.center, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
        ),
      ),
    );

/* ===================== МЕНЮ ===================== */

class MenuScreen extends StatefulWidget {
  const MenuScreen({super.key});
  @override
  State<MenuScreen> createState() => _MenuState();
}

class _MenuState extends State<MenuScreen> with SingleTickerProviderStateMixin {
  final demo = Game(levels[0], demo: true);
  final tick = ValueNotifier<int>(0);
  late final Ticker _tk;
  Duration _last = Duration.zero;

  @override
  void initState() {
    super.initState();
    _tk = createTicker((e) {
      final dt = (e - _last).inMicroseconds / 1e6;
      _last = e;
      demo.update(math.min(dt, 0.05));
      tick.value++;
    })
      ..start();
  }

  @override
  void dispose() {
    _tk.dispose();
    tick.dispose();
    super.dispose();
  }

  void _open(Widget screen) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen)).then((_) {
      if (mounted) setState(() {});
    });
  }

  @override
  Widget build(BuildContext context) {
    final unlocked = Save.unlocked;
    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(children: [
        Positioned.fill(child: CustomPaint(painter: WorldPainter(demo, tick))),
        const Positioned.fill(
            child: DecoratedBox(
                decoration: BoxDecoration(
                    gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [Color(0x55000000), Color(0xEE000000)])))),
        SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(18, 22, 18, 12),
            child: Column(children: [
              const Text('НЕ ОГЛЯДЫВАЙСЯ',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                      color: _paper,
                      fontSize: 36,
                      fontWeight: FontWeight.w900,
                      letterSpacing: 2,
                      height: 1.0,
                      shadows: [Shadow(color: Color(0xFFB00000), blurRadius: 18)])),
              const SizedBox(height: 8),
              const Text('гаражи. ночь. они идут.', style: TextStyle(color: Color(0xFFB8A898), fontSize: 16)),
              const SizedBox(height: 14),
              Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                coinsBadge(Save.coins),
                const SizedBox(width: 10),
                SizedBox(
                  height: 40,
                  child: ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF8A0F0F),
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20))),
                    onPressed: () => _open(const ArmoryScreen()),
                    icon: const Icon(Icons.gps_fixed, size: 18),
                    label: const Text('Оружейная', style: TextStyle(fontWeight: FontWeight.w800)),
                  ),
                ),
              ]),
              const SizedBox(height: 16),
              Expanded(
                child: GridView.builder(
                  itemCount: levels.length,
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 3, mainAxisSpacing: 12, crossAxisSpacing: 12, childAspectRatio: 0.95),
                  itemBuilder: (c, i) => _tile(i, i < unlocked),
                ),
              ),
            ]),
          ),
        ),
      ]),
    );
  }

  Widget _tile(int i, bool open) {
    final done = i < Save.unlocked - 1;
    final best = Save.best(i);
    return GestureDetector(
      onTap: open ? () => _open(GameScreen(level: levels[i])) : null,
      child: Container(
        padding: const EdgeInsets.all(6),
        decoration: BoxDecoration(
          color: open ? const Color(0xCC2A1C1C) : const Color(0x88111111),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
              color: open ? (done ? const Color(0xFF6A8A4A) : _red) : const Color(0xFF333333), width: 2),
        ),
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          open
              ? Text('${i + 1}', style: const TextStyle(color: Colors.white, fontSize: 30, fontWeight: FontWeight.w900))
              : const Icon(Icons.lock, color: Color(0xFF555555), size: 30),
          const SizedBox(height: 4),
          Text(levels[i].name,
              maxLines: 2,
              textAlign: TextAlign.center,
              style: TextStyle(
                  color: open ? const Color(0xFFD8CFC4) : const Color(0xFF555555),
                  fontSize: 12,
                  fontWeight: FontWeight.w600)),
          if (done && best >= 0)
            Text('монет: $best', style: const TextStyle(color: _gold, fontSize: 11, fontWeight: FontWeight.w700)),
        ]),
      ),
    );
  }
}

/* ===================== ОРУЖЕЙНАЯ ===================== */

class ArmoryScreen extends StatefulWidget {
  const ArmoryScreen({super.key});
  @override
  State<ArmoryScreen> createState() => _ArmoryState();
}

class _ArmoryState extends State<ArmoryScreen> {
  late Weapon w = weaponById(Save.weapon);
  late Skin preview = skinById(Save.skin(w.id));

  void _pickWeapon(Weapon nw) => setState(() {
        w = nw;
        preview = skinById(Save.skin(nw.id));
      });

  void _weaponAction() {
    final owned = Save.ownedWeapons.contains(w.id);
    if (!owned) {
      if (Save.coins < w.price) return;
      Save.coins = Save.coins - w.price;
      Save.addWeapon(w.id);
      HapticFeedback.mediumImpact();
    }
    Save.weapon = w.id;
    setState(() {});
  }

  void _skinAction() {
    final owned = Save.skinsOf(w.id).contains(preview.id);
    if (!owned) {
      if (!Save.ownedWeapons.contains(w.id) || Save.coins < preview.price) return;
      Save.coins = Save.coins - preview.price;
      Save.addSkin(w.id, preview.id);
      HapticFeedback.mediumImpact();
    }
    Save.setSkin(w.id, preview.id);
    setState(() {});
  }

  Widget _stat(String name, double v) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(children: [
          SizedBox(width: 120, child: Text(name, style: const TextStyle(color: Color(0xFFB8A898), fontSize: 14))),
          Expanded(
              child: ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: LinearProgressIndicator(
                      value: cl(v),
                      minHeight: 9,
                      backgroundColor: const Color(0xFF2A2228),
                      valueColor: const AlwaysStoppedAnimation<Color>(_red)))),
        ]),
      );

  @override
  Widget build(BuildContext context) {
    final ownedW = Save.ownedWeapons;
    final ownsW = ownedW.contains(w.id);
    final equipped = Save.weapon == w.id;
    final ownsS = Save.skinsOf(w.id).contains(preview.id);
    final wearing = Save.skin(w.id) == preview.id;

    final String wLabel = equipped
        ? 'В руках'
        : ownsW
            ? 'Взять в руки'
            : Save.coins >= w.price
                ? 'Купить за ${w.price}'
                : 'Нужно ${w.price} монет';
    final String sLabel = !ownsW
        ? 'Сначала купи оружие'
        : wearing
            ? 'Надет'
            : ownsS
                ? 'Надеть скин'
                : Save.coins >= preview.price
                    ? 'Купить скин за ${preview.price}'
                    : 'Нужно ${preview.price} монет';
    final wEnabled = !equipped && (ownsW || Save.coins >= w.price);
    final sEnabled = ownsW && !wearing && (ownsS || Save.coins >= preview.price);

    return Scaffold(
      backgroundColor: const Color(0xFF0E0A0C),
      body: SafeArea(
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(8, 8, 16, 0),
            child: Row(children: [
              IconButton(
                  onPressed: () => Navigator.pop(context),
                  icon: const Icon(Icons.arrow_back, color: Colors.white, size: 28)),
              const Expanded(
                  child: Text('ОРУЖЕЙНАЯ',
                      style: TextStyle(color: _paper, fontSize: 24, fontWeight: FontWeight.w900, letterSpacing: 2))),
              coinsBadge(Save.coins),
            ]),
          ),
          Expanded(
            child: ListView(padding: const EdgeInsets.fromLTRB(18, 10, 18, 24), children: [
              Container(
                height: 170,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(18),
                  gradient: const RadialGradient(colors: [Color(0xFF3A2A24), Color(0xFF140E10)], radius: 0.9),
                ),
                padding: const EdgeInsets.all(14),
                child: CustomPaint(painter: GunPainter(w, preview)),
              ),
              const SizedBox(height: 12),
              Text(w.name, style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w900)),
              Text('скин: ${preview.name} · ${preview.rarity.label}', style: TextStyle(color: preview.rarity.color, fontSize: 15)),
              const SizedBox(height: 8),
              _stat('Урон', w.damage / 6),
              _stat('Скорострельность', w.rate / 8),
              _stat('Патронов', w.mag / 30),
              _stat('Дальность', w.range / 60),
              Center(child: bigButton(wLabel, wEnabled ? _weaponAction : null, main: !ownsW)),
              const SizedBox(height: 18),
              SizedBox(
                height: 104,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: weapons.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 10),
                  itemBuilder: (c, i) {
                    final it = weapons[i];
                    final sel = it.id == w.id;
                    final own = ownedW.contains(it.id);
                    return GestureDetector(
                      onTap: () => _pickWeapon(it),
                      child: Container(
                        width: 128,
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: const Color(0xFF1E1618),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: sel ? _red : const Color(0xFF2E2628), width: 2),
                        ),
                        child: Column(children: [
                          Expanded(child: CustomPaint(size: Size.infinite, painter: GunPainter(it, skinById(Save.skin(it.id))))),
                          Text(it.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700)),
                          Text(own ? (Save.weapon == it.id ? 'в руках' : 'куплено') : '${it.price} монет',
                              style: TextStyle(color: own ? const Color(0xFF8AB06A) : _gold, fontSize: 11)),
                        ]),
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(height: 20),
              const Text('Скины', style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w900)),
              const Text('Только внешний вид, на урон не влияют',
                  style: TextStyle(color: Color(0xFF8A7E78), fontSize: 13)),
              const SizedBox(height: 10),
              GridView.count(
                crossAxisCount: 3,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 10,
                crossAxisSpacing: 10,
                childAspectRatio: 0.85,
                children: [
                  for (final s in skins)
                    GestureDetector(
                      onTap: () => setState(() => preview = s),
                      child: Container(
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [Color.lerp(const Color(0xFF1E1618), s.rarity.color, 0.22)!, const Color(0xFF1E1618)],
                          ),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                              color: s.id == preview.id ? s.rarity.color : s.rarity.color.withAlpha(110),
                              width: s.id == preview.id ? 3 : 2),
                          boxShadow: [
                            if (s.rarity == Rarity.legendary)
                              BoxShadow(color: s.rarity.color.withAlpha(80), blurRadius: 12),
                          ],
                        ),
                        child: Column(children: [
                          Expanded(child: CustomPaint(size: Size.infinite, painter: GunPainter(w, s))),
                          Text(s.name, style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700)),
                          Text(s.rarity.label, style: TextStyle(color: s.rarity.color, fontSize: 11, fontWeight: FontWeight.w700)),
                          Text(
                              Save.skin(w.id) == s.id
                                  ? 'надет'
                                  : Save.skinsOf(w.id).contains(s.id)
                                      ? 'куплен'
                                      : '${s.price} монет',
                              style: const TextStyle(color: _gold, fontSize: 11)),
                        ]),
                      ),
                    ),
                ],
              ),
              Center(child: bigButton(sLabel, sEnabled ? _skinAction : null, main: !ownsS)),
            ]),
          ),
        ]),
      ),
    );
  }
}

/* ===================== ЗАБЕГ ===================== */

class GameScreen extends StatefulWidget {
  const GameScreen({super.key, required this.level});
  final Level level;
  @override
  State<GameScreen> createState() => _GameState();
}

class _GameState extends State<GameScreen> with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  late Game g;
  late Weapon weapon;
  late Skin skin;
  final tick = ValueNotifier<int>(0);
  late final Ticker _tk;
  Duration _last = Duration.zero;
  bool paused = false, saved = false, _fired = false;
  double _drag = 0;

  @override
  void initState() {
    super.initState();
    weapon = weaponById(Save.weapon);
    skin = skinById(Save.skin(weapon.id));
    g = _newGame();
    WidgetsBinding.instance.addObserver(this);
    _tk = createTicker((e) {
      final dt = (e - _last).inMicroseconds / 1e6;
      _last = e;
      if (!paused) g.update(math.min(dt, 0.05));
      tick.value++;
    })
      ..start();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _tk.dispose();
    tick.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed && g.state == GState.run) {
      g.trigger = false;
      setState(() => paused = true);
    }
  }

  Game _newGame() {
    final ng = Game(widget.level, weapon: weapon);
    ng.onCoin = () => HapticFeedback.selectionClick();
    ng.onKill = () => HapticFeedback.mediumImpact();
    ng.onShot = () => HapticFeedback.lightImpact();
    ng.onEnd = _end;
    return ng;
  }

  void _end() {
    if (saved) return;
    saved = true;
    g.trigger = false;
    Save.coins = Save.coins + g.coins;
    if (g.state == GState.win) {
      final i = widget.level.index;
      if (Save.unlocked < i + 2) Save.unlocked = i + 2;
      if (g.coins > Save.best(i)) Save.setBest(i, g.coins);
    } else {
      HapticFeedback.heavyImpact();
    }
  }

  void _restart() => setState(() {
        g = _newGame();
        saved = false;
        paused = false;
      });

  void _move(int d) {
    if (paused || g.state != GState.run) return;
    g.move(d);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: AnimatedBuilder(
        animation: tick,
        builder: (context, _) {
          final lv = widget.level;
          return Stack(children: [
            Positioned.fill(
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onHorizontalDragStart: (_) {
                  _drag = 0;
                  _fired = false;
                },
                onHorizontalDragUpdate: (d) {
                  if (_fired) return;
                  _drag += d.delta.dx;
                  if (_drag.abs() > 22) {
                    _fired = true;
                    _move(_drag > 0 ? 1 : -1);
                  }
                },
                onTapUp: (d) => _move(d.localPosition.dx < MediaQuery.of(context).size.width / 2 ? -1 : 1),
                child: CustomPaint(painter: WorldPainter(g, tick), size: Size.infinite),
              ),
            ),
            if (g.state == GState.dead && g.endT < 0.8)
              Positioned.fill(child: IgnorePointer(child: CustomPaint(painter: ScreamPainter(g.endT)))),
            SafeArea(child: Padding(padding: const EdgeInsets.all(12), child: _hud(lv))),
            if (g.state == GState.run) _fireButton(),
            if (g.state == GState.run && g.t < 1.4)
              const IgnorePointer(
                child: SafeArea(
                  child: Align(
                    alignment: Alignment.topCenter,
                    child: Padding(
                      padding: EdgeInsets.only(top: 70),
                      child: Text('БЕГИ!',
                      style: TextStyle(
                          color: Colors.white,
                          fontSize: 34,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 4,
                          shadows: [Shadow(color: Color(0xFFB00000), blurRadius: 24)])),
                    ),
                  ),
                ),
              ),
            if (g.state == GState.run && g.t < 4 && lv.index == 0)
              const Positioned(
                left: 20,
                right: 20,
                bottom: 160,
                child: IgnorePointer(
                  child: Text('Свайп или тап влево-вправо, чтобы уворачиваться.\nДержи ОГОНЬ, чтобы стрелять.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w700, shadows: [
                        Shadow(color: Colors.black, blurRadius: 8),
                      ])),
                ),
              ),
            if (paused)
              _panel('ПАУЗА', Colors.white, [], [
                bigButton('Продолжить', () => setState(() => paused = false), main: true),
                bigButton('Заново', _restart),
                bigButton('В меню', () => Navigator.pop(context)),
              ]),
            if (g.state == GState.dead && g.endT >= 0.8)
              _panel('ТЕБЯ СОЖРАЛИ', const Color(0xFFE02020), [
                _line('Пробежал ${g.dist.round()} из ${lv.length.round()} м'),
                _line('Убито зомби: ${g.kills}   Монет: ${g.coins}'),
              ], [
                bigButton('Ещё раз', _restart, main: true),
                bigButton('В меню', () => Navigator.pop(context)),
              ]),
            if (g.state == GState.win && g.endT > 0.5)
              _panel(lv.index == levels.length - 1 ? 'ТЫ ДОМА' : 'ВЫБРАЛСЯ', const Color(0xFFFFD98A), [
                _line('Убито зомби: ${g.kills}'),
                _line('Монет за уровень: ${g.coins}'),
              ], [
                if (lv.index < levels.length - 1)
                  bigButton('Следующий уровень', () {
                    Navigator.pushReplacement(
                        context, MaterialPageRoute(builder: (_) => GameScreen(level: levels[lv.index + 1])));
                  }, main: true),
                bigButton('Заново', _restart),
                bigButton('В меню', () => Navigator.pop(context)),
              ]),
          ]);
        },
      ),
    );
  }

  Widget _line(String t) => Padding(
        padding: const EdgeInsets.only(top: 6),
        child: Text(t, textAlign: TextAlign.center, style: const TextStyle(color: _paper, fontSize: 17)),
      );

  Widget _panel(String title, Color color, List<Widget> lines, List<Widget> buttons) => Positioned.fill(
        child: Container(
          color: const Color(0xD0000000),
          alignment: Alignment.center,
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text(title,
                textAlign: TextAlign.center,
                style: TextStyle(color: color, fontSize: 42, fontWeight: FontWeight.w900, letterSpacing: 2)),
            const SizedBox(height: 10),
            ...lines,
            const SizedBox(height: 18),
            ...buttons,
          ]),
        ),
      );

  Widget _hud(Level lv) {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        GestureDetector(
          onTap: () {
            if (g.state == GState.run) {
              g.trigger = false;
              setState(() => paused = true);
            }
          },
          child: Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(color: const Color(0xAA000000), borderRadius: BorderRadius.circular(14)),
            child: const Icon(Icons.pause, color: Colors.white, size: 28),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${lv.index + 1}. ${lv.name}',
                style: const TextStyle(
                    color: Colors.white,
                    fontSize: 17,
                    fontWeight: FontWeight.w800,
                    shadows: [Shadow(color: Colors.black, blurRadius: 6)])),
            const SizedBox(height: 6),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: cl(g.dist / lv.length),
                minHeight: 8,
                backgroundColor: const Color(0x55FFFFFF),
                valueColor: const AlwaysStoppedAnimation<Color>(_red),
              ),
            ),
          ]),
        ),
        const SizedBox(width: 12),
        coinsBadge(g.coins),
      ]),
    ]);
  }

  Widget _fireButton() {
    final reloading = g.reloadT > 0;
    return Positioned(
      right: 18,
      bottom: 28,
      child: SafeArea(
        child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Container(
            width: 112,
            padding: const EdgeInsets.all(8),
            margin: const EdgeInsets.only(right: 10),
            decoration: BoxDecoration(color: const Color(0xAA000000), borderRadius: BorderRadius.circular(14)),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              SizedBox(height: 44, child: CustomPaint(size: Size.infinite, painter: GunPainter(weapon, skin))),
              Text(reloading ? 'перезарядка' : '${g.ammo} / ${weapon.mag}',
                  style: TextStyle(
                      color: reloading ? const Color(0xFFFF8A6A) : Colors.white,
                      fontSize: 14,
                      fontWeight: FontWeight.w800)),
            ]),
          ),
          Listener(
            onPointerDown: (_) => g.trigger = true,
            onPointerUp: (_) => g.trigger = false,
            onPointerCancel: (_) => g.trigger = false,
            child: Container(
              width: 96,
              height: 96,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: g.trigger ? const Color(0xFFE02A2A) : const Color(0xCC8A0F0F),
                border: Border.all(color: Colors.white.withAlpha(180), width: 3),
                boxShadow: const [BoxShadow(color: Color(0x88FF0000), blurRadius: 18)],
              ),
              child: const Text('ОГОНЬ', style: TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w900)),
            ),
          ),
        ]),
      ),
    );
  }
}
