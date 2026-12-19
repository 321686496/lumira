// 裁剪 fullScreen_cards.png 中各卡片区域并放大保存，用于人工核验二维码外观。
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  // 诊断裁剪依赖此前生成的临时图（build 不入库），缺失时跳过避免污染 CI。
  const inputPath = 'build/qr_card_diag/fullScreen_cards.png';
  final hasInput = File(inputPath).existsSync();
  testWidgets('裁剪卡片行', (tester) async {
    final key = GlobalKey();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          backgroundColor: const Color(0xFFE8E4DC),
          body: RepaintBoundary(
            key: key,
            child: Image.file(
              File(inputPath),
              width: 1000,
              height: 352,
              fit: BoxFit.fill,
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.runAsync(() async {
      final boundary = key.currentContext!.findRenderObject() as RenderRepaintBoundary;
      final image = await boundary.toImage();
      final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
      Directory('build/qr_card_crop').createSync(recursive: true);
      File('build/qr_card_crop/cards_row.png').writeAsBytesSync(byteData!.buffer.asUint8List());
      // ignore: avoid_print
      print('saved cards_row.png ${image.width}x${image.height}');
    });
  // 注：Flutter 3.7 的 testWidgets skip 仅接受 bool?（不能传跳过原因字符串）。
  }, skip: !hasInput);
}
