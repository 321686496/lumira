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
  bool _openingCapture = false;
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
    if (_saving || _existingIds.contains(photoId) || _groupFull) return;
    if (_selectedIds.contains(photoId)) {
      setState(() => _selectedIds.remove(photoId));
      return;
    }
    final remaining = _slots - _selectedIds.length;
    if (remaining <= 0) {
      LumiraToast.show(context, '已达到可选上限');
      return;
    }
    setState(() => _selectedIds.add(photoId));
  }

  Future<void> _openCapture() async {
    if (_saving || _openingCapture || _groupFull) return;
    _openingCapture = true;
    try {
      await context.push(
        RouteNames.withPhotoGroupId(RouteNames.capture, widget.groupId),
      );
      if (!mounted) return;
      await _load(showSpinner: false);
    } finally {
      _openingCapture = false;
    }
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

    return WillPopScope(
      onWillPop: () async => !_saving,
      child: Scaffold(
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
                      _selectedIds.isEmpty
                          ? '确定'
                          : '确定(${_selectedIds.length})',
                    ),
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
            onPressed: (_groupFull || _saving) ? null : _openCapture,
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
    final selectable = !already && !_groupFull && !_saving;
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
