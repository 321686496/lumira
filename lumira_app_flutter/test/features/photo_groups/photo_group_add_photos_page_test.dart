import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import 'package:lumira_app_flutter/core/db/dao/gallery_dao.dart';
import 'package:lumira_app_flutter/core/db/dao/photo_groups_dao.dart';
import 'package:lumira_app_flutter/core/db/database_provider.dart';
import 'package:lumira_app_flutter/core/db/tables.dart';
import 'package:lumira_app_flutter/features/photo_groups/pages/photo_group_add_photos_page.dart';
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

  Future<void> pumpAddPage(WidgetTester tester, String groupId) async {
    final container = ProviderContainer(
      overrides: [
        databaseProvider.overrideWith((ref) async => db),
      ],
    );
    addTearDown(container.dispose);
    await container.read(photoGroupsDaoProvider.future);

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          home: Builder(
            builder: (context) => Scaffold(
              body: Center(
                child: ElevatedButton(
                  key: const ValueKey('open_add_page'),
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => PhotoGroupAddPhotosPage(groupId: groupId),
                    ),
                  ),
                  child: const Text('open'),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.byKey(const ValueKey('open_add_page')));
    await tester.pumpAndSettle();
  }

  testWidgets('selects photos, respects existing and confirms additions',
      (tester) async {
    final gallery = GalleryDao(db);
    await gallery.insert(GalleryItemRecord(id: 'p1', createdAt: 1));
    await gallery.insert(GalleryItemRecord(id: 'p2', createdAt: 2));
    await gallery.insert(GalleryItemRecord(id: 'p3', createdAt: 3));
    final dao = PhotoGroupsDao(db);
    final group = await dao.createGroup();
    await dao.addPhotos(group.id, <String>['p1']);

    await pumpAddPage(tester, group.id);

    expect(find.text('已加入'), findsOneWidget);
    expect(find.text('确定'), findsOneWidget);

    await tester.tap(
      find.byKey(const ValueKey('photo_group_add_item_p2')),
    );
    await tester.pump();
    expect(find.text('确定(1)'), findsOneWidget);

    await tester.tap(
      find.byKey(const ValueKey('photo_group_add_item_p3')),
    );
    await tester.pump();
    expect(find.text('确定(2)'), findsOneWidget);

    await tester.tap(
      find.byKey(const ValueKey('photo_group_add_item_p3')),
    );
    await tester.pump();
    expect(find.text('确定(1)'), findsOneWidget);

    await tester.tap(
      find.byKey(const ValueKey('photo_group_add_confirm_button')),
    );
    await tester.pumpAndSettle();

    final detail = await dao.getById(group.id);
    expect(detail!.photos.map((p) => p.id).toList(), <String>['p1', 'p2']);
  });

  testWidgets('full group shows limit banner and disables confirm',
      (tester) async {
    final gallery = GalleryDao(db);
    for (var i = 0; i < PhotoGroupsDao.maxPhotosPerGroup + 1; i++) {
      await gallery.insert(GalleryItemRecord(id: 'p$i', createdAt: i + 1));
    }
    final dao = PhotoGroupsDao(db);
    final group = await dao.createGroup();
    await dao.addPhotos(
      group.id,
      List<String>.generate(PhotoGroupsDao.maxPhotosPerGroup, (i) => 'p$i'),
    );

    await pumpAddPage(tester, group.id);

    expect(find.textContaining('图组已达 18 张上限'), findsOneWidget);
    await tester.tap(
      find.byKey(const ValueKey('photo_group_add_item_p18')),
    );
    await tester.pump();
    final confirm = tester.widget<LumiraButton>(
      find.byKey(const ValueKey('photo_group_add_confirm_button')),
    );
    expect(confirm.onPressed, isNull);
  });
}
