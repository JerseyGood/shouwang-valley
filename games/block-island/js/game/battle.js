/* 方块岛大冒险 · 战斗状态机（纯逻辑）
 * 引信倒计时 = 紧迫感；答错回血但不致死；答对造成伤害。
 * 事件通过 onEvent 回调上报，UI 层负责渲染。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  function Battle(opts) {
    this.question = opts.question;
    this.revenge = !!opts.revenge;          // 复仇词兽（加强）
    this.beastName = opts.beastName || 'Word Beast';
    this.level = opts.level || 1;
    this.maxHp = opts.hp || (this.revenge ? 4 : 3);
    this.hp = this.maxHp;
    // 引信时间：QA 反馈 13.8s 对 10 岁孩子太赶 → 基础放宽到 20s（复仇 16s），随等级递减
    this.fuseMax = this.revenge ? Math.max(9, 18 - this.level * 2) : Math.max(10, 22 - this.level * 2);
    this.fuse = this.fuseMax;
    this.combo = 0;
    this.state = 'asking';                  // asking | done
    this.result = null;                     // win | escape
    this.asked = 0;
    this.wrong = 0;
    this.spellProgress = [];                // 拼写模式：已点字母序列
    this.onEvent = opts.onEvent || function () {};
    this._lock = false;
  }

  Battle.prototype.isSpell = function () { return this.question.type === 'spelling'; };

  Battle.prototype.tick = function (dt) {
    if (this.state !== 'asking' || this.isSpell()) return; // 拼写模式无引信
    this.fuse -= dt;
    if (this.fuse <= 0) {
      this.fuse = this.fuseMax;
      this.hp = Math.min(this.maxHp, this.hp + 1); // 爆炸后怪物回 1 血
      this._emit({ type: 'explode' });
    }
  };

  Battle.prototype.answer = function (index) {
    if (this.state !== 'asking' || this._lock) return;
    if (this.isSpell()) return this.answerLetter(index);
    this.asked++;
    var correct = index === this.question.answer;
    if (correct) {
      this.combo++;
      this.hp--;
      if (this.hp <= 0) {
        this.state = 'done'; this.result = 'win';
        this._emit({ type: 'correct', index: index, final: true });
        this._emit({ type: 'win', combo: this.combo });
        return;
      }
      // 同一只怪连答多题：换下一题由 UI 层驱动（emit next）
      this._emit({ type: 'correct', index: index });
    } else {
      this.combo = 0;
      this.wrong++;
      this.fuse = this.fuseMax;
      this.hp = Math.min(this.maxHp, this.hp + 1);
      this._emit({ type: 'wrong', index: index, correctIndex: this.question.answer });
    }
  };

  /* 拼写模式：index 是字母下标（相对于乱序后的字母数组） */
  Battle.prototype.answerLetter = function (index) {
    var q = this.question;
    if (this.state !== 'asking') return;
    var letters = this._scrambled();        // [{ch, used}]
    var slot = this.spellProgress.length;
    if (slot >= q.word.length) return;
    if (letters[index] && letters[index].used) return;
    if (q.word[slot] === letters[index].ch) {
      letters[index].used = true;
      this.spellProgress.push(letters[index].ch);
      this._emit({ type: 'spellOk', index: index, slot: slot });
      if (this.spellProgress.length === q.word.length) {
        this.combo++;
        this.hp = 0;
        this.state = 'done'; this.result = 'win';
        this._emit({ type: 'win', combo: this.combo, spelled: q.word });
      }
    } else {
      this.combo = 0;
      this.wrong++;
      this._emit({ type: 'spellWrong', index: index, slot: slot, expectedCh: q.word[slot] });
    }
  };

  /* 乱序字母（懒生成，战斗实例内固定） */
  Battle.prototype._scrambled = function () {
    if (!this._letters) {
      var word = this.question.word;
      var arr = word.split('');
      // 至少打乱一次
      for (var tries = 0; tries < 20; tries++) {
        arr.sort(function () { return Math.random() - 0.5; });
        if (arr.join('') !== word || word.length < 2) break;
      }
      this._letters = arr.map(function (ch) { return { ch: ch, used: false }; });
    }
    return this._letters;
  };

  Battle.prototype.escaped = function () { // 玩家逃跑（血尽/主动）
    if (this.state === 'done') return;
    this.state = 'done'; this.result = 'escape';
    this._emit({ type: 'escape' });
  };

  Battle.prototype._emit = function (ev) {
    var self = this;
    this._lock = true;
    try { this.onEvent(ev, self); } finally { this._lock = false; }
  };

  GB.Battle = Battle;
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
