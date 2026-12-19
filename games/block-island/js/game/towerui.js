/* Boss 塔 UI：全屏限时闯塔（伪装的模拟考） */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  var TOWER_CSS = [
    '.bia-tower{position:absolute;inset:0;background:linear-gradient(180deg,#1a1230 0%,#2d1b4e 60%,#4a1d3d 100%);',
    'z-index:75;display:flex;flex-direction:column;align-items:center;justify-content:center;',
    'padding:16px;animation:biaWallIn .3s}',
    '.bia-tower-head{display:flex;align-items:center;gap:12px;width:100%;max-width:560px;margin-bottom:14px}',
    '.bia-tower-title{font-family:var(--font-disp);font-weight:700;font-size:19px;color:#fff;',
    'text-shadow:2px 2px 0 #000;flex:1}',
    '.bia-tower-count{font-family:var(--font-disp);font-weight:700;font-size:16px;color:#F5C542;',
    'font-variant-numeric:tabular-nums;text-shadow:1px 1px 0 #000}',
    '.bia-timerbar{width:100%;max-width:560px;height:16px;border:3px solid #000;border-radius:8px;',
    'background:#14001f;overflow:hidden;margin-bottom:16px}',
    '.bia-timerbar i{display:block;height:100%;background:linear-gradient(90deg,#F5C542,#E8871E);transition:width .3s}',
    '.bia-timerbar i.urgent{background:linear-gradient(90deg,#D64545,#B03030);animation:biaPulse .5s infinite alternate}',
    '.bia-tower-q{background:var(--panel-dark);border:3px solid #000;border-radius:10px;',
    'padding:18px 20px;width:100%;max-width:560px;color:#fff;animation:panelIn .2s}',
    '.bia-tower-type{display:inline-block;font-family:var(--font-disp);font-weight:600;font-size:13px;',
    'padding:2px 10px;border-radius:999px;border:2px solid #000;margin-bottom:10px}',
    '.bia-tower-sent{font-size:17px;font-weight:600;margin-bottom:14px;min-height:1.6em}',
    '.bia-tower-tiles{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}',
    '@media(min-width:560px){.bia-tower-tiles{grid-template-columns:repeat(4,1fr)}}',
    '.bia-tower-finish{background:var(--paper);border:3px solid var(--ink);border-radius:10px;',
    'box-shadow:4px 4px 0 var(--ink);padding:26px 34px;text-align:center;max-width:360px;width:92%}',
    '.bia-tower-rank{font-family:var(--font-disp);font-weight:700;font-size:64px;line-height:1}',
    '.bia-tower-ranklbl{font-size:16px;font-weight:700;margin:6px 0 12px;color:#5c574d}',
    '.bia-tower-stats{font-size:15px;font-weight:600;margin:4px 0}',
    '.bia-tower-btn{font-family:var(--font-disp);font-weight:600;font-size:17px;padding:11px 30px;',
    'background:var(--accent);color:#fff;border:3px solid var(--ink);border-radius:6px;box-shadow:4px 4px 0 var(--ink);',
    'cursor:pointer;margin-top:14px}',
    '.bia-tower-btn:active{transform:translate(3px,3px);box-shadow:none}',
    '.bia-tower-quit{position:absolute;top:12px;right:14px;font-family:var(--font-disp);font-size:14px;',
    'font-weight:600;background:rgba(0,0,0,.4);color:#fff;border:2px solid #000;border-radius:6px;',
    'padding:5px 12px;cursor:pointer}'
  ].join('');

  function inject() {
    if (document.getElementById('bia-tower-css')) return;
    var st = document.createElement('style');
    st.id = 'bia-tower-css';
    st.textContent = TOWER_CSS;
    document.head.appendChild(st);
  }

  var TYPE_NAMES = { grammar: '语法', vocab: '词汇', spelling: '拼写', cloze: '完形' };
  var TYPE_COLORS = { grammar: '#3E9B4F', vocab: '#7B5CC6', spelling: '#D64545', cloze: '#E8871E' };

  function TowerUI(container, opts) {
    inject();
    this.state = opts.saveState;
    this.container = container;
    var allQ = GB.questions.QUESTIONS.concat(GB.customQuestions || []);
    // Boss 塔 12 题（拼写改造成选择题模式：听/看中文选英文拼写）
    var spellingAsChoice = allQ.filter(function (q) { return q.type === 'spelling'; }).map(function (q) {
      var sc = scrambleWordOptions(q.word);
      return {
        id: q.id, type: 'spelling', zone: q.zone, prompt: '哪个拼写是对的？',
        options: sc.options, answer: sc.answer, explain: q.word + ' = ' + q.meaning
      };
    });
    var pool = allQ.filter(function (q) { return ['grammar', 'vocab', 'cloze'].indexOf(q.type) !== -1; })
      .concat(spellingAsChoice);
    var questions = GB.tower.buildQuiz(12, this.state.srs, this.state.stats, pool);
    var self = this;

    var el = document.createElement('div');
    el.className = 'bia-tower';
    container.appendChild(el);
    this.el = el;

    var run = new GB.tower.TowerRun({
      questions: questions,
      secondsPerQ: 12,
      onEvent: function (ev) { self.onEvent(ev); }
    });
    this.run = run;
    this._raf = null;
    this._closed = false;
    // 测试/调试钩子（e2e 用）
    if (root.GB) { root.GB._activeTower = this; }

    el.innerHTML =
      '<button class="bia-tower-quit">✕ 放弃</button>' +
      '<div class="bia-tower-head"><div class="bia-tower-title">🗼 词兽之塔 · 全力闯关！</div>' +
      '<div class="bia-tower-count" id="bia-tcount"></div></div>' +
      '<div class="bia-timerbar"><i id="bia-timer"></i></div>' +
      '<div class="bia-tower-q" id="bia-tq"></div>';

    el.querySelector('.bia-tower-quit').onclick = function () { self.finish('quit'); };

    this.renderQ();
    GB.app && GB.app.pauseWorld();

    // 计时循环
    var last = performance.now();
    function loop(t) {
      if (self._closed) return;
      var dt = t - last;
      last = t;
      var left = run.tick(dt);
      self.renderTimer(left, run.total * 12 * 1000);
      self._raf = requestAnimationFrame(loop);
    }
    this._raf = requestAnimationFrame(loop);
  }

  function scrambleWordOptions(word) {
    // 生成 4 个拼写选项：1 对 + 3 个变形（交换/缺字母）；返回 {options, answer}
    var opts = [word];
    var letters = word.split('');
    if (letters.length > 3) {
      var swapped = letters.slice();
      var tmp = swapped[1]; swapped[1] = swapped[2]; swapped[2] = tmp;
      opts.push(swapped.join(''));
      opts.push(word.slice(0, Math.max(3, word.length - 1))); // 缺尾字母
      opts.push(word.split('').reverse().join(''));           // 反转
    } else {
      opts.push(word + 'e', word + 's', word.toUpperCase());
    }
    // 去重 + 补齐
    opts = opts.filter(function (o, i) { return opts.indexOf(o) === i; });
    while (opts.length < 4) opts.push('x' + opts.length + word.slice(0, 2));
    // 打乱并跟踪正确项位置
    var correct = opts[0];
    for (var i = opts.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = opts[i]; opts[i] = opts[j]; opts[j] = t;
    }
    return { options: opts, answer: opts.indexOf(correct) };
  }

  TowerUI.prototype.renderQ = function () {
    var q = this.run.current();
    this.currentQ = q; // 测试钩子
    var qEl = this.el.querySelector('#bia-tq');
    var cEl = this.el.querySelector('#bia-tcount');
    if (cEl) cEl.textContent = (this.run.idx + 1) + ' / ' + this.run.total;
    if (!q) return;
    var tiles = q.options.map(function (o, i) {
      return '<div class="bia-tile" data-idx="' + i + '">' + o + '</div>';
    }).join('');
    qEl.innerHTML =
      '<span class="bia-tower-type" style="background:' + TYPE_COLORS[q.type] + '">' +
      (TYPE_NAMES[q.type] || q.type) + '</span>' +
      '<div class="bia-tower-sent">' + esc(q.prompt || '（补全句子）') + '</div>' +
      '<div class="bia-tower-tiles">' + tiles + '</div>';
    var self = this;
    qEl.querySelectorAll('.bia-tile').forEach(function (t) {
      t.onclick = function () {
        if (t.classList.contains('ok') || t.classList.contains('bad')) return;
        var ok = self.run.answer(+t.dataset.idx);
        // 学习引擎：每答一题落 SRS
        GB.save.recordAnswer(self.state, q.id, q.type, ok, Date.now());
        GB.save.save(self.state);
        if (ok) { t.classList.add('ok'); if (GB.sfx) GB.sfx.SFX.correct(); }
        else {
          t.classList.add('bad');
          if (GB.sfx) GB.sfx.SFX.wrong();
          var correctTile = qEl.querySelectorAll('.bia-tile')[q.answer];
          if (correctTile) correctTile.classList.add('ok');
        }
        setTimeout(function () { if (!self._closed) self.renderQ(); }, ok ? 350 : 900);
      };
    });
  };

  TowerUI.prototype.renderTimer = function (left, totalMs) {
    var bar = this.el.querySelector('#bia-timer');
    if (!bar) return;
    var pct = Math.max(0, Math.min(100, left / totalMs * 100));
    bar.style.width = pct + '%';
    bar.classList.toggle('urgent', pct < 25);
  };

  TowerUI.prototype.onEvent = function (ev) {
    if (ev.type === 'finish') this.finish(ev.result, ev);
  };

  TowerUI.prototype.finish = function (result, ev) {
    if (this._closed) return;
    this._closed = true;
    if (this._raf) cancelAnimationFrame(this._raf);
    var run = this.run;
    var self = this;
    // 清空题目区，显示战绩
    var g = GB.tower.grade(run.correct, run.total);
    var reward = 0;
    if (result === 'cleared') {
      reward = 15 + run.correct * 2;
      this.state.coins += reward;
      this.state.stars += 3;
      GB.save.addXp(this.state, 30 + run.correct * 4);
    } else if (result === 'timeout') {
      reward = Math.floor(run.correct * 1.5);
      this.state.coins += reward;
      GB.save.addXp(this.state, run.correct * 4);
    }
    GB.save.save(this.state);
    if (GB.achievements) GB.achievements.check(this.state, this.container);

    this.el.innerHTML =
      '<div class="bia-tower-finish">' +
      '<div class="bia-tower-rank" style="color:' + g.color + '">' + (result === 'cleared' ? g.rank : '⏱') + '</div>' +
      '<div class="bia-tower-ranklbl">' + (result === 'cleared' ? g.label : '时间到！下次更快一点') + '</div>' +
      '<div class="bia-tower-stats">答对 ' + run.correct + ' / ' + run.total + ' 题</div>' +
      '<div class="bia-tower-stats">🪙 +' + reward + ' · ' + (result === 'cleared' ? '⭐ +3 · ' : '') + '✨ +' + (result === 'cleared' ? 30 + run.correct * 4 : run.correct * 4) + '</div>' +
      '<button class="bia-tower-btn">回到小岛</button></div>';
    this.el.querySelector('.bia-tower-btn').onclick = function () {
      self.close();
    };
    if (result === 'cleared' && GB.sfx) GB.sfx.SFX.win();
  };

  TowerUI.prototype.close = function () {
    if (this.el && this.el.parentNode) this.el.parentNode.removeChild(this.el);
    this._closed = true;
    if (this._raf) cancelAnimationFrame(this._raf);
    if (root.GB && root.GB._activeTower === this) root.GB._activeTower = null;
    GB.app && GB.app.resumeWorld();
    if (GB.app && GB.app.hud) GB.app.hud.update();
  };

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  GB.towerui = { TowerUI: TowerUI, scrambleWordOptions: scrambleWordOptions };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
