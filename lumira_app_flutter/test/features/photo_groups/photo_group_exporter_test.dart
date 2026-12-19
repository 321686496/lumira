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
