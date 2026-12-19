/* 方块岛大冒险 · 家长后台（探险日志）
 * 题型正确率 / 复仇词兽时刻表 / 自定义词表注入 / 游玩时长
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  var PARENT_CSS = [
    '.bia-parent{position:fixed;inset:0;background:#F4EFE4;z-index:200;overflow:auto;padding:18px;',
    'font-family:"PingFang SC","Microsoft YaHei",sans-serif;color:#2C2C2C}',
    '.bia-p-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px}',
    '.bia-p-title{font-family:Fredoka,sans-serif;font-weight:700;font-size:22px}',
    '.bia-p-close{font-family:Fredoka,sans-serif;font-weight:600;font-size:15px;padding:7px 16px;',
    'background:#FAF7F0;color:#2C2C2C;border:3px solid #2C2C2C;border-radius:6px;box-shadow:4px 4px 0 #2C2C2C;cursor:pointer}',
    '.bia-p-close:active{transform:translate(3px,3px);box-shadow:none}',
    '.bia-p-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;max-width:960px;margin:0 auto}',
    '.bia-p-card{background:#FAF7F0;border:3px solid #2C2C2C;border-radius:6px;box-shadow:4px 4px 0 #2C2C2C;padding:16px}',
    '.bia-p-card h3{font-family:Fredoka,sans-serif;font-size:16px;margin:0 0 10px}',
    '.bia-p-stat{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}',
    '.bia-p-num{background:#FAF7F0;border:3px solid #2C2C2C;border-radius:6px;box-shadow:3px 3px 0 #2C2C2C;padding:10px 14px}',
    '.bia-p-num .n{font-family:Fredoka,sans-serif;font-weight:700;font-size:24px;font-variant-numeric:tabular-nums}',
    '.bia-p-num .l{font-size:12.5px;font-weight:600;color:#6b675e}',
    '.bia-skrow{display:grid;grid-template-columns:72px 1fr 44px;align-items:center;gap:10px;margin:8px 0;font-size:13px;font-weight:600}',
    '.bia-skbar{height:14px;border:3px solid #2C2C2C;border-radius:4px;background:#fff;overflow:hidden}',
    '.bia-skbar i{display:block;height:100%}',
    '.bia-pct{text-align:right;font-family:Fredoka,sans-serif;font-variant-numeric:tabular-nums}',
    '.bia-rvrow{display:flex;align-items:center;gap:10px;margin:9px 0;font-size:14px}',
    '.bia-rvrow .w{font-family:Fredoka,sans-serif;font-weight:700;font-size:16px}',
    '.bia-rvrow .when{margin-left:auto;font-size:12.5px;color:#6b675e;font-weight:600}',
    '.bia-words-input{width:100%;border:3px solid #2C2C2C;border-radius:6px;padding:9px 12px;font-size:14px;',
    'font-family:inherit;background:#fff;box-sizing:border-box;resize:vertical;min-height:110px}',
    '.bia-p-btn{font-family:Fredoka,sans-serif;font-weight:600;font-size:15px;padding:9px 22px;background:#3E9B4F;',
    'color:#fff;border:3px solid #2C2C2C;border-radius:6px;box-shadow:4px 4px 0 #2C2C2C;cursor:pointer;margin-top:10px}',
    '.bia-p-btn:active{transform:translate(3px,3px);box-shadow:none;background:#2E7D3A}',
    '.bia-p-btn.warn{background:#E8871E}',
    '.bia-p-note{font-size:12.5px;color:#8a857a;margin-top:8px;line-height:1.5}',
    '.bia-empty{font-size:13.5px;color:#8a857a;padding:8px 0}',
    '.bia-tip{background:#FFF9E9;border:2px dashed #C9A227;border-radius:6px;padding:10px 12px;font-size:13px;margin-top:10px}'
  ].join('');

  function inject() {
    if (document.getElementById('bia-parent-css')) return;
    var st = document.createElement('style');
    st.id = 'bia-parent-css';
    st.textContent = PARENT_CSS;
    document.head.appendChild(st);
  }

  var TYPE_NAMES = { grammar: '语法', vocab: '词汇', cloze: '完形', reading: '阅读', spelling: '拼写', listening: '听力', science: '科学' };
  var TYPE_COLORS = { grammar: '#3E9B4F', vocab: '#7B5CC6', cloze: '#E8871E', reading: '#3F8CC9', spelling: '#D64545', listening: '#46B5A5', science: '#B0468C' };

  function openParentPanel() {
    inject();
    var state = GB.save.load(Date.now());
    var el = document.createElement('div');
    el.className = 'bia-parent';

    /* 统计卡 */
    var played = state.lastSeen - state.createdAt;
    var playedStr = played > 0 ? fmtDur(played) : '刚创建';
    var mastered = GB.save.masteredList(state);
    var totalQ = GB.questions.QUESTIONS.length + (GB.customQuestions || []).length;
    var revs = GB.srs.revengeList(state.srs, Date.now());

    /* 题型正确率 */
    var skillRows = Object.keys(TYPE_NAMES).map(function (t) {
      var s = state.stats[t] || { right: 0, wrong: 0 };
      var total = s.right + s.wrong;
      var pct = total ? Math.round(s.right / total * 100) : 0;
      return '<div class="bia-skrow"><span style="color:' + TYPE_COLORS[t] + '">' + TYPE_NAMES[t] + '</span>' +
        '<div class="bia-skbar"><i style="width:' + pct + '%;background:' + TYPE_COLORS[t] + '"></i></div>' +
        '<span class="bia-pct">' + (total ? pct + '%' : '—') + '</span></div>';
    }).join('');

    /* 复仇词兽时刻表 */
    var DAY = GB.srs.DAY;
    var rvRows = revs.slice(0, 8).map(function (r) {
      var q = GB.questions.byId(r.qid) || (GB.customQuestions || []).find(function (x) { return x.id === r.qid; });
      var days = Math.max(0, Math.ceil(r.due ? (r.due - Date.now()) / DAY : 0));
      var when = days === 0 ? '已到期！' : days + ' 天后';
      var word = q ? (q.prompt || q.word || q.id) : r.qid;
      return '<div class="bia-rvrow"><span class="w">' + esc(String(word)) + '</span>' +
        '<span style="background:#D64545;color:#fff;border:2px solid #2C2C2C;border-radius:4px;padding:1px 8px;font-size:12px;font-weight:700">Lv.' + (r.box + 1) + '</span>' +
        '<span class="when">' + when + '</span></div>';
    }).join('') || '<div class="bia-empty">暂无复仇词兽——错过的词会 1/3/7/14 天后回来复仇哦</div>';

    /* 自定义词表 */
    var wordsStr = (state.customWords || []).map(function (w) { return w.word + ' = ' + w.meaning; }).join('\n');

    /* 成就徽章 */
    var achvList = (GB.achievements ? GB.achievements.list(state) : []);
    var achvUnlocked = achvList.filter(function (a) { return a.unlocked; }).length;
    var achvHtml = achvList.map(function (a) {
      return '<div class="bia-rvrow" style="' + (a.unlocked ? '' : 'opacity:.45') + '">' +
        '<span class="w" style="font-size:14px">' + a.name + '</span>' +
        '<span style="font-size:12.5px;color:#6b675e">' + a.desc + '</span>' +
        (a.unlocked ? '<span style="margin-left:auto;color:#3E9B4F;font-weight:700">✓</span>' : '<span class="when">未解锁</span>') +
        '</div>';
    }).join('') || '<div class="bia-empty">继续冒险解锁徽章</div>';

    el.innerHTML =
      '<div class="bia-p-grid" style="max-width:none;padding:0 4px">' +
      '<div class="bia-p-head" style="width:100%">' +
      '<div class="bia-p-title">🧭 船长日志 · Captain\'s Log</div>' +
      '<div style="display:flex;gap:10px"><button class="bia-p-close" id="bia-p-close">✕ 关闭</button>' +
      '<button class="bia-p-close" id="bia-p-wipe" style="background:#FBE3E3">🗑 重置存档</button></div></div>' +

      '<div class="bia-p-stat" style="width:100%">' +
      '<div class="bia-p-num"><div class="n">' + esc(playedStr) + '</div><div class="l">总游玩（自创建）</div></div>' +
      '<div class="bia-p-num"><div class="n" style="color:#3E9B4F">' + mastered + '</div><div class="l">已掌握单词（box≥2）</div></div>' +
      '<div class="bia-p-num"><div class="n" style="color:#D64545">' + revs.length + '</div><div class="l">复仇词兽待战</div></div></div>' +

      '<div class="bia-p-card"><h3>📊 题型正确率</h3>' + skillRows +
      '<div class="bia-tip">正确率最低的题型会以更高的频率出现在对应区域（自适应出题）。<br>战斗数 ' + state.wins + ' · 金币 ' + state.coins + ' · ⭐ ' + state.stars + ' · Lv.' + state.level + '</div></div>' +

      '<div class="bia-p-card"><h3>🔥 复仇词兽时刻表（SRS）</h3>' + rvRows +
      '<div class="bia-tip">复仇词兽 = 之前答错的词。打败它（连续答对）才会进入下一个记忆周期：1 → 3 → 7 → 14 天。</div></div>' +

      '<div class="bia-p-card"><h3>🏅 成就徽章</h3>' + achvHtml + '</div>' +

      '<div class="bia-p-card"><h3>💾 存档迁移（换设备用）</h3>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
      '<button class="bia-p-btn" id="bia-save-export" style="background:#3E9B4F">⬇️ 导出存档</button>' +
      '<button class="bia-p-btn" id="bia-save-import" style="background:#E8871E">⬆️ 导入存档</button></div>' +
      '<textarea class="bia-words-input" id="bia-save-box" placeholder="导出后这里会出现存档代码，复制发给另一台设备；新设备粘贴代码后点「导入存档」" style="margin-top:10px;min-height:90px"></textarea>' +
      '<div class="bia-p-note">存档只存本机（浏览器 localStorage）。换电脑/iPad 时用「导出→微信发给自己→在新设备导入」即可续玩，进度不丢。</div></div>' +

      '<div class="bia-p-card"><h3>📖 故事与新手引导</h3>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
      '<button class="bia-p-btn" id="bia-replay-story" style="background:#7B5CC6">🎬 重看开场故事</button>' +
      '<button class="bia-p-btn" id="bia-reset-tutorial" style="background:#E8871E">🧭 重玩新手引导</button></div>' +
      '<div class="bia-p-note">重看故事会从头播放三幕（可跳过）；重玩新手引导会把金币/宝箱/长者任务重置为未完成（金币和进度不清）。</div></div>' +

      '<div class="bia-p-card"><h3>⚙️ 设置</h3>' +
      '<div class="bia-rvrow"><span class="w" style="font-size:14px">⏰ 25 分钟休息提醒</span>' +
      '<button class="bia-p-btn" id="bia-rest-toggle" style="margin:0 0 0 auto;font-size:13px;padding:6px 14px;' + (state.settings.restReminder === false ? 'background:#8a857a">已关闭' : 'background:#3E9B4F">已开启') + '</button></div>' +
      '<div class="bia-p-note">按 DESIGN.md 对齐 9-10 岁注意力周期。关闭后不再弹休息卡。</div></div>' +

      '<div class="bia-p-card"><h3>✍️ 自定义词表注入</h3>' +
      '<textarea class="bia-words-input" id="bia-words" placeholder="每行一个：单词 = 中文&#10;例如：&#10;elephant = 大象&#10;rescue = 营救&#10;（最多 50 词，注入后变成雪山区的同义词僵尸战）">' + esc(wordsStr) + '</textarea>' +
      '<button class="bia-p-btn" id="bia-words-save">💾 保存词表</button>' +
      '<div class="bia-p-note">保存后词表会在下次进入雪山区域时生效；也可以在游戏中通过地图重进区域刷新。词表只存本机。</div></div>' +
      '</div>';

    document.body.appendChild(el);

    el.querySelector('#bia-p-close').onclick = function () { el.remove(); };
    var restBtn = el.querySelector('#bia-rest-toggle');
    if (restBtn) restBtn.onclick = function () {
      state.settings.restReminder = state.settings.restReminder === false ? true : false;
      GB.save.save(state);
      var on = state.settings.restReminder !== false;
      restBtn.textContent = on ? '已开启' : '已关闭';
      restBtn.style.background = on ? '#3E9B4F' : '#8a857a';
    };
    /* 存档导出/导入（跨设备迁移） */
    el.querySelector('#bia-save-export').onclick = function () {
      var box = el.querySelector('#bia-save-box');
      try {
        var raw = localStorage.getItem('bia-save-v1') || '';
        if (!raw) { box.value = '（还没有存档）'; return; }
        var code = btoa(unescape(encodeURIComponent(raw)));
        box.value = 'BIA1:' + code;
        box.select();
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(box.value).catch(function () {});
        box.focus();
        alert('存档代码已生成（并尝试复制）。发到另一台设备后，粘贴并点「导入存档」。');
      } catch (e) { alert('导出失败: ' + e.message); }
    };
    el.querySelector('#bia-save-import').onclick = function () {
      var box = el.querySelector('#bia-save-box');
      var code = (box.value || '').trim();
      if (code.indexOf('BIA1:') === 0) code = code.slice(5);
      if (!code) { alert('请先粘贴存档代码'); return; }
      try {
        var json = decodeURIComponent(escape(atob(code)));
        var obj = JSON.parse(json);
        if (!obj || typeof obj !== 'object' || !('coins' in obj)) throw new Error('不是有效的存档');
        if (!confirm('导入会覆盖本机当前进度，确定？')) return;
        localStorage.setItem('bia-save-v1', JSON.stringify(obj));
        alert('导入成功！点击确定重新加载。');
        location.reload();
      } catch (e) { alert('导入失败：存档代码无效（' + e.message + '）'); }
    };

    el.querySelector('#bia-replay-story').onclick = function () {
      el.remove();
      if (GB.app && GB.story) {
        GB.story.ensure(GB.app.state).introSeen = false;
        GB.save.save(GB.app.state);
        GB.story.playIntro(GB.app);
      }
    };
    el.querySelector('#bia-reset-tutorial').onclick = function () {
      var s = GB.app ? GB.app.state : GB.save.load(Date.now());
      s.tutorial = { npc: false, coins: 0, chests: 0, unlocked: false, unlockedAt: 0, picked: {}, openedChests: {} };
      GB.save.save(s);
      el.remove();
      alert('新手引导已重置，刷新页面后重新开始（金币和进度保留）。');
    };

    el.querySelector('#bia-p-wipe').onclick = function () {
      if (confirm('确定重置存档？金币、星星、修墙进度和 SRS 记录都会清零。')) {
        GB.save.wipe();
        el.remove();
        location.reload();
      }
    };
    el.querySelector('#bia-words-save').onclick = function () {
      var raw = el.querySelector('#bia-words').value;
      var words = [];
      raw.split(/\n+/).forEach(function (line) {
        var m = line.match(/^\s*([a-zA-Z-]+)\s*=\s*(.+?)\s*$/);
        if (m && words.length < 50) words.push({ word: m[1].toLowerCase(), meaning: m[2] });
      });
      state.customWords = words;
      GB.save.save(state);
      GB.customQuestions = GB.questions.makeCustomQuestions(words);
      var btn = el.querySelector('#bia-words-save');
      btn.textContent = '✅ 已保存 ' + words.length + ' 个词';
      setTimeout(function () { btn.textContent = '💾 保存词表'; }, 2000);
      if (GB.app) GB.app.refreshCustom();
    };
  }

  function fmtDur(ms) {
    var min = Math.floor(ms / 60000);
    if (min < 60) return min + ' 分钟';
    return Math.floor(min / 60) + 'h ' + (min % 60) + 'm';
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  GB.parent = { openParentPanel: openParentPanel };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
