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
