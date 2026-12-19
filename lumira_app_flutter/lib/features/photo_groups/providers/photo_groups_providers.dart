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
