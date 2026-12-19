import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import 'package:lumira_app_flutter/core/db/tables.dart';

/// v61 迁移测试：photos_groups + photo_group_items 两张本地表。
/// 仿 migration_v26_test.dart：在测试内复制 _onCreate/_onUpgrade 的 v61 片段
/// （database_provider.dart 中二者是私有函数，且逻辑与下面完全一致）。
void main() {
  sqfliteFfiInit();
  databaseFactory = databaseFactoryFfiNoIsolate;

  late Database db;

  Future<void> createV61(Database db) async {
    await db.execute(PhotoGroupsTable.createSql);
    await db.execute(PhotoGroupsTable.indexSql);
    await db.execute(PhotoGroupItemsTable.createSql);
    await db.execute(PhotoGroupItemsTable.orderIndexSql);
  }

  setUp(() async {
    db = await openDatabase(
      inMemoryDatabasePath,
      version: 61,
      onCreate: (db, version) => createV61(db),
    );
  });

  tearDown(() async => db.close());

  test('v61 creates photo_groups with expected columns and updated_at index', () async {
    final cols = await db.rawQuery('PRAGMA table_info(${PhotoGroupsTable.name})');
    final names = cols.map((c) => c['name'] as String).toSet();
    expect(
      names,
      containsAll(<String>['id', 'title', 'content', 'tags', 'created_at', 'updated_at']),
    );
    final idCol = cols.firstWhere((c) => c['name'] == 'id');
    expect(idCol['pk'], 1);
    final idx = await db.rawQuery(
      "SELECT name FROM sqlite_master WHERE type='index' AND name='idx_photo_groups_updated_at'",
    );
    expect(idx.length, 1);
  });

  test('v61 photo_groups defaults title/content/tags to empty string', () async {
    await db.insert(PhotoGroupsTable.name, {
      'id': 'g1',
      'created_at': 1,
      'updated_at': 2,
    });
    final row = (await db.query(PhotoGroupsTable.name)).single;
    expect(row['title'], '');
    expect(row['content'], '');
    expect(row['tags'], '');
  });

  test('v61 creates photo_group_items with unique constraint and order index', () async {
    final cols = await db.rawQuery('PRAGMA table_info(${PhotoGroupItemsTable.name})');
    final names = cols.map((c) => c['name'] as String).toSet();
    expect(
      names,
      containsAll(<String>['id', 'group_id', 'gallery_item_id', 'sort_order', 'created_at']),
    );
    final idx = await db.rawQuery(
      "SELECT name FROM sqlite_master WHERE type='index' AND name='idx_photo_group_items_group_order'",
    );
    expect(idx.length, 1);

    await db.insert(PhotoGroupItemsTable.name, {
      'id': 'i1',
      'group_id': 'g1',
      'gallery_item_id': 'p1',
      'sort_order': 0,
      'created_at': 1,
    });
    expect(
      () => db.insert(PhotoGroupItemsTable.name, {
        'id': 'i2',
        'group_id': 'g1',
        'gallery_item_id': 'p1',
        'sort_order': 1,
        'created_at': 2,
      }),
      throwsA(isA<DatabaseException>()),
    );
  });

  test('v61 DDL is idempotent for upgrade after partial create', () async {
    await createV61(db);
    await createV61(db);
    final tables = await db.rawQuery(
      "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('photo_groups','photo_group_items')",
    );
    expect(tables.length, 2);
  });
}
