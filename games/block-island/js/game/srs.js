/* 方块岛大冒险 · SRS 间隔重复（错词复仇机制）
 * 错词 → 1/3/7/14 天后作为"复仇词兽"回流。
 * 纯逻辑，无 DOM 依赖。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  var DAY = 24 * 60 * 60 * 1000;
  var INTERVALS = [1, 3, 7, 14]; // box 0..3 答对后的下个间隔（天）

  function ensureEntry(srs, qid) {
    if (!srs[qid]) srs[qid] = { box: 0, due: 0, wrong: 0, right: 0, last: 0 };
    return srs[qid];
  }

  /* 记录一次作答 */
  function record(srs, qid, correct, now) {
    var e = ensureEntry(srs, qid);
    e.last = now;
    if (correct) {
      e.right++;
      e.box = Math.min(e.box + 1, INTERVALS.length - 1);
      e.due = now + INTERVALS[e.box] * DAY;
    } else {
      e.wrong++;
      e.box = 0;
      e.due = now + INTERVALS[0] * DAY; // 1 天后复仇
    }
    return e;
  }

  function isDue(srs, qid, now) {
    var e = srs[qid];
    return !!e && e.due <= now;
  }

  /* 到期待复仇的错词（wrong>0 且到期） */
  function revengeList(srs, now, limit) {
    var out = [];
    Object.keys(srs).forEach(function (qid) {
      var e = srs[qid];
      if (e.wrong > 0 && e.due <= now) out.push({ qid: qid, wrong: e.wrong, box: e.box });
    });
    out.sort(function (a, b) { return b.wrong - a.wrong; });
    return typeof limit === 'number' ? out.slice(0, limit) : out;
  }

  /* 挑题：优先到期复习 > 答错多的 > 没做过的 > 按序轮换
   * stats（可选）：{type:{right,wrong}} 正确率低的题型加权（自适应难度） */
  function pick(srs, pool, now, stats) {
    if (!pool || !pool.length) return null;
    var i;
    // 题型权重：正确率低于 70% 的题型权重翻倍（按差距线性放大）
    function weightOf(q) {
      if (!stats || !stats[q.type]) return 1;
      var s = stats[q.type];
      var total = s.right + s.wrong;
      if (total < 3) return 1; // 样本太少不加权
      var rate = s.right / total;
      return rate >= 0.7 ? 1 : 1 + (0.7 - rate) * 3; // 0.7→1x, 0.4→1.9x, 0.2→2.5x
    }
    // 1) 到期复习（带权重随机）
    var due = pool.filter(function (q) { return isDue(srs, q.id, now); });
    if (due.length) {
      due.sort(function (a, b) { return (srs[b.id].wrong - srs[a.id].wrong); });
      // 错得最多的优先，但低正确率题型按权重插队
      var weighted = [];
      due.forEach(function (q) {
        var w = Math.max(1, Math.round(weightOf(q)));
        for (var k = 0; k < w; k++) weighted.push(q);
      });
      return weighted[Math.floor(Math.random() * weighted.length)];
    }
    // 2) 没见过的（同样加权）
    var fresh = pool.filter(function (q) { return !srs[q.id]; });
    if (fresh.length) {
      var weightedFresh = [];
      fresh.forEach(function (q) {
        var w = Math.max(1, Math.round(weightOf(q)));
        for (var k = 0; k < w; k++) weightedFresh.push(q);
      });
      return weightedFresh[Math.floor(Math.random() * weightedFresh.length)];
    }
    // 3) 都做过：选 due 最近（最久没复习）的
    var best = pool[0], bestDue = Infinity;
    for (i = 0; i < pool.length; i++) {
      var e = srs[pool[i].id];
      if (e && e.due < bestDue) { bestDue = e.due; best = pool[i]; }
    }
    return best;
  }

  GB.srs = { DAY: DAY, INTERVALS: INTERVALS, record: record, isDue: isDue, revengeList: revengeList, pick: pick, ensureEntry: ensureEntry };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
