/* 方块岛大冒险 · 存档与进度（纯逻辑，localStorage 由调用方注入以便测试）
 * 心永不归零：血尽只是逃走，无死亡惩罚。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  var KEY = 'bia-save-v1';
  var SAVE_VERSION = 1;

  function defaults(now) {
    return {
      version: SAVE_VERSION,
      createdAt: now,
      coins: 30,
      xp: 0,
      level: 1,
      hearts: 5, maxHearts: 10,
      stars: 0,
      wins: 0,
      stats: {},            // type -> {right, wrong}
      srs: {},              // qid -> srs entry
      customWords: [],      // 家长注入
      walls: {},            // passageId -> [blank numbers done]
      built: [],            // 自由建造的方块 [{x,y,z,c}]
      buildCh: {},          // 建造挑战完成情况
      tutorial: { npc: false, coins: 0, chests: 0, unlocked: false, unlockedAt: 0, picked: {}, openedChests: {} }, // 新手引导
      story: { introSeen: false, lore: {} }, // 故事：开场是否看过 + 各区域故事是否已展示
      village: { smithy: true, library: false, post: false, ship: false },
      settings: { sound: true, tts: true, restReminder: true },
      lastSeen: now
    };
  }

  function storage() {
    try { return root.localStorage; } catch (e) { return null; }
  }

  function load(now) {
    var store = storage();
    if (store) {
      try {
        var raw = store.getItem(KEY);
        if (raw) {
          var s = JSON.parse(raw);
          if (s && s.version === SAVE_VERSION) {
            // 兜底字段合并（防旧档缺 key；settings 深合并）
            var base = defaults(now);
            Object.keys(base).forEach(function (k) {
              if (s[k] === undefined) s[k] = base[k];
              else if (k === 'settings' && typeof s[k] === 'object' && typeof base[k] === 'object') {
                Object.keys(base.settings).forEach(function (sk) {
                  if (s.settings[sk] === undefined) s.settings[sk] = base.settings[sk];
                });
              }
            });
            return s;
          }
        }
      } catch (e) { /* 损坏档：重开 */ }
    }
    return defaults(now);
  }

  function save(state) {
    var store = storage();
    if (!store) return false;
    try {
      state.lastSeen = Date.now(); // 家长后台"总游玩"要用
      store.setItem(KEY, JSON.stringify(state));
      return true;
    }
    catch (e) { return false; } // 隐私模式/空间满
  }

  function wipe() {
    var store = storage();
    if (store) { try { store.removeItem(KEY); } catch (e) {} }
  }

  function levelFromXp(xp) {
    return Math.floor(xp / 100) + 1;
  }
  function xpIntoLevel(xp) { return xp % 100; }
  function xpForNext(xp) { return 100 - xpIntoLevel(xp); }

  function addXp(state, amount) {
    state.xp += amount;
    var lv = levelFromXp(state.xp);
    var leveled = false;
    if (lv > state.level) { state.level = lv; leveled = true; }
    return leveled;
  }

  function statRecord(state, type, correct) {
    if (!state.stats[type]) state.stats[type] = { right: 0, wrong: 0 };
    state.stats[type][correct ? 'right' : 'wrong']++;
  }

  function changeHearts(state, delta) {
    state.hearts = Math.max(0, Math.min(state.maxHearts, state.hearts + delta));
    return state.hearts;
  }

  function recordAnswer(state, qid, type, correct, now) {
    statRecord(state, type, correct);
    GB.srs.record(state.srs, qid, correct, now);
  }

  function masteredList(state) {
    // 掌握 = 答对过且 box >= 2
    var n = 0;
    Object.keys(state.srs).forEach(function (qid) {
      var e = state.srs[qid];
      if (e.right > 0 && e.box >= 2) n++;
    });
    return n;
  }

  GB.save = {
    KEY: KEY, SAVE_VERSION: SAVE_VERSION,
    defaults: defaults, load: load, save: save, wipe: wipe,
    levelFromXp: levelFromXp, xpIntoLevel: xpIntoLevel, xpForNext: xpForNext, addXp: addXp,
    statRecord: statRecord, changeHearts: changeHearts, recordAnswer: recordAnswer, masteredList: masteredList
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
