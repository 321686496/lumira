import 'package:sqflite/sqflite.dart';

import '../tables.dart';
import 'gallery_dao.dart';

/// 图组主记录。
class PhotoGroupRecord {
  final String id;
  final String title;
  final String content;
  final String tags;
  final int createdAt;
  final int updatedAt;

  const PhotoGroupRecord({
    required this.id,
    required this.title,
    required this.content,
    required this.tags,
    required this.createdAt,
    required this.updatedAt,
  });

  factory PhotoGroupRecord.fromRow(Map<String, Object?> row) {
    return PhotoGroupRecord(
      id: row[Tables.colId] as String,
      title: (row[PhotoGroupsTable.colTitle] as String?) ?? '',
      content: (row[PhotoGroupsTable.colContent] as String?) ?? '',
      tags: (row[PhotoGroupsTable.colTags] as String?) ?? '',
      createdAt: (row[Tables.colCreatedAt] as int?) ?? 0,
      updatedAt: (row[Tables.colUpdatedAt] as int?) ?? 0,
    );
  }
}

/// 图组列表摘要：照片数量 + 首张有效封面。
class PhotoGroupSummary {
  final PhotoGroupRecord group;
  final int photoCount;
  final GalleryItemRecord? coverPhoto;

  const PhotoGroupSummary({
    required this.group,
    required this.photoCount,
    this.coverPhoto,
  });
}

/// 图组详情：主记录 + 按 sort_order 排序的有效照片。
class PhotoGroupDetail {
  final PhotoGroupRecord group;
  final List<GalleryItemRecord> photos;

  const PhotoGroupDetail({required this.group, required this.photos});

  bool get isEmpty => photos.isEmpty;
  bool get isFull => photos.length >= PhotoGroupsDao.maxPhotosPerGroup;
}

/// 照片图组 DAO（纯本地 sqflite）。
/// 图组与照片通过 photo_group_items 软关联，所有照片查询 INNER JOIN gallery_items，
/// 因此相册中删除照片后图组内自动不可见。
class PhotoGroupsDao {
  PhotoGroupsDao(this._db, {DateTime Function()? clock}) : _clock = clock ?? DateTime.now;

  final Database _db;
  final DateTime Function() _clock;

  static const int maxPhotosPerGroup = 18;

  static int _seq = 0;

  String _newId(String prefix) {
    _seq++;
    return '${prefix}_${_clock().microsecondsSinceEpoch}_$_seq';
  }

  Future<List<PhotoGroupSummary>> listSummaries() async {
    final groupRows = await _db.query(
      PhotoGroupsTable.name,
      orderBy: '${Tables.colUpdatedAt} DESC, ${Tables.colCreatedAt} DESC',
    );
    final result = <PhotoGroupSummary>[];
    for (final row in groupRows) {
      final group = PhotoGroupRecord.fromRow(row);
      final photoRows = await _queryGroupPhotos(_db, group.id);
      final photos = photoRows.map(GalleryItemRecord.fromRow).toList(growable: false);
      result.add(
        PhotoGroupSummary(
          group: group,
          photoCount: photos.length,
          coverPhoto: photos.isEmpty ? null : photos.first,
        ),
      );
    }
    return result;
  }

  Future<PhotoGroupDetail?> getById(String id) async {
    final rows = await _db.query(
      PhotoGroupsTable.name,
      where: '${Tables.colId} = ?',
      whereArgs: <Object?>[id],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final group = PhotoGroupRecord.fromRow(rows.first);
    final photoRows = await _queryGroupPhotos(_db, id);
    final photos = photoRows.map(GalleryItemRecord.fromRow).toList(growable: false);
    return PhotoGroupDetail(group: group, photos: photos);
  }

  Future<PhotoGroupRecord> createGroup({String title = ''}) async {
    final now = _clock().millisecondsSinceEpoch;
    final id = _newId('pg');
    await _db.insert(PhotoGroupsTable.name, <String, Object?>{
      Tables.colId: id,
      PhotoGroupsTable.colTitle: title,
      PhotoGroupsTable.colContent: '',
      PhotoGroupsTable.colTags: '',
      Tables.colCreatedAt: now,
      Tables.colUpdatedAt: now,
    });
    return PhotoGroupRecord(
      id: id,
      title: title,
      content: '',
      tags: '',
      createdAt: now,
      updatedAt: now,
    );
  }

  Future<void> updateText(
    String id, {
    required String title,
    required String content,
    required String tags,
  }) async {
    await _db.update(
      PhotoGroupsTable.name,
      <String, Object?>{
        PhotoGroupsTable.colTitle: title,
        PhotoGroupsTable.colContent: content,
        PhotoGroupsTable.colTags: tags,
        Tables.colUpdatedAt: _clock().millisecondsSinceEpoch,
      },
      where: '${Tables.colId} = ?',
      whereArgs: <Object?>[id],
    );
  }

  Future<List<String>> addPhotos(String groupId, List<String> galleryItemIds) async {
    if (galleryItemIds.isEmpty) return const <String>[];
    return _db.transaction<List<String>>((txn) async {
      final exists = await txn.query(
        PhotoGroupsTable.name,
        columns: <String>[Tables.colId],
        where: '${Tables.colId} = ?',
        whereArgs: <Object?>[groupId],
        limit: 1,
      );
      if (exists.isEmpty) return const <String>[];

      final existingRows = await txn.rawQuery(
        '''
SELECT i.${PhotoGroupItemsTable.colGalleryItemId} AS gid
FROM ${PhotoGroupItemsTable.name} i
INNER JOIN ${Tables.galleryItems} g ON g.${Tables.colId} = i.${PhotoGroupItemsTable.colGalleryItemId}
WHERE i.${PhotoGroupItemsTable.colGroupId} = ?
ORDER BY i.${Tables.colSortOrder} ASC, i.${Tables.colCreatedAt} ASC
''',
        <Object?>[groupId],
      );
      final currentIds =
          existingRows.map((r) => r['gid'] as String).toList(growable: false);
      final available = maxPhotosPerGroup - currentIds.length;
      if (available <= 0) return const <String>[];

      final seen = currentIds.toSet();
      final added = <String>[];
      for (final gid in galleryItemIds) {
        if (added.length >= available) break;
        if (gid.isEmpty || seen.contains(gid)) continue;
        final photoRows = await txn.query(
          Tables.galleryItems,
          columns: <String>[Tables.colId],
          where: '${Tables.colId} = ?',
          whereArgs: <Object?>[gid],
          limit: 1,
        );
        if (photoRows.isEmpty) continue;
        seen.add(gid);
        added.add(gid);
      }
      if (added.isEmpty) return const <String>[];

      final now = _clock().millisecondsSinceEpoch;
      await txn.delete(
        PhotoGroupItemsTable.name,
        where: '${PhotoGroupItemsTable.colGroupId} = ?',
        whereArgs: <Object?>[groupId],
      );
      final batch = txn.batch();
      final allIds = <String>[...currentIds, ...added];
      for (var i = 0; i < allIds.length; i++) {
        batch.insert(PhotoGroupItemsTable.name, <String, Object?>{
          Tables.colId: _newId('pgi'),
          PhotoGroupItemsTable.colGroupId: groupId,
          PhotoGroupItemsTable.colGalleryItemId: allIds[i],
          Tables.colSortOrder: i,
          Tables.colCreatedAt: now,
        });
      }
      await batch.commit(noResult: true);
      await txn.update(
        PhotoGroupsTable.name,
        <String, Object?>{Tables.colUpdatedAt: now},
        where: '${Tables.colId} = ?',
        whereArgs: <Object?>[groupId],
      );
      return added;
    });
  }

  Future<void> removePhoto(String groupId, String galleryItemId) async {
    await _db.transaction<void>((txn) async {
      await txn.delete(
        PhotoGroupItemsTable.name,
        where:
            '${PhotoGroupItemsTable.colGroupId} = ? AND ${PhotoGroupItemsTable.colGalleryItemId} = ?',
        whereArgs: <Object?>[groupId, galleryItemId],
      );
      await _normalizeOrder(txn, groupId);
    });
  }

  Future<void> reorderPhotos(String groupId, List<String> orderedGalleryItemIds) async {
    await _db.transaction<void>((txn) async {
      final validRows = await txn.rawQuery(
        '''
SELECT i.${PhotoGroupItemsTable.colGalleryItemId} AS gid
FROM ${PhotoGroupItemsTable.name} i
INNER JOIN ${Tables.galleryItems} g ON g.${Tables.colId} = i.${PhotoGroupItemsTable.colGalleryItemId}
WHERE i.${PhotoGroupItemsTable.colGroupId} = ?
ORDER BY i.${Tables.colSortOrder} ASC, i.${Tables.colCreatedAt} ASC
''',
        <Object?>[groupId],
      );
      final currentValid =
          validRows.map((r) => r['gid'] as String).toList(growable: false);
      final validSet = currentValid.toSet();
      final ordered = <String>[];
      final seen = <String>{};
      for (final id in orderedGalleryItemIds) {
        if (validSet.contains(id) && seen.add(id)) ordered.add(id);
      }
      for (final id in currentValid) {
        if (seen.add(id)) ordered.add(id);
      }
      final now = _clock().millisecondsSinceEpoch;
      await txn.delete(
        PhotoGroupItemsTable.name,
        where: '${PhotoGroupItemsTable.colGroupId} = ?',
        whereArgs: <Object?>[groupId],
      );
      final batch = txn.batch();
      for (var i = 0; i < ordered.length; i++) {
        batch.insert(PhotoGroupItemsTable.name, <String, Object?>{
          Tables.colId: _newId('pgi'),
          PhotoGroupItemsTable.colGroupId: groupId,
          PhotoGroupItemsTable.colGalleryItemId: ordered[i],
          Tables.colSortOrder: i,
          Tables.colCreatedAt: now,
        });
      }
      await batch.commit(noResult: true);
      await txn.update(
        PhotoGroupsTable.name,
        <String, Object?>{Tables.colUpdatedAt: now},
        where: '${Tables.colId} = ?',
        whereArgs: <Object?>[groupId],
      );
    });
  }

  Future<void> deleteGroup(String id) async {
    await _db.transaction<void>((txn) async {
      await txn.delete(
        PhotoGroupItemsTable.name,
        where: '${PhotoGroupItemsTable.colGroupId} = ?',
        whereArgs: <Object?>[id],
      );
      await txn.delete(
        PhotoGroupsTable.name,
        where: '${Tables.colId} = ?',
        whereArgs: <Object?>[id],
      );
    });
  }

  Future<List<Map<String, Object?>>> _queryGroupPhotos(
    DatabaseExecutor executor,
    String groupId,
  ) {
    return executor.rawQuery(
      '''
SELECT g.* FROM ${PhotoGroupItemsTable.name} i
INNER JOIN ${Tables.galleryItems} g ON g.${Tables.colId} = i.${PhotoGroupItemsTable.colGalleryItemId}
WHERE i.${PhotoGroupItemsTable.colGroupId} = ?
ORDER BY i.${Tables.colSortOrder} ASC, i.${Tables.colCreatedAt} ASC
''',
      <Object?>[groupId],
    );
  }

  Future<void> _normalizeOrder(DatabaseExecutor executor, String groupId) async {
    final rows = await executor.query(
      PhotoGroupItemsTable.name,
      columns: <String>[Tables.colId],
      where: '${PhotoGroupItemsTable.colGroupId} = ?',
      whereArgs: <Object?>[groupId],
      orderBy: '${Tables.colSortOrder} ASC, ${Tables.colCreatedAt} ASC',
    );
    final batch = executor.batch();
    for (var i = 0; i < rows.length; i++) {
      batch.update(
        PhotoGroupItemsTable.name,
        <String, Object?>{Tables.colSortOrder: i},
        where: '${Tables.colId} = ?',
        whereArgs: <Object?>[rows[i][Tables.colId]],
      );
    }
    await batch.commit(noResult: true);
    await executor.update(
      PhotoGroupsTable.name,
      <String, Object?>{Tables.colUpdatedAt: _clock().millisecondsSinceEpoch},
      where: '${Tables.colId} = ?',
      whereArgs: <Object?>[groupId],
    );
  }
}
