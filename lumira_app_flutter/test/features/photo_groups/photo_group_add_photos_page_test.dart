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

  void setLargeViewport(WidgetTester tester) {
    tester.binding.window.physicalSizeTestValue = const Size(800, 2400);
    tester.binding.window.devicePixelRatioTestValue = 1.0;
    addTearDown(tester.binding.window.clearPhysicalSizeTestValue);
    addTearDown(tester.binding.window.clearDevicePixelRatioTestValue);
  }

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
    setLargeViewport(tester);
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
    expect(find.text('还可添加 0 张'), findsNothing);

    // 满员时点击剩余可显示的未加入照片（p18）不会选中
    final p18Tile = find.byKey(const ValueKey('photo_group_add_item_p18'));
    expect(p18Tile, findsOneWidget);
    await tester.tap(p18Tile);
    await tester.pump();
    expect(
      find.descendant(of: p18Tile, matching: find.byIcon(Icons.check_rounded)),
      findsNothing,
    );
    expect(find.text('确定'), findsOneWidget);
    expect(find.textContaining('确定('), findsNothing);

    final confirm = tester.widget<LumiraButton>(
      find.byKey(const ValueKey('photo_group_add_confirm_button')),
    );
    expect(confirm.onPressed, isNull);
    final capture = tester.widget<LumiraButton>(
      find.byKey(const ValueKey('photo_group_add_capture_button')),
    );
    expect(capture.onPressed, isNull);
  });

  testWidgets('blocks selecting beyond remaining slots with truthful toast',
      (tester) async {
    setLargeViewport(tester);
    final gallery = GalleryDao(db);
    for (var i = 0; i < 20; i++) {
      await gallery.insert(GalleryItemRecord(id: 'p$i', createdAt: i + 1));
    }
    final dao = PhotoGroupsDao(db);
    final group = await dao.createGroup();
    await dao.addPhotos(group.id, <String>[
      for (var i = 0; i < 16; i++) 'p$i',
    ]);

    await pumpAddPage(tester, group.id);

    // 已有 16 张，仅剩 2 个名额
    expect(find.textContaining('还可添加 2 张'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('photo_group_add_item_p16')));
    await tester.pump();
    expect(find.text('确定(1)'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('photo_group_add_item_p17')));
    await tester.pump();
    expect(find.text('确定(2)'), findsOneWidget);

    // 名额已用尽后再点第 3 张：不得选中，且提示应说明已达上限（0 剩余），
    // 不再是旧的基于 `_slots` 的“最多还能选择 2 张”
    final p18Tile = find.byKey(const ValueKey('photo_group_add_item_p18'));
    await tester.tap(p18Tile);
    await tester.pump();

    expect(find.text('已达到可选上限'), findsOneWidget);
    expect(find.text('最多还能选择 2 张'), findsNothing);
    expect(find.text('最多还能选择 0 张'), findsNothing);
    expect(find.text('确定(2)'), findsOneWidget);
    expect(find.text('确定(3)'), findsNothing);
    expect(
      find.descendant(of: p18Tile, matching: find.byIcon(Icons.check_rounded)),
      findsNothing,
    );
    final p17Tile = find.byKey(const ValueKey('photo_group_add_item_p17'));
    expect(
      find.descendant(of: p17Tile, matching: find.byIcon(Icons.check_rounded)),
      findsOneWidget,
    );
  });
}
