/* 方块岛大冒险 · 修墙面板（完形填空）
 * 墙 = 语篇：12 块砖 12 空。选对词块砖"啪嗒"落位。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  var WALL_CSS = [
    '.bia-wallpanel{position:absolute;inset:0;background:rgba(0,0,0,.55);z-index:70;display:flex;',
    'align-items:center;justify-content:center;animation:biaWallIn .25s}',
    '@keyframes biaWallIn{from{opacity:0}to{opacity:1}}',
    '.bia-wallbox{background:var(--paper);border:3px solid var(--ink);border-radius:8px;',
    'box-shadow:4px 4px 0 var(--ink);padding:18px 20px;max-width:520px;width:92%;max-height:86%;overflow:auto}',
    '.bia-walltitle{font-family:var(--font-disp);font-weight:700;font-size:19px;color:var(--ink);margin-bottom:4px}',
    '.bia-wallsub{font-size:13.5px;color:#6b675e;margin-bottom:12px;font-weight:600}',
    '.bia-wall-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px}',
    '@media(max-width:560px){.bia-wall-grid{grid-template-columns:repeat(3,1fr)}}',
    '.bia-brick{display:flex;align-items:center;justify-content:center;font-family:var(--font-disp);',
    'font-weight:600;font-size:15px;min-height:44px;background:var(--wood);border:3px solid #5e3d1c;',
    'border-radius:4px;color:#fff;box-shadow:inset 0 -4px 0 rgba(0,0,0,.25);cursor:default;',
    'transition:all .15s;user-select:none;position:relative}',
    '.bia-brick.empty{background:#2a1f14;border-style:dashed;border-color:#c9a227;color:var(--warn);',
    'animation:brickBlink 1s infinite alternate;font-size:17px;font-weight:700}',
    '@keyframes brickBlink{from{filter:brightness(1)}to{filter:brightness(1.4)}}',
    '.bia-brick.done{background:var(--accent);border-color:#1E5C28}',
    '.bia-brick.placed{animation:brickDrop .3s}',
    '@keyframes brickDrop{from{transform:translateY(-26px);opacity:0}to{transform:translateY(0);opacity:1}}',
    '.bia-wall-sentence{font-size:15.5px;line-height:1.9;color:var(--ink);margin-bottom:14px;min-height:3.8em}',
    '.bia-wall-sentence .hole,.bia-wall-sentence .filled{display:inline-block;text-align:center;',
    'white-space:nowrap;vertical-align:baseline;font-family:var(--font-disp)}',
    '.bia-wall-sentence .hole{border-bottom:3px dashed var(--warn);color:var(--warn)}',
    '.bia-wall-sentence .filled{color:var(--accent);font-weight:700;border-bottom:3px solid var(--accent)}',
    '.bia-wallopts{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}',
    '@media(max-width:560px){.bia-wallopts{grid-template-columns:repeat(2,1fr)}}',
    '.bia-wallopt{font-family:var(--font-disp);font-weight:600;font-size:18px;min-height:54px;',
    'display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#fff,#e8e2d4);',
    'color:var(--ink);border:3px solid var(--ink);border-radius:6px;box-shadow:4px 4px 0 var(--ink);',
    'cursor:pointer;user-select:none;touch-action:manipulation}',
    '.bia-wallopt:active{transform:translate(4px,4px);box-shadow:none}',
    '.bia-wallopt.ok{background:var(--accent);color:#fff;border-color:#1E5C28}',
    '.bia-wallopt.bad{background:#FBE3E3;border-color:var(--danger);animation:biaShake .3s}',
    '.bia-wallexplain{font-size:14px;color:#5c574d;background:#FFF9E9;border:2px dashed #C9A227;',
    'border-radius:6px;padding:8px 10px;margin-top:12px;min-height:3.4em;visibility:hidden}',
    '.bia-wallexplain.show{visibility:visible}',
    '.bia-wallclose{position:absolute;top:10px;right:12px;font-family:var(--font-disp);font-size:14px;',
    'font-weight:600;background:var(--paper);border:3px solid var(--ink);border-radius:6px;',
    'padding:4px 10px;cursor:pointer;box-shadow:3px 3px 0 var(--ink)}'
  ].join('');

  /* 把语篇 text 渲染成句子：|n| 当前空显示挖洞，其余已答显示词 */
  /* 空格宽度 = 该空最长选项的宽度（em），保证"?"→已填词时行宽不变，页面不跳 */
  function blankWidthEm(passageId, n) {
    var q = findClozeQ(passageId, n);
    var maxLen = 3;
    if (q && q.options) q.options.forEach(function (o) { if (o && o.length > maxLen) maxLen = o.length; });
    return Math.max(3.4, maxLen * 0.62 + 0.6).toFixed(2);
  }

  function renderSentence(passage, wallsDone, currentBlank) {
    var parts = passage.text.split(/(\|\d+\|)/);
    var out = '';
    parts.forEach(function (p) {
      var m = p.match(/^\|(\d+)\|$/);
      if (m) {
        var n = +m[1];
        var w = 'style="width:' + blankWidthEm(passage.id, n) + 'em"';
        if (n === currentBlank) out += '<span class="hole" ' + w + '>' + n + '</span>';
        else if (wallsDone.indexOf(n) !== -1) {
          var q = findClozeQ(passage.id, n);
          out += '<span class="filled" ' + w + '>' + esc(q ? q.options[q.answer] : '?') + '</span>';
        } else out += '<span class="hole" ' + w + ' style="border-color:#bbb;color:#999">?</span>';
      } else {
        out += esc(p) + ' ';
      }
    });
    return out;
  }

  function findClozeQ(passageId, blank) {
    return GB.questions.QUESTIONS.find(function (q) {
      return q.type === 'cloze' && q.passageId === passageId && q.blank === blank;
    });
  }

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function WallUI(container, opts) {
    this.opts = opts;
    this.passage = opts.passage;
    this.state = opts.saveState;              // 全局存档
    this.done = (this.state.walls[passageId(this)] || []).slice();
    this.onComplete = opts.onComplete || function () {};
    this.onProgress = opts.onProgress || function () {};

    if (!document.getElementById('bia-wall-css')) {
      var st = document.createElement('style');
      st.id = 'bia-wall-css';
      st.textContent = WALL_CSS;
      document.head.appendChild(st);
    }

    var el = document.createElement('div');
    el.className = 'bia-wallpanel';
    var self = this;

    var nextBlank = this.nextBlank();
    var q = nextBlank ? findClozeQ(this.passage.id, nextBlank) : null;

    el.innerHTML =
      '<div class="bia-wallbox" style="position:relative">' +
      '<button class="bia-wallclose">✕ 暂停修墙</button>' +
      '<div class="bia-walltitle">🧱 ' + esc(this.passage.title) + '</div>' +
      '<div class="bia-wallsub">' + esc(this.passage.wallName) + ' · 砖 ' + (this.done.length) + '/12</div>' +
      '<div class="bia-wall-grid" id="bia-wallbricks"></div>' +
      '<div class="bia-wall-sentence" id="bia-wallsent"></div>' +
      '<div class="bia-wallopts" id="bia-wallopts"></div>' +
      '<div class="bia-wallexplain" id="bia-wallexplain"></div>' +
      '</div>';
    container.appendChild(el);
    this.el = el;

    el.querySelector('.bia-wallclose').onclick = function () { self.close(); };

    if (!q) { this.finishIfComplete(); return; }

    this.renderBricks(nextBlank);
    this.renderSentence(nextBlank);
    this.renderOptions(q);

    GB.app && GB.app.pauseWorld();
  }

  function passageId(w) { return w.passage.id; }

  WallUI.prototype.nextBlank = function () {
    for (var n = 1; n <= 12; n++) {
      if (this.done.indexOf(n) === -1) return n;
    }
    return null;
  };

  WallUI.prototype.renderBricks = function (currentBlank) {
    var grid = this.el.querySelector('#bia-wallbricks');
    var html = '';
    for (var i = 0; i < 24; i++) {
      var n = i + 1;
      var cls = 'bia-brick';
      var label = '';
      if (n <= 12) {
        if (this.done.indexOf(n) !== -1) { cls += ' done'; label = '&nbsp;'; }
        else if (n === currentBlank) { cls += ' empty'; label = String(n); }
        else label = String(n);
      } else {
        cls += ' done';
      }
      html += '<div class="' + cls + '">' + label + '</div>';
    }
    grid.innerHTML = html;
  };

  WallUI.prototype.renderSentence = function (currentBlank) {
    var sent = this.el.querySelector('#bia-wallsent');
    var box = this.el.querySelector('.bia-wallbox');
    var keep = box ? box.scrollTop : 0;
    sent.innerHTML = renderSentence(this.passage, this.done, currentBlank);
    if (box) box.scrollTop = keep; // 保持滚动位置（防止填空时页面跳动）
  };

  WallUI.prototype.renderOptions = function (q) {
    var self = this;
    var opts = this.el.querySelector('#bia-wallopts');
    opts.innerHTML = '';
    q.options.forEach(function (o, idx) {
      var d = document.createElement('div');
      d.className = 'bia-wallopt';
      d.textContent = o;
      d.onclick = function () { self.pick(q, idx, d); };
      opts.appendChild(d);
    });
    this.currentQ = q;
  };

  WallUI.prototype.pick = function (q, idx, tile) {
    if (this.locked) return;
    var correct = idx === q.answer;
    var ex = this.el.querySelector('#bia-wallexplain');
    var self = this;
    GB.save.recordAnswer(this.state, q.id, 'cloze', correct, Date.now());
    if (correct) {
      tile.classList.add('ok');
      if (GB.sfx) GB.sfx.SFX.brick();
      this.done.push(q.blank);
      this.state.walls[this.passage.id] = this.done.slice();
      GB.save.save(this.state);
      if (ex) { ex.innerHTML = '💡 ' + esc(q.explain); ex.classList.add('show'); }
      this.onProgress(this.done.length);
      this.locked = true;
      setTimeout(function () { self.advance(); }, 1100);
    } else {
      tile.classList.add('bad');
      setTimeout(function () { tile.classList.remove('bad'); }, 600);
      if (ex) { ex.innerHTML = '💡 ' + esc(q.explain); ex.classList.add('show'); }
    }
  };

  WallUI.prototype.advance = function () {
    this.locked = false;
    var ex = this.el.querySelector('#bia-wallexplain');
    var nb = this.nextBlank();
    if (!nb) { this.finishIfComplete(); return; }
    var q = findClozeQ(this.passage.id, nb);
    if (!q) { this.finishIfComplete(); return; }
    if (ex) ex.classList.remove('show');
    // 已答词砖落下动画
    this.renderBricks(nb);
    this.renderSentence(nb);
    // 给当前空加落位动画
    var bricks = this.el.querySelectorAll('.bia-brick.done');
    if (bricks.length) bricks[bricks.length - 1].classList.add('placed');
    this.renderOptions(q);
  };

  WallUI.prototype.finishIfComplete = function () {
    if (this.done.length >= 12) {
      var village = GB.quests.buildingFromWalls(this.state.walls);
      this.state.village = village;
      GB.save.save(this.state);
      this.onComplete(this.passage, village);
    } else {
      this.close();
    }
  };

  WallUI.prototype.close = function () {
    if (this.el && this.el.parentNode) this.el.parentNode.removeChild(this.el);
    GB.app && GB.app.resumeWorld();
  };

  GB.wall = { WallUI: WallUI, renderSentence: renderSentence, findClozeQ: findClozeQ, blankWidthEm: blankWidthEm };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
