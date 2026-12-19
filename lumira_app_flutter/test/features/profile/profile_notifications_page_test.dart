import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lumira_app_flutter/core/theme/theme_controller.dart';
import 'package:lumira_app_flutter/core/theme/theme_tokens.dart';
import 'package:lumira_app_flutter/features/notification/notification_models.dart';
import 'package:lumira_app_flutter/features/notification/notification_providers.dart';
import 'package:lumira_app_flutter/features/profile/pages/profile_notifications_page.dart';

void main() {
  testWidgets('ProfileNotificationsPage renders 5 mock notifications', (tester) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    final items = [
      NotificationItem(
        id: 'streak',
        source: 'local',
        kind: 'streak',
        title: '你的连续打卡已 7 天',
        body: '继续保持，连续记录你的拍摄日常',
        timeMs: now,
        read: false,
      ),
      NotificationItem(
        id: 'template',
        source: 'remote',
        remoteId: 'remote-template',
        kind: 'template',
        templateId: 'tpl_001',
        title: '新模板已上线',
        body: '「复古胶片人像」现已可用',
        timeMs: now - 60000,
        read: false,
      ),
      NotificationItem(
        id: 'challenge',
        source: 'local',
        kind: 'challenge',
        title: '今日挑战已刷新',
        body: '来看看今天的光影任务',
        timeMs: now - 120000,
        read: true,
      ),
      NotificationItem(
        id: 'achievement',
        source: 'local',
        kind: 'achievement',
        title: '解锁新成就',
        body: '你已完成 10 次拍摄',
        timeMs: now - 180000,
        read: true,
      ),
      NotificationItem(
        id: 'system',
        source: 'remote',
        remoteId: 'remote-system',
        kind: 'system',
        title: '系统公告',
        body: '如画新版本已发布',
        timeMs: now - 240000,
        read: true,
      ),
    ];

    await tester.pumpWidget(ProviderScope(
      overrides: [
        themeKeyProvider.overrideWith((ref) => ThemeKey.warmWhite),
        uiStyleProvider.overrideWith((ref) => UIStyle.neumorphic),
        notificationsProvider.overrideWith((ref) async => items),
      ],
      child: const MaterialApp(home: ProfileNotificationsPage()),
    ));
    await tester.pumpAndSettle();

    expect(find.text('通知中心'), findsOneWidget);
    expect(find.text('你的连续打卡已 7 天'), findsOneWidget);
    expect(find.text('新模板已上线'), findsOneWidget);
    expect(find.text('今日挑战已刷新'), findsOneWidget);
    expect(find.text('解锁新成就'), findsOneWidget);
    expect(find.text('系统公告'), findsOneWidget);
    expect(find.byType(Dismissible), findsNWidgets(5));
  });
}
