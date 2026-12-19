/* 村民语音任务（海滩区）：TTS 说英语指令，孩子按指令选/做。
 * PET 听力：听懂真实指令。纯逻辑 + UI。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  /* 任务：听指令 → 4 选 1 的"正确行为" */
  var MISSIONS = [
    { id: 'm-01', say: 'Please bring me three red apples.', prompt: '村民想要什么？', options: ['3 个红苹果', '3 个青苹果', '2 个红苹果', '一杯果汁'], answer: 0, explain: 'three red apples = 3 个红苹果' },
    { id: 'm-02', say: 'The shop opens at nine in the morning.', prompt: '商店几点开门？', options: ['9 点', '8 点', '19 点', '6 点'], answer: 0, explain: 'at nine in the morning = 早上 9 点' },
    { id: 'm-03', say: 'Take the second street on your left.', prompt: '该怎么走？', options: ['左边第二条街', '右边第二条街', '左边第一条街', '直走到底'], answer: 0, explain: 'second street on your left = 左边第二条街' },
    { id: 'm-04', say: 'I need a boat to cross the river.', prompt: '村民需要什么？', options: ['一条船', '一辆车', '一座桥', '一匹马'], answer: 0, explain: 'boat = 船' },
    { id: 'm-05', say: 'Could you close the door, please?', prompt: '村民请你做什么？', options: ['关门', '开门', '开窗', '搬椅子'], answer: 0, explain: 'close the door = 关门' },
    { id: 'm-06', say: 'The fishing boat returns at sunset.', prompt: '渔船什么时候回来？', options: ['日落时', '日出时', '中午', '午夜'], answer: 0, explain: 'sunset = 日落' },
    { id: 'm-07', say: 'Put the lantern near the door.', prompt: '灯笼放哪？', options: ['门旁边', '窗台上', '桌子上', '船里'], answer: 0, explain: 'near the door = 门旁边' },
    { id: 'm-08', say: 'We need more wood to build the wall.', prompt: '村民需要更多什么？', options: ['木头', '石头', '食物', '工具'], answer: 0, explain: 'wood = 木头' }
  ];

  var CSS = [
    '.bia-mission{position:absolute;left:3%;right:3%;bottom:4%;max-width:600px;margin:0 auto;',
    'background:var(--panel-dark);border:3px solid #000;border-radius:10px;padding:16px 18px;color:#fff;',
    'z-index:60;box-shadow:0 10px 40px rgba(0,0,0,.45);animation:panelIn .25s}',
    '.bia-mission-head{display:flex;align-items:center;gap:10px;margin-bottom:10px}',
    '.bia-mission-badge{font-family:var(--font-disp);font-weight:700;font-size:14px;color:#fff;',
    'background:var(--teal);border:2px solid #000;border-radius:4px;padding:2px 10px}',
    '.bia-mission-say{font-family:var(--font-disp);font-weight:600;font-size:16px;color:#7be0d4;cursor:pointer}',
    '.bia-mission-replay{font-size:12.5px;color:#aaa;margin-top:4px}',
    '.bia-mission-replay button{background:none;border:none;color:#F5C542;cursor:pointer;font-size:12.5px;text-decoration:underline}'
  ].join('');

  function inject() {
    if (document.getElementById('bia-mission-css')) return;
    var st = document.createElement('style');
    st.id = 'bia-mission-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function MissionUI(container, opts) {
    inject();
    this.state = opts.saveState;
    this.onComplete = opts.onComplete || function () {};
    // 顺序选项打乱（answer 重排）
    var m = MISSIONS[Math.floor(Math.random() * MISSIONS.length)];
    var opts2 = m.options.slice();
    var correct = opts2[0];
    for (var i = opts2.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = opts2[i]; opts2[i] = opts2[j]; opts2[j] = t;
    }
    this.mission = {
      id: m.id, say: m.say, prompt: m.prompt, explain: m.explain,
      options: opts2, answer: opts2.indexOf(correct)
    };

    var el = document.createElement('div');
    el.className = 'bia-mission';
    var self = this;
    el.innerHTML =
      '<div class="bia-mission-head"><span class="bia-mission-badge">🗣 村民求助</span></div>' +
      '<div class="bia-mission-say" id="bia-msay">🔊 ' + esc(this.mission.say) + '</div>' +
      '<div class="bia-mission-replay"><button id="bia-mreplay">🔊 再听一次</button></div>' +
      '<div class="bia-tiles" style="margin-top:10px">' +
      this.mission.options.map(function (o, i) {
        return '<div class="bia-tile" data-idx="' + i + '">' + esc(o) + '</div>';
      }).join('') + '</div>';
    container.appendChild(el);
    this.el = el;

    el.querySelector('.bia-mission-say').onclick = function () { if (GB.tts) GB.tts.say(self.mission.say, 0.8); };
    el.querySelector('#bia-mreplay').onclick = function () { if (GB.tts) GB.tts.say(self.mission.say, 0.8); };
    if (GB.tts) GB.tts.say(this.mission.say, 0.8);

    el.querySelectorAll('.bia-tile').forEach(function (t) {
      t.onclick = function () {
        if (t.classList.contains('ok') || t.classList.contains('bad')) return;
        var idx = +t.dataset.idx;
        var ok = idx === self.mission.answer;
        GB.save.recordAnswer(self.state, self.mission.id, 'listening', ok, Date.now());
        GB.save.save(self.state);
        if (ok) {
          t.classList.add('ok');
          if (GB.sfx) GB.sfx.SFX.correct();
          self.state.coins += 5;
          GB.save.save(self.state);
          setTimeout(function () { self.close(); self.onComplete(true); }, 700);
        } else {
          t.classList.add('bad');
          if (GB.sfx) GB.sfx.SFX.wrong();
          var correctTile = el.querySelectorAll('.bia-tile')[self.mission.answer];
          if (correctTile) correctTile.classList.add('ok');
          // 展示原句与解释，帮孩子听懂
          el.querySelector('.bia-mission-replay').innerHTML =
            '💡 ' + esc(self.mission.say) + '<br>✔ ' + esc(self.mission.explain);
          setTimeout(function () { if (!t.parentNode) return; t.classList.remove('bad'); }, 600);
        }
      };
    });
  }

  MissionUI.prototype.close = function () {
    if (this.el && this.el.parentNode) this.el.parentNode.removeChild(this.el);
  };

  GB.mission = { MissionUI: MissionUI, MISSIONS: MISSIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
