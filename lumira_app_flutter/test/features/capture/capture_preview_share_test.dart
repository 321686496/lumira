import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:lumira_app_flutter/core/router/route_names.dart';
import 'package:lumira_app_flutter/features/capture/pages/capture_preview_page.dart';

void main() {
  testWidgets('CapturePreviewPage nav has share button that opens sheet',
      (tester) async {
    final router = GoRouter(
      initialLocation:
          '${RouteNames.capturePreview}?photoUrl=https://example.com/test.jpg',
      routes: [
        GoRoute(
          path: RouteNames.capturePreview,
          name: 'capturePreview',
          builder: (context, state) => CapturePreviewPage(
            photoUrl: state.queryParams['photoUrl'],
            photoId: state.queryParams['photoId'],
          ),
        ),
      ],
    );

    await tester.pumpWidget(ProviderScope(
      child: MaterialApp.router(routerConfig: router),
    ));
    await tester.pumpAndSettle();

    // 验证「更多」入口存在
    final moreIcon = find.byIcon(Icons.more_vert);
    expect(moreIcon, findsOneWidget);

    // 点击「更多」打开操作 Sheet
    await tester.tap(moreIcon);
    await tester.pumpAndSettle();

    // 验证底部 Sheet 出现三个选项
    // 分享 sheet 使用 LumiraCheckboxListTile（非原生 ListTile）
    expect(find.text('保存到系统相册'), findsWidgets);
    expect(find.text('分享到系统'), findsOneWidget);
    expect(find.text('生成 EXIF 海报'), findsOneWidget);
    expect(find.text('生成对比图'), findsOneWidget);
    expect(find.text('删除照片'), findsOneWidget);
  });
}
