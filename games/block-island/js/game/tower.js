/* 方块岛大冒险 · Boss 塔限时模式（DESIGN.md："伪装的模拟考"）
 * 混合题型连续闯关 + 倒计时。星数解锁：20⭐ 开放。
 * 纯逻辑引擎（可测）+ UI 层。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  /* ---------- 纯逻辑：闯塔引擎 ---------- */
  /* opts: {questions: [...], secondsPerQ: 12, onEvent: fn, now: fn} */
  function TowerRun(opts) {
    this.questions = opts.questions.slice();
    this.secondsPerQ = opts.secondsPerQ || 12;
    this.now = opts.now || function () { return Date.now(); };
    this.onEvent = opts.onEvent || function () {};
    this.total = this.questions.length;
    this.idx = 0;            // 当前题下标
    this.correct = 0;
    this.wrong = 0;
    this.timeLeftMs = this.questions.length * this.secondsPerQ * 1000;
    this.state = 'running';  // running | finished
    this.result = null;      // 'cleared' | 'timeout'
    this._last = this.now();
  }

  TowerRun.prototype.current = function () {
    return this.questions[this.idx] || null;
  };

  /* 帧推进：返回剩余毫秒 */
  TowerRun.prototype.tick = function (dtMs) {
    if (this.state !== 'running') return this.timeLeftMs;
    this.timeLeftMs -= dtMs;
    if (this.timeLeftMs <= 0) {
      this.timeLeftMs = 0;
      this.state = 'finished';
      this.result = 'timeout';
      this._emit({ type: 'finish', result: 'timeout', correct: this.correct, total: this.total });
    }
    return this.timeLeftMs;
  };

  TowerRun.prototype.answer = function (index) {
    if (this.state !== 'running') return null;
    var q = this.current();
    if (!q) return null;
    var ok = index === q.answer;
    if (ok) {
      this.correct++;
      // 答对奖励 2 秒
      this.timeLeftMs += 2000;
      this._emit({ type: 'correct', index: index });
    } else {
      this.wrong++;
      this._emit({ type: 'wrong', index: index, correctIndex: q.answer });
    }
    this.idx++;
    if (this.idx >= this.total) {
      this.state = 'finished';
      this.result = 'cleared';
      this._emit({ type: 'finish', result: 'cleared', correct: this.correct, total: this.total });
    } else {
      this._emit({ type: 'next', question: this.current() });
    }
    return ok;
  };

  TowerRun.prototype._emit = function (ev) {
    try { this.onEvent(ev, this); } catch (e) {}
  };

  /* 战绩评级（家长可见的模拟考分数） */
  function grade(correct, total) {
    var pct = total ? correct / total : 0;
    if (pct >= 0.9) return { rank: 'S', label: '传奇船长', color: '#F5C542' };
    if (pct >= 0.75) return { rank: 'A', label: '王牌猎人', color: '#3E9B4F' };
    if (pct >= 0.6) return { rank: 'B', label: '熟练冒险家', color: '#3F8CC9' };
    if (pct >= 0.4) return { rank: 'C', label: '见习生', color: '#E8871E' };
    return { rank: 'D', label: '新手上路', color: '#D64545' };
  }

  /* 生成一场闯塔题单：四题型混合，不放回抽样（保证题数与无重复） */
  function buildQuiz(count, srs, stats, questionPool, rng) {
    rng = rng || Math.random;
    var byType = { grammar: [], vocab: [], spelling: [], cloze: [], science: [] };
    questionPool.forEach(function (q) {
      if (byType[q.type]) byType[q.type].push(q);
    });
    // 不放回：每题只用一次
    var used = {};
    var types = ['grammar', 'vocab', 'spelling', 'cloze', 'science'];
    var order = [];
    for (var i = 0; i < count; i++) order.push(types[i % 4]);
    if (stats) {
      // 弱项加权：正确率最低的题型在尾部补 2 题位
      var weakest = types.slice().sort(function (a, b) {
        return rate(stats[a]) - rate(stats[b]);
      })[0];
      for (var j = 0; j < 2 && order.length > 2; j++) order.push(weakest);
    }
    var out = [];
    order.forEach(function (t) {
      var pool = (byType[t] || []).filter(function (q) { return !used[q.id]; });
      if (!pool.length) return;
      // 权重优先（SRS pick 不从池子移除，这里手动放回标记）
      var q = GB.srs.pick(srs, pool, Date.now(), stats);
      if (!q || used[q.id]) {
        // pick 重复或失败：从池子随机补
        q = pool[Math.floor(rng() * pool.length)];
      }
      if (q && !used[q.id]) {
        used[q.id] = true;
        out.push(q);
      }
    });
    // 不够 count：从全部剩余里随机补齐
    if (out.length < count) {
      var rest = questionPool.filter(function (q) { return !used[q.id]; });
      while (out.length < count && rest.length) {
        var k = Math.floor(rng() * rest.length);
        var q2 = rest.splice(k, 1)[0];
        used[q2.id] = true;
        out.push(q2);
      }
    }
    return out.slice(0, count);
  }
  function rate(s) {
    if (!s || s.right + s.wrong < 3) return 1;
    return s.right / (s.right + s.wrong);
  }

  GB.tower = { TowerRun: TowerRun, grade: grade, buildQuiz: buildQuiz };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
