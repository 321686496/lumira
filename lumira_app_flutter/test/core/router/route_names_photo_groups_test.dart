import 'package:flutter_test/flutter_test.dart';

import 'package:lumira_app_flutter/core/router/route_names.dart';

void main() {
  test('photo group route constants', () {
    expect(RouteNames.photoGroups, '/photo-groups');
    expect(RouteNames.photoGroupsEdit, '/photo-groups/edit');
    expect(RouteNames.photoGroupsAdd, '/photo-groups/add');
    expect(RouteNames.photoGroupsPreview, '/photo-groups/preview');
    expect(RouteNames.paramGroupId, 'id');
    expect(RouteNames.paramPhotoGroupId, 'photoGroupId');
  });

  test('withGroupId builds encoded query url and round-trips', () {
    final url = RouteNames.withGroupId(RouteNames.photoGroupsEdit, 'g 1&x/2');
    expect(url, '/photo-groups/edit?id=g+1%26x%2F2');
    final uri = Uri.parse(url);
    expect(uri.path, RouteNames.photoGroupsEdit);
    expect(uri.queryParameters[RouteNames.paramGroupId], 'g 1&x/2');
  });

  test('withPhotoGroupId builds encoded query url and round-trips', () {
    final url = RouteNames.withPhotoGroupId(RouteNames.capture, 'g/1');
    expect(url, '/capture?photoGroupId=g%2F1');
    final uri = Uri.parse(url);
    expect(uri.path, RouteNames.capture);
    expect(uri.queryParameters[RouteNames.paramPhotoGroupId], 'g/1');
  });
}
