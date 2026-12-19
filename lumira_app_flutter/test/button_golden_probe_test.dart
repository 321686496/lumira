import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:lumira_app_flutter/core/theme/app_theme.dart';
import 'package:lumira_app_flutter/core/theme/theme_controller.dart';
import 'package:lumira_app_flutter/core/theme/theme_tokens.dart';
import 'package:lumira_app_flutter/shared/widgets/lumira/buttons/lumira_button.dart';

void main() {
  // 金图像素受不同平台 Skia/字体光栅化影响，仅本地显式开启时做 golden 对比；
  // 默认仅验证按钮各状态可正常渲染无异常（CI Linux 与 Windows 基线不通用）。
  const visual = bool.fromEnvironment('VISUAL_GOLDEN');
  Future<void> pumpPrimary(
    WidgetTester tester, {
    required UIStyle style,
    required ThemeKey theme,
  }) async {
    await tester.pumpWidget(const SizedBox.shrink());
    final container = ProviderContainer(overrides: [
      themeKeyProvider.overrideWith((ref) => theme),
      uiStyleProvider.overrideWith((ref) => style),
    ]);
    addTearDown(container.dispose);
    await tester.pumpWidget(
      ProviderScope(
        parent: container,
        child: MaterialApp(
          debugShowCheckedModeBanner: false,
          home: Scaffold(
            body: Center(
              child: LumiraButton(
                variant: ButtonVariant.primary,
                onPressed: () {},
                child: const Text('去拍摄'),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pump();
  }

  testWidgets('golden: 主色按钮 neumorphic 常态', (tester) async {
    await pumpPrimary(tester, style: UIStyle.neumorphic, theme: ThemeKey.warmWhite);
    if (visual) {
      await expectLater(
          find.byType(MaterialApp), matchesGoldenFile('goldens/btn_neu_normal.png'));
    } else {
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('golden: 主色按钮 neumorphic 按压', (tester) async {
    await pumpPrimary(tester, style: UIStyle.neumorphic, theme: ThemeKey.warmWhite);
    final center = tester.getCenter(find.byType(LumiraButton));
    final g = await tester.startGesture(center);
    await tester.pump();
    if (visual) {
      await expectLater(
          find.byType(MaterialApp), matchesGoldenFile('goldens/btn_neu_pressed.png'));
    } else {
      expect(tester.takeException(), isNull);
    }
    await g.up();
    await tester.pump();
  });

  testWidgets('golden: 次色按钮 neumorphic 常态(参照)', (tester) async {
    await tester.pumpWidget(const SizedBox.shrink());
    final container = ProviderContainer(overrides: [
      themeKeyProvider.overrideWith((ref) => ThemeKey.warmWhite),
      uiStyleProvider.overrideWith((ref) => UIStyle.neumorphic),
    ]);
    addTearDown(container.dispose);
    await tester.pumpWidget(
      ProviderScope(
        parent: container,
        child: MaterialApp(
          debugShowCheckedModeBanner: false,
          home: Scaffold(
            body: Center(
              child: LumiraButton(
                variant: ButtonVariant.secondary,
                onPressed: () {},
                child: const Text('导入照片'),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    if (visual) {
      await expectLater(
          find.byType(MaterialApp), matchesGoldenFile('goldens/btn_neu_secondary.png'));
    } else {
      expect(tester.takeException(), isNull);
    }
  });
}