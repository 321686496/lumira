import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

/// 全局测试入口配置（`flutter test` 自动加载）：
/// 对无原生实现的诊断/传感器通道提供空实现，避免组件烟雾测试因
/// MissingPluginException 被误判为失败。
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  TestWidgetsFlutterBinding.ensureInitialized();
  final messenger =
      TestDefaultBinaryMessengerBinding.instance!.defaultBinaryMessenger;
  const channelNames = <String>[
    // camerawesome_ohos 事件通道：Dart 侧初始化时订阅，原生诊断日志可缺席
    'camerawesome/native_log',
    // sensors_plus：捕获页初始化时设置采样周期并订阅传感器事件流，测试无原生传感器
    'dev.fluttercommunity.plus/sensors/method',
    'dev.fluttercommunity.plus/sensors/accelerometer',
    'dev.fluttercommunity.plus/sensors/gyroscope',
    'dev.fluttercommunity.plus/sensors/magnetometer',
  ];
  for (final name in channelNames) {
    messenger.setMockMethodCallHandler(MethodChannel(name), (call) async => null);
  }
  await testMain();
}
