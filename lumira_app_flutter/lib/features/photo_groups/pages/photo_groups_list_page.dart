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
