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
