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
