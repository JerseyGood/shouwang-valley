/* 方块岛大冒险 · 8-bit 像素音效（WebAudio 合成，零音频文件）
 * 儿童友好：音量克制；iOS 需要用户手势后才能 AudioContext resume。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  var ctx = null;
  var enabled = true;
  var unlocked = false;

  function ensureCtx() {
    if (ctx) return ctx;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { ctx = null; return null; }
    return ctx;
  }

  /* iOS/移动端：在第一次用户手势里解锁（headless/无音频服务时静默降级） */
  function unlock() {
    try {
      var c = ensureCtx();
      if (!c) return;
      if (c.state === 'suspended') c.resume();
      unlocked = true;
    } catch (e) { /* 音频服务不可用：静默降级为无音效 */ }
  }

  /* 单音：方波/三角波 + 音量包络 */
  function tone(freq, dur, opts) {
    if (!enabled) return false;
    var c = ensureCtx();
    if (!c || c.state !== 'running') return false;
    opts = opts || {};
    try {
      var t = c.currentTime;
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = opts.type || 'square';
      osc.frequency.setValueAtTime(freq, t);
      if (opts.slide) osc.frequency.linearRampToValueAtTime(opts.slide, t + dur);
      var vol = (opts.vol || 0.12);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
      return true;
    } catch (e) { return false; }
  }

  var SFX = {
    /* 答对：上行两连音（喜悦） */
    correct: function () {
      tone(523, 0.09, { type: 'square', vol: 0.10 });
      setTimeout(function () { tone(784, 0.12, { type: 'square', vol: 0.10 }); }, 90);
    },
    /* 答错：下行短音（不刺耳） */
    wrong: function () {
      tone(196, 0.16, { type: 'triangle', vol: 0.10, slide: 130 });
    },
    /* 胜利：小号角琶音 */
    win: function () {
      var notes = [523, 659, 784, 1047];
      notes.forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.14, { type: 'square', vol: 0.11 }); }, i * 110);
      });
    },
    /* 爆炸（引信烧尽）：低频噪声感 */
    explode: function () {
      tone(90, 0.25, { type: 'sawtooth', vol: 0.14, slide: 40 });
    },
    /* 选中/点击：短促嘀 */
    click: function () {
      tone(880, 0.05, { type: 'square', vol: 0.07 });
    },
    /* 拼对字母：轻快跳音 */
    spell: function () {
      tone(660, 0.07, { type: 'square', vol: 0.09 });
    },
    /* 升级：快速上行 */
    levelup: function () {
      var notes = [392, 523, 659, 784, 1047, 1319];
      notes.forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.1, { type: 'square', vol: 0.10 }); }, i * 70);
      });
    },
    /* 砖块落位 */
    brick: function () {
      tone(330, 0.08, { type: 'triangle', vol: 0.12, slide: 240 });
    },
    /* 金币叮（step: 连击音阶级数，五声音阶上行，形成旋律） */
    coin: function (step) {
      var PENTA = [0, 2, 4, 7, 9];
      var s = (step || 0) % 12;
      var octave = Math.floor((step || 0) / 12) % 2;
      var semis = PENTA[s % 5] + 12 * octave;
      var freq = 1046 * Math.pow(2, semis / 12);
      tone(freq, 0.07, { type: 'square', vol: 0.09 });
      setTimeout(function () { tone(freq * 1.5, 0.09, { type: 'square', vol: 0.07 }); }, 45);
    },
    /* 宝箱开 */
    chest: function () {
      var notes = [523, 659, 784, 1047];
      notes.forEach(function (f, i) { setTimeout(function () { tone(f, 0.1, { type: 'triangle', vol: 0.1 }); }, i * 80); });
    }
  };

  function setEnabled(v) { enabled = !!v; }
  function isEnabled() { return enabled; }
  function isUnlocked() { return unlocked; }

  GB.sfx = { tone: tone, unlock: unlock, setEnabled: setEnabled, isEnabled: isEnabled, isUnlocked: isUnlocked, SFX: SFX };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
