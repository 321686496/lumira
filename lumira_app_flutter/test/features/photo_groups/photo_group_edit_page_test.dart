import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import 'package:lumira_app_flutter/core/db/dao/gallery_dao.dart';
import 'package:lumira_app_flutter/core/db/dao/photo_groups_dao.dart';
import 'package:lumira_app_flutter/core/db/database_provider.dart';
import 'package:lumira_app_flutter/core/db/tables.dart';
import 'package:lumira_app_flutter/core/router/route_names.dart';
import 'package:lumira_app_flutter/features/photo_groups/pages/photo_group_edit_page.dart';
import 'package:lumira_app_flutter/features/photo_groups/providers/photo_groups_providers.dart';
import 'package:lumira_app_flutter/features/photo_groups/utils/photo_group_text.dart';
import 'package:lumira_app_flutter/shared/widgets/lumira/buttons/lumira_button.dart';
import 'package:lumira_app_flutter/shared/widgets/lumira/form/lumira_text_field.dart';

class _BlockingSaveDao extends PhotoGroupsDao {
  _BlockingSaveDao(Database db, this.firstSaveCompleter) : super(db);

  final Completer<void> firstSaveCompleter;
  final List<String> savedTitles = <String>[];
  int _calls = 0;

  @override
  Future<void> updateText(
    String id, {
    required String title,
    required String content,
    required String tags,
  }) async {
    _calls++;
    savedTitles.add(title);
    if (_calls == 1) {
      await firstSaveCompleter.future;
      return;
    }
    await super.updateText(id, title: title, content: content, tags: tags);
  }
}

Future<void> _onCreate(Database db, int version) async {
  await db.execute('''
CREATE TABLE ${Tables.galleryItems} (
  ${Tables.colId} TEXT PRIMARY KEY,
  ${Tables.colDataUrl} TEXT,
  ${Tables.colFilePath} TEXT,
  ${Tables.colOriginalPath} TEXT,
  ${Tables.colTransform} TEXT,
  ${Tables.colPostProcess} TEXT,
  ${Tables.colSceneId} TEXT,
  ${Tables.colTemplateId} TEXT,
  ${Tables.colKitId} TEXT,
  ${Tables.colMood} TEXT,
  ${Tables.colLut} TEXT,
  ${Tables.colGalleryItemIsFavorite} INTEGER NOT NULL DEFAULT 0,
  ${Tables.colGalleryItemHidden} INTEGER NOT NULL DEFAULT 0,
  ${Tables.colCreatedAt} INTEGER NOT NULL
)
''');
  await db.execute(PhotoGroupsTable.createSql);
  await db.execute(PhotoGroupsTable.indexSql);
  await db.execute(PhotoGroupItemsTable.createSql);
  await db.execute(PhotoGroupItemsTable.orderIndexSql);
}

void main() {
  late Database db;

  setUpAll(() {
    sqfliteFfiInit();
    databaseFactory = databaseFactoryFfiNoIsolate;
  });

  setUp(() async {
    db = await openDatabase(
      inMemoryDatabasePath,
      version: 1,
      onCreate: _onCreate,
    );
  });

  tearDown(() async {
    await db.close();
  });

  Future<ProviderContainer> pumpEdit(WidgetTester tester, String groupId) async {
    final container = ProviderContainer(
      overrides: [
        databaseProvider.overrideWith((ref) async => db),
      ],
    );
    addTearDown(container.dispose);
    await container.read(photoGroupsDaoProvider.future);

    final router = GoRouter(
      initialLocation: RouteNames.withGroupId(RouteNames.photoGroupsEdit, groupId),
      routes: [
        GoRoute(
          path: RouteNames.photoGroupsEdit,
          pageBuilder: (_, state) => NoTransitionPage(
            child: PhotoGroupEditPage(
              groupId: state.queryParams[RouteNames.paramGroupId] ?? '',
            ),
          ),
        ),
        GoRoute(
          path: RouteNames.photoGroupsPreview,
          pageBuilder: (_, state) => NoTransitionPage(
            child: Scaffold(
              body: Text(
                'PREVIEW_STUB:${state.queryParams[RouteNames.paramGroupId] ?? ''}',
              ),
            ),
          ),
        ),
        GoRoute(
          path: RouteNames.photoGroupsAdd,
          pageBuilder: (_, state) => NoTransitionPage(
            child: Scaffold(
              body: Text(
                'ADD_STUB:${state.queryParams[RouteNames.paramGroupId] ?? ''}',
              ),
            ),
          ),
        ),
        GoRoute(
          path: RouteNames.galleryEdit,
          pageBuilder: (_, __) => const NoTransitionPage(
            child: Scaffold(body: Text('GALLERY_EDIT_STUB')),
          ),
        ),
      ],
    );
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp.router(routerConfig: router),
      ),
    );
    await tester.pumpAndSettle();
    return container;
  }

  testWidgets('edits auto-save, remove photo and preview navigation',
      (tester) async {
    final dao = PhotoGroupsDao(db);
    final group = await dao.createGroup();
    await dao.updateText(
      group.id,
      title: '旧标题',
      content: '旧正文',
      tags: '海边 旅行',
    );
    await GalleryDao(db).insert(GalleryItemRecord(id: 'p1', createdAt: 1));
    await GalleryDao(db).insert(GalleryItemRecord(id: 'p2', createdAt: 2));
    await dao.addPhotos(group.id, <String>['p1', 'p2']);

    await pumpEdit(tester, group.id);

    expect(find.text('旧标题'), findsOneWidget);
    expect(find.text('旧正文'), findsOneWidget);
    expect(find.text('#海边 #旅行'), findsOneWidget);

    await tester.enterText(
      find.byKey(const ValueKey('photo_group_title_field')),
      '新标题',
    );
    await tester.pump(const Duration(milliseconds: 600));
    await tester.pumpAndSettle();

    final saved = await dao.getById(group.id);
    expect(saved!.group.title, '新标题');

    await tester.tap(find.byKey(const ValueKey('photo_group_edit_remove_0')));
    await tester.pumpAndSettle();
    final afterRemove = await dao.getById(group.id);
    expect(afterRemove!.photos.map((p) => p.id).toList(), <String>['p2']);

    await tester.tap(find.byKey(const ValueKey('photo_group_preview_button')));
    await tester.pumpAndSettle();
    expect(find.text('PREVIEW_STUB:${group.id}'), findsOneWidget);
  });

  testWidgets('empty group disables preview and can open add-photos page',
      (tester) async {
    final dao = PhotoGroupsDao(db);
    final group = await dao.createGroup();

    await pumpEdit(tester, group.id);

    final previewButton = tester.widget<LumiraButton>(
      find.byKey(const ValueKey('photo_group_preview_button')),
    );
    expect(previewButton.onPressed, isNull);

    await tester.tap(
      find.byKey(const ValueKey('photo_group_add_photos_button')),
    );
    await tester.pumpAndSettle();
    expect(find.text('ADD_STUB:${group.id}'), findsOneWidget);
  });

  testWidgets('long-press drag moves first photo to last slot and persists',
      (tester) async {
    final dao = PhotoGroupsDao(db);
    final group = await dao.createGroup();
    await GalleryDao(db).insert(GalleryItemRecord(id: 'p1', createdAt: 1));
    await GalleryDao(db).insert(GalleryItemRecord(id: 'p2', createdAt: 2));
    await GalleryDao(db).insert(GalleryItemRecord(id: 'p3', createdAt: 3));
    await dao.addPhotos(group.id, <String>['p1', 'p2', 'p3']);

    await pumpEdit(tester, group.id);

    final firstTile = find.byKey(const ValueKey('photo_group_edit_item_0'));
    final thirdTile = find.byKey(const ValueKey('photo_group_edit_item_2'));
    final gesture = await tester.startGesture(tester.getCenter(firstTile));
    await tester.pump(const Duration(milliseconds: 700));
    await gesture.moveTo(tester.getCenter(thirdTile));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    await gesture.up();
    await tester.pumpAndSettle();

    final reordered = await dao.getById(group.id);
    expect(
      reordered!.photos.map((p) => p.id).toList(),
      <String>['p2', 'p3', 'p1'],
    );
  });

  testWidgets('title field enforces maxTitleLength on input and save',
      (tester) async {
    final dao = PhotoGroupsDao(db);
    final group = await dao.createGroup();

    await pumpEdit(tester, group.id);

    final titleField = find.byKey(const ValueKey('photo_group_title_field'));
    const rawTitle = '一二三四五六七八九十一二三四五六七八九十多出来的字';
    final expected =
        rawTitle.substring(0, PhotoGroupText.maxTitleLength);
    await tester.enterText(titleField, rawTitle);
    await tester.pump(const Duration(milliseconds: 600));
    await tester.pumpAndSettle();

    final field = tester.widget<LumiraTextField>(titleField);
    expect(field.maxLength, PhotoGroupText.maxTitleLength);
    expect(field.controller.text, expected);
    expect(field.controller.text.length, PhotoGroupText.maxTitleLength);

    final saved = await dao.getById(group.id);
    expect(saved!.group.title, expected);
  });

  testWidgets(
      'disposing during in-flight save flushes latest text once without retry',
      (tester) async {
    final completer = Completer<void>();
    final dao = _BlockingSaveDao(db, completer);
    final group = await dao.createGroup();

    final container = ProviderContainer(
      overrides: [
        photoGroupsDaoProvider.overrideWith((ref) async => dao),
      ],
    );
    addTearDown(container.dispose);
    await container.read(photoGroupsDaoProvider.future);

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          home: PhotoGroupEditPage(groupId: group.id),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final titleField = find.byKey(const ValueKey('photo_group_title_field'));
    await tester.enterText(titleField, '第一版');
    await tester.pump(const Duration(milliseconds: 600));
    expect(dao.savedTitles, <String>['第一版']);

    await tester.enterText(titleField, '第二版');
    await tester.pump(const Duration(milliseconds: 600));
    // 第一次保存仍在途，第二次保存被挂起等待重试。
    expect(dao.savedTitles, <String>['第一版']);

    // 销毁页面：兜底保存最新文本，且不应在旧保存完成后对已释放控制器重入保存。
    await tester.pumpWidget(const MaterialApp(home: SizedBox.shrink()));
    await tester.pump();
    expect(dao.savedTitles, <String>['第一版', '第二版']);

    completer.complete();
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));
    await tester.pumpAndSettle();

    expect(dao.savedTitles, <String>['第一版', '第二版']);
    expect(tester.takeException(), isNull);
    final saved = await PhotoGroupsDao(db).getById(group.id);
    expect(saved!.group.title, '第二版');
  });
}
