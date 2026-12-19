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
    final groupId = widget.groupId;
    if (_dirty && dao != null) {
      unawaited(_saveOnDispose(
        dao,
        groupId,
        title: _titleController.text.trim(),
        content: _contentController.text,
        tags: _tagsController.text,
      ));
    }
    // 清理待保存标记：释放后不再允许在途保存的 finally 重入 _flushSave。
    _dirty = false;
    _pendingSave = false;
    _titleController.dispose();
    _contentController.dispose();
    _tagsController.dispose();
    _titleFocus.dispose();
    _contentFocus.dispose();
    _tagsFocus.dispose();
    super.dispose();
  }

  Future<void> _saveOnDispose(
    PhotoGroupsDao dao,
    String groupId, {
    required String title,
    required String content,
    required String tags,
  }) async {
    try {
      await dao.updateText(
        groupId,
        title: title,
        content: content,
        tags: tags,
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
    final hasFocus =
        _titleFocus.hasFocus || _contentFocus.hasFocus || _tagsFocus.hasFocus;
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
    // 在首个 await 前同步快照文本与 id，避免后续访问已释放的 controller / State。
    final groupId = widget.groupId;
    final title = _titleController.text.trim();
    final content = _contentController.text;
    final tags = _tagsController.text;
    _saving = true;
    _dirty = false;
    _pendingSave = false;
    try {
      await dao.updateText(
        groupId,
        title: title,
        content: content,
        tags: tags,
      );
      if (!mounted) return;
      ref.invalidate(photoGroupsListProvider);
      ref.invalidate(photoGroupDetailProvider(groupId));
    } catch (e) {
      if (!mounted) return;
      _dirty = true;
      LumiraToast.show(context, '保存失败：$e');
    } finally {
      _saving = false;
      if (mounted && _pendingSave && _dirty) {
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
    if (!mounted) return;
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
    final count = _photos.length;
    if (fromIndex < 0 || fromIndex >= count) return;
    if (toIndex < 0 || toIndex >= count) return;
    if (fromIndex == toIndex) return;
    final updated = List<GalleryItemRecord>.from(_photos);
    final moved = updated.removeAt(fromIndex);
    // 槽位语义：移除源项后插入到目标项原位（可落到末位）。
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
              borderRadius: radius,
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
        // 槽位语义：目标项在移除源项前位于 index，移除后 insert 到 index 即落位该槽。
        unawaited(_onReorder(from, index));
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
              border:
                  hovering ? Border.all(color: tokens.brand, width: 2) : null,
            ),
            child: draggable,
          ),
        );
      },
    );
  }
}
