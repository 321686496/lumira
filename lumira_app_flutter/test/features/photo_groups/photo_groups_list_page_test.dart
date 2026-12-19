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
import 'package:lumira_app_flutter/features/photo_groups/pages/photo_groups_list_page.dart';
import 'package:lumira_app_flutter/features/photo_groups/providers/photo_groups_providers.dart';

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

  Future<ProviderContainer> pumpPage(WidgetTester tester) async {
    final container = ProviderContainer(
      overrides: [
        databaseProvider.overrideWith((ref) async => db),
      ],
    );
    addTearDown(container.dispose);
    await container.read(photoGroupsDaoProvider.future);
    await container.read(photoGroupsListProvider.future);

    final router = GoRouter(
      initialLocation: RouteNames.photoGroups,
      routes: [
        GoRoute(
          path: RouteNames.photoGroups,
          pageBuilder: (_, __) => const NoTransitionPage(
            child: PhotoGroupsListPage(),
          ),
        ),
        GoRoute(
          path: RouteNames.photoGroupsEdit,
          pageBuilder: (_, state) => NoTransitionPage(
            child: Scaffold(
              body: Center(
                child: Text('EDIT_STUB:${state.queryParams[RouteNames.paramGroupId] ?? ''}'),
              ),
            ),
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

  testWidgets('empty state shows hint and creates a group then opens edit',
      (tester) async {
    await pumpPage(tester);
    expect(find.text('还没有照片图组'), findsOneWidget);
    expect(
      find.byKey(const ValueKey('photo_groups_empty_create_button')),
      findsOneWidget,
    );

    await tester.tap(
      find.byKey(const ValueKey('photo_groups_empty_create_button')),
    );
    await tester.pumpAndSettle();

    expect(find.textContaining('EDIT_STUB:pg_'), findsOneWidget);
  });

  testWidgets('card shows summary and deleting group keeps photos',
      (tester) async {
    final dao = PhotoGroupsDao(db);
    final group = await dao.createGroup();
    await dao.updateText(
      group.id,
      title: '海边日落',
      content: '海风很舒服',
      tags: '海边 旅行',
    );
    await GalleryDao(db).insert(
      GalleryItemRecord(id: 'p1', createdAt: 1),
    );
    await dao.addPhotos(group.id, <String>['p1']);

    await pumpPage(tester);

    expect(find.text('海边日落'), findsOneWidget);
    expect(find.textContaining('1/18 张'), findsOneWidget);
    expect(find.text('海风很舒服'), findsOneWidget);
    expect(find.text('#海边 #旅行'), findsOneWidget);

    await tester.tap(find.byKey(ValueKey('photo_group_more_${group.id}')));
    await tester.pumpAndSettle();
    expect(find.text('打开图组'), findsOneWidget);
    expect(find.text('删除图组'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('photo_group_action_delete')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('photo_group_delete_confirm')));
    await tester.pumpAndSettle();

    expect(find.text('海边日落'), findsNothing);
    expect(find.text('还没有照片图组'), findsOneWidget);
    expect(await db.query(PhotoGroupsTable.name), isEmpty);
    expect((await db.query(Tables.galleryItems)).length, 1);
  });
}
