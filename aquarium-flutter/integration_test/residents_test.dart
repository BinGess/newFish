import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:one_aquarium/aquarium/aquarium_renderer.dart';
import 'package:one_aquarium/aquarium/aquarium_session.dart';
import 'package:one_aquarium/l10n/app_localizations.dart';
import 'package:one_aquarium/main.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets('Remove one twin, keep the tank empty across reload, then refill', (
    tester,
  ) async {
    final session = AquariumSession();
    runApp(OneAquariumApp(session: session));
    Future<void> until(bool Function() done) async {
      for (var i = 0; i < 120 && !done(); i++) {
        await tester.pump(const Duration(milliseconds: 250));
      }
      expect(
        done(),
        isTrue,
        reason:
            'Renderer failed to reach expected state: ${session.error?.code}',
      );
    }

    await until(() => session.ready);
    final renderer = tester.state<AquariumRendererState>(
      find.byType(AquariumRenderer),
    );
    final web = renderer.controller;
    // Isolate the fixture and put any previous device roster back after the test.
    const key = 'aquarium.residents.v1';
    final previous = (await web.runJavaScriptReturningResult(
      'JSON.stringify([localStorage.getItem("$key")])',
    )).toString();
    dynamic decoded = jsonDecode(previous);
    if (decoded is String) decoded = jsonDecode(decoded);
    final original = decoded[0] as String?;
    addTearDown(
      () => web.runJavaScript(
        original == null
            ? 'localStorage.removeItem("$key")'
            : 'localStorage.setItem("$key",${jsonEncode(original)})',
      ),
    );
    if (original != null) {
      await session.setActive(false);
      await web.runJavaScript('localStorage.removeItem("$key")');
      await renderer.reload();
    }
    await until(() => session.ready && session.count == 3);
    await session.setActive(false);
    for (final species in ['ink', 'ink', 'ryukin']) {
      final count = session.count;
      await session.prepareFish(species);
      await session.addFish(species);
      expect(
        session.count,
        count + 1,
        reason: '$species: ${session.notice?.code}, ${session.residents}',
      );
    }
    expect(session.count, 6);
    await session.setNight(true);
    await session.setView(AquariumView.close);
    final before = session.residents;
    final target = before[3];
    final l = AppLocalizations.of(
      tester.element(find.byType(AquariumRenderer)),
    );
    await tester.tap(find.text(l.fishManager));
    await tester.pumpAndSettle();
    final remove = find.byTooltip(l.removeNamed('${l.ink} · 04'));
    await tester.ensureVisible(remove);
    await tester.tap(remove);
    await tester.pumpAndSettle();
    final cancel = MaterialLocalizations.of(
      tester.element(find.byType(AlertDialog)),
    ).cancelButtonLabel;
    await tester.tap(find.text(cancel));
    await tester.pumpAndSettle();
    expect(session.residents, before);
    await tester.tap(remove);
    await tester.pumpAndSettle();
    await tester.tap(find.text(l.removeAction));
    await until(() => session.count == 5);
    await tester.pumpAndSettle();
    expect(session.residents, before.where((f) => f != target).toList());
    expect(session.night, true);
    expect(session.view, AquariumView.close);
    await tester.tap(find.byTooltip(l.closeSelection));
    await tester.pumpAndSettle();
    final kept = session.residents;
    await renderer.reload();
    await until(() => session.ready);
    expect(session.residents, kept);
    for (final f in kept) {
      await session.removeFish(f.id);
    }
    expect(session.count, 0);
    await renderer.reload();
    await until(() => session.ready);
    expect(session.residents, isEmpty);
    expect((await session.inspect())['fish'], isEmpty);
    await session.setActive(false);
    await session.prepareFish('ryukin');
    await session.addFish('ryukin');
    expect(session.count, 1);
  });
}
