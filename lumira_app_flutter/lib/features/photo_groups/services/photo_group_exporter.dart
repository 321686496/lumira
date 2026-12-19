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
      // Windows 上 toFilePath 会返回反斜杠路径；统一为正斜杠以保持 file:// URI
      // 的 POSIX 语义（Windows 文件 API 同样接受 `/`），避免跨平台单测差异。
      if (Platform.isWindows) {
        path = path.replaceAll('\\', '/');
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
