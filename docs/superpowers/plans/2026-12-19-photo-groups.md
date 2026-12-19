# 照片图组（Photo Groups）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 Flutter 端新增本地「照片图组」功能：把 APP 内拍摄的照片或「我的相册」照片组成一个图组，编辑标题/正文/话题、调整顺序，以抖音图文、微信九宫格、小红书笔记三种样式预览，并支持保存到相册、复制文案、系统分享。

**Architecture:** 纯 Flutter 本地离线能力，不修改后端；数据落在既有 sqflite 数据库（v61 新增 `photo_groups` 与 `photo_group_items` 两张表），以 `gallery_items.id` 软关联照片（相册删图后 JOIN 自动不可见），每组上限 18 张。新增 `lib/features/photo_groups/`（DAO 复用 `core/db`、provider、纯文本/导出工具、4 个页面、3 种预览组件），通过 GoRouter 扁平路由 `/photo-groups*` 接入；拍摄/预览页透传 `photoGroupId`，保存成功后把新照片加入图组并回到图组编辑页；入口挂在「我的内容」第 5 项。

**Tech Stack:** Flutter 3.7.12 / Dart 2.19.6（禁止 records、pattern matching、sealed class）、`flutter_riverpod 2.3.6`、`go_router 6.5.7`、`sqflite`（测试用 `sqflite_common_ffi` + `databaseFactoryFfiNoIsolate`）、`share_plus ^7.2.2`（经 `SafeShare` 封装）、`mocktail ^0.3.0`。不新增依赖，不改 `pubspec.yaml`。

---

## Global Constraints

- 只修改 `lumira_app_flutter/` 下代码与测试；**禁止修改** `lumira-app/`（已废弃 uni-app 原型）与 `lumira-server/`（本次无后端改动）。
- Dart 2.19.6 / Flutter 3.7.12 语法限制：不得使用 records、destructuring、pattern matching、`sealed`/`base` 类修饰符、`PopScope`（用 `WillPopScope`）；命名参数可用 `super.key`。
- 所有新增 Dart 文件顶部只导入真实使用的包，使用相对导入与项目既有风格保持一致（`package:lumira_app_flutter/...` 用于测试）。
- **UI 设计规范（强制）**：颜色、边框、圆角、阴影一律从 `ref.watch(appThemeProvider)`（`AppThemeData.tokens` / `.style`）派生；禁止 `Colors.red`、`Color(0xFF...)`、写死主题阴影/圆角。唯一允许的硬编码是叠在照片上的黑/白半透明遮罩（`Colors.black.withOpacity(...)` / `Colors.white` 文本与图标）。叠在照片上的按钮使用 `overlay: true`，不得混用其他 UI 风格的视觉语言。
- 每组照片上限：`PhotoGroupsDao.maxPhotosPerGroup = 18`；标题上限 `PhotoGroupText.maxTitleLength = 20`；话题空格分隔，展示/导出统一 `#tag` 并保序去重；文案 500ms 防抖保存。
- 空图组不能进入预览（预览按钮禁用并提示）；「发布」面板固定三项：保存到相册 / 复制文案 / 系统分享。
- 文案保存/删除等写操作后刷新 `photoGroupsListProvider` 与对应 `photoGroupDetailProvider(groupId)`。
- 测试命令统一在 `d:\projects\photo_post\lumira_app_flutter` 下执行：单文件 `flutter test test/<path>`，静态检查 `flutter analyze`。提交仅 `git add` + `git commit`，不推送后端远端。

## 文件结构

**新建文件**

| 文件 | 职责 |
| --- | --- |
| `lumira_app_flutter/lib/core/db/dao/photo_groups_dao.dart` | 图组模型 `PhotoGroupRecord/PhotoGroupSummary/PhotoGroupDetail` 与 `PhotoGroupsDao`（CRUD、18 张上限、去重、排序归一化、级联删除） |
| `lumira_app_flutter/lib/features/photo_groups/utils/photo_group_text.dart` | 话题解析/格式化、标题展示、文案拼装、照片本地/网络路径解析 |
| `lumira_app_flutter/lib/features/photo_groups/services/photo_group_exporter.dart` | 保存到相册（`lumira/photo_saver` 通道）、复制文案、系统分享（`SafeShare`），可注入依赖便于单测 |
| `lumira_app_flutter/lib/features/photo_groups/providers/photo_groups_providers.dart` | `photoGroupsDaoProvider` / `photoGroupsListProvider` / `photoGroupDetailProvider` / `photoGroupExporterProvider` |
| `lumira_app_flutter/lib/features/photo_groups/widgets/photo_group_thumb.dart` | 图组照片缩略图（本地/网络兜底、占位） |
| `lumira_app_flutter/lib/features/photo_groups/widgets/douyin_preview.dart` | 抖音图文预览（黑底 PageView + 页码 + 底部文案） |
| `lumira_app_flutter/lib/features/photo_groups/widgets/moments_grid_preview.dart` | 微信九宫格预览（昵称/头像/文案 + 1/2/3/4/5-9/>9 网格规则） |
| `lumira_app_flutter/lib/features/photo_groups/widgets/xiaohongshu_preview.dart` | 小红书笔记预览（轮播 + 标题/正文/话题 + 底部评论占位） |
| `lumira_app_flutter/lib/features/photo_groups/pages/photo_groups_list_page.dart` | `/photo-groups` 图组列表页（空态/新建/菜单/删除确认） |
| `lumira_app_flutter/lib/features/photo_groups/pages/photo_group_edit_page.dart` | `/photo-groups/edit` 图组编辑页（标题/正文/话题 500ms 防抖保存、照片网格、长按拖动排序、移除、添加入口、预览入口） |
| `lumira_app_flutter/lib/features/photo_groups/pages/photo_group_add_photos_page.dart` | `/photo-groups/add` 从相册选图加入图组（排除隐藏/已加入、剩余名额限制、拍摄入口） |
| `lumira_app_flutter/lib/features/photo_groups/pages/photo_group_preview_page.dart` | `/photo-groups/preview` 三模式预览切换 + 发布面板（保存/复制/分享） |

**修改文件**

| 文件 | 改动 |
| --- | --- |
| `lumira_app_flutter/lib/core/db/tables.dart` | 末尾新增 `PhotoGroupsTable`、`PhotoGroupItemsTable` |
| `lumira_app_flutter/lib/core/db/database_provider.dart` | `_kDbVersion` 60 → 61；`_onCreate` 与 `_onUpgrade` 追加 v61 建表/索引（try/catch 静默降级） |
| `lumira_app_flutter/lib/core/router/route_names.dart` | 新增 4 个路径常量、2 个参数常量、`withGroupId` / `withPhotoGroupId` 编码 helper |
| `lumira_app_flutter/lib/app/router.dart` | 注册 4 个图组路由；`capture` / `capturePreview` 透传 `photoGroupId` |
| `lumira_app_flutter/lib/features/profile/pages/profile_page.dart` | 「我的内容」`_ContentCard` 追加第 5 项「照片图组」 |
| `lumira_app_flutter/lib/features/capture/pages/capture_page.dart` | 构造参数与字段 `photoGroupId`；缩略图预览 URL 追加 `photoGroupId` |
| `lumira_app_flutter/lib/features/capture/pages/capture_preview_page.dart` | 构造参数与字段 `photoGroupId`；`_onSave` 记录 `savedPhotoId`，保存成功后加入目标图组并 `go` 到图组编辑页 |

**测试文件（新建）**

- `lumira_app_flutter/test/core/db/migration_v61_test.dart`
- `lumira_app_flutter/test/features/photo_groups/photo_groups_dao_test.dart`
- `lumira_app_flutter/test/features/photo_groups/photo_group_text_test.dart`
- `lumira_app_flutter/test/features/photo_groups/photo_group_exporter_test.dart`
- `lumira_app_flutter/test/features/photo_groups/photo_groups_list_page_test.dart`
- `lumira_app_flutter/test/features/photo_groups/photo_group_edit_page_test.dart`
- `lumira_app_flutter/test/features/photo_groups/photo_group_add_photos_page_test.dart`
- `lumira_app_flutter/test/features/photo_groups/photo_group_preview_page_test.dart`
- `lumira_app_flutter/test/features/photo_groups/photo_groups_routing_test.dart`

---

### Task 1: v61 数据表与迁移

**Files:**
- Modify: `lumira_app_flutter/lib/core/db/tables.dart`（末尾追加表定义）
- Modify: `lumira_app_flutter/lib/core/db/database_provider.dart:37,693-699,1721-1725`
- Test: `lumira_app_flutter/test/core/db/migration_v61_test.dart`

**Interfaces:**
- Consumes: `Tables.colId/colCreatedAt/colUpdatedAt/colSortOrder`
- Produces: `PhotoGroupsTable.name='photo_groups'`、`colTitle='title'`、`colContent='content'`、`colTags='tags'`、`createSql`、`indexSql`；`PhotoGroupItemsTable.name='photo_group_items'`、`colGroupId='group_id'`、`colGalleryItemId='gallery_item_id'`、`createSql`、`orderIndexSql`

- [ ] **Step 1: 写失败测试**

创建 `lumira_app_flutter/test/core/db/migration_v61_test.dart`：

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite/sqflite.dart';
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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `flutter test test/core/db/migration_v61_test.dart`
Expected: 编译失败（`PhotoGroupsTable` / `PhotoGroupItemsTable` 未定义）。

- [ ] **Step 3: 追加表定义到 `tables.dart`**

在 `lumira_app_flutter/lib/core/db/tables.dart` 文件末尾追加：

```dart
/// 照片图组主表（v61 迁移新增）。
/// 图组为纯本地数据：title 标题（≤20 字）、content 正文、tags 原始话题串（空格分隔）。
class PhotoGroupsTable {
  PhotoGroupsTable._();

  static const String name = 'photo_groups';
  static const String colTitle = 'title';
  static const String colContent = 'content';
  static const String colTags = 'tags';

  static const String createSql = '''
    CREATE TABLE IF NOT EXISTS $name (
      ${Tables.colId} TEXT PRIMARY KEY,
      $colTitle TEXT NOT NULL DEFAULT '',
      $colContent TEXT NOT NULL DEFAULT '',
      $colTags TEXT NOT NULL DEFAULT '',
      ${Tables.colCreatedAt} INTEGER NOT NULL,
      ${Tables.colUpdatedAt} INTEGER NOT NULL
    )
  ''';

  static const String indexSql =
      'CREATE INDEX IF NOT EXISTS idx_photo_groups_updated_at ON $name (${Tables.colUpdatedAt} DESC)';
}

/// 照片图组-照片关联表（v61 迁移新增）。
/// 以 gallery_items.id 软关联；相册照片被删除后 INNER JOIN 自然不可见。
class PhotoGroupItemsTable {
  PhotoGroupItemsTable._();

  static const String name = 'photo_group_items';
  static const String colGroupId = 'group_id';
  static const String colGalleryItemId = 'gallery_item_id';

  static const String createSql = '''
    CREATE TABLE IF NOT EXISTS $name (
      ${Tables.colId} TEXT PRIMARY KEY,
      $colGroupId TEXT NOT NULL,
      $colGalleryItemId TEXT NOT NULL,
      ${Tables.colSortOrder} INTEGER NOT NULL DEFAULT 0,
      ${Tables.colCreatedAt} INTEGER NOT NULL,
      UNIQUE ($colGroupId, $colGalleryItemId)
    )
  ''';

  static const String orderIndexSql =
      'CREATE INDEX IF NOT EXISTS idx_photo_group_items_group_order ON $name ($colGroupId, ${Tables.colSortOrder})';
}
```

- [ ] **Step 4: 修改 `database_provider.dart`（版本号 + onCreate + onUpgrade）**

1. 行 37 版本号：

```dart
const int _kDbVersion = 61;
```

2. 在 `_onCreate` 的 v33 `search_history` 块（`debugPrint('search_history table (onCreate) failed: $e');` 与 `}`）之后、`// === 种子化预置数据` 注释之前插入：

```dart
  // === v61: 照片图组 + 图组照片关联 ===
  try {
    await db.execute(PhotoGroupsTable.createSql);
    await db.execute(PhotoGroupsTable.indexSql);
    await db.execute(PhotoGroupItemsTable.createSql);
    await db.execute(PhotoGroupItemsTable.orderIndexSql);
  } catch (e) {
    debugPrint('v61 create failed (silent fallback): $e');
  }
```

3. 在 `_onUpgrade` 末尾（行 1721-1724 的 v60 `try/catch` 块之后、函数右括号 `}` 之前）插入：

```dart
  if (oldVersion < 61) {
    try {
      await db.execute(PhotoGroupsTable.createSql);
      await db.execute(PhotoGroupsTable.indexSql);
      await db.execute(PhotoGroupItemsTable.createSql);
      await db.execute(PhotoGroupItemsTable.orderIndexSql);
    } catch (e) {
      debugPrint('v61 migration failed (silent fallback): $e');
    }
  }
```

- [ ] **Step 5: 运行迁移测试与静态检查**

Run: `flutter test test/core/db/migration_v61_test.dart`
Expected: 4 个测试通过。
Run: `flutter analyze`
Expected: 无 error。

- [ ] **Step 6: 提交**

```bash
git add lumira_app_flutter/lib/core/db/tables.dart lumira_app_flutter/lib/core/db/database_provider.dart lumira_app_flutter/test/core/db/migration_v61_test.dart
git commit -m "feat(photo_groups): add v61 photo_groups tables and migration"
```

---

### Task 2: PhotoGroupsDao

**Files:**
- Create: `lumira_app_flutter/lib/core/db/dao/photo_groups_dao.dart`
- Test: `lumira_app_flutter/test/features/photo_groups/photo_groups_dao_test.dart`

**Interfaces:**
- Consumes: `Tables.galleryItems`、`GalleryItemRecord.fromRow`、`GalleryItemRecord.id`、`PhotoGroupsTable`、`PhotoGroupItemsTable`
- Produces:
  - `class PhotoGroupRecord { final String id, title, content, tags; final int createdAt, updatedAt; const PhotoGroupRecord({...}); factory PhotoGroupRecord.fromRow(Map<String, Object?> row); }`
  - `class PhotoGroupSummary { final PhotoGroupRecord group; final int photoCount; final GalleryItemRecord? coverPhoto; const PhotoGroupSummary({required this.group, required this.photoCount, this.coverPhoto}); }`
  - `class PhotoGroupDetail { final PhotoGroupRecord group; final List<GalleryItemRecord> photos; const PhotoGroupDetail({required this.group, required this.photos}); bool get isEmpty; bool get isFull; }`
  - `class PhotoGroupsDao { PhotoGroupsDao(Database db, {DateTime Function()? clock}); static const int maxPhotosPerGroup = 18; Future<List<PhotoGroupSummary>> listSummaries(); Future<PhotoGroupDetail?> getById(String id); Future<PhotoGroupRecord> createGroup({String title = ''}); Future<void> updateText(String id, {required String title, required String content, required String tags}); Future<List<String>> addPhotos(String groupId, List<String> galleryItemIds); Future<void> removePhoto(String groupId, String galleryItemId); Future<void> reorderPhotos(String groupId, List<String> orderedGalleryItemIds); Future<void> deleteGroup(String id); }`

- [ ] **Step 1: 写失败测试**

创建 `lumira_app_flutter/test/features/photo_groups/photo_groups_dao_test.dart`：

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite/sqflite.dart';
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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `flutter test test/features/photo_groups/photo_groups_dao_test.dart`
Expected: 编译失败（`photo_groups_dao.dart` 不存在）。

- [ ] **Step 3: 实现 DAO**

创建 `lumira_app_flutter/lib/core/db/dao/photo_groups_dao.dart`：

```dart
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
```

- [ ] **Step 4: 运行 DAO 测试**

Run: `flutter test test/features/photo_groups/photo_groups_dao_test.dart`
Expected: 全部通过（11 个用例）。

- [ ] **Step 5: 提交**

```bash
git add lumira_app_flutter/lib/core/db/dao/photo_groups_dao.dart lumira_app_flutter/test/features/photo_groups/photo_groups_dao_test.dart
git commit -m "feat(photo_groups): add PhotoGroupsDao with ordering and 18-photo cap"
```

### Task 3: 图组文案与话题工具（PhotoGroupText）

**Files:**
- Create: `lumira_app_flutter/lib/features/photo_groups/utils/photo_group_text.dart`
- Test: `lumira_app_flutter/test/features/photo_groups/photo_group_text_test.dart`

**Interfaces:**
- Consumes: `GalleryItemRecord`（`lib/core/db/dao/gallery_dao.dart`）
- Produces:
  - `PhotoGroupText.maxTitleLength = 20`
  - `PhotoGroupText.displayTitle(String title) -> String`
  - `PhotoGroupText.parseTags(String raw) -> List<String>`
  - `PhotoGroupText.formatTags(String raw) -> List<String>`
  - `PhotoGroupText.formatTagsLine(String raw) -> String`
  - `PhotoGroupText.buildCaption({required String title, String content = '', String tags = ''}) -> String`
  - `PhotoGroupText.resolvePhotoSrc(GalleryItemRecord? photo) -> String`

- [ ] **Step 1: 写失败测试**

创建 `lumira_app_flutter/test/features/photo_groups/photo_group_text_test.dart`：

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:lumira_app_flutter/core/db/dao/gallery_dao.dart';
import 'package:lumira_app_flutter/features/photo_groups/utils/photo_group_text.dart';

void main() {
  group('PhotoGroupText.parseTags', () {
    test('split by whitespace, strip # and dedupe keeping order', () {
      expect(
        PhotoGroupText.parseTags('  #旅行  美食 #旅行  #  日落 '),
        <String>['旅行', '美食', '日落'],
      );
    });

    test('empty / whitespace returns empty list', () {
      expect(PhotoGroupText.parseTags('   '), isEmpty);
      expect(PhotoGroupText.parseTags(''), isEmpty);
    });
  });

  test('formatTags / formatTagsLine render #tag in order', () {
    expect(PhotoGroupText.formatTags('b a b'), <String>['#b', '#a']);
    expect(PhotoGroupText.formatTagsLine('a  b #a'), '#a #b');
  });

  test('displayTitle trims and falls back to 未命名图组', () {
    expect(PhotoGroupText.displayTitle('  夏日  '), '夏日');
    expect(PhotoGroupText.displayTitle('   '), '未命名图组');
  });

  test('buildCaption joins non-empty title/content/tags with newline', () {
    expect(
      PhotoGroupText.buildCaption(title: '海边', content: '风很大', tags: '旅行 海边'),
      '海边\n风很大\n#旅行 #海边',
    );
    expect(PhotoGroupText.buildCaption(title: '  ', content: '', tags: '  '), '');
    expect(PhotoGroupText.buildCaption(title: '标题', content: '', tags: ''), '标题');
  });

  test('resolvePhotoSrc prefers filePath then dataUrl', () {
    final local = GalleryItemRecord(
      id: 'p1',
      filePath: '/tmp/a.jpg',
      dataUrl: 'data:image/png;base64,xxx',
      createdAt: 1,
    );
    expect(PhotoGroupText.resolvePhotoSrc(local), '/tmp/a.jpg');
    final dataOnly = GalleryItemRecord(
      id: 'p2',
      filePath: '  ',
      dataUrl: 'data:image/png;base64,xxx',
      createdAt: 1,
    );
    expect(PhotoGroupText.resolvePhotoSrc(dataOnly), 'data:image/png;base64,xxx');
    expect(PhotoGroupText.resolvePhotoSrc(null), '');
  });
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `flutter test test/features/photo_groups/photo_group_text_test.dart`
Expected: 编译失败（`photo_group_text.dart` 不存在）。

- [ ] **Step 3: 实现 PhotoGroupText**

创建 `lumira_app_flutter/lib/features/photo_groups/utils/photo_group_text.dart`：

```dart
import '../../../core/db/dao/gallery_dao.dart';

/// 照片图组纯文本规则：标题回退、话题规范化、文案拼接、照片地址解析。
class PhotoGroupText {
  PhotoGroupText._();

  static const int maxTitleLength = 20;
  static const String untitled = '未命名图组';

  static final RegExp _whitespace = RegExp(r'\s+');

  /// 标题展示值：去首尾空格，空标题回退为「未命名图组」。
  static String displayTitle(String title) {
    final trimmed = title.trim();
    return trimmed.isEmpty ? untitled : trimmed;
  }

  /// 话题输入解析：按空白分割，去掉前导 `#`，保持顺序去重，丢弃空项。
  static List<String> parseTags(String raw) {
    final seen = <String>{};
    final result = <String>[];
    for (final part in raw.split(_whitespace)) {
      var tag = part.trim();
      while (tag.startsWith('#')) {
        tag = tag.substring(1);
      }
      if (tag.isEmpty) continue;
      if (seen.add(tag)) result.add(tag);
    }
    return result;
  }

  /// 话题展示项：每项带 `#` 前缀，顺序同输入。
  static List<String> formatTags(String raw) {
    return parseTags(raw).map((tag) => '#$tag').toList(growable: false);
  }

  /// 话题单行展示：`#tag1 #tag2`。
  static String formatTagsLine(String raw) => formatTags(raw).join(' ');

  /// 分享/复制文案：标题、正文、话题行非空才加入，以换行连接。
  static String buildCaption({
    required String title,
    String content = '',
    String tags = '',
  }) {
    final parts = <String>[];
    final trimmedTitle = title.trim();
    if (trimmedTitle.isNotEmpty) parts.add(trimmedTitle);
    final trimmedContent = content.trim();
    if (trimmedContent.isNotEmpty) parts.add(trimmedContent);
    final tagLine = formatTagsLine(tags);
    if (tagLine.isNotEmpty) parts.add(tagLine);
    return parts.join('\n');
  }

  /// 照片可渲染/可导出的地址：优先本地路径，其次 dataUrl。
  static String resolvePhotoSrc(GalleryItemRecord? photo) {
    if (photo == null) return '';
    final filePath = photo.filePath?.trim() ?? '';
    if (filePath.isNotEmpty) return filePath;
    return photo.dataUrl?.trim() ?? '';
  }
}
```

- [ ] **Step 4: 运行测试与静态检查**

Run: `flutter test test/features/photo_groups/photo_group_text_test.dart`
Expected: 全部通过（6 个用例）。

- [ ] **Step 5: 提交**

```bash
git add lumira_app_flutter/lib/features/photo_groups/utils/photo_group_text.dart lumira_app_flutter/test/features/photo_groups/photo_group_text_test.dart
git commit -m "feat(photo_groups): add PhotoGroupText tag/caption helpers"
```

---

### Task 4: 图组导出器（PhotoGroupExporter）

**Files:**
- Create: `lumira_app_flutter/lib/features/photo_groups/services/photo_group_exporter.dart`
- Test: `lumira_app_flutter/test/features/photo_groups/photo_group_exporter_test.dart`

**Interfaces:**
- Consumes: `GalleryItemRecord`、`PhotoGroupText.resolvePhotoSrc`、`SafeShare.shareXFiles` / `SafeShare.share`、`MethodChannel('lumira/photo_saver')`、`Clipboard`
- Produces:
  - `PhotoGroupSaveResult{saved, skipped, failed, total, allSucceeded}`
  - `PhotoGroupShareResult{shared}`
  - `PhotoGroupExporter({savePhoto, shareFiles, shareText, copyText, pathExists})`
  - `PhotoGroupExporter.resolveLocalPath(GalleryItemRecord? photo) -> String?`
  - `PhotoGroupExporter.saveToAlbum(List<GalleryItemRecord> photos) -> Future<PhotoGroupSaveResult>`
  - `PhotoGroupExporter.copyCaption(String caption) -> Future<void>`
  - `PhotoGroupExporter.share(List<GalleryItemRecord> photos, {required String caption, String? subject}) -> Future<PhotoGroupShareResult>`

- [ ] **Step 1: 写失败测试**

创建 `lumira_app_flutter/test/features/photo_groups/photo_group_exporter_test.dart`：

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:share_plus/share_plus.dart';
import 'package:lumira_app_flutter/core/db/dao/gallery_dao.dart';
import 'package:lumira_app_flutter/features/photo_groups/services/photo_group_exporter.dart';

GalleryItemRecord _photo(String id, {String? filePath, String? dataUrl}) {
  return GalleryItemRecord(
    id: id,
    filePath: filePath,
    dataUrl: dataUrl,
    createdAt: 1,
  );
}

void main() {
  group('resolveLocalPath', () {
    test('returns existing local path and handles file://', () {
      final exporter = PhotoGroupExporter(
        pathExists: (p) => p == '/tmp/a.jpg',
      );
      expect(
        exporter.resolveLocalPath(_photo('a', filePath: '/tmp/a.jpg')),
        '/tmp/a.jpg',
      );
      expect(
        exporter.resolveLocalPath(_photo('b', dataUrl: 'file:///tmp/a.jpg')),
        '/tmp/a.jpg',
      );
    });

    test('skips missing, network, data and empty sources', () {
      final exporter = PhotoGroupExporter(pathExists: (_) => false);
      expect(exporter.resolveLocalPath(null), isNull);
      expect(exporter.resolveLocalPath(_photo('a')), isNull);
      expect(
        exporter.resolveLocalPath(_photo('a', filePath: '/tmp/missing.jpg')),
        isNull,
      );
      expect(
        exporter.resolveLocalPath(_photo('a', dataUrl: 'https://x/y.jpg')),
        isNull,
      );
      expect(
        exporter.resolveLocalPath(_photo('a', dataUrl: 'data:image/png;base64,xx')),
        isNull,
      );
    });
  });

  test('saveToAlbum counts saved / skipped / failed', () async {
    final calls = <String>[];
    final exporter = PhotoGroupExporter(
      pathExists: (p) =>
          p == '/tmp/a.jpg' || p == '/tmp/b.jpg' || p == '/tmp/c.jpg',
      savePhoto: (path) async {
        calls.add(path);
        if (path == '/tmp/b.jpg') return false;
        if (path == '/tmp/c.jpg') throw StateError('boom');
        return true;
      },
    );
    final result = await exporter.saveToAlbum(<GalleryItemRecord>[
      _photo('a', filePath: '/tmp/a.jpg'),
      _photo('b', filePath: '/tmp/b.jpg'),
      _photo('c', filePath: '/tmp/c.jpg'),
      _photo('d', dataUrl: 'https://x/y.jpg'),
    ]);
    expect(calls, <String>['/tmp/a.jpg', '/tmp/b.jpg', '/tmp/c.jpg']);
    expect(result.saved, 1);
    expect(result.failed, 2);
    expect(result.skipped, 1);
    expect(result.total, 4);
    expect(result.allSucceeded, isFalse);
  });

  test('copyCaption forwards caption to clipboard handler', () async {
    String? copied;
    final exporter = PhotoGroupExporter(copyText: (text) async => copied = text);
    await exporter.copyCaption('标题\n正文\n#tag');
    expect(copied, '标题\n正文\n#tag');
  });

  group('share', () {
    test('shares existing local files with caption and subject', () async {
      List<XFile>? sharedFiles;
      String? sharedText;
      String? sharedSubject;
      final exporter = PhotoGroupExporter(
        pathExists: (p) => p == '/tmp/a.jpg' || p == '/tmp/b.jpg',
        shareFiles: (List<XFile> files, {String? subject, String? text}) async {
          sharedFiles = files;
          sharedText = text;
          sharedSubject = subject;
        },
      );
      final result = await exporter.share(
        <GalleryItemRecord>[
          _photo('a', filePath: '/tmp/a.jpg'),
          _photo('b', dataUrl: 'https://x/y.jpg'),
          _photo('c', filePath: '/tmp/b.jpg'),
        ],
        caption: '文案 #tag',
        subject: '海边',
      );
      expect(result.shared, isTrue);
      expect(
        sharedFiles!.map((f) => f.path).toList(),
        <String>['/tmp/a.jpg', '/tmp/b.jpg'],
      );
      expect(sharedText, '文案 #tag');
      expect(sharedSubject, '海边');
    });

    test('falls back to text share when no local files', () async {
      String? sharedText;
      final exporter = PhotoGroupExporter(
        pathExists: (_) => false,
        shareText: (String text, {String? subject}) async => sharedText = text,
      );
      final result = await exporter.share(
        <GalleryItemRecord>[_photo('a', dataUrl: 'data:image/png;base64,x')],
        caption: '只分享文案',
      );
      expect(result.shared, isTrue);
      expect(sharedText, '只分享文案');
    });

    test('returns shared=false when neither files nor caption exist', () async {
      final exporter = PhotoGroupExporter(pathExists: (_) => false);
      final result = await exporter.share(
        <GalleryItemRecord>[_photo('a')],
        caption: '',
      );
      expect(result.shared, isFalse);
    });
  });
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `flutter test test/features/photo_groups/photo_group_exporter_test.dart`
Expected: 编译失败（`photo_group_exporter.dart` 不存在）。

- [ ] **Step 3: 实现 PhotoGroupExporter**

创建 `lumira_app_flutter/lib/features/photo_groups/services/photo_group_exporter.dart`：

```dart
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import '../../../core/db/dao/gallery_dao.dart';
import '../../../core/utils/safe_share.dart';
import '../utils/photo_group_text.dart';

/// 保存到相册聚合结果。
class PhotoGroupSaveResult {
  const PhotoGroupSaveResult({
    required this.saved,
    required this.skipped,
    required this.failed,
    required this.total,
  });

  final int saved;
  final int skipped;
  final int failed;
  final int total;

  bool get allSucceeded => failed == 0 && skipped == 0 && saved == total;
}

/// 系统分享结果。
class PhotoGroupShareResult {
  const PhotoGroupShareResult({required this.shared});

  final bool shared;
}

typedef PhotoSaveHandler = Future<bool> Function(String path);
typedef PhotoShareFilesHandler = Future<void> Function(
  List<XFile> files, {
  String? subject,
  String? text,
});
typedef PhotoShareTextHandler = Future<void> Function(
  String text, {
  String? subject,
});
typedef PhotoCopyTextHandler = Future<void> Function(String text);
typedef PhotoPathExistsHandler = bool Function(String path);

/// 图组导出：保存到相册 / 复制文案 / 系统分享。
/// 所有系统通道均可注入，便于单测；默认实现复用既有 MethodChannel 与 SafeShare。
class PhotoGroupExporter {
  PhotoGroupExporter({
    PhotoSaveHandler? savePhoto,
    PhotoShareFilesHandler? shareFiles,
    PhotoShareTextHandler? shareText,
    PhotoCopyTextHandler? copyText,
    PhotoPathExistsHandler? pathExists,
  })  : _savePhoto = savePhoto ?? _defaultSavePhoto,
        _shareFiles = shareFiles ?? _defaultShareFiles,
        _shareText = shareText ?? _defaultShareText,
        _copyText = copyText ?? _defaultCopyText,
        _pathExists = pathExists ?? _defaultPathExists;

  static const MethodChannel _photoSaverChannel =
      MethodChannel('lumira/photo_saver');

  final PhotoSaveHandler _savePhoto;
  final PhotoShareFilesHandler _shareFiles;
  final PhotoShareTextHandler _shareText;
  final PhotoCopyTextHandler _copyText;
  final PhotoPathExistsHandler _pathExists;

  static Future<bool> _defaultSavePhoto(String path) async {
    try {
      final result = await _photoSaverChannel.invokeMethod<Map<Object?, Object?>>(
        'saveToAlbum',
        <String, Object?>{'path': path},
      );
      return result != null && result['success'] == true;
    } catch (_) {
      return false;
    }
  }

  static Future<void> _defaultShareFiles(
    List<XFile> files, {
    String? subject,
    String? text,
  }) {
    return SafeShare.shareXFiles(files, subject: subject, text: text);
  }

  static Future<void> _defaultShareText(String text, {String? subject}) {
    return SafeShare.share(text, subject: subject);
  }

  static Future<void> _defaultCopyText(String text) {
    return Clipboard.setData(ClipboardData(text: text));
  }

  static bool _defaultPathExists(String path) => File(path).existsSync();

  /// 解析可直接交给系统相册/分享的本地文件路径。
  /// 空、网络 URL、data URL、asset、文件不存在时返回 null。
  String? resolveLocalPath(GalleryItemRecord? photo) {
    final src = PhotoGroupText.resolvePhotoSrc(photo);
    if (src.isEmpty) return null;
    final lower = src.toLowerCase();
    if (lower.startsWith('http://') ||
        lower.startsWith('https://') ||
        lower.startsWith('data:') ||
        lower.startsWith('asset:')) {
      return null;
    }
    var path = src;
    if (lower.startsWith('file://')) {
      try {
        path = Uri.parse(src).toFilePath();
      } catch (_) {
        return null;
      }
    }
    if (!_pathExists(path)) return null;
    return path;
  }

  /// 逐张保存到系统相册；不存在的来源计入 skipped，失败/异常计入 failed。
  Future<PhotoGroupSaveResult> saveToAlbum(List<GalleryItemRecord> photos) async {
    var saved = 0;
    var skipped = 0;
    var failed = 0;
    for (final photo in photos) {
      final path = resolveLocalPath(photo);
      if (path == null) {
        skipped++;
        continue;
      }
      try {
        final ok = await _savePhoto(path);
        if (ok) {
          saved++;
        } else {
          failed++;
        }
      } catch (_) {
        failed++;
      }
    }
    return PhotoGroupSaveResult(
      saved: saved,
      skipped: skipped,
      failed: failed,
      total: photos.length,
    );
  }

  Future<void> copyCaption(String caption) async {
    await _copyText(caption);
  }

  /// 优先分享本地文件（附带文案）；无本地文件但有文案时降级为纯文本分享；
  /// 两者皆无返回 shared=false。
  Future<PhotoGroupShareResult> share(
    List<GalleryItemRecord> photos, {
    required String caption,
    String? subject,
  }) async {
    final files = <XFile>[];
    for (final photo in photos) {
      final path = resolveLocalPath(photo);
      if (path != null) files.add(XFile(path));
    }
    if (files.isNotEmpty) {
      await _shareFiles(
        files,
        subject: subject,
        text: caption.isEmpty ? null : caption,
      );
      return const PhotoGroupShareResult(shared: true);
    }
    if (caption.isNotEmpty) {
      await _shareText(caption, subject: subject);
      return const PhotoGroupShareResult(shared: true);
    }
    return const PhotoGroupShareResult(shared: false);
  }
}
```

- [ ] **Step 4: 运行测试与静态检查**

Run: `flutter test test/features/photo_groups/photo_group_exporter_test.dart`
Expected: 全部通过（8 个用例）。

- [ ] **Step 5: 提交**

```bash
git add lumira_app_flutter/lib/features/photo_groups/services/photo_group_exporter.dart lumira_app_flutter/test/features/photo_groups/photo_group_exporter_test.dart
git commit -m "feat(photo_groups): add PhotoGroupExporter for album save, copy and share"
```

### Task 4B: RouteNames 常量与 URL 工具（Task 5 起的页面依赖）

**Files:**
- Modify: `lumira_app_flutter/lib/core/router/route_names.dart`
- Test: `lumira_app_flutter/test/core/router/route_names_photo_groups_test.dart`

**Interfaces:**
- Produces:
  - 路径常量：`RouteNames.photoGroups='/photo-groups'`、`photoGroupsEdit='/photo-groups/edit'`、`photoGroupsAdd='/photo-groups/add'`、`photoGroupsPreview='/photo-groups/preview'`
  - 参数常量：`paramGroupId='id'`、`paramPhotoGroupId='photoGroupId'`
  - 工具方法：`withGroupId(String path, String groupId)`、`withPhotoGroupId(String path, String photoGroupId)`（均使用 `Uri.encodeQueryComponent` 编码）

- [ ] **Step 1: 写失败测试**

创建 `lumira_app_flutter/test/core/router/route_names_photo_groups_test.dart`：

```dart
import 'package:flutter_test/flutter_test.dart';

import 'package:lumira_app_flutter/core/router/route_names.dart';

void main() {
  test('photo group route constants', () {
    expect(RouteNames.photoGroups, '/photo-groups');
    expect(RouteNames.photoGroupsEdit, '/photo-groups/edit');
    expect(RouteNames.photoGroupsAdd, '/photo-groups/add');
    expect(RouteNames.photoGroupsPreview, '/photo-groups/preview');
    expect(RouteNames.paramGroupId, 'id');
    expect(RouteNames.paramPhotoGroupId, 'photoGroupId');
  });

  test('withGroupId builds encoded query url and round-trips', () {
    final url = RouteNames.withGroupId(RouteNames.photoGroupsEdit, 'g 1&x/2');
    expect(url, '/photo-groups/edit?id=g+1%26x%2F2');
    final uri = Uri.parse(url);
    expect(uri.path, RouteNames.photoGroupsEdit);
    expect(uri.queryParameters[RouteNames.paramGroupId], 'g 1&x/2');
  });

  test('withPhotoGroupId builds encoded query url and round-trips', () {
    final url = RouteNames.withPhotoGroupId(RouteNames.capture, 'g/1');
    expect(url, '/capture?photoGroupId=g%2F1');
    final uri = Uri.parse(url);
    expect(uri.path, RouteNames.capture);
    expect(uri.queryParameters[RouteNames.paramPhotoGroupId], 'g/1');
  });
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `flutter test test/core/router/route_names_photo_groups_test.dart`
Expected: 编译失败（`photoGroups` 等常量不存在）。

- [ ] **Step 3: 修改 RouteNames**

在 `lumira_app_flutter/lib/core/router/route_names.dart` 的 `galleryMonthlyDigest` 常量之后追加：

```dart
  static const String galleryMonthlyDigest = '/gallery/monthly-digest';
  // === 照片图组 ===
  static const String photoGroups = '/photo-groups';
  static const String photoGroupsEdit = '/photo-groups/edit';
  static const String photoGroupsAdd = '/photo-groups/add';
  static const String photoGroupsPreview = '/photo-groups/preview';
```

在参数常量区 `paramPhotoId` 之后追加：

```dart
  static const String paramPhotoId = 'photoId';
  // 照片图组 id（编辑/添加图片/预览页的 query 参数）
  static const String paramGroupId = 'id';
  // 拍摄/预览页透传的图组来源 id（拍摄完成后回填图组）
  static const String paramPhotoGroupId = 'photoGroupId';
```

在 `withSceneId` 之后追加：

```dart
  /// 构建图组 id 查询参数 URL（图组编辑 / 添加图片 / 预览页）
  static String withGroupId(String path, String groupId) {
    return '$path?$paramGroupId=${Uri.encodeQueryComponent(groupId)}';
  }

  /// 构建 photoGroupId 查询参数 URL（拍摄 / 拍摄预览页透传图组来源）
  static String withPhotoGroupId(String path, String photoGroupId) {
    return '$path?$paramPhotoGroupId=${Uri.encodeQueryComponent(photoGroupId)}';
  }
```

- [ ] **Step 4: 运行测试**

Run: `flutter test test/core/router/route_names_photo_groups_test.dart`
Expected: 全部通过（3 个用例）。

- [ ] **Step 5: 提交**

```bash
git add lumira_app_flutter/lib/core/router/route_names.dart lumira_app_flutter/test/core/router/route_names_photo_groups_test.dart
git commit -m "feat(photo_groups): add route names and url helpers"
```

### Task 5: 图组 Providers、缩略图组件与图组列表页

**Files:**
- Create: `lumira_app_flutter/lib/features/photo_groups/providers/photo_groups_providers.dart`
- Create: `lumira_app_flutter/lib/features/photo_groups/widgets/photo_group_thumb.dart`
- Create: `lumira_app_flutter/lib/features/photo_groups/pages/photo_groups_list_page.dart`
- Test: `lumira_app_flutter/test/features/photo_groups/photo_groups_list_page_test.dart`

**Interfaces:**
- Consumes: `databaseProvider`、`PhotoGroupsDao` / `PhotoGroupRecord` / `PhotoGroupSummary` / `PhotoGroupDetail`、`PhotoGroupExporter`、`PhotoGroupText`、`NeuCard`、`LumiraNav`、`LumiraButton`、`LumiraIconButton`、`LumiraProgress.circular`、`LumiraToast.show`、`LumiraAlertDialog.show<T>`、`showLumiraBottomSheet<T>`、`LumiraImage`、`RouteNames.photoGroups` / `RouteNames.photoGroupsEdit` / `RouteNames.withGroupId`
- Produces:
  - `photoGroupsDaoProvider`（`FutureProvider<PhotoGroupsDao>`）
  - `photoGroupsListProvider`（`FutureProvider<List<PhotoGroupSummary>>`）
  - `photoGroupDetailProvider`（`FutureProvider.family<PhotoGroupDetail?, String>`）
  - `photoGroupExporterProvider`（`Provider<PhotoGroupExporter>`）
  - `PhotoGroupThumb({required GalleryItemRecord? photo, BoxFit fit, double? width, double? height, BorderRadius borderRadius = BorderRadius.zero, Color? backgroundColor, Color? placeholderColor})`
  - `PhotoGroupsListPage()`（页面 keys：`photo_groups_create_button`、`photo_groups_empty_create_button`、`photo_group_card_<id>`、`photo_group_more_<id>`、`photo_group_action_open`、`photo_group_action_delete`、`photo_group_delete_cancel`、`photo_group_delete_confirm`）

- [ ] **Step 1: 写失败测试**

创建 `lumira_app_flutter/test/features/photo_groups/photo_groups_list_page_test.dart`：

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:sqflite/sqflite.dart';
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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `flutter test test/features/photo_groups/photo_groups_list_page_test.dart`
Expected: 编译失败（providers / thumb / page 文件不存在）。

- [ ] **Step 3: 实现 providers**

创建 `lumira_app_flutter/lib/features/photo_groups/providers/photo_groups_providers.dart`：

```dart
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/db/dao/photo_groups_dao.dart';
import '../../../core/db/database_provider.dart';
import '../services/photo_group_exporter.dart';

/// 图组 DAO（基于全局数据库）。
final photoGroupsDaoProvider = FutureProvider<PhotoGroupsDao>((ref) async {
  final db = await ref.watch(databaseProvider.future);
  return PhotoGroupsDao(db);
});

/// 图组导出器（保存相册 / 复制文案 / 系统分享）。
final photoGroupExporterProvider = Provider<PhotoGroupExporter>((ref) {
  return PhotoGroupExporter();
});

/// 图组列表（按更新时间倒序，含照片数与封面）。
final photoGroupsListProvider = FutureProvider<List<PhotoGroupSummary>>((ref) async {
  final dao = await ref.watch(photoGroupsDaoProvider.future);
  return dao.listSummaries();
});

/// 图组详情（空 id 返回 null）。
final photoGroupDetailProvider =
    FutureProvider.family<PhotoGroupDetail?, String>((ref, groupId) async {
  if (groupId.isEmpty) return null;
  final dao = await ref.watch(photoGroupsDaoProvider.future);
  return dao.getById(groupId);
});

/// 图组数据改动后统一刷新列表与指定图组详情。
void invalidatePhotoGroupData(WidgetRef ref, String groupId) {
  ref.invalidate(photoGroupsListProvider);
  if (groupId.isNotEmpty) {
    ref.invalidate(photoGroupDetailProvider(groupId));
  }
}
```

- [ ] **Step 4: 实现 PhotoGroupThumb**

创建 `lumira_app_flutter/lib/features/photo_groups/widgets/photo_group_thumb.dart`：

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/db/dao/gallery_dao.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../shared/widgets/images/lumira_image.dart';
import '../utils/photo_group_text.dart';

/// 图组照片缩略图：按 PhotoGroupText.resolvePhotoSrc 取地址，空地址显示占位。
class PhotoGroupThumb extends ConsumerWidget {
  const PhotoGroupThumb({
    super.key,
    required this.photo,
    this.fit = BoxFit.cover,
    this.width,
    this.height,
    this.borderRadius = BorderRadius.zero,
    this.backgroundColor,
    this.placeholderColor,
  });

  final GalleryItemRecord? photo;
  final BoxFit fit;
  final double? width;
  final double? height;
  final BorderRadius borderRadius;
  final Color? backgroundColor;
  final Color? placeholderColor;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tokens = ref.watch(themeTokensProvider);
    final src = PhotoGroupText.resolvePhotoSrc(photo);
    final bg = backgroundColor ?? tokens.surfaceAlt;
    final fg = placeholderColor ?? tokens.textTertiary;

    Widget placeholder() {
      return Container(
        width: width,
        height: height,
        color: bg,
        alignment: Alignment.center,
        child: Icon(Icons.image_outlined, color: fg, size: 24),
      );
    }

    if (src.isEmpty) {
      return ClipRRect(
        borderRadius: borderRadius,
        child: placeholder(),
      );
    }

    return ClipRRect(
      borderRadius: borderRadius,
      child: LumiraImage(
        src,
        width: width,
        height: height,
        fit: fit,
        placeholder: placeholder(),
        errorWidget: placeholder(),
      ),
    );
  }
}
```

- [ ] **Step 5: 实现 PhotoGroupsListPage**

创建 `lumira_app_flutter/lib/features/photo_groups/pages/photo_groups_list_page.dart`：

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/db/dao/photo_groups_dao.dart';
import '../../../core/router/route_names.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../core/theme/theme_tokens.dart';
import '../../../shared/widgets/cards/neu_card.dart';
import '../../../shared/widgets/lumira/buttons/lumira_button.dart';
import '../../../shared/widgets/lumira/buttons/lumira_icon_button.dart';
import '../../../shared/widgets/lumira/dialog/lumira_bottom_sheet.dart';
import '../../../shared/widgets/lumira/dialog/lumira_dialog.dart';
import '../../../shared/widgets/lumira/feedback/lumira_progress.dart';
import '../../../shared/widgets/lumira/feedback/lumira_toast.dart';
import '../../../shared/widgets/nav/lumira_nav.dart';
import '../providers/photo_groups_providers.dart';
import '../utils/photo_group_text.dart';
import '../widgets/photo_group_thumb.dart';

/// 照片图组列表页（「我的内容」入口）。
class PhotoGroupsListPage extends ConsumerStatefulWidget {
  const PhotoGroupsListPage({super.key});

  @override
  ConsumerState<PhotoGroupsListPage> createState() => _PhotoGroupsListPageState();
}

class _PhotoGroupsListPageState extends ConsumerState<PhotoGroupsListPage> {
  bool _creating = false;

  String _formatTime(int ms) {
    final dt = DateTime.fromMillisecondsSinceEpoch(ms);
    String two(int v) => v.toString().padLeft(2, '0');
    return '${dt.year}-${two(dt.month)}-${two(dt.day)} ${two(dt.hour)}:${two(dt.minute)}';
  }

  Future<void> _createGroup() async {
    if (_creating) return;
    setState(() => _creating = true);
    try {
      final dao = await ref.read(photoGroupsDaoProvider.future);
      final group = await dao.createGroup();
      if (!mounted) return;
      ref.invalidate(photoGroupsListProvider);
      await context.push(
        RouteNames.withGroupId(RouteNames.photoGroupsEdit, group.id),
      );
      if (mounted) ref.invalidate(photoGroupsListProvider);
    } catch (e) {
      if (mounted) LumiraToast.show(context, '新建图组失败：$e');
    } finally {
      if (mounted) setState(() => _creating = false);
    }
  }

  Future<void> _openGroup(PhotoGroupSummary summary) async {
    await context.push(
      RouteNames.withGroupId(RouteNames.photoGroupsEdit, summary.group.id),
    );
    if (mounted) ref.invalidate(photoGroupsListProvider);
  }

  Future<void> _openActions(PhotoGroupSummary summary) async {
    final action = await showLumiraBottomSheet<String>(
      context: context,
      builder: (_) => _GroupActionsSheet(summary: summary),
    );
    if (!mounted || action == null) return;
    if (action == 'open') {
      await _openGroup(summary);
    } else if (action == 'delete') {
      await _confirmDelete(summary);
    }
  }

  Future<void> _confirmDelete(PhotoGroupSummary summary) async {
    final displayTitle = PhotoGroupText.displayTitle(summary.group.title);
    final confirmed = await LumiraAlertDialog.show<bool>(
      context: context,
      title: const Text('删除图组'),
      content: Text('确定删除「$displayTitle」吗？图组内的照片仍会保留在相册中。'),
      actions: [
        LumiraButton(
          key: const ValueKey('photo_group_delete_cancel'),
          variant: ButtonVariant.ghost,
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          onPressed: () => Navigator.of(context).pop(false),
          child: const Text('取消'),
        ),
        LumiraButton(
          key: const ValueKey('photo_group_delete_confirm'),
          variant: ButtonVariant.danger,
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          onPressed: () => Navigator.of(context).pop(true),
          child: const Text('删除'),
        ),
      ],
    );
    if (confirmed != true || !mounted) return;
    try {
      final dao = await ref.read(photoGroupsDaoProvider.future);
      await dao.deleteGroup(summary.group.id);
      if (!mounted) return;
      ref.invalidate(photoGroupsListProvider);
      ref.invalidate(photoGroupDetailProvider(summary.group.id));
      LumiraToast.show(context, '已删除图组');
    } catch (e) {
      if (mounted) LumiraToast.show(context, '删除失败：$e');
    }
  }

  Future<void> _refresh() async {
    ref.invalidate(photoGroupsListProvider);
    await ref.read(photoGroupsListProvider.future);
  }

  @override
  Widget build(BuildContext context) {
    final tokens = ref.watch(themeTokensProvider);
    final appTheme = ref.watch(appThemeProvider);
    final listAsync = ref.watch(photoGroupsListProvider);

    return Scaffold(
      backgroundColor: tokens.canvas,
      body: SafeArea(
        child: Column(
          children: [
            LumiraNav(
              title: '照片图组',
              actions: [
                LumiraIconButton(
                  key: const ValueKey('photo_groups_create_button'),
                  icon: Icons.add_rounded,
                  onPressed: _creating ? null : _createGroup,
                ),
              ],
            ),
            Expanded(
              child: listAsync.when(
                loading: () => Center(child: LumiraProgress.circular()),
                error: (error, _) => Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Text(
                      '加载失败：$error',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 14, color: tokens.textSecondary),
                    ),
                  ),
                ),
                data: (items) {
                  if (items.isEmpty) return _buildEmpty(tokens);
                  return RefreshIndicator(
                    onRefresh: _refresh,
                    child: ListView.separated(
                      padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
                      itemCount: items.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 16),
                      itemBuilder: (_, index) => _buildCard(
                        items[index],
                        appTheme,
                        tokens,
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmpty(ThemeTokens tokens) {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(32, 72, 32, 32),
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.photo_library_outlined,
              size: 56,
              color: tokens.textTertiary,
            ),
            const SizedBox(height: 16),
            Text(
              '还没有照片图组',
              style: TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.w600,
                color: tokens.textPrimary,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              '把拍摄或相册里的照片组成图组，按抖音、九宫格、小红书样式预览并发布',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 13,
                height: 1.5,
                color: tokens.textSecondary,
              ),
            ),
            const SizedBox(height: 24),
            LumiraButton(
              key: const ValueKey('photo_groups_empty_create_button'),
              variant: ButtonVariant.primary,
              onPressed: _creating ? null : _createGroup,
              child: const Text('新建图组'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCard(
    PhotoGroupSummary summary,
    AppThemeData appTheme,
    ThemeTokens tokens,
  ) {
    final group = summary.group;
    final content = group.content.trim();
    final tagsLine = PhotoGroupText.formatTagsLine(group.tags);
    return NeuCard(
      key: ValueKey('photo_group_card_${group.id}'),
      padding: EdgeInsets.zero,
      onTap: () => _openGroup(summary),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          PhotoGroupThumb(
            photo: summary.coverPhoto,
            width: double.infinity,
            height: 160,
            fit: BoxFit.cover,
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 8, 14),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        PhotoGroupText.displayTitle(group.title),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w600,
                          color: tokens.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '${summary.photoCount}/${PhotoGroupsDao.maxPhotosPerGroup} 张 · 更新于 ${_formatTime(group.updatedAt)}',
                        style: TextStyle(
                          fontSize: 12,
                          color: tokens.textTertiary,
                        ),
                      ),
                      if (content.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(
                          content,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 13,
                            height: 1.4,
                            color: tokens.textSecondary,
                          ),
                        ),
                      ],
                      if (tagsLine.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(
                          tagsLine,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 12,
                            color: tokens.brandText,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                LumiraIconButton(
                  key: ValueKey('photo_group_more_${group.id}'),
                  icon: Icons.more_horiz_rounded,
                  onPressed: () => _openActions(summary),
                  color: tokens.textSecondary,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _GroupActionsSheet extends ConsumerWidget {
  const _GroupActionsSheet({required this.summary});

  final PhotoGroupSummary summary;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tokens = ref.watch(themeTokensProvider);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          PhotoGroupText.displayTitle(summary.group.title),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w600,
            color: tokens.textPrimary,
          ),
        ),
        const SizedBox(height: 16),
        LumiraButton(
          key: const ValueKey('photo_group_action_open'),
          variant: ButtonVariant.secondary,
          onPressed: () => Navigator.of(context).pop('open'),
          child: const Text('打开图组'),
        ),
        const SizedBox(height: 12),
        LumiraButton(
          key: const ValueKey('photo_group_action_delete'),
          variant: ButtonVariant.danger,
          onPressed: () => Navigator.of(context).pop('delete'),
          child: const Text('删除图组'),
        ),
      ],
    );
  }
}
```

- [ ] **Step 6: 运行测试**

Run: `flutter test test/features/photo_groups/photo_groups_list_page_test.dart`
Expected: 全部通过（2 个用例）。

- [ ] **Step 7: 提交**

```bash
git add lumira_app_flutter/lib/features/photo_groups/providers/photo_groups_providers.dart lumira_app_flutter/lib/features/photo_groups/widgets/photo_group_thumb.dart lumira_app_flutter/lib/features/photo_groups/pages/photo_groups_list_page.dart lumira_app_flutter/test/features/photo_groups/photo_groups_list_page_test.dart
git commit -m "feat(photo_groups): add providers, thumbnail widget and list page"
```

### Task 6: 图组编辑页（标题/正文/话题自动保存、排序、移除、入口跳转）

**Files:**
- Create: `lumira_app_flutter/lib/features/photo_groups/pages/photo_group_edit_page.dart`
- Test: `lumira_app_flutter/test/features/photo_groups/photo_group_edit_page_test.dart`

**Interfaces:**
- Consumes: `PhotoGroupsDao`（`getById` / `updateText` / `removePhoto` / `reorderPhotos`）、`GalleryItemRecord`、`photoGroupsDaoProvider`、`photoGroupsListProvider`、`photoGroupDetailProvider`、`PhotoGroupText`、`PhotoGroupThumb`、`LumiraNav`、`LumiraButton`、`LumiraIconButton`（`LumiraIconButtonVariant.filled` + `overlay: true`）、`LumiraTextField`、`NeuCard`、`LumiraToast.show`、`RouteNames.galleryEdit` / `paramPhotoId` / `withGroupId` / `photoGroupsPreview` / `photoGroupsAdd`
- Produces: `PhotoGroupEditPage({required String groupId})`；keys：`photo_group_title_field`、`photo_group_content_field`、`photo_group_tags_field`、`photo_group_preview_button`、`photo_group_edit_grid`、`photo_group_edit_item_<index>`、`photo_group_edit_remove_<index>`、`photo_group_add_photos_button`

- [ ] **Step 1: 写失败测试**

创建 `lumira_app_flutter/test/features/photo_groups/photo_group_edit_page_test.dart`：

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:sqflite/sqflite.dart';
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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `flutter test test/features/photo_groups/photo_group_edit_page_test.dart`
Expected: 编译失败（`photo_group_edit_page.dart` 不存在）。

- [ ] **Step 3: 实现 PhotoGroupEditPage**

创建 `lumira_app_flutter/lib/features/photo_groups/pages/photo_group_edit_page.dart`：

```dart
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/db/dao/gallery_dao.dart';
import '../../../core/db/dao/photo_groups_dao.dart';
import '../../../core/router/route_names.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../core/theme/theme_tokens.dart';
import '../../../shared/widgets/cards/neu_card.dart';
import '../../../shared/widgets/lumira/buttons/lumira_button.dart';
import '../../../shared/widgets/lumira/buttons/lumira_icon_button.dart';
import '../../../shared/widgets/lumira/feedback/lumira_progress.dart';
import '../../../shared/widgets/lumira/feedback/lumira_toast.dart';
import '../../../shared/widgets/lumira/form/lumira_text_field.dart';
import '../../../shared/widgets/nav/lumira_nav.dart';
import '../providers/photo_groups_providers.dart';
import '../utils/photo_group_text.dart';
import '../widgets/photo_group_thumb.dart';

/// 图组编辑页：编辑标题/正文/话题（自动保存），管理照片排序与移除。
class PhotoGroupEditPage extends ConsumerStatefulWidget {
  const PhotoGroupEditPage({super.key, required this.groupId});

  final String groupId;

  @override
  ConsumerState<PhotoGroupEditPage> createState() => _PhotoGroupEditPageState();
}

class _PhotoGroupEditPageState extends ConsumerState<PhotoGroupEditPage> {
  final TextEditingController _titleController = TextEditingController();
  final TextEditingController _contentController = TextEditingController();
  final TextEditingController _tagsController = TextEditingController();
  final FocusNode _titleFocus = FocusNode();
  final FocusNode _contentFocus = FocusNode();
  final FocusNode _tagsFocus = FocusNode();

  PhotoGroupsDao? _dao;
  List<GalleryItemRecord> _photos = <GalleryItemRecord>[];
  bool _loading = true;
  String? _error;
  bool _initialized = false;
  bool _dirty = false;
  bool _saving = false;
  bool _pendingSave = false;
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    _titleFocus.addListener(_onFocusChange);
    _contentFocus.addListener(_onFocusChange);
    _tagsFocus.addListener(_onFocusChange);
    unawaited(_load());
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _titleFocus.removeListener(_onFocusChange);
    _contentFocus.removeListener(_onFocusChange);
    _tagsFocus.removeListener(_onFocusChange);
    final dao = _dao;
    if (_dirty && dao != null) {
      unawaited(_saveOnDispose(dao));
    }
    _titleController.dispose();
    _contentController.dispose();
    _tagsController.dispose();
    _titleFocus.dispose();
    _contentFocus.dispose();
    _tagsFocus.dispose();
    super.dispose();
  }

  Future<void> _saveOnDispose(PhotoGroupsDao dao) async {
    try {
      await dao.updateText(
        widget.groupId,
        title: _titleController.text.trim(),
        content: _contentController.text,
        tags: _tagsController.text,
      );
    } catch (_) {
      // 页面已销毁，忽略兜底保存失败
    }
  }

  Future<void> _load({bool showSpinner = true}) async {
    if (showSpinner && mounted) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final dao = await ref.read(photoGroupsDaoProvider.future);
      _dao = dao;
      final detail = await dao.getById(widget.groupId);
      if (!mounted) return;
      if (detail == null) {
        setState(() {
          _loading = false;
          _error = '图组不存在或已被删除';
        });
        return;
      }
      if (!_initialized) {
        _titleController.text = detail.group.title;
        _contentController.text = detail.group.content;
        _tagsController.text = detail.group.tags;
        _initialized = true;
      }
      setState(() {
        _photos = detail.photos;
        _loading = false;
        _error = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = '$e';
      });
    }
  }

  void _onFocusChange() {
    final hasFocus = _titleFocus.hasFocus || _contentFocus.hasFocus || _tagsFocus.hasFocus;
    if (!hasFocus && _dirty) {
      unawaited(_flushSave());
    }
  }

  void _onTextChanged() {
    _dirty = true;
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      unawaited(_flushSave());
    });
  }

  Future<void> _flushSave() async {
    _debounce?.cancel();
    final dao = _dao;
    if (!_dirty || dao == null) return;
    if (_saving) {
      _pendingSave = true;
      return;
    }
    _saving = true;
    _dirty = false;
    _pendingSave = false;
    try {
      await dao.updateText(
        widget.groupId,
        title: _titleController.text.trim(),
        content: _contentController.text,
        tags: _tagsController.text,
      );
      if (!mounted) return;
      ref.invalidate(photoGroupsListProvider);
      ref.invalidate(photoGroupDetailProvider(widget.groupId));
    } catch (e) {
      _dirty = true;
      if (mounted) LumiraToast.show(context, '保存失败：$e');
    } finally {
      _saving = false;
      if (_pendingSave && _dirty) {
        _pendingSave = false;
        unawaited(_flushSave());
      }
    }
  }

  Future<void> _openPreview() async {
    if (_photos.isEmpty) {
      LumiraToast.show(context, '请先添加照片再预览');
      return;
    }
    await _flushSave();
    if (!mounted) return;
    await context.push(
      RouteNames.withGroupId(RouteNames.photoGroupsPreview, widget.groupId),
    );
    if (mounted) await _load(showSpinner: false);
  }

  Future<void> _openAddPhotos() async {
    await _flushSave();
    if (!mounted) return;
    await context.push(
      RouteNames.withGroupId(RouteNames.photoGroupsAdd, widget.groupId),
    );
    if (!mounted) return;
    await _load(showSpinner: false);
    ref.invalidate(photoGroupsListProvider);
    ref.invalidate(photoGroupDetailProvider(widget.groupId));
  }

  Future<void> _editPhoto(GalleryItemRecord photo) async {
    await _flushSave();
    if (!mounted) return;
    await context.push(
      '${RouteNames.galleryEdit}?${RouteNames.paramPhotoId}=${Uri.encodeQueryComponent(photo.id)}',
    );
    if (mounted) await _load(showSpinner: false);
  }

  Future<void> _removePhoto(int index) async {
    if (index < 0 || index >= _photos.length) return;
    final photo = _photos[index];
    setState(() {
      _photos = List<GalleryItemRecord>.from(_photos)..removeAt(index);
    });
    final dao = _dao;
    if (dao == null) return;
    try {
      await dao.removePhoto(widget.groupId, photo.id);
      if (!mounted) return;
      ref.invalidate(photoGroupsListProvider);
      ref.invalidate(photoGroupDetailProvider(widget.groupId));
      LumiraToast.show(context, '已从图组移除');
    } catch (e) {
      if (!mounted) return;
      LumiraToast.show(context, '移除失败：$e');
      await _load(showSpinner: false);
    }
  }

  Future<void> _onReorder(int fromIndex, int toIndex) async {
    if (fromIndex == toIndex) return;
    final updated = List<GalleryItemRecord>.from(_photos);
    final moved = updated.removeAt(fromIndex);
    updated.insert(toIndex, moved);
    setState(() => _photos = updated);
    final dao = _dao;
    if (dao == null) return;
    try {
      await dao.reorderPhotos(
        widget.groupId,
        updated.map((p) => p.id).toList(),
      );
      if (!mounted) return;
      ref.invalidate(photoGroupsListProvider);
      ref.invalidate(photoGroupDetailProvider(widget.groupId));
    } catch (e) {
      if (!mounted) return;
      LumiraToast.show(context, '调整顺序失败：$e');
      await _load(showSpinner: false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tokens = ref.watch(themeTokensProvider);
    final appTheme = ref.watch(appThemeProvider);
    final canPreview = !_loading && _error == null && _photos.isNotEmpty;

    return WillPopScope(
      onWillPop: () async {
        await _flushSave();
        return true;
      },
      child: Scaffold(
        backgroundColor: tokens.canvas,
        body: SafeArea(
          child: Column(
            children: [
              LumiraNav(
                title: '编辑图组',
                actions: [
                  LumiraButton(
                    key: const ValueKey('photo_group_preview_button'),
                    variant: ButtonVariant.primary,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 8,
                    ),
                    onPressed: canPreview ? _openPreview : null,
                    child: const Text('预览'),
                  ),
                ],
              ),
              Expanded(child: _buildBody(tokens, appTheme)),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildBody(ThemeTokens tokens, AppThemeData appTheme) {
    if (_loading) {
      return Center(child: LumiraProgress.circular());
    }
    final error = _error;
    if (error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(
            '加载失败：$error',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 14, color: tokens.textSecondary),
          ),
        ),
      );
    }
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 32),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _buildTextCard(tokens),
          const SizedBox(height: 16),
          _buildPhotoCard(tokens, appTheme),
        ],
      ),
    );
  }

  Widget _buildTextCard(ThemeTokens tokens) {
    return NeuCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          LumiraTextField(
            key: const ValueKey('photo_group_title_field'),
            controller: _titleController,
            focusNode: _titleFocus,
            hintText: '给图组起个标题（最多 20 字）',
            maxLength: PhotoGroupText.maxTitleLength,
            onChanged: (_) => _onTextChanged(),
          ),
          const SizedBox(height: 14),
          LumiraTextField(
            key: const ValueKey('photo_group_content_field'),
            controller: _contentController,
            focusNode: _contentFocus,
            hintText: '写点配文…',
            maxLines: 5,
            onChanged: (_) => _onTextChanged(),
          ),
          const SizedBox(height: 14),
          LumiraTextField(
            key: const ValueKey('photo_group_tags_field'),
            controller: _tagsController,
            focusNode: _tagsFocus,
            hintText: '话题（空格分隔，如 旅行 美食）',
            onChanged: (_) => _onTextChanged(),
          ),
          ValueListenableBuilder<TextEditingValue>(
            valueListenable: _tagsController,
            builder: (_, value, __) {
              final line = PhotoGroupText.formatTagsLine(value.text);
              if (line.isEmpty) return const SizedBox.shrink();
              return Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(
                  line,
                  style: TextStyle(fontSize: 12, color: tokens.brandText),
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildPhotoCard(ThemeTokens tokens, AppThemeData appTheme) {
    return NeuCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Text(
                '照片',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  color: tokens.textPrimary,
                ),
              ),
              const Spacer(),
              Text(
                '${_photos.length}/${PhotoGroupsDao.maxPhotosPerGroup}',
                style: TextStyle(fontSize: 13, color: tokens.textSecondary),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            '长按照片拖动可调整顺序，点击照片可进入单张编辑',
            style: TextStyle(fontSize: 12, color: tokens.textTertiary),
          ),
          const SizedBox(height: 12),
          if (_photos.isEmpty)
            Container(
              padding: const EdgeInsets.symmetric(vertical: 28),
              alignment: Alignment.center,
              child: Text(
                '还没有照片，点击下方按钮从相册选择或拍摄',
                style: TextStyle(fontSize: 13, color: tokens.textSecondary),
              ),
            )
          else
            GridView.builder(
              key: const ValueKey('photo_group_edit_grid'),
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 3,
                mainAxisSpacing: 8,
                crossAxisSpacing: 8,
              ),
              itemCount: _photos.length,
              itemBuilder: (_, index) =>
                  _buildPhotoTile(index, tokens, appTheme),
            ),
          const SizedBox(height: 14),
          LumiraButton(
            key: const ValueKey('photo_group_add_photos_button'),
            variant: ButtonVariant.secondary,
            onPressed: _openAddPhotos,
            child: const Text('+ 添加图片'),
          ),
        ],
      ),
    );
  }

  Widget _buildPhotoTile(int index, ThemeTokens tokens, AppThemeData appTheme) {
    final photo = _photos[index];
    final radius = BorderRadius.circular(appTheme.inputRadius / 2);

    final tile = Stack(
      fit: StackFit.expand,
      children: [
        PhotoGroupThumb(
          photo: photo,
          fit: BoxFit.cover,
          borderRadius: radius,
        ),
        Positioned(
          left: 6,
          top: 6,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
            decoration: BoxDecoration(
              color: Colors.black.withOpacity(0.55),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Text(
              '${index + 1}',
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: Colors.white,
              ),
            ),
          ),
        ),
        Positioned(
          right: 2,
          top: 2,
          child: LumiraIconButton(
            key: ValueKey('photo_group_edit_remove_$index'),
            icon: Icons.close_rounded,
            size: 16,
            padding: const EdgeInsets.all(5),
            variant: LumiraIconButtonVariant.filled,
            overlay: true,
            color: Colors.white,
            onPressed: () => _removePhoto(index),
          ),
        ),
      ],
    );

    final draggable = LongPressDraggable<int>(
      data: index,
      feedback: Material(
        color: Colors.transparent,
        child: SizedBox(
          width: 96,
          height: 96,
          child: Opacity(
            opacity: 0.85,
            child: PhotoGroupThumb(
              photo: photo,
              fit: BoxFit.cover,
              borderRadius: radius,
            ),
          ),
        ),
      ),
      childWhenDragging: Opacity(opacity: 0.3, child: tile),
      child: tile,
    );

    return DragTarget<int>(
      onWillAccept: (from) => from != null && from != index,
      onAccept: (from) {
        final to = from < index ? index - 1 : index;
        unawaited(_onReorder(from, to));
      },
      builder: (_, candidate, __) {
        final hovering = candidate.isNotEmpty;
        return GestureDetector(
          key: ValueKey('photo_group_edit_item_$index'),
          onTap: () => _editPhoto(photo),
          child: DecoratedBox(
            position: DecorationPosition.foreground,
            decoration: BoxDecoration(
              borderRadius: radius,
              border: hovering ? Border.all(color: tokens.brand, width: 2) : null,
            ),
            child: draggable,
          ),
        );
      },
    );
  }
}
```

- [ ] **Step 4: 运行测试**

Run: `flutter test test/features/photo_groups/photo_group_edit_page_test.dart`
Expected: 全部通过（2 个用例）。

- [ ] **Step 5: 提交**

```bash
git add lumira_app_flutter/lib/features/photo_groups/pages/photo_group_edit_page.dart lumira_app_flutter/test/features/photo_groups/photo_group_edit_page_test.dart
git commit -m "feat(photo_groups): add group edit page with autosave, reorder and remove"
```

### Task 7: 添加图片页（相册多选、18 张上限、拍摄入口）

**Files:**
- Create: `lumira_app_flutter/lib/features/photo_groups/pages/photo_group_add_photos_page.dart`
- Test: `lumira_app_flutter/test/features/photo_groups/photo_group_add_photos_page_test.dart`

**Interfaces:**
- Consumes: `PhotoGroupsDao`（`getById` / `addPhotos`）、`GalleryDao.getAll`、`photoGroupsDaoProvider`、`galleryDaoProvider`（`core/db/database_provider.dart`）、`photoGroupsListProvider`、`photoGroupDetailProvider`、`PhotoGroupThumb`、`LumiraNav`、`LumiraButton`、`LumiraToast.show`、`LumiraProgress.circular`、`RouteNames.withPhotoGroupId` / `RouteNames.capture`
- Produces: `PhotoGroupAddPhotosPage({required String groupId})`；keys：`photo_group_add_grid`、`photo_group_add_capture_button`、`photo_group_add_item_<photoId>`、`photo_group_add_confirm_button`

- [ ] **Step 1: 写失败测试**

创建 `lumira_app_flutter/test/features/photo_groups/photo_group_add_photos_page_test.dart`：

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite/sqflite.dart';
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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `flutter test test/features/photo_groups/photo_group_add_photos_page_test.dart`
Expected: 编译失败（`photo_group_add_photos_page.dart` 不存在）。

- [ ] **Step 3: 实现 PhotoGroupAddPhotosPage**

创建 `lumira_app_flutter/lib/features/photo_groups/pages/photo_group_add_photos_page.dart`：

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/db/dao/gallery_dao.dart';
import '../../../core/db/dao/photo_groups_dao.dart';
import '../../../core/db/database_provider.dart';
import '../../../core/router/route_names.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../core/theme/theme_tokens.dart';
import '../../../shared/widgets/cards/neu_card.dart';
import '../../../shared/widgets/lumira/buttons/lumira_button.dart';
import '../../../shared/widgets/lumira/feedback/lumira_progress.dart';
import '../../../shared/widgets/lumira/feedback/lumira_toast.dart';
import '../../../shared/widgets/nav/lumira_nav.dart';
import '../providers/photo_groups_providers.dart';
import '../widgets/photo_group_thumb.dart';

/// 添加图片页：从我的相册多选或拍摄新照片加入图组，每组最多 18 张。
class PhotoGroupAddPhotosPage extends ConsumerStatefulWidget {
  const PhotoGroupAddPhotosPage({super.key, required this.groupId});

  final String groupId;

  @override
  ConsumerState<PhotoGroupAddPhotosPage> createState() =>
      _PhotoGroupAddPhotosPageState();
}

class _PhotoGroupAddPhotosPageState
    extends ConsumerState<PhotoGroupAddPhotosPage> {
  List<GalleryItemRecord> _photos = <GalleryItemRecord>[];
  List<GalleryItemRecord> _gallery = <GalleryItemRecord>[];
  final Set<String> _selectedIds = <String>{};
  bool _loading = true;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Set<String> get _existingIds => _photos.map((p) => p.id).toSet();

  int get _slots => PhotoGroupsDao.maxPhotosPerGroup - _photos.length;

  bool get _groupFull => _slots <= 0;

  Future<void> _load({bool showSpinner = true}) async {
    if (showSpinner && mounted) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final dao = await ref.read(photoGroupsDaoProvider.future);
      final detail = await dao.getById(widget.groupId);
      final galleryDao = await ref.read(galleryDaoProvider.future);
      final gallery = await galleryDao.getAll();
      if (!mounted) return;
      if (detail == null) {
        setState(() {
          _loading = false;
          _error = '图组不存在或已被删除';
        });
        return;
      }
      final validGallery =
          gallery.where((photo) => !photo.isHidden).toList(growable: false);
      final existing = detail.photos.map((p) => p.id).toSet();
      _selectedIds.removeWhere((id) => existing.contains(id));
      setState(() {
        _photos = detail.photos;
        _gallery = validGallery;
        _loading = false;
        _error = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = '$e';
      });
    }
  }

  void _toggle(String photoId) {
    if (_existingIds.contains(photoId) || _groupFull) return;
    if (_selectedIds.contains(photoId)) {
      setState(() => _selectedIds.remove(photoId));
      return;
    }
    if (_selectedIds.length >= _slots) {
      LumiraToast.show(context, '最多还能选择 $_slots 张');
      return;
    }
    setState(() => _selectedIds.add(photoId));
  }

  Future<void> _openCapture() async {
    await context.push(
      RouteNames.withPhotoGroupId(RouteNames.capture, widget.groupId),
    );
    if (!mounted) return;
    await _load(showSpinner: false);
  }

  Future<void> _confirm() async {
    if (_saving || _selectedIds.isEmpty || _groupFull) return;
    setState(() => _saving = true);
    try {
      final dao = await ref.read(photoGroupsDaoProvider.future);
      final added = await dao.addPhotos(
        widget.groupId,
        _selectedIds.toList(growable: false),
      );
      if (!mounted) return;
      ref.invalidate(photoGroupsListProvider);
      ref.invalidate(photoGroupDetailProvider(widget.groupId));
      if (added.isEmpty) {
        LumiraToast.show(context, '没有可加入的照片');
        setState(() {
          _selectedIds.clear();
          _saving = false;
        });
        await _load(showSpinner: false);
        return;
      }
      Navigator.of(context).pop(added.length);
    } catch (e) {
      if (!mounted) return;
      LumiraToast.show(context, '添加失败：$e');
      setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tokens = ref.watch(themeTokensProvider);
    final appTheme = ref.watch(appThemeProvider);
    final canConfirm = !_loading &&
        _error == null &&
        !_saving &&
        !_groupFull &&
        _selectedIds.isNotEmpty;

    return Scaffold(
      backgroundColor: tokens.canvas,
      body: SafeArea(
        child: Column(
          children: [
            LumiraNav(
              title: '添加图片',
              actions: [
                LumiraButton(
                  key: const ValueKey('photo_group_add_confirm_button'),
                  variant: ButtonVariant.primary,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 8,
                  ),
                  onPressed: canConfirm ? _confirm : null,
                  child: Text(
                    _selectedIds.isEmpty ? '确定' : '确定(${_selectedIds.length})',
                  ),
                ),
              ],
            ),
            Expanded(child: _buildBody(tokens, appTheme)),
          ],
        ),
      ),
    );
  }

  Widget _buildBody(ThemeTokens tokens, AppThemeData appTheme) {
    if (_loading) {
      return Center(child: LumiraProgress.circular());
    }
    final error = _error;
    if (error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(
            '加载失败：$error',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 14, color: tokens.textSecondary),
          ),
        ),
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 32),
      children: [
        _buildBanner(tokens),
        const SizedBox(height: 16),
        if (_gallery.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 48),
            child: Center(
              child: Text(
                '相册里还没有照片，先去拍摄一张吧',
                style: TextStyle(fontSize: 13, color: tokens.textSecondary),
              ),
            ),
          )
        else
          GridView.builder(
            key: const ValueKey('photo_group_add_grid'),
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 3,
              mainAxisSpacing: 8,
              crossAxisSpacing: 8,
            ),
            itemCount: _gallery.length,
            itemBuilder: (_, index) =>
                _buildTile(_gallery[index], tokens, appTheme),
          ),
      ],
    );
  }

  Widget _buildBanner(ThemeTokens tokens) {
    final bannerText = _groupFull
        ? '图组已达 ${PhotoGroupsDao.maxPhotosPerGroup} 张上限，无法继续添加'
        : '还可添加 $_slots 张（每组最多 ${PhotoGroupsDao.maxPhotosPerGroup} 张）';
    return NeuCard(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            bannerText,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: _groupFull ? tokens.danger : tokens.textPrimary,
            ),
          ),
          const SizedBox(height: 10),
          LumiraButton(
            key: const ValueKey('photo_group_add_capture_button'),
            variant: ButtonVariant.secondary,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            onPressed: _groupFull ? null : _openCapture,
            child: const Text('拍摄新照片'),
          ),
        ],
      ),
    );
  }

  Widget _buildTile(
    GalleryItemRecord photo,
    ThemeTokens tokens,
    AppThemeData appTheme,
  ) {
    final already = _existingIds.contains(photo.id);
    final selectable = !already && !_groupFull;
    final selected = _selectedIds.contains(photo.id);
    final radius = BorderRadius.circular(appTheme.inputRadius / 2);

    return GestureDetector(
      key: ValueKey('photo_group_add_item_${photo.id}'),
      onTap: selectable ? () => _toggle(photo.id) : null,
      child: Opacity(
        opacity: selectable ? 1.0 : 0.4,
        child: Stack(
          fit: StackFit.expand,
          children: [
            PhotoGroupThumb(
              photo: photo,
              fit: BoxFit.cover,
              borderRadius: radius,
            ),
            if (already)
              Container(
                decoration: BoxDecoration(
                  color: Colors.black.withOpacity(0.45),
                  borderRadius: radius,
                ),
                alignment: Alignment.center,
                child: const Text(
                  '已加入',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: Colors.white,
                  ),
                ),
              ),
            if (selected)
              DecoratedBox(
                decoration: BoxDecoration(
                  borderRadius: radius,
                  border: Border.all(color: tokens.brand, width: 2),
                ),
              ),
            if (selected)
              Positioned(
                right: 4,
                top: 4,
                child: Container(
                  padding: const EdgeInsets.all(2),
                  decoration: BoxDecoration(
                    color: tokens.brand,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    Icons.check_rounded,
                    size: 14,
                    color: tokens.textInverse,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
```

- [ ] **Step 4: 运行测试**

Run: `flutter test test/features/photo_groups/photo_group_add_photos_page_test.dart`
Expected: 全部通过（2 个用例）。

- [ ] **Step 5: 提交**

```bash
git add lumira_app_flutter/lib/features/photo_groups/pages/photo_group_add_photos_page.dart lumira_app_flutter/test/features/photo_groups/photo_group_add_photos_page_test.dart
git commit -m "feat(photo_groups): add photo picker page with 18-photo cap and capture entry"
```

### Task 8: 三种发布预览样式（抖音 / 九宫格 / 小红书）与预览页

**Files:**
- Create: `lumira_app_flutter/lib/features/photo_groups/widgets/douyin_preview.dart`
- Create: `lumira_app_flutter/lib/features/photo_groups/widgets/moments_grid_preview.dart`
- Create: `lumira_app_flutter/lib/features/photo_groups/widgets/xiaohongshu_preview.dart`
- Create: `lumira_app_flutter/lib/features/photo_groups/pages/photo_group_preview_page.dart`
- Test: `lumira_app_flutter/test/features/photo_groups/photo_group_preview_page_test.dart`

**Interfaces:**
- Consumes: `PhotoGroupDetail` / `PhotoGroupRecord` / `GalleryItemRecord`、`PhotoGroupText`（`displayTitle` / `formatTagsLine` / `buildCaption`）、`PhotoGroupExporter`、`photoGroupDetailProvider`、`photoGroupExporterProvider`、`profileDataProvider`、`PhotoGroupThumb`、`LumiraNav`、`LumiraButton`、`LumiraProgress.circular`、`LumiraToast.show`、`showLumiraBottomSheet<T>` / `LumiraBottomSheetContainer`、`ButtonVariant`
- Produces:
  - `DouyinPreview({required List<GalleryItemRecord> photos, required String title, required String content, required String tagsLine, required String username})`
  - `MomentsGridPreview({required List<GalleryItemRecord> photos, required String title, required String content, required String tagsLine, required String username})`
  - `XiaohongshuPreview({required List<GalleryItemRecord> photos, required String title, required String content, required String tagsLine, required String username})`
  - `PhotoGroupPreviewPage({required String groupId})`；keys：`photo_group_publish_button`、`preview_mode_douyin` / `preview_mode_moments` / `preview_mode_xiaohongshu`、`douyin_preview_pager`、`douyin_page_indicator`、`moments_grid`、`moments_single_photo`、`moments_more_badge`、`xiaohongshu_preview_pager`、`publish_action_save` / `publish_action_copy` / `publish_action_share`

- [ ] **Step 1: 写失败测试**

创建 `lumira_app_flutter/test/features/photo_groups/photo_group_preview_page_test.dart`：

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite/sqflite.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import 'package:lumira_app_flutter/core/db/dao/gallery_dao.dart';
import 'package:lumira_app_flutter/core/db/dao/photo_groups_dao.dart';
import 'package:lumira_app_flutter/core/db/database_provider.dart';
import 'package:lumira_app_flutter/features/photo_groups/pages/photo_group_preview_page.dart';
import 'package:lumira_app_flutter/features/photo_groups/providers/photo_groups_providers.dart';
import 'package:lumira_app_flutter/features/photo_groups/widgets/moments_grid_preview.dart';
import 'package:lumira_app_flutter/features/profile/providers/profile_providers.dart';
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

Future<void> _pumpPreview(
  WidgetTester tester,
  Database db,
  String groupId,
) async {
  final container = ProviderContainer(
    overrides: [
      databaseProvider.overrideWith((ref) async => db),
      profileDataProvider.overrideWith((ref) async => null),
    ],
  );
  addTearDown(container.dispose);
  await container.read(photoGroupsDaoProvider.future);

  await tester.pumpWidget(
    UncontrolledProviderScope(
      container: container,
      child: MaterialApp(home: PhotoGroupPreviewPage(groupId: groupId)),
    ),
  );
  await tester.pumpAndSettle();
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

  testWidgets('switches between three preview styles and opens publish sheet',
      (tester) async {
    final gallery = GalleryDao(db);
    await gallery.insert(GalleryItemRecord(id: 'p1', createdAt: 1));
    await gallery.insert(GalleryItemRecord(id: 'p2', createdAt: 2));
    final dao = PhotoGroupsDao(db);
    final group = await dao.createGroup(title: '夏日海边');
    await dao.updateText(
      group.id,
      title: '夏日海边',
      content: '风很大',
      tags: '旅行 海边',
    );
    await dao.addPhotos(group.id, <String>['p1', 'p2']);

    await _pumpPreview(tester, db, group.id);

    // 默认抖音样式
    expect(find.byKey(const ValueKey('douyin_preview_pager')), findsOneWidget);
    expect(find.text('@我'), findsOneWidget);
    expect(find.text('夏日海边'), findsAtLeastNWidgets(1));
    expect(find.text('风很大'), findsAtLeastNWidgets(1));
    expect(find.text('#旅行 #海边'), findsAtLeastNWidgets(1));
    expect(find.text('1/2'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('preview_mode_moments')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('moments_grid')), findsOneWidget);
    expect(
      find.byKey(const ValueKey('douyin_preview_pager')),
      findsNothing,
    );

    await tester.tap(find.byKey(const ValueKey('preview_mode_xiaohongshu')));
    await tester.pumpAndSettle();
    expect(
      find.byKey(const ValueKey('xiaohongshu_preview_pager')),
      findsOneWidget,
    );
    expect(find.text('说点什么…'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('photo_group_publish_button')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('publish_action_save')), findsOneWidget);
    expect(find.byKey(const ValueKey('publish_action_copy')), findsOneWidget);
    expect(find.byKey(const ValueKey('publish_action_share')), findsOneWidget);
    expect(find.text('保存到相册'), findsOneWidget);
    expect(find.text('复制文案'), findsOneWidget);
    expect(find.text('系统分享'), findsOneWidget);
  });

  testWidgets('empty group cannot publish and shows empty hint',
      (tester) async {
    final dao = PhotoGroupsDao(db);
    final group = await dao.createGroup(title: '空图组');

    await _pumpPreview(tester, db, group.id);

    expect(find.textContaining('图组里还没有照片'), findsOneWidget);
    final publish = tester.widget<LumiraButton>(
      find.byKey(const ValueKey('photo_group_publish_button')),
    );
    expect(publish.onPressed, isNull);

    await tester.tap(find.byKey(const ValueKey('photo_group_publish_button')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('publish_action_save')), findsNothing);
  });

  testWidgets('moments grid renders single photo and +N badge over nine',
      (tester) async {
    final photos = List<GalleryItemRecord>.generate(
      10,
      (i) => GalleryItemRecord(id: 'p$i', createdAt: i),
    );
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: Scaffold(
            body: MomentsGridPreview(
              photos: photos,
              title: '标题',
              content: '正文',
              tagsLine: '#话题',
              username: '摄影师',
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    expect(find.byKey(const ValueKey('moments_more_badge')), findsOneWidget);
    expect(find.text('+1'), findsOneWidget);

    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: Scaffold(
            body: MomentsGridPreview(
              photos: photos.sublist(0, 1),
              title: '标题',
              content: '正文',
              tagsLine: '#话题',
              username: '摄影师',
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    expect(find.byKey(const ValueKey('moments_single_photo')), findsOneWidget);
    expect(find.byKey(const ValueKey('moments_more_badge')), findsNothing);
  });
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `flutter test test/features/photo_groups/photo_group_preview_page_test.dart`
Expected: 编译失败（预览组件与页面文件不存在）。

- [ ] **Step 3: 实现 DouyinPreview**

创建 `lumira_app_flutter/lib/features/photo_groups/widgets/douyin_preview.dart`：

```dart
import 'package:flutter/material.dart';

import '../../../core/db/dao/gallery_dao.dart';
import 'photo_group_thumb.dart';

/// 抖音图文预览：黑底全屏左右滑动，底部展示作者与文案。
class DouyinPreview extends StatefulWidget {
  const DouyinPreview({
    super.key,
    required this.photos,
    required this.title,
    required this.content,
    required this.tagsLine,
    required this.username,
  });

  final List<GalleryItemRecord> photos;
  final String title;
  final String content;
  final String tagsLine;
  final String username;

  @override
  State<DouyinPreview> createState() => _DouyinPreviewState();
}

class _DouyinPreviewState extends State<DouyinPreview> {
  final PageController _controller = PageController();
  int _index = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final total = widget.photos.length;
    if (total == 0) return const ColoredBox(color: Colors.black);
    final safeIndex = _index >= total ? total - 1 : _index;

    return ColoredBox(
      color: Colors.black,
      child: Stack(
        fit: StackFit.expand,
        children: [
          PageView.builder(
            key: const ValueKey('douyin_preview_pager'),
            controller: _controller,
            itemCount: total,
            onPageChanged: (i) => setState(() => _index = i),
            itemBuilder: (_, index) => PhotoGroupThumb(
              photo: widget.photos[index],
              fit: BoxFit.contain,
              backgroundColor: Colors.black,
              placeholderColor: Colors.white38,
            ),
          ),
          Positioned(
            top: 12,
            right: 14,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                color: Colors.black.withOpacity(0.45),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                '${safeIndex + 1}/$total',
                key: const ValueKey('douyin_page_indicator'),
                style: const TextStyle(color: Colors.white, fontSize: 12),
              ),
            ),
          ),
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: IgnorePointer(
              child: Container(
                padding: const EdgeInsets.fromLTRB(16, 48, 16, 18),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Colors.transparent,
                      Colors.black.withOpacity(0.65),
                    ],
                  ),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '@${widget.username}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    if (widget.title.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Text(
                        widget.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                    if (widget.content.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        widget.content,
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: Colors.white.withOpacity(0.88),
                          fontSize: 12,
                          height: 1.4,
                        ),
                      ),
                    ],
                    if (widget.tagsLine.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        widget.tagsLine,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: Colors.white.withOpacity(0.74),
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
```

- [ ] **Step 4: 实现 MomentsGridPreview**

创建 `lumira_app_flutter/lib/features/photo_groups/widgets/moments_grid_preview.dart`：

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/db/dao/gallery_dao.dart';
import '../../../core/theme/theme_controller.dart';
import 'photo_group_thumb.dart';

/// 微信朋友圈九宫格预览（1 张单图 / 2、4 张两列 / 其余三列，超出 9 张叠 +N 角标）。
class MomentsGridPreview extends ConsumerWidget {
  const MomentsGridPreview({
    super.key,
    required this.photos,
    required this.title,
    required this.content,
    required this.tagsLine,
    required this.username,
  });

  final List<GalleryItemRecord> photos;
  final String title;
  final String content;
  final String tagsLine;
  final String username;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tokens = ref.watch(themeTokensProvider);
    final appTheme = ref.watch(appThemeProvider);

    if (photos.isEmpty) {
      return ColoredBox(
        color: tokens.surface,
        child: Center(
          child: Text(
            '图组里还没有照片',
            style: TextStyle(fontSize: 13, color: tokens.textSecondary),
          ),
        ),
      );
    }

    final initial = username.isEmpty ? '我' : username.substring(0, 1);
    final tileRadius = BorderRadius.circular(appTheme.inputRadius / 2);

    Widget photoTile(GalleryItemRecord photo, {bool isLast = false}) {
      final showMore = isLast && photos.length > 9;
      return ClipRRect(
        borderRadius: tileRadius,
        child: Stack(
          fit: StackFit.expand,
          children: [
            PhotoGroupThumb(photo: photo, fit: BoxFit.cover),
            if (showMore)
              Container(
                color: Colors.black.withOpacity(0.45),
                alignment: Alignment.center,
                child: Text(
                  '+${photos.length - 9}',
                  key: const ValueKey('moments_more_badge'),
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
          ],
        ),
      );
    }

    Widget grid() {
      if (photos.length == 1) {
        return SizedBox(
          key: const ValueKey('moments_single_photo'),
          width: 180,
          height: 180,
          child: ClipRRect(
            borderRadius: tileRadius,
            child: PhotoGroupThumb(photo: photos.first, fit: BoxFit.cover),
          ),
        );
      }
      final shown = photos.length > 9 ? photos.sublist(0, 9) : photos;
      final columns = photos.length == 2 || photos.length == 4 ? 2 : 3;
      final maxWidth = columns == 2 ? 168.0 : 240.0;
      return ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth),
        child: GridView.builder(
          key: const ValueKey('moments_grid'),
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          padding: EdgeInsets.zero,
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: columns,
            mainAxisSpacing: 4,
            crossAxisSpacing: 4,
          ),
          itemCount: shown.length,
          itemBuilder: (_, index) => photoTile(
            shown[index],
            isLast: index == shown.length - 1,
          ),
        ),
      );
    }

    return ColoredBox(
      color: tokens.surface,
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 36,
                  height: 36,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: tokens.brand,
                    shape: BoxShape.circle,
                  ),
                  child: Text(
                    initial,
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: tokens.textInverse,
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Text(
                      username,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: tokens.textPrimary,
                      ),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            if (title.isNotEmpty) ...[
              Text(
                title,
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: tokens.textPrimary,
                ),
              ),
              const SizedBox(height: 4),
            ],
            if (content.isNotEmpty) ...[
              Text(
                content,
                style: TextStyle(
                  fontSize: 13,
                  height: 1.5,
                  color: tokens.textPrimary,
                ),
              ),
              const SizedBox(height: 6),
            ],
            if (tagsLine.isNotEmpty) ...[
              Text(
                tagsLine,
                style: TextStyle(
                  fontSize: 13,
                  color: tokens.brand,
                ),
              ),
              const SizedBox(height: 10),
            ],
            grid(),
          ],
        ),
      ),
    );
  }
}
```

- [ ] **Step 5: 实现 XiaohongshuPreview**

创建 `lumira_app_flutter/lib/features/photo_groups/widgets/xiaohongshu_preview.dart`：

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/db/dao/gallery_dao.dart';
import '../../../core/theme/theme_controller.dart';
import 'photo_group_thumb.dart';

/// 小红书笔记预览：顶部轮播 + 正文区 + 底部评论占位条。
class XiaohongshuPreview extends ConsumerStatefulWidget {
  const XiaohongshuPreview({
    super.key,
    required this.photos,
    required this.title,
    required this.content,
    required this.tagsLine,
    required this.username,
  });

  final List<GalleryItemRecord> photos;
  final String title;
  final String content;
  final String tagsLine;
  final String username;

  @override
  ConsumerState<XiaohongshuPreview> createState() => _XiaohongshuPreviewState();
}

class _XiaohongshuPreviewState extends ConsumerState<XiaohongshuPreview> {
  final PageController _controller = PageController();
  int _index = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final tokens = ref.watch(themeTokensProvider);
    final appTheme = ref.watch(appThemeProvider);
    final total = widget.photos.length;
    if (total == 0) {
      return ColoredBox(
        color: tokens.surface,
        child: Center(
          child: Text(
            '图组里还没有照片',
            style: TextStyle(fontSize: 13, color: tokens.textSecondary),
          ),
        ),
      );
    }
    final safeIndex = _index >= total ? total - 1 : _index;
    final initial = widget.username.isEmpty ? '我' : widget.username.substring(0, 1);

    return ColoredBox(
      color: tokens.surface,
      child: Column(
        children: [
          Expanded(
            flex: 3,
            child: Stack(
              fit: StackFit.expand,
              children: [
                PageView.builder(
                  key: const ValueKey('xiaohongshu_preview_pager'),
                  controller: _controller,
                  itemCount: total,
                  onPageChanged: (i) => setState(() => _index = i),
                  itemBuilder: (_, index) => PhotoGroupThumb(
                    photo: widget.photos[index],
                    fit: BoxFit.cover,
                  ),
                ),
                Positioned(
                  top: 10,
                  right: 12,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.black.withOpacity(0.45),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      '${safeIndex + 1}/$total',
                      style: const TextStyle(
                        fontSize: 11,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            flex: 2,
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 26,
                        height: 26,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: tokens.brand,
                          shape: BoxShape.circle,
                        ),
                        child: Text(
                          initial,
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: tokens.textInverse,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          widget.username,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: tokens.textSecondary,
                          ),
                        ),
                      ),
                    ],
                  ),
                  if (widget.title.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    Text(
                      widget.title,
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: tokens.textPrimary,
                      ),
                    ),
                  ],
                  if (widget.content.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Text(
                      widget.content,
                      style: TextStyle(
                        fontSize: 13,
                        height: 1.5,
                        color: tokens.textPrimary,
                      ),
                    ),
                  ],
                  if (widget.tagsLine.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Text(
                      widget.tagsLine,
                      style: TextStyle(
                        fontSize: 12,
                        color: tokens.brand,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 10),
            decoration: BoxDecoration(
              color: tokens.surfaceAlt,
              border: Border(top: BorderSide(color: tokens.divider)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: tokens.surface,
                      borderRadius:
                          BorderRadius.circular(appTheme.inputRadius / 2),
                      border: Border.all(color: tokens.divider),
                    ),
                    child: Text(
                      '说点什么…',
                      style: TextStyle(
                        fontSize: 12,
                        color: tokens.textTertiary,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Icon(
                  Icons.favorite_border_rounded,
                  size: 18,
                  color: tokens.textSecondary,
                ),
                const SizedBox(width: 10),
                Icon(
                  Icons.chat_bubble_outline_rounded,
                  size: 18,
                  color: tokens.textSecondary,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
```

- [ ] **Step 6: 实现 PhotoGroupPreviewPage**

创建 `lumira_app_flutter/lib/features/photo_groups/pages/photo_group_preview_page.dart`：

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/db/dao/photo_groups_dao.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/theme_controller.dart';
import '../../../shared/widgets/lumira/buttons/lumira_button.dart';
import '../../../shared/widgets/lumira/dialog/lumira_bottom_sheet.dart';
import '../../../shared/widgets/lumira/feedback/lumira_progress.dart';
import '../../../shared/widgets/lumira/feedback/lumira_toast.dart';
import '../../../shared/widgets/nav/lumira_nav.dart';
import '../../profile/providers/profile_providers.dart';
import '../providers/photo_groups_providers.dart';
import '../utils/photo_group_text.dart';
import '../widgets/douyin_preview.dart';
import '../widgets/moments_grid_preview.dart';
import '../widgets/xiaohongshu_preview.dart';

enum _PreviewMode { douyin, moments, xiaohongshu }

/// 图组发布预览页：抖音图文 / 微信九宫格 / 小红书笔记三种样式切换与发布面板。
class PhotoGroupPreviewPage extends ConsumerStatefulWidget {
  const PhotoGroupPreviewPage({super.key, required this.groupId});

  final String groupId;

  @override
  ConsumerState<PhotoGroupPreviewPage> createState() =>
      _PhotoGroupPreviewPageState();
}

class _PhotoGroupPreviewPageState extends ConsumerState<PhotoGroupPreviewPage> {
  _PreviewMode _mode = _PreviewMode.douyin;
  bool _busy = false;

  Future<void> _openPublish(PhotoGroupDetail detail) async {
    final action = await showLumiraBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      builder: (_) => const _PublishSheet(),
    );
    if (!mounted || action == null) return;
    await _handlePublishAction(action, detail);
  }

  Future<void> _handlePublishAction(
    String action,
    PhotoGroupDetail detail,
  ) async {
    final group = detail.group;
    final exporter = ref.read(photoGroupExporterProvider);
    setState(() => _busy = true);
    try {
      if (action == 'save') {
        final result = await exporter.saveToAlbum(detail.photos);
        if (!mounted) return;
        if (result.saved > 0) {
          final skipText =
              result.skipped > 0 ? '，跳过 ${result.skipped} 张' : '';
          final failText = result.failed > 0 ? '，失败 ${result.failed} 张' : '';
          LumiraToast.show(
            context,
            '已保存 ${result.saved} 张$skipText$failText',
          );
        } else if (result.failed > 0) {
          LumiraToast.show(context, '保存失败，请重试');
        } else {
          LumiraToast.show(context, '没有可保存的照片');
        }
      } else if (action == 'copy') {
        final caption = PhotoGroupText.buildCaption(
          title: group.title,
          content: group.content,
          tags: group.tags,
        );
        if (caption.isEmpty) {
          if (!mounted) return;
          LumiraToast.show(context, '暂无可复制的文案');
          return;
        }
        await exporter.copyCaption(caption);
        if (!mounted) return;
        LumiraToast.show(context, '文案已复制');
      } else if (action == 'share') {
        final caption = PhotoGroupText.buildCaption(
          title: group.title,
          content: group.content,
          tags: group.tags,
        );
        final result = await exporter.share(
          detail.photos,
          caption: caption,
          subject: PhotoGroupText.displayTitle(group.title),
        );
        if (!mounted) return;
        if (result.shared) {
          LumiraToast.show(context, '已调起系统分享');
        } else {
          LumiraToast.show(context, '没有可分享的内容');
        }
      }
    } catch (e) {
      if (!mounted) return;
      LumiraToast.show(context, '操作失败：$e');
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final tokens = ref.watch(themeTokensProvider);
    final appTheme = ref.watch(appThemeProvider);
    final detailAsync = ref.watch(photoGroupDetailProvider(widget.groupId));
    final profileAsync = ref.watch(profileDataProvider);
    final detail = detailAsync.valueOrNull;
    final canPublish = !_busy && detail != null && !detail.isEmpty;
    final username = profileAsync.valueOrNull?.username.trim() ?? '';

    return Scaffold(
      backgroundColor: tokens.canvas,
      body: SafeArea(
        child: Column(
          children: [
            LumiraNav(
              title: '预览',
              actions: [
                LumiraButton(
                  key: const ValueKey('photo_group_publish_button'),
                  variant: ButtonVariant.primary,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 8,
                  ),
                  onPressed: (canPublish && detail != null)
                      ? () => _openPublish(detail)
                      : null,
                  child: const Text('发布'),
                ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 8),
              child: _buildModeSwitcher(),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(appTheme.cardRadius / 2),
                  child: ColoredBox(
                    color: tokens.surface,
                    child: _buildBody(
                      detailAsync,
                      detail,
                      username.isEmpty ? '我' : username,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildModeSwitcher() {
    const entries = <_PreviewMode, String>{
      _PreviewMode.douyin: '抖音',
      _PreviewMode.moments: '九宫格',
      _PreviewMode.xiaohongshu: '小红书',
    };
    const keys = <_PreviewMode, String>{
      _PreviewMode.douyin: 'preview_mode_douyin',
      _PreviewMode.moments: 'preview_mode_moments',
      _PreviewMode.xiaohongshu: 'preview_mode_xiaohongshu',
    };
    final children = <Widget>[];
    entries.forEach((mode, label) {
      if (children.isNotEmpty) children.add(const SizedBox(width: 8));
      children.add(
        Expanded(
          child: LumiraButton(
            key: ValueKey(keys[mode]!),
            variant: _mode == mode
                ? ButtonVariant.primary
                : ButtonVariant.secondary,
            padding: const EdgeInsets.symmetric(vertical: 8),
            onPressed: () => setState(() => _mode = mode),
            child: Text(label),
          ),
        ),
      );
    });
    return Row(children: children);
  }

  Widget _buildBody(
    AsyncValue<PhotoGroupDetail?> detailAsync,
    PhotoGroupDetail? detail,
    String username,
  ) {
    final tokens = ref.watch(themeTokensProvider);
    if (detailAsync.isLoading && detail == null) {
      return Center(child: LumiraProgress.circular());
    }
    if (detailAsync.hasError) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(
            '加载失败：${detailAsync.error}',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 13, color: tokens.textSecondary),
          ),
        ),
      );
    }
    if (detail == null) {
      return Center(
        child: Text(
          '图组不存在或已被删除',
          style: TextStyle(fontSize: 13, color: tokens.textSecondary),
        ),
      );
    }
    if (detail.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(
            '图组里还没有照片，先去添加图片吧',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 13, color: tokens.textSecondary),
          ),
        ),
      );
    }

    final group = detail.group;
    final displayTitle = PhotoGroupText.displayTitle(group.title);
    final tagsLine = PhotoGroupText.formatTagsLine(group.tags);

    if (_mode == _PreviewMode.moments) {
      return MomentsGridPreview(
        photos: detail.photos,
        title: displayTitle,
        content: group.content,
        tagsLine: tagsLine,
        username: username,
      );
    }
    if (_mode == _PreviewMode.xiaohongshu) {
      return XiaohongshuPreview(
        photos: detail.photos,
        title: displayTitle,
        content: group.content,
        tagsLine: tagsLine,
        username: username,
      );
    }
    return DouyinPreview(
      photos: detail.photos,
      title: displayTitle,
      content: group.content,
      tagsLine: tagsLine,
      username: username,
    );
  }
}

/// 发布面板：保存到相册 / 复制文案 / 系统分享。
class _PublishSheet extends ConsumerWidget {
  const _PublishSheet();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tokens = ref.watch(themeTokensProvider);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          '发布图组',
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w700,
            color: tokens.textPrimary,
          ),
        ),
        const SizedBox(height: 16),
        LumiraButton(
          key: const ValueKey('publish_action_save'),
          variant: ButtonVariant.primary,
          onPressed: () => Navigator.of(context).pop('save'),
          child: const Text('保存到相册'),
        ),
        const SizedBox(height: 10),
        LumiraButton(
          key: const ValueKey('publish_action_copy'),
          variant: ButtonVariant.secondary,
          onPressed: () => Navigator.of(context).pop('copy'),
          child: const Text('复制文案'),
        ),
        const SizedBox(height: 10),
        LumiraButton(
          key: const ValueKey('publish_action_share'),
          variant: ButtonVariant.secondary,
          onPressed: () => Navigator.of(context).pop('share'),
          child: const Text('系统分享'),
        ),
      ],
    );
  }
}
```

- [ ] **Step 7: 运行测试**

Run: `flutter test test/features/photo_groups/photo_group_preview_page_test.dart`
Expected: 全部通过（3 个用例）。

- [ ] **Step 8: 提交**

```bash
git add lumira_app_flutter/lib/features/photo_groups/widgets/douyin_preview.dart lumira_app_flutter/lib/features/photo_groups/widgets/moments_grid_preview.dart lumira_app_flutter/lib/features/photo_groups/widgets/xiaohongshu_preview.dart lumira_app_flutter/lib/features/photo_groups/pages/photo_group_preview_page.dart lumira_app_flutter/test/features/photo_groups/photo_group_preview_page_test.dart
git commit -m "feat(photo_groups): add douyin, moments and xiaohongshu previews with publish sheet"
```

### Task 9: 路由注册、拍摄/预览透传回填与「我的内容」入口

**Files:**
- Modify: `lumira_app_flutter/lib/features/capture/pages/capture_page.dart`
- Modify: `lumira_app_flutter/lib/features/capture/pages/capture_preview_page.dart`
- Modify: `lumira_app_flutter/lib/app/router.dart`
- Modify: `lumira_app_flutter/lib/features/profile/pages/profile_page.dart`
- Test: `lumira_app_flutter/test/app/router_photo_groups_test.dart`（新建）
- Test: `lumira_app_flutter/test/features/profile/profile_page_test.dart`（修改）

**Interfaces:**
- Consumes：
  - `RouteNames.photoGroups / photoGroupsEdit / photoGroupsAdd / photoGroupsPreview / paramGroupId / paramPhotoGroupId / withGroupId / withPhotoGroupId`（Task 4B）
  - `PhotoGroupsListPage` / `PhotoGroupEditPage` / `PhotoGroupAddPhotosPage` / `PhotoGroupPreviewPage`（Task 5-8）
  - `PhotoGroupsDao.maxPhotosPerGroup`、`photoGroupsDaoProvider`、`photoGroupsListProvider`、`photoGroupDetailProvider`（Task 2/5）
- Produces：
  - `CapturePage({..., String? photoGroupId})`、`CapturePreviewPage({..., String? photoGroupId})`
  - 路由：`/photo-groups`（name `photoGroups`）、`/photo-groups/edit`、`/photo-groups/add`、`/photo-groups/preview`
  - 「我的内容」新增第 5 项入口「照片图组」→ `push('/photo-groups')`

- [ ] **Step 1: 写失败测试**

**(a) 新建 `lumira_app_flutter/test/app/router_photo_groups_test.dart`**

```dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:lumira_app_flutter/app/router.dart';
import 'package:lumira_app_flutter/core/router/route_names.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('router registers photo group routes', () {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final router = container.read(routerProvider);

    final routes = router.routeConfiguration.routes.whereType<GoRoute>();
    final byPath = <String, GoRoute>{
      for (final route in routes) route.path: route,
    };

    expect(byPath[RouteNames.photoGroups]?.name, 'photoGroups');
    expect(byPath[RouteNames.photoGroupsEdit]?.name, 'photoGroupsEdit');
    expect(byPath[RouteNames.photoGroupsAdd]?.name, 'photoGroupsAdd');
    expect(byPath[RouteNames.photoGroupsPreview]?.name, 'photoGroupsPreview');

    // 既有 capture / capturePreview 路由保留
    expect(byPath.containsKey(RouteNames.capture), isTrue);
    expect(byPath.containsKey(RouteNames.capturePreview), isTrue);

    expect(
      router.namedLocation(
        'photoGroupsEdit',
        queryParams: <String, dynamic>{RouteNames.paramGroupId: 'g1'},
      ),
      '/photo-groups/edit?id=g1',
    );
    expect(
      router.namedLocation(
        'photoGroupsAdd',
        queryParams: <String, dynamic>{RouteNames.paramGroupId: 'g1'},
      ),
      '/photo-groups/add?id=g1',
    );
    expect(
      router.namedLocation(
        'photoGroupsPreview',
        queryParams: <String, dynamic>{RouteNames.paramGroupId: 'g1'},
      ),
      '/photo-groups/preview?id=g1',
    );
  });
}
```

**(b) 修改 `lumira_app_flutter/test/features/profile/profile_page_test.dart`**

在 `setUp` 中 `RouteNames.profileCollections` 路由之后加入测试桩路由：

```dart
        GoRoute(
          path: RouteNames.photoGroups,
          name: 'photoGroups',
          builder: (_, __) => const Scaffold(body: Center(child: Text('PHOTO_GROUPS'))),
        ),
```

在 `renders all 6 sections` 用例的「我的内容」断言区（`expect(find.text('我的精选集'), findsOneWidget);` 之后）追加：

```dart
      expect(find.text('照片图组'), findsOneWidget);
```

在 `tapping 我的精选集 pushes /profile/collections` 用例之后新增：

```dart
    testWidgets('tapping 照片图组 pushes /photo-groups', (tester) async {
      setLargeViewport(tester);
      await tester.pumpWidget(wrap(ThemeKey.warmWhite, UIStyle.neumorphic));
      await settleOrPump(tester, UIStyle.neumorphic);

      await tester.tap(find.text('照片图组'));
      await settleOrPump(tester, UIStyle.neumorphic);

      expect(find.text('PHOTO_GROUPS'), findsOneWidget);
    });
```

- [ ] **Step 2: 运行测试确认失败**

Run: `flutter test test/app/router_photo_groups_test.dart test/features/profile/profile_page_test.dart`
Expected:
- `router_photo_groups_test.dart`：`byPath[RouteNames.photoGroups]` 等为 null 导致断言失败；
- `profile_page_test.dart`：`renders all 6 sections` 找不到「照片图组」；新增用例找不到「照片图组」。

- [ ] **Step 3: 实现拍摄页与拍摄预览页的 `photoGroupId` 透传**

**(a) `lumira_app_flutter/lib/features/capture/pages/capture_page.dart`**

构造函数（约 L195-201）在 `this.challengeId,` 后加入 `this.photoGroupId,`：

```dart
class CapturePage extends ConsumerStatefulWidget {
  const CapturePage(
      {super.key,
      this.templateId,
      this.sceneId,
      this.kitId,
      this.challengeId,
      this.photoGroupId,
      this.trialMode = false});
```

字段区（`challengeId` 字段声明之后、`trialMode` 之前）加入：

```dart
  /// 来自 URL ?photoGroupId=xxx，表示从图组添加图片页进入拍摄，
  /// 预览页保存照片后会将其加入该图组并跳转图组编辑页
  final String? photoGroupId;
```

`_onThumbnailTap`（约 L3004-3008）在 `final cid = widget.challengeId;` 代码块之后追加：

```dart
      final pgid = widget.photoGroupId;
      if (pgid != null && pgid.isNotEmpty) {
        buf.write(
          '&${RouteNames.paramPhotoGroupId}=${Uri.encodeComponent(pgid)}',
        );
      }
```

**(b) `lumira_app_flutter/lib/features/capture/pages/capture_preview_page.dart`**

imports（L12-14 附近）加入两行：

```dart
import '../../../core/db/dao/photo_groups_dao.dart';
import '../../photo_groups/providers/photo_groups_providers.dart';
```

构造函数（L57-65）在 `this.challengeId,` 后加入 `this.photoGroupId,`：

```dart
class CapturePreviewPage extends ConsumerStatefulWidget {
  const CapturePreviewPage({
    super.key,
    this.photoUrl,
    this.photoId,
    this.aspectRatio,
    this.challengeId,
    this.photoGroupId,
    this.pendingFinal = false,
    this.batchCount = 1,
  });
```

字段区（`challengeId` 字段声明之后、`createState` 之前）加入：

```dart
  /// 路由参数：photoGroupId（来自图组添加图片页 → 拍摄页 → 预览页透传）
  /// 保存照片成功后将该照片加入图组并进入图组编辑页
  final String? photoGroupId;
```

`_onSave` 中（L1033 `setState(() => _isSaving = true);` 之后、`try {` 之前）加入局部变量：

```dart
    String? savedPhotoId;
```

duplicate 分支（L1124 `await dao.insert(newRecord);` 之后）加入：

```dart
        await dao.insert(newRecord);
        savedPhotoId = newPhotoId;
```

replace 分支（L1138-1139，`ref.invalidate(galleryDaoProvider);` 之后）加入：

```dart
          ref.invalidate(galleryDaoProvider);
          savedPhotoId = currentPhotoId;
```

在 `finally { ... }`（L1193-1195）之后、`// 保存完成后的跳转：` 注释（L1197）之前插入图组回填逻辑：

```dart
    // 图组拍摄回填：保存成功后加入来源图组并进入图组编辑页
    if (mounted) {
      final groupId = widget.photoGroupId;
      if (groupId != null &&
          groupId.isNotEmpty &&
          savedPhotoId != null &&
          savedPhotoId!.isNotEmpty) {
        var joined = false;
        var added = false;
        try {
          final groupDao = await ref.read(photoGroupsDaoProvider.future);
          final result =
              await groupDao.addPhotos(groupId, <String>[savedPhotoId!]);
          added = result.isNotEmpty;
          joined = true;
          ref.invalidate(photoGroupsListProvider);
          ref.invalidate(photoGroupDetailProvider(groupId));
        } catch (e) {
          debugPrint('[save] 加入图组失败: $e');
        }
        if (!mounted) return;
        if (joined && added) {
          LumiraToast.show(context, '已加入图组');
        } else if (joined) {
          LumiraToast.show(
            context,
            '图组已达 ${PhotoGroupsDao.maxPhotosPerGroup} 张上限，未能加入',
          );
        } else {
          LumiraToast.show(context, '加入图组失败，请在图组中手动添加');
        }
        GoRouter.of(context).go(
          RouteNames.withGroupId(RouteNames.photoGroupsEdit, groupId),
        );
        return;
      }
    }
```

- [ ] **Step 4: 注册路由（`lumira_app_flutter/lib/app/router.dart`）**

imports 区（profile 页面导入附近）加入：

```dart
import '../features/photo_groups/pages/photo_group_add_photos_page.dart';
import '../features/photo_groups/pages/photo_group_edit_page.dart';
import '../features/photo_groups/pages/photo_group_preview_page.dart';
import '../features/photo_groups/pages/photo_groups_list_page.dart';
```

`RouteNames.capture` 的 `GoRoute` builder 中（现有 `final challengeId = ...;` 之后）加一行，并在 `CapturePage(...)` 构造中传入：

```dart
          final challengeId = state.queryParams[RouteNames.paramChallengeId];
          final photoGroupId = state.queryParams[RouteNames.paramPhotoGroupId];
          final trial = state.queryParams[RouteNames.paramTrial] == '1';
          return CapturePage(
            templateId: templateId,
            sceneId: sceneId,
            kitId: kitId,
            challengeId: challengeId,
            photoGroupId: photoGroupId,
            trialMode: trial,
          );
```

`RouteNames.capturePreview` 的 `GoRoute` builder 中同样加一行，并在 `CapturePreviewPage(...)` 构造中传入：

```dart
          final challengeId = state.queryParams[RouteNames.paramChallengeId];
          final photoGroupId = state.queryParams[RouteNames.paramPhotoGroupId];
```

```dart
          return CapturePreviewPage(
            photoUrl: photoUrl,
            photoId: photoId,
            aspectRatio: aspectRatio,
            challengeId: challengeId,
            photoGroupId: photoGroupId,
            pendingFinal: pendingFinal,
            batchCount: batchCount,
          );
```

在路由列表末尾（`RouteNames.profileMyTemplates` 的 `GoRoute` 之后、`routes` 闭合之前）追加 4 个顶层路由：

```dart
      // === 照片图组 ===
      GoRoute(
        path: RouteNames.photoGroups,
        name: 'photoGroups',
        builder: (context, state) => const PhotoGroupsListPage(),
      ),
      GoRoute(
        path: RouteNames.photoGroupsEdit,
        name: 'photoGroupsEdit',
        builder: (context, state) {
          final groupId = state.queryParams[RouteNames.paramGroupId] ?? '';
          return PhotoGroupEditPage(groupId: groupId);
        },
      ),
      GoRoute(
        path: RouteNames.photoGroupsAdd,
        name: 'photoGroupsAdd',
        builder: (context, state) {
          final groupId = state.queryParams[RouteNames.paramGroupId] ?? '';
          return PhotoGroupAddPhotosPage(groupId: groupId);
        },
      ),
      GoRoute(
        path: RouteNames.photoGroupsPreview,
        name: 'photoGroupsPreview',
        builder: (context, state) {
          final groupId = state.queryParams[RouteNames.paramGroupId] ?? '';
          return PhotoGroupPreviewPage(groupId: groupId);
        },
      ),
```

- [ ] **Step 5: 增加「我的内容」入口（`lumira_app_flutter/lib/features/profile/pages/profile_page.dart`）**

`_ContentCard.build` 的 `const entries` 在 `我的精选集` 项之后追加第 5 项：

```dart
      _ContentEntry(
        icon: Icons.grid_view_rounded,
        label: '照片图组',
        route: RouteNames.photoGroups,
      ),
```

同时把 `// 4 项内容入口` 注释改为 `// 5 项内容入口`。

- [ ] **Step 6: 运行测试与静态分析**

Run:
```bash
flutter test test/app/router_photo_groups_test.dart test/features/profile/profile_page_test.dart
flutter analyze lib/features/capture/pages/capture_page.dart lib/features/capture/pages/capture_preview_page.dart lib/app/router.dart lib/features/profile/pages/profile_page.dart
```
Expected: 两个测试文件全部通过；analyze 无 error/warning。

> 说明：`CapturePage` / `CapturePreviewPage` 的透传回填依赖真实相机、数据库和路由弹层，不新增轻量单测；由 Task 10 的静态分析与后续手动流程验证覆盖。注意 `capture_preview_page.dart` 中回填块放在 `finally` 之后，确保 `_isSaving` 已复位；`joined && added` 为 false 时仍跳转图组编辑页以便用户看到当前图组状态。

- [ ] **Step 7: 提交**

```bash
git add lumira_app_flutter/lib/features/capture/pages/capture_page.dart lumira_app_flutter/lib/features/capture/pages/capture_preview_page.dart lumira_app_flutter/lib/app/router.dart lumira_app_flutter/lib/features/profile/pages/profile_page.dart lumira_app_flutter/test/app/router_photo_groups_test.dart lumira_app_flutter/test/features/profile/profile_page_test.dart
git commit -m "feat(photo_groups): wire routes, capture return flow and profile entry"
```

### Task 10: 全量验证与收尾

**Files:**
- 无预期新增文件；若验证发现问题则修复对应文件并重新提交。

- [ ] **Step 1: 运行静态分析**

Run（在 `lumira_app_flutter` 目录）: `flutter analyze`
Expected: `No issues found!`（若报 `unused_import`、`prefer_const_constructors` 等先修复再复跑，直到零 issue）。

- [ ] **Step 2: 运行图组相关测试全集**

Run:
```bash
flutter test test/features/photo_groups test/core/db/migration_v61_test.dart test/core/router/route_names_photo_groups_test.dart test/app/router_photo_groups_test.dart test/features/profile/profile_page_test.dart
```
Expected: 全部通过（任务 1-9 新增/修改的全部测试：v61 迁移、DAO 11 例、文案工具 6 例、导出 8 例、列表/编辑/添加/预览页 widget 测试、路由 3+1 例、profile 入口）。

- [ ] **Step 3: 检查变更范围**

Run: `git status --short` 与 `git diff --stat`
Expected: 仅改动 `lumira_app_flutter/lib/features/photo_groups/**`、`lumira_app_flutter/lib/core/db/database_provider.dart`（v61 表与迁移）、`lumira_app_flutter/lib/core/router/route_names.dart`、`lumira_app_flutter/lib/app/router.dart`、`lumira_app_flutter/lib/features/capture/pages/capture_page.dart`、`lumira_app_flutter/lib/features/capture/pages/capture_preview_page.dart`、`lumira_app_flutter/lib/features/profile/pages/profile_page.dart` 及对应测试/文档；不得出现 `pubspec.yaml`、`lumira-app/`、`lumira-server/` 的改动。

- [ ] **Step 4: 如有修复则提交**

若分析/测试阶段有改动：

```bash
git add <改动文件>
git commit -m "fix(photo_groups): resolve analyzer and test issues"
```

无改动则跳过本步。

- [ ] **Step 5: 收尾说明**

向用户汇报：完成的任务、通过的测试与 analyze 结果；提示未推送远端（按约定仅提交本地 commit，推送由用户决定）；提示需在真机/模拟器手动验证的流程：
1. 「我的」→「我的内容」→「照片图组」→ 新建空组 → 进入编辑页添加图片 → 从相册勾选加入；
2. 在添加图片页点「拍摄」→ 拍照 → 预览保存 → 自动加入图组并进入编辑页（验证 Toast）；
3. 编辑标题/正文/话题、拖拽排序、移除照片；
4. 预览页切换三种样式（默认抖音），空组不能预览/发布；
5. 发布面板：保存到相册、复制文案、系统分享；
6. 在 4 套 UI 风格 × 常用主题下核对配色/阴影跟随主题，无硬编码色值。
