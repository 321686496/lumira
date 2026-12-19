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
import 'package:lumira_app_flutter/shared/widgets/lumira/buttons/lumira_button.dart';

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
}
