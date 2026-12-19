/* 方块岛大冒险 · 自由建造模式（DESIGN.md 承诺的"零题目游乐场"）
 * 用打怪赚的金币买方块，在村庄旁自由搭建/拆除。零题目。
 * 方块存档持久化（state.built = [{x,y,z,c}]）。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  var BUILD_CSS = [
    '.bia-buildbar{position:absolute;left:50%;transform:translateX(-50%);bottom:64px;z-index:56;',
    'background:var(--panel-dark);border:3px solid #000;border-radius:10px;padding:10px 14px;',
    'display:flex;align-items:center;gap:10px;flex-wrap:wrap;max-width:92%;animation:biaBuildIn .22s ease-out}',
    '.bia-buildbar .lbl{color:#fff;font-family:var(--font-disp);font-weight:700;font-size:14px}',
    '.bia-pal{display:flex;gap:6px}',
    '.bia-pal .sw{width:38px;height:38px;border:3px solid #fff;border-radius:6px;cursor:pointer;',
    'transition:transform .1s;box-shadow:0 2px 0 rgba(0,0,0,.4)}',
    '.bia-pal .sw.sel{transform:scale(1.15);border-color:#F5C542;box-shadow:0 0 0 3px rgba(245,197,66,.5)}',
    '.bia-buildbtn{font-family:var(--font-disp);font-weight:700;font-size:16px;padding:8px 18px;',
    'border:3px solid #000;border-radius:6px;cursor:pointer;color:#fff}',
    '.bia-buildbtn.place{background:var(--accent);box-shadow:4px 4px 0 #000}',
    '.bia-buildbtn.remove{background:var(--danger);box-shadow:4px 4px 0 #000}',
    '.bia-buildbtn.exit{background:#5a5a5a;box-shadow:4px 4px 0 #000;font-size:14px}',
    '.bia-buildbtn:active{transform:translate(3px,3px);box-shadow:none}',
    '.bia-buildhint{position:absolute;top:120px;left:50%;transform:translateX(-50%);z-index:55;',
    'background:rgba(20,20,20,.88);border:3px solid #000;border-radius:8px;color:#fff;',
    'padding:8px 16px;font-size:13.5px;font-weight:600;max-width:340px;text-align:center}',
    '.bia-blockcount{color:#F5C542;font-family:var(--font-disp);font-weight:700;font-size:15px}',
    '@keyframes biaBuildIn{from{opacity:0;transform:translate(-50%,14px)}to{opacity:1;transform:translate(-50%,0)}}'
  ].join('');

  var COLORS = [
    { c: 0x6DBE45, n: '草绿' }, { c: 0xD9C97E, n: '沙黄' }, { c: 0x8B8B8B, n: '岩石灰' },
    { c: 0xEAF4FA, n: '雪白' }, { c: 0xE8871E, n: '橙' }, { c: 0xD64545, n: '红' },
    { c: 0x3F8CC9, n: '蓝' }, { c: 0x7B5CC6, n: '紫' }, { c: 0xF5C542, n: '金' },
    { c: 0x9C6B30, n: '木' }
  ];
  var COST = 1;   // 每块 1 金币
  var REFUND = 1; // 拆除返还

  function inject() {
    if (document.getElementById('bia-build-css')) return;
    var st = document.createElement('style');
    st.id = 'bia-build-css';
    st.textContent = BUILD_CSS;
    document.head.appendChild(st);
  }

  /* 网格坐标归一（0.5 对齐体素格） */
  function snap(v) { return Math.round(v); } // 2D 等距网格：格中心是整数坐标

  function BuildMode(app) {
    this.app = app;
    this.state = app.state;
    inject();
    this.active = false;
    this.sel = 0;
    this.meshes = {};  // key "x,y,z" → mesh
    var self = this;

    var bar = document.createElement('div');
    bar.className = 'bia-buildbar';
    bar.style.display = 'none';
    var pal = '';
    COLORS.forEach(function (cl, i) {
      pal += '<div class="sw' + (i === 0 ? ' sel' : '') + '" data-i="' + i + '" style="background:#' +
        cl.c.toString(16).padStart(6, '0') + '" title="' + cl.n + '"></div>';
    });
    bar.innerHTML =
      '<span class="lbl">🧱 建造</span>' +
      '<span class="bia-blockcount" id="bia-bc"></span>' +
      '<span class="bia-blockcount" id="bia-bch" style="color:#8FD0EC;font-size:13px"></span>' +
      '<div class="bia-pal">' + pal + '</div>' +
      '<button class="bia-buildbtn place" id="bia-bplace">放砖</button>' +
      '<button class="bia-buildbtn remove" id="bia-bremove">拆砖</button>' +
      '<button class="bia-buildbtn exit" id="bia-bexit">✕ 退出建造</button>';
    app.container.appendChild(bar);
    this.bar = bar;

    bar.querySelectorAll('.sw').forEach(function (sw) {
      sw.onclick = function () {
        bar.querySelectorAll('.sw').forEach(function (x) { x.classList.remove('sel'); });
        sw.classList.add('sel');
        self.sel = +sw.dataset.i;
        if (GB.sfx) GB.sfx.SFX.click();
      };
    });
    bar.querySelector('#bia-bplace').onclick = function () { self.place(); };
    bar.querySelector('#bia-bremove').onclick = function () { self.remove(); };
    bar.querySelector('#bia-bexit').onclick = function () { self.exit(); };
  }

  BuildMode.prototype.coinCount = function () { return this.state.coins; };

  /* 玩家面前一格的网格坐标（水平朝向前方） */
  BuildMode.prototype.frontCell = function () {
    var p = this.app.world.player.position;
    var yaw = this.app.world.player.rotation.y;
    var fx = p.x - Math.sin(yaw) * 1.2;
    var fz = p.z - Math.cos(yaw) * 1.2;
    var gy = this.app.world.findGroundY(fx, fz);
    var x = snap(fx), z = snap(fz);
    var y = Math.floor(gy);          // 方块底面 = 该格渲染顶面高度
    while (this.meshes[x + ',' + y + ',' + z]) y += 2; // 叠放：方块高 2 个 elevation
    return { x: x, y: y, z: z, ground: gy };
  };

  BuildMode.prototype.place = function () {
    if (this.state.coins < COST) {
      this.app.celebrate('🪙 金币不够啦！去打词兽赚一些吧');
      if (GB.sfx) GB.sfx.SFX.wrong();
      return;
    }
    var cell = this.frontCell();
    if (cell.ground < 0.55) {
      this.app.celebrate('💧 水面上放不了砖，走回岸上吧');
      if (GB.sfx) GB.sfx.SFX.wrong();
      return;
    }
    var key = cell.x + ',' + cell.y + ',' + cell.z;
    if (this.meshes[key]) { this.remove(); return; } // 已有块：转为拆除
    var color = COLORS[this.sel].c;
    var mesh = this._makeMesh(cell, color);
    this.meshes[key] = mesh;
    this.state.built.push({ x: cell.x, y: cell.y, z: cell.z, c: color });
    this.state.coins -= COST;
    GB.save.save(this.state);
    this.app.hud.update();
    this._refreshCount();
    if (GB.sfx) GB.sfx.SFX.brick();
    this._checkChallenges();
  };

  BuildMode.prototype.remove = function () {
    var p = this.app.world.player.position;
    // 找面前最近的块（优先精确格，其次玩家所站格）
    var cands = [];
    var yaw = this.app.world.player.rotation.y;
    var fx = snap(p.x - Math.sin(yaw) * 1.2), fz = snap(p.z - Math.cos(yaw) * 1.2);
    var px = snap(p.x), pz = snap(p.z);
    Object.keys(this.meshes).forEach(function (k) {
      var parts = k.split(',').map(Number);
      var near = (Math.abs(parts[0] - fx) < 1.1 && Math.abs(parts[2] - fz) < 1.1) ||
                 (Math.abs(parts[0] - px) < 1.1 && Math.abs(parts[2] - pz) < 1.1);
      if (near) cands.push({ k: k, y: parts[1] });
    });
    if (!cands.length) { this.app.celebrate('🧱 这里没有可拆的方块'); return; }
    cands.sort(function (a, b) { return b.y - a.y; }); // 最顶上先拆
    var key = cands[0].k;
    this.app.world.scene.remove(this.meshes[key]);
    delete this.meshes[key];
    var parts = key.split(',').map(Number);
    var idx = -1;
    for (var i = 0; i < this.state.built.length; i++) {
      var b = this.state.built[i];
      if (b.x === parts[0] && b.y === parts[1] && b.z === parts[2]) { idx = i; break; }
    }
    if (idx >= 0) this.state.built.splice(idx, 1);
    this.state.coins += REFUND;
    GB.save.save(this.state);
    this.app.hud.update();
    this._refreshCount();
    if (GB.sfx) GB.sfx.SFX.click();
  };

  BuildMode.prototype._makeMesh = function (cell, color) {
    // 2D 版：方块由 world.addBlock 绘制为等距小立方
    return this.app.world.addBlock(cell.x, cell.y, cell.z, '#' + color.toString(16).padStart(6, '0'));
  };

  /* 旧存档迁移：x/z 半格 → 整数；y 按地面重算（旧版方块悬浮 2-3 格） */
  BuildMode.prototype._migrate = function () {
    if (!Array.isArray(this.state.built)) this.state.built = [];
    var self = this;
    var byCol = {};
    this.state.built.forEach(function (b) {
      var x = Math.round(b.x), z = Math.round(b.z);
      if (x !== b.x || z !== b.z) b.changed = true;
      (byCol[x + ',' + z] = byCol[x + ',' + z] || []).push({ x: x, z: z, y: b.y, c: b.c });
    });
    var out = [];
    Object.keys(byCol).forEach(function (colKey) {
      var col = byCol[colKey];
      col.sort(function (a, b) { return a.y - b.y; });
      var base = Math.floor(self.app.world.findGroundY(col[0].x, col[0].z));
      if (base < 0.55) return; // 旧版水上方块直接丢弃
      col.forEach(function (b, i) {
        out.push({ x: b.x, y: base + i * 2, z: b.z, c: b.c });
      });
    });
    this.state.built = out;
    GB.save.save(this.state);
  };

  /* 建造挑战：给"搭东西"一个目标 + 金币奖励 */
  var CHALLENGES = [
    { id: 'stack3', name: '叠到 3 层高', reward: 15, test: function (built) {
        var col = {};
        built.forEach(function (b) { var k = Math.round(b.x) + ',' + Math.round(b.z); col[k] = (col[k] || 0) + 1; });
        return Object.keys(col).some(function (k) { return col[k] >= 3; });
      } },
    { id: 'count10', name: '累计放 10 块砖', reward: 20, test: function (built) { return built.length >= 10; } },
    { id: 'colors5', name: '用满 5 种颜色', reward: 25, test: function (built) {
        var set = {};
        built.forEach(function (b) { set[b.c] = 1; });
        return Object.keys(set).length >= 5;
      } }
  ];

  BuildMode.prototype._checkChallenges = function () {
    if (!this.state.buildCh) this.state.buildCh = {};
    var self = this;
    var built = this.state.built || [];
    CHALLENGES.forEach(function (ch) {
      if (self.state.buildCh[ch.id]) return;
      var ok = false;
      try { ok = ch.test(built); } catch (e) {}
      if (!ok) return;
      self.state.buildCh[ch.id] = true;
      self.state.coins += ch.reward;
      GB.save.save(self.state);
      if (self.app.hud) self.app.hud.update();
      if (GB.sfx) GB.sfx.SFX.chest();
      self.app.celebrate('🏗 建造挑战达成：' + ch.name + '！+' + ch.reward + ' 金币', 3600);
      self._refreshCount();
    });
  };

  BuildMode.prototype.challengeText = function () {
    var st = this.state.buildCh || {};
    var names = { stack3: '叠3层', count10: '10块', colors5: '5色' };
    return CHALLENGES.map(function (c) { return (st[c.id] ? '✓' : '○') + names[c.id]; }).join(' ');
  };

  BuildMode.prototype._refreshCount = function () {
    var el = this.bar.querySelector('#bia-bc');
    if (el) el.textContent = '🪙' + this.state.coins + ' · 块' + this.state.built.length;
    var ch = this.bar.querySelector('#bia-bch');
    if (ch) ch.textContent = '挑战 ' + this.challengeText();
  };

  BuildMode.prototype.enter = function () {
    if (this.active) return;
    this.active = true;
    this.bar.style.display = 'flex';
    this._refreshCount();
    // 复原存档里的方块（先清理旧网格对象，再按新坐标重建）
    var self = this;
    Object.keys(this.meshes).forEach(function (k) {
      try { self.app.world.scene.remove(self.meshes[k]); } catch (e) {}
    });
    this.meshes = {};
    this._migrate();
    this.state.built.forEach(function (b) {
      var key = b.x + ',' + b.y + ',' + b.z;
      if (!self.meshes[key]) self.meshes[key] = self._makeMesh(b, b.c);
    });
    this.hint = document.createElement('div');
    this.hint.className = 'bia-buildhint';
    this.hint.innerHTML = '🧱 <b>自由建造</b>：选颜色 → 走到想搭的地方 → 点「放砖」<br>' +
      '<span style="color:#ccc;font-weight:400;font-size:12px">每块 1 金币，拆除返还 · 这里没有题目，随便玩！</span>';
    this.app.container.appendChild(this.hint);
    setTimeout(function () {
      if (!self.hint) return;
      self.hint.style.transition = 'opacity .6s';
      self.hint.style.opacity = '0';
      setTimeout(function () { if (self.hint) { self.hint.remove(); self.hint = null; } }, 650);
    }, 4500);
    if (GB.sfx) GB.sfx.SFX.click();
  };

  BuildMode.prototype.exit = function () {
    if (!this.active) return;
    this.active = false;
    this.bar.style.display = 'none';
    var btn = this.app.container.querySelector('#bia-buildbtn');
    if (btn) btn.textContent = '🧱 建造'; // 与 app.toggleBuild 同步（此前从建造条退出按钮停留"建造中"）
    if (this.hint) { this.hint.remove(); this.hint = null; }
    if (GB.sfx) GB.sfx.SFX.click();
  };

  GB.build = { BuildMode: BuildMode, COLORS: COLORS, snap: snap };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
