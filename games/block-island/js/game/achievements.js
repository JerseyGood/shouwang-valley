/* 方块岛大冒险 · 成就系统（第 3 轮新增）
 * 成就徽章弹出 + 存档记录。纯逻辑检查 + 轻量 DOM 弹出。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  /* 成就定义：条件以 state 为准 */
  var DEFS = [
    { id: 'first_blood', name: '🏆 首战告捷', desc: '打赢第一只词兽', test: function (s) { return s.wins >= 1; } },
    { id: 'wins_10', name: '⚔️ 词兽猎人', desc: '累计打赢 10 只词兽', test: function (s) { return s.wins >= 10; } },
    { id: 'mastered_10', name: '📚 单词收藏家', desc: '掌握 10 个单词（box≥2）', test: function (s) { return GB.save.masteredList(s) >= 10; } },
    { id: 'mastered_30', name: '💎 单词大师', desc: '掌握 30 个单词', test: function (s) { return GB.save.masteredList(s) >= 30; } },
    { id: 'stars_10', name: '⭐ 探索先锋', desc: '收集 10 颗星星', test: function (s) { return s.stars >= 10; } },
    { id: 'stars_35', name: '🏔 火山来客', desc: '收集 35 颗星星（火山解锁）', test: function (s) { return s.stars >= 35; } },
    { id: 'wall_one', name: '🧱 泥瓦匠', desc: '修好第一堵墙（12 块砖）', test: function (s) { return (s.walls.bridge || []).length >= 12 || (s.walls.letter || []).length >= 12; } },
    { id: 'library', name: '📖 图书馆落成', desc: '图书馆修复', test: function (s) { return !!GB.quests.buildingFromWalls(s.walls).library; } },
    { id: 'home_run', name: '⛵ 回家之路', desc: '大船修复，可以回家啦', test: function (s) { return !!GB.quests.buildingFromWalls(s.walls).ship; } },
    { id: 'level_5', name: '🎖 五级船长', desc: '达到 Lv.5', test: function (s) { return s.level >= 5; } }
  ];

  var CSS = [
    '.bia-achv{position:absolute;left:50%;top:16%;transform:translateX(-50%);z-index:95;',
    'background:var(--paper);border:3px solid var(--ink);border-radius:8px;box-shadow:4px 4px 0 var(--ink);',
    'padding:12px 22px;text-align:center;animation:achvIn .4s ease-out;pointer-events:none}',
    '@keyframes achvIn{from{opacity:0;transform:translateX(-50%) translateY(-20px) scale(.8)}',
    'to{opacity:1;transform:translateX(-50%) translateY(0) scale(1)}}',
    '.bia-achv .n{font-family:Fredoka,"PingFang SC",sans-serif;font-weight:700;font-size:18px;color:var(--ink)}',
    '.bia-achv .d{font-size:13px;color:#6b675e;font-weight:600;margin-top:2px}',
    '.bia-achv.out{transition:opacity .5s,transform .5s;opacity:0;transform:translateX(-50%) translateY(-12px)}'
  ].join('');

  function inject() {
    if (document.getElementById('bia-achv-css')) return;
    var st = document.createElement('style');
    st.id = 'bia-achv-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* 检查并弹出新成就（state.unlocked 为已解锁 id 数组） */
  function check(state, container) {
    if (!state.unlocked) state.unlocked = [];
    var newly = [];
    DEFS.forEach(function (d) {
      if (state.unlocked.indexOf(d.id) === -1) {
        var ok = false;
        try { ok = d.test(state); } catch (e) {}
        if (ok) { state.unlocked.push(d.id); newly.push(d); }
      }
    });
    if (newly.length) {
      GB.save.save(state);
      if (container && document) {
        inject();
        newly.forEach(function (d, i) { setTimeout(function () { pop(d, container); }, i * 900); });
      }
    }
    return newly;
  }

  function pop(d, container) {
    var el = document.createElement('div');
    el.className = 'bia-achv';
    el.innerHTML = '<div class="n">' + d.name + '</div><div class="d">' + d.desc + '</div>';
    container.appendChild(el);
    if (GB.sfx) GB.sfx.SFX.correct();
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { el.remove(); }, 550);
    }, 2600);
  }

  function list(state) {
    var unlocked = state.unlocked || [];
    return DEFS.map(function (d) {
      return { id: d.id, name: d.name, desc: d.desc, unlocked: unlocked.indexOf(d.id) !== -1 };
    });
  }

  GB.achievements = { DEFS: DEFS, check: check, list: list };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
