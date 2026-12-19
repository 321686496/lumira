import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import 'package:lumira_app_flutter/core/db/tables.dart';
import 'package:lumira_app_flutter/core/db/dao/gallery_dao.dart';
import 'package:lumira_app_flutter/core/db/dao/photo_groups_dao.dart';

void main() {
  sqfliteFfiInit();
  databaseFactory = databaseFactoryFfiNoIsolate;

  late Database db;
  late PhotoGroupsDao dao;
  late int tick;

  DateTime clock() {
    tick++;
    return DateTime.fromMillisecondsSinceEpoch(1700000000000 + tick * 1000);
  }

  Future<void> insertPhoto(String id, {bool hidden = false, int createdAt = 1}) async {
    await db.insert(
      Tables.galleryItems,
      GalleryItemRecord(
        id: id,
        dataUrl: 'data:image/jpeg;base64,$id',
        filePath: '/tmp/$id.jpg',
        isHidden: hidden,
        createdAt: createdAt,
      ).toRow(),
    );
  }

  Future<void> insertPhotos(List<String> ids) async {
    for (var i = 0; i < ids.length; i++) {
      await insertPhoto(ids[i], createdAt: i + 1);
    }
  }

  setUp(() async {
    tick = 0;
    db = await openDatabase(
      inMemoryDatabasePath,
      version: 1,
      onCreate: (db, version) async {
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
      },
    );
    dao = PhotoGroupsDao(db, clock: clock);
  });

  tearDown(() async => db.close());

  test('createGroup persists empty defaults and appears in summaries', () async {
    final group = await dao.createGroup();
    expect(group.id, isNotEmpty);
    expect(group.title, '');
    expect(group.content, '');
    expect(group.tags, '');

    final list = await dao.listSummaries();
    expect(list.length, 1);
    expect(list.first.group.id, group.id);
    expect(list.first.photoCount, 0);
    expect(list.first.coverPhoto, isNull);

    final detail = await dao.getById(group.id);
    expect(detail, isNotNull);
    expect(detail!.photos, isEmpty);
    expect(detail.isEmpty, isTrue);
    expect(detail.isFull, isFalse);
  });

  test('getById returns null for unknown group', () async {
    expect(await dao.getById('missing'), isNull);
  });

  test('createGroup accepts initial title', () async {
    final group = await dao.createGroup(title: '周末扫街');
    expect(group.title, '周末扫街');
    final detail = await dao.getById(group.id);
    expect(detail!.group.title, '周末扫街');
  });

  test('listSummaries orders by updated_at DESC and computes count + cover', () async {
    await insertPhotos(<String>['p1', 'p2', 'p3']);
    final older = await dao.createGroup(title: '旧组');
    final newer = await dao.createGroup(title: '新组');
    await dao.addPhotos(older.id, <String>['p2', 'p1']);
    await dao.addPhotos(newer.id, <String>['p3']);

    final list = await dao.listSummaries();
    expect(list.map((s) => s.group.id).toList(), <String>[newer.id, older.id]);
    final olderSummary = list.firstWhere((s) => s.group.id == older.id);
    expect(olderSummary.photoCount, 2);
    expect(olderSummary.coverPhoto!.id, 'p2');

    // 再更新旧组文案后应排到最前
    await dao.updateText(older.id, title: '旧组改', content: '正文', tags: '旅行 美食');
    final reordered = await dao.listSummaries();
    expect(reordered.first.group.id, older.id);
    expect(reordered.first.group.title, '旧组改');
  });

  test('updateText persists text fields and bumps updated_at', () async {
    final group = await dao.createGroup();
    await dao.updateText(group.id, title: '标题', content: '正文内容', tags: '旅行 美食');
    final detail = await dao.getById(group.id);
    expect(detail!.group.title, '标题');
    expect(detail.group.content, '正文内容');
    expect(detail.group.tags, '旅行 美食');
    expect(detail.group.updatedAt, greaterThan(group.updatedAt));
  });

  test('addPhotos dedups input/existing, ignores unknown ids, caps at 18 and normalizes order', () async {
    final ids = List<String>.generate(20, (i) => 'p${i + 1}');
    await insertPhotos(ids);
    final group = await dao.createGroup();

    final added = await dao.addPhotos(group.id, <String>['p2', 'p1', 'p2', 'missing']);
    expect(added, <String>['p2', 'p1']);
    final again = await dao.addPhotos(group.id, <String>['p1', 'p3']);
    expect(again, <String>['p3']);

    final detail = await dao.getById(group.id);
    expect(detail!.photos.map((p) => p.id).toList(), <String>['p2', 'p1', 'p3']);
    expect(detail.isFull, isFalse);

    // 再补 15 张达到 18 上限，超出部分被截断
    final rest = List<String>.generate(17, (i) => 'p${i + 4}');
    final addedRest = await dao.addPhotos(group.id, rest);
    expect(addedRest.length, 15);
    final fullDetail = await dao.getById(group.id);
    expect(fullDetail!.photos.length, 18);
    expect(fullDetail.isFull, isTrue);
    expect(fullDetail.photos.map((p) => p.id).toList().take(3), <String>['p2', 'p1', 'p3']);
    expect(fullDetail.photos.map((p) => p.id).toSet().length, 18);

    // 满员后继续添加返回空
    await insertPhoto('p99');
    expect(await dao.addPhotos(group.id, <String>['p99']), isEmpty);

    // sort_order 归一化为 0..17
    final rows = await db.query(
      PhotoGroupItemsTable.name,
      where: '${PhotoGroupItemsTable.colGroupId} = ?',
      whereArgs: <Object?>[group.id],
      orderBy: '${Tables.colSortOrder} ASC',
    );
    expect(rows.map((r) => r[Tables.colSortOrder]).toList(), List<int>.generate(18, (i) => i));
  });

  test('addPhotos returns empty for missing group or empty input', () async {
    await insertPhoto('p1');
    expect(await dao.addPhotos('missing', <String>['p1']), isEmpty);
    final group = await dao.createGroup();
    expect(await dao.addPhotos(group.id, const <String>[]), isEmpty);
  });

  test('removePhoto removes link, normalizes order and bumps updated_at', () async {
    await insertPhotos(<String>['p1', 'p2', 'p3']);
    final group = await dao.createGroup();
    await dao.addPhotos(group.id, <String>['p1', 'p2', 'p3']);
    await dao.removePhoto(group.id, 'p2');

    final detail = await dao.getById(group.id);
    expect(detail!.photos.map((p) => p.id).toList(), <String>['p1', 'p3']);
    expect(detail.group.updatedAt, greaterThan(group.updatedAt));
    final rows = await db.query(
      PhotoGroupItemsTable.name,
      where: '${PhotoGroupItemsTable.colGroupId} = ?',
      whereArgs: <Object?>[group.id],
      orderBy: '${Tables.colSortOrder} ASC',
    );
    expect(rows.map((r) => r[Tables.colSortOrder]).toList(), <int>[0, 1]);
  });

  test('reorderPhotos applies given order, ignores unknown/dups and appends unlisted valid ids', () async {
    await insertPhotos(<String>['p1', 'p2', 'p3', 'p4']);
    final group = await dao.createGroup();
    await dao.addPhotos(group.id, <String>['p1', 'p2', 'p3']);

    await dao.reorderPhotos(group.id, <String>['p3', 'unknown', 'p3', 'p1']);
    final detail = await dao.getById(group.id);
    expect(detail!.photos.map((p) => p.id).toList(), <String>['p3', 'p1', 'p2']);

    // p2 未列出，保留并追加到末尾；不存在的照片不应被插入
    await dao.reorderPhotos(group.id, <String>['p2', 'p4']);
    final detail2 = await dao.getById(group.id);
    expect(detail2!.photos.map((p) => p.id).toList(), <String>['p2', 'p3', 'p1']);
  });

  test('deleteGroup deletes group and items without touching gallery photos', () async {
    await insertPhotos(<String>['p1', 'p2']);
    final group = await dao.createGroup(title: '待删');
    await dao.addPhotos(group.id, <String>['p1', 'p2']);
    await dao.deleteGroup(group.id);

    expect(await dao.getById(group.id), isNull);
    expect(await dao.listSummaries(), isEmpty);
    final items = await db.query(PhotoGroupItemsTable.name);
    expect(items, isEmpty);
    final photos = await db.query(Tables.galleryItems);
    expect(photos.length, 2);
  });

  test('deleting a gallery item hides it from detail, count and cover automatically', () async {
    await insertPhotos(<String>['p1', 'p2']);
    final group = await dao.createGroup(title: '级联可见性');
    await dao.addPhotos(group.id, <String>['p1', 'p2']);

    await db.delete(Tables.galleryItems, where: '${Tables.colId} = ?', whereArgs: <Object?>['p1']);

    final detail = await dao.getById(group.id);
    expect(detail!.photos.map((p) => p.id).toList(), <String>['p2']);
    final summary = (await dao.listSummaries()).single;
    expect(summary.photoCount, 1);
    expect(summary.coverPhoto!.id, 'p2');

    // 再次 reorder / add 时清理悬空关联
    await dao.reorderPhotos(group.id, <String>['p2']);
    final items = await db.query(
      PhotoGroupItemsTable.name,
      where: '${PhotoGroupItemsTable.colGroupId} = ?',
      whereArgs: <Object?>[group.id],
    );
    expect(items.length, 1);
    expect(items.single[PhotoGroupItemsTable.colGalleryItemId], 'p2');
  });
}
