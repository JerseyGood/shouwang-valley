/* 方块岛大冒险 · 战斗 UI（HUD + 问答面板 + juice 动效）
 * 复用 mockups/styleguide.html 的 Chunky Block 设计语言与 token。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  var CSS = [
    ':root{--accent:#3E9B4F;--accent-press:#2E7D3A;--warn:#E8871E;--danger:#D64545;',
    '--ink:#2C2C2C;--paper:#FAF7F0;--panel-dark:rgba(20,20,20,.88);',
    '--purple:#7B5CC6;--blue:#3F8CC9;--teal:#46B5A5;',
    '--line:3px solid var(--ink);--hard:4px 4px 0 var(--ink);--r:6px;',
    '--font-disp:"Fredoka","PingFang SC","Microsoft YaHei",sans-serif;}',
    /* HUD */
    '.bia-hud{position:absolute;display:flex;align-items:center;gap:10px;z-index:40;pointer-events:none}',
    '.bia-hud.hearts{top:12px;left:12px;gap:3px}',
    '.bia-hud.coins{top:12px;right:56px;background:var(--panel-dark);border:3px solid #000;border-radius:6px;',
    'padding:5px 12px;color:#F5C542;font-family:var(--font-disp);font-weight:700;font-size:20px;',
    'font-variant-numeric:tabular-nums;display:flex;gap:8px;align-items:center}',
    '.bia-hud.zone{top:64px;left:12px;background:var(--panel-dark);border:3px solid #000;border-radius:6px;',
    'padding:6px 12px;color:#fff;font-size:14px;font-weight:600}',
    '.bia-xp{position:absolute;bottom:0;left:0;right:0;height:8px;background:rgba(0,0,0,.5);z-index:40}',
    '.bia-xp i{display:block;height:100%;background:var(--accent);transition:width .4s}',
    '.bia-hearts i{display:inline-block;width:26px;height:24px;margin-right:2px;}',
    '.bia-hearts i svg{display:block}',
    /* 战斗面板 */
    '.bia-qpanel{position:absolute;left:3%;right:3%;bottom:4%;max-width:640px;margin:0 auto;',
    'background:var(--panel-dark);border:3px solid #000;border-radius:10px;padding:14px 16px;color:#fff;z-index:60;',
    'box-shadow:0 10px 40px rgba(0,0,0,.45);animation:panelIn .25s ease-out}',
    '@keyframes panelIn{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}',
    '.bia-fuserow{display:flex;align-items:center;gap:10px;margin-bottom:10px}',
    '.bia-fuse-label{font-family:var(--font-disp);font-weight:700;font-size:14px;color:#fff;background:var(--warn);',
    'border:2px solid #7a4a10;border-radius:4px;padding:1px 8px}',
    '.bia-fuse{flex:1;display:flex;gap:3px}',
    '.bia-fuse i{flex:1;height:12px;background:var(--warn);border-radius:2px;border:2px solid #7a4a10}',
    '.bia-fuse i.off{background:#3a3a3a;border-color:#000}',
    '.bia-fusenum{font-family:var(--font-disp);font-weight:700;font-size:20px;color:var(--warn);',
    'font-variant-numeric:tabular-nums;min-width:52px;text-align:right}',
    '.bia-fusenum.urgent{color:#FF6B6B;animation:biaPulse .5s infinite alternate}',
    '@keyframes biaPulse{from{transform:scale(1)}to{transform:scale(1.18)}}',
    '.bia-beastname{font-family:var(--font-disp);font-weight:700;font-size:15px;margin-bottom:8px;',
    'display:flex;align-items:center;gap:8px}',
    '.bia-hp{display:flex;gap:3px}',
    '.bia-hp i{width:16px;height:10px;background:var(--danger);border:1px solid #000;border-radius:2px}',
    '.bia-hp i.lost{background:#3a3a3a}',
    '.bia-sentence{font-size:17px;font-weight:600;margin-bottom:12px;min-height:1.6em}',
    '.bia-sentence .blank{display:inline-block;min-width:86px;border-bottom:3px dashed var(--warn);',
    'color:var(--warn);font-family:var(--font-disp);text-align:center;line-height:1.1}',
    '.bia-sentence .filled{color:#7be08a;border-bottom:3px solid var(--accent);font-family:var(--font-disp)}',
    '.bia-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}',
    '@media(max-width:560px){.bia-tiles{grid-template-columns:repeat(2,1fr)}}',
    '.bia-tile{font-family:var(--font-disp);font-weight:600;font-size:19px;min-height:58px;',
    'display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#fff,#e8e2d4);',
    'color:var(--ink);border:3px solid var(--ink);border-radius:6px;box-shadow:var(--hard);cursor:pointer;',
    'user-select:none;-webkit-user-select:none;transition:transform .08s,box-shadow .08s;touch-action:manipulation}',
    '.bia-tile:active{transform:translate(4px,4px);box-shadow:none}',
    '.bia-tile.ok{background:var(--accent);color:#fff;border-color:#1E5C28}',
    '.bia-tile.bad{background:#FBE3E3;border-color:var(--danger);animation:biaShake .3s}',
    '.bia-tile.dim{opacity:.35}',
    '@keyframes biaShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}',
    /* 拼写模式 */
    '.bia-spell-slots{display:flex;gap:6px;margin:6px 0 12px;flex-wrap:wrap}',
    '.bia-spell-slots i{min-width:34px;height:44px;border:3px dashed #777;border-radius:6px;',
    'font-family:var(--font-disp);font-style:normal;font-weight:700;font-size:26px;color:var(--warn);',
    'display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.06)}',
    '.bia-spell-slots i.filled{border-style:solid;border-color:var(--accent);color:#7be08a}',
    '.bia-meaning{font-size:16px;color:#ccc;margin-bottom:8px}',
    /* 浮字与粒子 */
    '.bia-combo{position:absolute;font-family:var(--font-disp);font-weight:700;font-size:26px;color:#FFD84D;',
    'text-shadow:2px 2px 0 #000;pointer-events:none;animation:biaFloat .8s forwards;z-index:80;left:50%;top:30%}',
    '@keyframes biaFloat{from{opacity:1;transform:translate(-50%,0)}to{opacity:0;transform:translate(-50%,-56px)}}',
    '.bia-burst{position:absolute;width:10px;height:10px;border:2px solid #000;pointer-events:none;',
    'animation:biaBurst .55s forwards;z-index:79}',
    '@keyframes biaBurst{from{opacity:1;transform:translate(0,0) rotate(0)}to{opacity:0;',
    'transform:translate(var(--dx),var(--dy)) rotate(200deg)}}',
    '.bia-explain{font-size:14px;color:#eee;border-radius:6px;min-height:3.1em;visibility:hidden;background:transparent;',
    'padding:8px 10px;margin-top:10px;display:none}',
    '.bia-explain.show{visibility:visible;background:rgba(255,255,255,.08);animation:panelIn .2s}',
    '.bia-explain b{color:#FFD84D}',
    /* 战报 */
    '.bia-victory{position:absolute;inset:0;background:rgba(0,0,0,.55);z-index:90;display:flex;',
    'align-items:center;justify-content:center;animation:panelIn .3s}',
    '.bia-victory .card{background:var(--paper);border:var(--line);border-radius:8px;box-shadow:var(--hard);',
    'padding:24px 32px;text-align:center;max-width:320px}',
    '.bia-victory h2{font-family:var(--font-disp);font-size:28px;color:var(--accent);margin-bottom:6px}',
    '.bia-victory .rw{font-size:15px;margin:4px 0;font-weight:600}',
    '.bia-victory button{font-family:var(--font-disp);font-weight:600;font-size:17px;padding:10px 26px;',
    'background:var(--accent);color:#fff;border:var(--line);border-radius:6px;box-shadow:var(--hard);',
    'cursor:pointer;margin-top:12px}',
    '.bia-victory button:active{transform:translate(4px,4px);box-shadow:none}',
    /* 摇杆 */
    '#joystick{position:fixed;left:26px;bottom:44px;width:120px;height:120px;border-radius:50%;',
    'border:3px solid rgba(255,255,255,.45);background:rgba(255,255,255,.10);z-index:30;pointer-events:none;',
    'opacity:.45;transition:opacity .18s;touch-action:none}',
    '#joystick.active{opacity:1}',
    '#joystick-knob{position:absolute;left:35px;top:35px;width:50px;height:50px;border-radius:50%;',
    'background:rgba(255,255,255,.75);border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.3)}',
    /* 通用小件 */
    '.bia-mapbtn{position:absolute;top:64px;right:12px;z-index:40;font-family:var(--font-disp);font-weight:600;',
    'font-size:15px;padding:7px 14px;background:var(--paper);color:var(--ink);border:3px solid var(--ink);',
    'border-radius:6px;box-shadow:var(--hard);cursor:pointer}',
    '.bia-mapbtn:active{transform:translate(3px,3px);box-shadow:none}',
    '.bia-replay{font-size:13px;color:#aaa;margin-top:8px;text-align:center}',
    '.bia-replay button{background:none;border:none;color:#F5C542;cursor:pointer;font-size:13px;text-decoration:underline}',
    /* 竖屏优化（9-10 岁孩子常竖握 iPad） */
    '@media (orientation:portrait){',
    '#bia-tutchip{top:100px;left:12px;right:auto;transform:none;white-space:normal;max-width:58%;text-align:left;font-size:12.5px}',
    '.bia-mapbtn,#bia-buildbtn{min-height:44px;min-width:44px}',
    '.bia-qpanel{left:2%;right:2%;padding:12px 12px}',
    '.bia-sentence{font-size:15.5px}',
    '.bia-tiles{grid-template-columns:repeat(2,1fr);gap:8px}',
    '.bia-tile{font-size:17px;min-height:54px}',
    '.bia-hud.coins{top:10px;right:10px;font-size:17px;padding:4px 10px}',
    '.bia-hud.hearts{top:10px;left:10px}',
    '.bia-hud.zone{top:54px;left:10px;font-size:12px;padding:5px 10px}',
    '.bia-mapbtn{top:54px;right:10px;font-size:13px;padding:6px 10px}',
    '#bia-helpbtn{top:160px;right:10px}',
    '}',
    /* 新手任务卡（类样式：允许竖屏媒体查询覆盖内联） */
    '.bia-tutchip{position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:42;',
    'background:rgba(20,20,20,.86);border:3px solid #000;border-radius:8px;color:#fff;',
    'padding:6px 14px;font-size:13.5px;font-weight:600;white-space:nowrap}',
    /* 复仇来袭横幅 */
    '.bia-revbanner{position:absolute;top:96px;left:50%;transform:translateX(-50%);z-index:55;',
    'background:linear-gradient(180deg,#D64545,#B03030);border:3px solid #000;border-radius:8px;',
    'color:#fff;padding:9px 18px;font-family:var(--font-disp);font-weight:700;font-size:15px;',
    'box-shadow:0 6px 24px rgba(0,0,0,.4);animation:revIn .35s ease-out;white-space:nowrap;pointer-events:none}',
    '@keyframes revIn{from{opacity:0;transform:translateX(-50%) translateY(-16px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}'
  ].join('');

  function injectCSS() {
    if (document.getElementById('bia-css')) return;
    var st = document.createElement('style');
    st.id = 'bia-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* 心形 SVG（实/空心） */
  function heartSVG(full) {
    var fill = full ? '#D64545' : '#4a4a4a';
    var hi = full ? '#FF8A8A' : '#6a6a6a';
    return '<svg width="26" height="24" viewBox="0 0 7 6"><rect x="1" y="1" width="2" height="2" fill="' + fill + '"/>' +
      '<rect x="4" y="1" width="2" height="2" fill="' + fill + '"/>' +
      '<rect x="1" y="3" width="5" height="2" fill="' + fill + '"/>' +
      '<rect x="2" y="5" width="3" height="1" fill="' + fill + '"/>' +
      '<rect x="1" y="1" width="2" height="1" fill="' + hi + '"/></svg>';
  }

  /* ============ HUD ============ */
  function HUD(container, state, world) {
    this.container = container;
    this.state = state;
    this.world = world;
    injectCSS();
    var el = document.createElement('div');
    el.className = 'bia-hud hearts';
    el.innerHTML = '<span class="bia-hearts" id="bia-hearts"></span>';
    container.appendChild(el);
    var coins = document.createElement('div');
    coins.className = 'bia-hud coins';
    coins.innerHTML = '🪙 <span id="bia-coins">' + state.coins + '</span>';
    container.appendChild(coins);
    var zone = document.createElement('div');
    zone.className = 'bia-hud zone';
    zone.id = 'bia-zone';
    container.appendChild(zone);
    var mapBtn = document.createElement('button');
    mapBtn.className = 'bia-mapbtn';
    mapBtn.textContent = '🗺 地图';
    mapBtn.onclick = function () { if (GB.app) GB.app.openMap(); };
    container.appendChild(mapBtn);
    var buildBtn = document.createElement('button');
    buildBtn.className = 'bia-mapbtn';
    buildBtn.style.top = '112px';
    buildBtn.textContent = '🧱 建造';
    buildBtn.id = 'bia-buildbtn';
    buildBtn.onclick = function () {
      if (!GB.app || !GB.app.buildMode) return;
      GB.app.toggleBuild();
    };
    container.appendChild(buildBtn);
    var helpBtn = document.createElement('button');
    helpBtn.className = 'bia-mapbtn';
    helpBtn.style.top = '160px';
    helpBtn.textContent = '❓ 玩法';
    helpBtn.id = 'bia-helpbtn';
    helpBtn.onclick = function () { if (GB.app && GB.app.openHelp) GB.app.openHelp(); };
    container.appendChild(helpBtn);
    var xp = document.createElement('div');
    xp.className = 'bia-xp';
    xp.innerHTML = '<i style="width:' + (GB.save.xpIntoLevel(state.xp)) + '%"></i>';
    container.appendChild(xp);
    this.els = { hearts: el, heartsSpan: el.querySelector('#bia-hearts'), coins: coins, zone: zone, xp: xp };
    this.renderHearts();
  }
  HUD.prototype.renderHearts = function () {
    var h = '';
    for (var i = 0; i < this.state.maxHearts; i++) h += '<i>' + heartSVG(i < this.state.hearts) + '</i>';
    var target = this.els.heartsSpan || this.els.hearts;
    target.innerHTML = h;
  };
  HUD.prototype.update = function () {
    var c = document.getElementById('bia-coins');
    if (c) c.textContent = this.state.coins;
    var xpBar = this.els.xp.firstChild;
    if (xpBar) xpBar.style.width = GB.save.xpIntoLevel(this.state.xp) + '%';
  };
  HUD.prototype.setZone = function (zoneName) {
    this.els.zone.textContent = zoneName;
  };

  /* ============ 战斗面板 ============ */
  var TYPE_NAMES = { grammar: '语法', vocab: '词汇', cloze: '完形', reading: '阅读', spelling: '拼写', listening: '听力', science: '科学' };
  var TYPE_COLORS = { grammar: '#3E9B4F', vocab: '#7B5CC6', cloze: '#E8871E', reading: '#3F8CC9', spelling: '#D64545', listening: '#46B5A5', science: '#B0468C' };

  function BattleUI(container, battle, opts) {
    this.container = container;
    this.battle = battle;
    this.opts = opts || {};
    this.onFinish = opts.onFinish || function () {};
    var q = battle.question;
    var el = document.createElement('div');
    el.className = 'bia-qpanel';

    var beastName = (battle.revenge ? '复仇·' : '') + (opts.beastName || 'Word Beast') +
      ' · ' + (TYPE_NAMES[q.type] || q.type);
    var hp = '';
    for (var i = 0; i < battle.maxHp; i++) hp += '<i></i>';

    var body = '';
    if (battle.isSpell()) {
      var slots = '';
      for (var s = 0; s < q.word.length; s++) slots += '<i></i>';
      var letters = battle._scrambled().map(function (l, idx) {
        return '<div class="bia-tile" data-idx="' + idx + '">' + l.ch.toUpperCase() + '</div>';
      }).join('');
      body = '<div class="bia-meaning">拼写出来：<b style="color:#fff">' + q.meaning + '</b></div>' +
        '<div class="bia-spell-slots">' + slots + '</div>' +
        '<div class="bia-tiles bia-letters">' + letters + '</div>';
    } else {
      var sentence = q.prompt || '';
      if (q.type === 'cloze') {
        sentence = opts.clozeSentence || '（选词块补全句子）';
      } else if (q.type === 'vocab') {
        sentence = 'Which word means the same as…';
      } else if (q.type === 'listening') {
        // 无 TTS 环境降级：显示单词拼写（否则孩子完全没法答题）
        if (!GB.tts || !GB.tts.supported()) {
          sentence = '🔊（本设备不支持语音，看拼写答题）<b>' + esc(q.say) + '</b>';
        } else {
          sentence = '🔊 ' + (q.prompt || 'Listen and choose');
        }
      }
      var tiles = q.options.map(function (o, idx) {
        return '<div class="bia-tile" data-idx="' + idx + '">' + esc(o) + '</div>';
      }).join('');
      body = '<div class="bia-sentence">' + sentenceHTML(q, sentence) + '</div>' +
        '<div class="bia-tiles">' + tiles + '</div>' +
        (q.type === 'listening' ? '<div class="bia-replay"><button id="bia-replay">🔊 再听一次</button></div>' : '');
    }

    var fuseHTML = '';
    if (!battle.isSpell()) {
      var segs = '';
      for (var f = 0; f < battle.fuseMax; f++) segs += '<i></i>';
      fuseHTML = '<div class="bia-fuserow"><span class="bia-fuse-label">引信</span>' +
        '<div class="bia-fuse">' + segs + '</div>' +
        '<span class="bia-fusenum" id="bia-fusenum"></span></div>';
    }

    el.innerHTML =
      '<div class="bia-beastname"><span style="color:' + (TYPE_COLORS[q.type] || '#fff') + '">' + esc(beastName) + '</span>' +
      '<span class="bia-hp" id="bia-hp">' + hp + '</span></div>' +
      fuseHTML +
      body +
      '<div class="bia-explain" id="bia-explain"></div>';
    container.appendChild(el);
    this.el = el;

    /* 事件绑定 */
    var self = this;
    el.querySelectorAll('.bia-tile').forEach(function (t) {
      t.addEventListener('click', function () {
        if (t.classList.contains('ok') || t.classList.contains('dim')) return;
        self.answer(+t.dataset.idx, t);
      });
      t.addEventListener('touchend', function (e) {
        e.preventDefault();
        if (t.classList.contains('ok') || t.classList.contains('dim')) return;
        self.answer(+t.dataset.idx, t);
      });
    });
    var replay = el.querySelector('#bia-replay');
    if (replay) replay.onclick = function () { if (GB.tts) GB.tts.say(q.say); };
    if (q.type === 'listening' && GB.tts && self.opts.autoSpeak !== false) GB.tts.say(q.say);

    battle.onEvent = function (ev) { self.onEvent(ev); };
    this._onAnswer = opts.onAnswer || null;
    this._bindNumberKeys(); // 数字键 1-4 选词块
  }

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function sentenceHTML(q, sentence) {
    if (q.type === 'grammar' || q.type === 'cloze' && !sentence) {
      return sentence.replace('___', '<span class="blank">___</span>');
    }
    if (q.type === 'vocab') {
      return 'Which word means the same as <span class="blank" style="min-width:110px">' + esc(q.prompt) + '</span>?';
    }
    return esc(sentence).replace('___', '<span class="blank">___</span>');
  }

  BattleUI.prototype.onEvent = function (ev) {
    var self = this, q = this.battle.question;
    // 学习引擎钩子：每次作答上报（统计 + SRS）
    if ((ev.type === 'correct' || ev.type === 'wrong' || ev.type === 'spellOk' || ev.type === 'spellWrong') && this._onAnswer) {
      try { this._onAnswer(q, ev.type === 'correct' || ev.type === 'spellOk'); } catch (e) {}
    }
    // 音效 juice
    if (GB.sfx) {
      if (ev.type === 'correct') GB.sfx.SFX.correct();
      else if (ev.type === 'wrong') GB.sfx.SFX.wrong();
      else if (ev.type === 'spellOk') GB.sfx.SFX.spell();
      else if (ev.type === 'spellWrong') GB.sfx.SFX.wrong();
      else if (ev.type === 'win') GB.sfx.SFX.win();
      else if (ev.type === 'explode') GB.sfx.SFX.explode();
    }
    if (ev.type === 'correct') {
      var tile = this.el.querySelectorAll('.bia-tile')[ev.index];
      if (tile) { tile.classList.add('ok'); dimOthers(this.el, ev.index); }
      this.burst(6);
      this.combo();
      this.updateHp();
      if (!ev.final) {
        this.showExplain(q);
        // 短暂展示后由 app 换下一题（保持同一场战斗）
        setTimeout(function () { if (self.opts.onNextQuestion) self.opts.onNextQuestion(); }, 1400);
      }
    } else if (ev.type === 'wrong') {
      var tile = this.el.querySelectorAll('.bia-tile')[ev.index];
      if (tile) tile.classList.add('bad');
      this.showExplain(q);
      setTimeout(function () { if (tile) tile.classList.remove('bad'); }, 600);
      this.shakeScreen();
      this.updateHp();
      // 答错保留面板继续尝试
    } else if (ev.type === 'spellOk') {
      var slots = this.el.querySelectorAll('.bia-spell-slots i')[ev.slot];
      if (slots) slots.classList.add('filled');
      var letters = this.el.querySelectorAll('.bia-letters .bia-tile')[ev.index];
      if (letters) letters.classList.add('dim');
    } else if (ev.type === 'spellWrong') {
      var letters = this.el.querySelectorAll('.bia-letters .bia-tile')[ev.index];
      if (letters) { letters.classList.add('bad'); var li = letters; setTimeout(function () { li.classList.remove('bad'); }, 500); }
      this.shakeScreen();
    } else if (ev.type === 'win') {
      this.burst(12);
      this.showExplain(q);
      var self2 = this;
      setTimeout(function () { self2.victory(ev); }, 900);
    } else if (ev.type === 'escape') {
      // 逃跑：关面板并回调 onFinish（修复：此前不回调导致状态卡死）
      this.close();
      var self3 = this;
      var myBattle = this.battle;
      var app = root.GB && root.GB.app;
      setTimeout(function () {
        // 竞态防护：若期间已开启新战斗（本 UI 已被替换），跳过回调
        if (app && app.activeBattleUI && app.activeBattleUI !== self3) return;
        self3.onFinish({ result: 'escape', rewards: null, combo: 0 });
      }, 150);
    } else if (ev.type === 'explode') {
      this.shakeScreen();
      this.flashFuse();
      if (this.opts.onHeartLoss) this.opts.onHeartLoss();
    }
  };

  function dimOthers(el, keepIdx) {
    el.querySelectorAll('.bia-tile').forEach(function (t, i) {
      if (i !== keepIdx) t.classList.add('dim');
    });
  }

  BattleUI.prototype.showExplain = function (q) {
    var ex = this.el.querySelector('#bia-explain');
    if (ex && q.explain) {
      ex.innerHTML = '<b>💡</b> ' + esc(q.explain);
      ex.classList.add('show');
    }
  };

  BattleUI.prototype.updateHp = function () {
    var hpEl = this.el.querySelector('#bia-hp');
    if (!hpEl) return;
    var cells = hpEl.querySelectorAll('i');
    for (var i = 0; i < cells.length; i++) {
      cells[i].classList.toggle('lost', i >= this.battle.hp);
    }
  };

  BattleUI.prototype.updateFuse = function () {
    var b = this.battle;
    if (b.isSpell()) return;
    // 帧循环缓存：节点引用懒取一次（每帧 querySelector 是性能热点）
    if (!this._fuseSegs) {
      this._fuseSegs = this.el.querySelectorAll('.bia-fuse i');
      this._fuseNum = this.el.querySelector('#bia-fusenum');
    }
    var segs = this._fuseSegs, num = this._fuseNum;
    // 面板换题后重建：缓存长度失效时重取
    if (!segs.length || !segs[0].isConnected) {
      this._fuseSegs = segs = this.el.querySelectorAll('.bia-fuse i');
      this._fuseNum = num = this.el.querySelector('#bia-fusenum');
    }
    var lit = Math.ceil(b.fuse);
    // 只有数值变化才写 DOM（60fps 下避免无谓 reflow）
    if (lit !== this._lastLit) {
      for (var i = 0; i < segs.length; i++) segs[i].classList.toggle('off', i >= lit);
      this._lastLit = lit;
    }
    if (num) {
      var txt = Math.max(0, b.fuse).toFixed(1) + 's';
      if (txt !== num.textContent) num.textContent = txt;
      num.classList.toggle('urgent', b.fuse <= 3);
    }
  };

  BattleUI.prototype.burst = function (n) {
    var host = this.el;
    var r = host.getBoundingClientRect();
    for (var i = 0; i < n; i++) {
      var p = document.createElement('span');
      p.className = 'bia-burst';
      p.style.left = (r.width / 2 - 5) + 'px';
      p.style.top = (r.height / 2 - 5) + 'px';
      p.style.setProperty('--dx', (Math.random() * 140 - 70) + 'px');
      p.style.setProperty('--dy', (-30 - Math.random() * 80) + 'px');
      p.style.background = Math.random() > 0.5 ? '#F5C542' : '#3E9B4F';
      host.appendChild(p);
      (function (pp) { setTimeout(function () { pp.remove(); }, 600); })(p);
    }
  };

  BattleUI.prototype.combo = function () {
    var c = document.createElement('span');
    c.className = 'bia-combo';
    c.textContent = 'COMBO ×' + this.battle.combo;
    this.container.appendChild(c);
    setTimeout(function () { c.remove(); }, 850);
  };

  BattleUI.prototype.shakeScreen = function () {
    var host = this.container;
    host.style.transform = 'translate(2px,2px)';
    setTimeout(function () { host.style.transform = ''; }, 110);
  };

  BattleUI.prototype.flashFuse = function () {
    var num = this.el.querySelector('#bia-fusenum');
    if (num) { num.classList.add('urgent'); setTimeout(function () { num.classList.remove('urgent'); }, 400); }
  };

  BattleUI.prototype.victory = function (ev) {
    var self = this;
    var rw = this.opts.rewards || { coins: 10, xp: 12, stars: 1 };
    var card = document.createElement('div');
    card.className = 'bia-victory';
    card.innerHTML = '<div class="card"><h2>🏆 Victory!</h2>' +
      '<div class="rw">🪙 +' + rw.coins + ' 金币</div>' +
      '<div class="rw">⭐ +' + rw.stars + ' 星星</div>' +
      '<div class="rw">✨ +' + rw.xp + ' XP</div>' +
      (this.battle.question.explain ? '' : '') +
      '<button>继续冒险</button></div>';
    this.container.appendChild(card);
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(autoTimer);
      card.remove();
      self.close();
      self.onFinish({ result: self.battle.result, rewards: rw, combo: ev.combo });
    }
    card.querySelector('button').onclick = finish;
    // 防呆：8 秒未点击自动收卡（否则旧 UI 挡住下一场战斗触发）
    var autoTimer = setTimeout(finish, 8000);
  };

  /* 词块作答入口（UI 点击/数字键共用）：转发到战斗状态机 */
  BattleUI.prototype.answer = function (index, tile) {
    if (this.closed || this._lockKeys) return;
    this.battle.answer(index);
  };

  /* 数字键 1-4 快速选词块（键盘玩家） */
  BattleUI.prototype._bindNumberKeys = function () {
    var self = this;
    this._numKeyHandler = function (e) {
      if (self.closed) return;
      if (self._lockKeys) return;
      var n = { '1': 0, '2': 1, '3': 2, '4': 3 }[e.key];
      if (n === undefined) return;
      // 拼写模式：字母位置无数字语义，跳过
      if (self.battle.isSpell()) return;
      var tiles = self.el.querySelectorAll('.bia-tile');
      var tile = tiles[n];
      if (tile && !tile.classList.contains('ok') && !tile.classList.contains('dim')) {
        e.preventDefault();
        tile.click();
      }
    };
    window.addEventListener('keydown', this._numKeyHandler);
  };
  BattleUI.prototype._unbindNumberKeys = function () {
    if (this._numKeyHandler) {
      window.removeEventListener('keydown', this._numKeyHandler);
      this._numKeyHandler = null;
    }
  };

  BattleUI.prototype.close = function () {
    if (this.el && this.el.parentNode) this.el.parentNode.removeChild(this.el);
    this.closed = true;
    this._unbindNumberKeys();
  };

  /* 替换战斗中的下一题（同一只怪连续答） */
  BattleUI.prototype.nextQuestion = function (question) {
    var keep = this.battle;
    this.close();
    // 僵尸防护：旧 battle 立即终结，避免对已关闭 UI 的答题事件被吞
    keep.state = 'done';
    keep.result = keep.result || 'superseded';
    var newBattle = new GB.Battle({
      question: question,
      revenge: keep.revenge,
      beastName: this.opts.beastName,
      level: keep.level,
      hp: keep.hp,
      fuseMax: keep.fuseMax
    });
    newBattle.hp = keep.hp;
    newBattle.combo = keep.combo;
    newBattle.asked = keep.asked;
    newBattle.wrong = keep.wrong;
    var newUI = new BattleUI(this.container, newBattle, this.opts);
    // app 层的追踪闭包（onEvent 转发/心跳掉心）也要指向新战斗
    var app = root.GB && root.GB.app;
    if (app && app._battleTracker) {
      app._battleTracker(newUI);
    }
    return newUI;
  };

  GB.bui = { HUD: HUD, BattleUI: BattleUI, injectCSS: injectCSS, TYPE_NAMES: TYPE_NAMES, TYPE_COLORS: TYPE_COLORS };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
