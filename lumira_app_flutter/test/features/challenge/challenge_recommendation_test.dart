import 'package:flutter_test/flutter_test.dart';

import 'package:lumira_app_flutter/core/db/dao/gallery_dao.dart';
import 'package:lumira_app_flutter/features/challenge/data/challenge_dao.dart';
import 'package:lumira_app_flutter/features/challenge/data/challenge_models.dart';
import 'package:lumira_app_flutter/features/challenge/data/challenge_pool.dart';
import 'package:lumira_app_flutter/features/challenge/data/challenge_repository.dart';

/// 最小 GalleryDao 实现：仅提供相册分类计数，其余方法 noSuchMethod 兜底。
class _FakeGalleryDao implements GalleryDao {
  _FakeGalleryDao(this.counts);
  final Map<String, int> counts;
  @override
  Future<Map<String, int>> countByCategory() async => counts;
  @override
  dynamic noSuchMethod(Invocation invocation) => null;
}

/// 最小 ChallengeDao 实现：可注入今日主挑战与今日历史，其余方法 noSuchMethod 兜底。
class _FakeChallengeDao implements ChallengeDao {
  _FakeChallengeDao({this.daily, this.history = const []});
  final ChallengeHistoryRecord? daily;
  final List<ChallengeHistoryRecord> history;

  @override
  Future<ChallengeHistoryRecord?> getDailyByDate(String date) async => daily;

  @override
  Future<List<ChallengeHistoryRecord>> getWeeklyHistory(
      String startDate, String endDate) async => history;

  @override
  dynamic noSuchMethod(Invocation invocation) => null;
}

LocalChallengeRepository build({
  Map<String, int> counts = const {},
  ChallengeHistoryRecord? daily,
  List<ChallengeHistoryRecord> history = const [],
}) {
  return LocalChallengeRepository(
    challengeDao: _FakeChallengeDao(daily: daily, history: history),
    galleryDao: _FakeGalleryDao(counts),
    now: () => DateTime(2026, 9, 14),
  );
}

ChallengeHistoryRecord dailyRecord(String challengeId, String category) {
  return ChallengeHistoryRecord(
    id: '2026-09-14_$challengeId',
    date: '2026-09-14',
    challengeId: challengeId,
    category: category,
    title: '主挑战',
    rewardXP: 50,
    status: ChallengeStatus.pending,
    selectedAt: DateTime(2026, 9, 14).millisecondsSinceEpoch,
    isDaily: true,
  );
}

void main() {
  group('getDailyCandidates 每日候选（探索未拍分类 + 已拍锚定）', () {
    test('只拍过一个人像大类 → 3 候选优先探索未拍分类，互不重复且至多 1 个人像', () async {
      final repo = build(counts: {ChallengeCategory.portrait: 5});
      final candidates = await repo.getDailyCandidates();

      expect(candidates, hasLength(3));
      // 当前算法：已拍 >= 5 张时前两个分类保证从未拍分类中选，第三个以 60% 概率继续未拍。
      final untriedCategories = ChallengeCategory.all
          .where((c) => c != ChallengeCategory.portrait)
          .toSet();
      final fromUntried =
          candidates.where((c) => untriedCategories.contains(c.category)).length;
      expect(fromUntried, greaterThanOrEqualTo(2),
          reason: '至少 2 个候选来自未拍过的分类');
      expect(
          candidates.where((c) => c.category == ChallengeCategory.portrait).length,
          lessThanOrEqualTo(1),
          reason: '已拍分类最多作为 1 个锚定候选');
      expect(candidates.map((c) => c.category).toSet(), hasLength(3),
          reason: '3 个候选来自不同分类');
      expect(candidates.map((c) => c.id).toSet(), hasLength(3),
          reason: '候选题 id 应互不重复');
    });

    test('拍过偏好(人像) + 另一大类(静物) → 优先未拍分类，已拍最多占 1 个锚定且仅来自已拍分类', () async {
      final repo = build(counts: {
        ChallengeCategory.portrait: 5,
        ChallengeCategory.stillLife: 3,
      });
      final candidates = await repo.getDailyCandidates();

      expect(candidates, hasLength(3));
      const tried = {ChallengeCategory.portrait, ChallengeCategory.stillLife};
      final untried = ChallengeCategory.all.where((c) => !tried.contains(c)).toSet();
      final fromUntried =
          candidates.where((c) => untried.contains(c.category)).length;
      final fromTried = candidates.where((c) => tried.contains(c.category)).toList();
      expect(fromUntried, greaterThanOrEqualTo(2),
          reason: '优先从 5 个未拍分类中探索');
      expect(fromTried.length, lessThanOrEqualTo(1),
          reason: '已拍分类最多作为 1 个锚定候选');
      expect(candidates.map((c) => c.category).toSet(), hasLength(3),
          reason: '3 个候选来自不同分类');
      expect(candidates.map((c) => c.id).toSet(), hasLength(3),
          reason: '候选题 id 应互不重复');
    });

    test('一张照片都没有 → 仍返回 3 个候选（保底），不使挑战页为空', () async {
      final repo = build(counts: {});
      final candidates = await repo.getDailyCandidates();
      expect(candidates, hasLength(3));
      expect(candidates.map((c) => c.id).toSet(), hasLength(3));
      expect(candidates.map((c) => c.category).toSet(), hasLength(3));
    });
  });

  group('getSubChallenges 附加挑战（跨分类，避开主挑战）', () {
    test('今日主挑战为人像题 → 附加挑战来自另外两个不同分类，不撞题且奖励为 60%', () async {
      final main = dailyRecord('portrait_001', ChallengeCategory.portrait);
      final repo = build(
        counts: {ChallengeCategory.portrait: 5},
        daily: main,
      );
      final subs = await repo.getSubChallenges(ChallengeCategory.portrait);

      expect(subs, hasLength(2));
      expect(subs.map((s) => s.id).toSet(), hasLength(2));
      expect(subs.any((s) => s.id == 'portrait_001'), isFalse,
          reason: '附加挑战不能与今日主挑战撞题');
      final categories = <String>{};
      for (final s in subs) {
        expect(s.status, ChallengeStatus.pending);
        final item = ChallengePool.byId(s.id)!;
        expect(item.category, isNot(ChallengeCategory.portrait),
            reason: '附加挑战避开主挑战所在分类');
        categories.add(item.category);
        expect(s.rewardXP, subChallengeRewardXP(item.rewardXP));
      }
      expect(categories, hasLength(2), reason: '两个附加挑战来自不同分类');
    });

    test('今日已完成某附加挑战 → 该题 as done 展示，另一条为 pending', () async {
      final main = dailyRecord('portrait_001', ChallengeCategory.portrait);
      final baseRepo = build(
        counts: {ChallengeCategory.portrait: 5},
        daily: main,
      );
      final initialSubs = await baseRepo.getSubChallenges(ChallengeCategory.portrait);
      final doneSub = initialSubs.first;
      final doneItem = ChallengePool.byId(doneSub.id)!;

      final repo = build(
        counts: {ChallengeCategory.portrait: 5},
        daily: main,
        history: [
          ChallengeHistoryRecord(
            id: '2026-09-14_${doneSub.id}',
            date: '2026-09-14',
            challengeId: doneSub.id,
            category: doneItem.category,
            title: doneItem.title,
            rewardXP: doneSub.rewardXP,
            status: ChallengeStatus.done,
            selectedAt: DateTime(2026, 9, 14).millisecondsSinceEpoch,
            completedAt: DateTime(2026, 9, 14).millisecondsSinceEpoch,
          ),
        ],
      );
      final subs = await repo.getSubChallenges(ChallengeCategory.portrait);

      expect(subs, hasLength(2));
      expect(subs.where((s) => s.status == ChallengeStatus.done).length, 1);
      expect(subs.where((s) => s.status == ChallengeStatus.pending).length, 1);
      expect(subs.firstWhere((s) => s.id == doneSub.id).status, ChallengeStatus.done);
      expect(subs.any((s) => s.id == 'portrait_001'), isFalse,
          reason: '仍不能与主挑战撞题');
    });
  });
}