/* 方块岛大冒险 · 世界地图 + 村庄重建面板 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  var MAP_CSS = [
    '.bia-mappanel{position:absolute;inset:0;background:#E8DCC0;z-index:70;overflow:auto;padding:16px;',
    'background-image:repeating-linear-gradient(0deg,rgba(120,100,60,.12) 0 2px,transparent 2px 44px),',
    'repeating-linear-gradient(90deg,rgba(120,100,60,.12) 0 2px,transparent 2px 44px);animation:biaWallIn .2s}',
    '.bia-maphead{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px}',
    '.bia-maptitle{font-family:var(--font-disp);font-weight:700;font-size:20px;background:var(--paper);',
    'border:3px solid var(--ink);border-radius:6px;box-shadow:4px 4px 0 var(--ink);padding:6px 14px}',
    '.bia-mapbtn2{font-family:var(--font-disp);font-weight:600;font-size:15px;padding:6px 14px;background:var(--paper);',
    'color:var(--ink);border:3px solid var(--ink);border-radius:6px;box-shadow:4px 4px 0 var(--ink);cursor:pointer}',
    '.bia-mapbtn2:active{transform:translate(3px,3px);box-shadow:none}',
    '.bia-mapbtn2.go{background:var(--accent);color:#fff}',
    '.bia-zones{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:16px}',
    '.bia-zonecard{background:var(--paper);border:3px solid var(--ink);border-radius:6px;box-shadow:4px 4px 0 var(--ink);',
    'padding:12px;text-align:center;cursor:pointer;transition:transform .1s}',
    '.bia-zonecard:active{transform:translate(3px,3px);box-shadow:none}',
    '.bia-zonecard.locked{filter:grayscale(.75);opacity:.7;cursor:default}',
    '.bia-zico{width:48px;height:48px;margin:0 auto 8px;border:3px solid var(--ink);border-radius:8px;position:relative}',
    '.bia-zico::after{content:"";position:absolute;inset:7px;border-radius:4px;background:rgba(0,0,0,.2)}',
    '.bia-zname{font-family:var(--font-disp);font-weight:700;font-size:15px}',
    '.bia-zdesc{font-size:12.5px;color:#6b675e;margin-top:2px;font-weight:600}',
    '.bia-zbadge{margin-top:8px}',
    '.bia-badge{display:inline-block;font-family:var(--font-disp);font-weight:600;font-size:12px;padding:2px 10px;',
    'border-radius:999px;border:3px solid var(--ink);background:#fff;box-shadow:2px 2px 0 var(--ink)}',
    '.bia-badge.rev{background:var(--danger);color:#fff}',
    '.bia-badge.go{background:var(--accent);color:#fff}',
    '.bia-badge.lock{background:#ddd}',
    '.bia-villhead{font-family:var(--font-disp);font-weight:700;font-size:16px;margin-bottom:10px}',
    '.bia-villgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}',
    '.bia-villcard{display:flex;align-items:center;gap:8px;background:var(--paper);border:3px solid var(--ink);',
    'border-radius:6px;box-shadow:3px 3px 0 var(--ink);padding:10px}',
    '.bia-villb{width:28px;height:28px;border:3px solid var(--ink);border-radius:6px;background:#c9a788;flex:none}',
    '.bia-villb.ok{background:var(--accent)}',
    '.bia-villt{font-size:13px;font-weight:700}',
    '.bia-villt small{display:block;font-weight:500;color:#6b675e}',
    '.bia-ov{position:fixed;inset:0;z-index:120;background:rgba(16,16,24,.85);display:flex;align-items:center;justify-content:center;padding:18px}',
    '.bia-ovbox{background:#F4EAD2;border:4px solid #2C2C2C;border-radius:10px;box-shadow:8px 8px 0 rgba(0,0,0,.5);max-width:94vw;max-height:94vh;display:flex;flex-direction:column;overflow:hidden}',
    '.bia-ovhead{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:3px solid #2C2C2C;font-family:var(--font-disp);font-weight:700;font-size:16px;color:#2C2C2C}',
    '.bia-ovcanvas{display:block;max-width:92vw;max-height:78vh;background:#7EC8E3}',
    '.bia-ovlegend{display:flex;flex-wrap:wrap;gap:10px;padding:8px 14px;font-size:12.5px;font-weight:600;color:#4a4438}',
    '.bia-ovdot{display:inline-block;width:10px;height:10px;border-radius:50%;border:2px solid #2C2C2C;margin-right:4px;vertical-align:-1px}'
  ].join('');

  function inject() {
    if (document.getElementById('bia-map-css')) return;
    var st = document.createElement('style');
    st.id = 'bia-map-css';
    st.textContent = MAP_CSS;
    document.head.appendChild(st);
  }

  var ZONE_BG = { forest: '#6DBE45', cave: '#5a5a6e', snow: '#EAF4FA', volcano: '#7a3b2e', village: '#E8871E', beach: '#46B5A5', lab: '#B0468C' };

  function MapUI(container, opts) {
    inject();
    this.opts = opts;
    this.state = opts.saveState;
    this.el = document.createElement('div');
    this.el.className = 'bia-mappanel';
    var self = this;

    var revs = GB.srs.revengeList(this.state.srs, Date.now());
    var revByZone = {};
    revs.forEach(function (r) {
      var q = GB.questions.byId(r.qid);
      if (q) {
        var z = q.zone;
        revByZone[z] = (revByZone[z] || 0) + 1;
      }
    });

    var zones = GB.quests.ZONES.map(function (z) {
      var locked = !GB.quests.isUnlocked(z, self.state.stars);
      var rev = revByZone[z.id] || 0;
      var badge = locked
        ? '<span class="bia-badge lock">需 ' + z.starNeed + ' ⭐</span>'
        : (rev > 0 ? '<span class="bia-badge rev">复仇词兽 ×' + rev + '</span>' : '<span class="bia-badge go">可探索</span>');
      return '<div class="bia-zonecard' + (locked ? ' locked' : '') + '" data-zone="' + z.id + '">' +
        '<div class="bia-zico" style="background:' + (ZONE_BG[z.id] || '#999') + '"></div>' +
        '<div class="bia-zname">' + z.name + '</div>' +
        '<div class="bia-zdesc">' + z.desc + (z.id === 'village' ? ' · 🧱 石堆×4' : '') + '</div>' +
        '<div class="bia-zbadge">' + badge + '</div></div>';
    }).join('');

    /* Boss 塔：20⭐ 解锁的限时闯塔（伪装的模拟考） */
    var towerUnlocked = self.state.stars >= 20;
    var towerCard = '<div class="bia-zonecard' + (towerUnlocked ? '' : ' locked') + '" id="bia-towercard">' +
      '<div class="bia-zico" style="background:#2d1b4e"></div>' +
      '<div class="bia-zname">🗼 词兽之塔</div>' +
      '<div class="bia-zdesc">限时闯塔 · 混合题型模拟考</div>' +
      '<div class="bia-zbadge">' + (towerUnlocked ? '<span class="bia-badge go">冲塔！</span>' : '<span class="bia-badge lock">需 20 ⭐</span>') + '</div></div>';

    var village = GB.quests.buildingFromWalls(this.state.walls);
    this.state.village = village;
    var wallP = function (pid) { return (self.state.walls[pid] || []).length; };
    var vill = [
      { k: 'smithy', n: '铁匠铺 Smithy', s: '已修复 ✓' },
      { k: 'library', n: '图书馆 Library', s: wallP('bridge') + ' / 12 砖' },
      { k: 'post', n: '邮局 Post Office', s: wallP('letter') + ' / 12 砖' },
      { k: 'ship', n: '大船 The Ship', s: village.ship ? '可以回家啦！' : '修完两堵墙解锁' }
    ].map(function (b) {
      var ok = !!village[b.k];
      return '<div class="bia-villcard"><div class="bia-villb' + (ok ? ' ok' : '') + '"></div>' +
        '<div class="bia-villt">' + b.n + '<small>' + b.s + '</small></div></div>';
    }).join('');

    this.el.innerHTML =
      '<div class="bia-maphead">' +
      '<div class="bia-maptitle">🗺 世界地图 World Map</div>' +
      '<div><span class="bia-maptitle" style="font-size:16px">⭐ ' + this.state.stars + ' / 60 · Lv.' + this.state.level + '</span> ' +
      '<button class="bia-mapbtn2" id="bia-map-overview">🖼 看全岛</button> ' +
      '<button class="bia-mapbtn2 go" id="bia-map-back">← 回到小岛</button></div></div>' +
      '<div class="bia-zones">' + zones + towerCard + '</div>' +
      '<div class="bia-villhead">🏠 村庄重建 Village Rebuild</div>' +
      '<div class="bia-villgrid">' + vill + '</div>';

    container.appendChild(this.el);

    this.el.querySelectorAll('.bia-zonecard').forEach(function (card) {
      if (card.classList.contains('locked')) {
        // 锁区也给反馈：说明差多少星星、怎么获得（QA：点了完全没反应）
        card.style.cursor = 'pointer';
        card.onclick = function () {
          var zid = card.dataset.zone;
          var z = GB.quests.zoneById(zid);
          var need = z ? z.starNeed : 0;
          var msg = '🔒 ' + (z ? z.name : '这里') + ' 需要 ' + need + ' ⭐（现在 ' + self.state.stars + ' ⭐）\n答对词兽、修好石墙都能获得星星';
          var app = root.GB && root.GB.app;
          if (app && app.celebrate) app.celebrate('🔒 需要 ' + need + ' ⭐ 才能去' + (z ? ' ' + z.name : '') + '（现在 ' + self.state.stars + ' ⭐）', 3200);
          else alert(msg);
        };
        return;
      }
      if (card.id === 'bia-towercard') {
        card.onclick = function () {
          self.close();
          new GB.towerui.TowerUI(document.getElementById('game'), { saveState: self.state });
        };
        return;
      }
      card.onclick = function () { self.opts.onZone && self.opts.onZone(card.dataset.zone); };
    });
    this.el.querySelector('#bia-map-back').onclick = function () { self.close(); };
    this.el.querySelector('#bia-map-overview').onclick = function () { self._openOverview(); };
  }

  /* 全岛俯瞰：把烘焙好的整张地形画布缩放到弹层，叠加区域标记与玩家位置 */
  MapUI.prototype._openOverview = function () {
    var app = root.GB && root.GB.app;
    var world = app && app.world;
    var baked = world && world._baked;
    if (!baked) { alert('地图还没准备好，先走走看吧！'); return; }
    var cv = baked.canvas;
    var scale = Math.min(window.innerWidth * 0.9 / cv.width, window.innerHeight * 0.76 / cv.height);

    var ov = document.createElement('div');
    ov.className = 'bia-ov';
    ov.innerHTML = '<div class="bia-ovbox">' +
      '<div class="bia-ovhead"><span>🖼 方块岛全貌 · Block Island</span>' +
      '<button class="bia-mapbtn2" id="bia-ov-close">✕ 关闭</button></div>' +
      '<canvas class="bia-ovcanvas"></canvas>' +
      '<div class="bia-ovlegend"></div></div>';
    document.body.appendChild(ov);

    var canvas = ov.querySelector('canvas');
    canvas.width = Math.round(cv.width * scale);
    canvas.height = Math.round(cv.height * scale);
    var ctx = canvas.getContext('2d');
    ctx.drawImage(cv, 0, 0, canvas.width, canvas.height);

    // 世界坐标 → 烘焙画布坐标（与渲染器同一套等距公式）
    function toOv(wx, wz) {
      var elev = Math.floor(world.findGroundY(wx, wz));
      var sx = ((wx - wz) * 32 + baked.OX) * scale;
      var sy = ((wx + wz) * 16 - elev * 14 + baked.OY) * scale;
      return { x: sx, y: sy };
    }

    var legend = [];
    var ZC = { village: '#E8871E', forest: '#6DBE45', beach: '#46B5A5', cave: '#5a5a6e', snow: '#8FD0EC', volcano: '#C7503A', lab: '#B0468C' };
    GB.quests.ZONES.forEach(function (z) {
      var p = toOv(z.center[0], z.center[1]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = ZC[z.id] || '#999';
      ctx.fill();
      ctx.strokeStyle = '#2C2C2C';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.font = 'bold 13px "PingFang SC",sans-serif';
      ctx.fillStyle = '#2C2C2C';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = 3;
      ctx.strokeText(z.name, p.x, p.y - 12);
      ctx.fillText(z.name, p.x, p.y - 12);
      legend.push('<span><span class="bia-ovdot" style="background:' + (ZC[z.id] || '#999') + '"></span>' + z.name + '</span>');
    });

    // Boss 塔（地图外东侧）
    var towerPos = toOv(21, 21);
    ctx.beginPath(); ctx.arc(towerPos.x, towerPos.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#2d1b4e'; ctx.fill(); ctx.strokeStyle = '#2C2C2C'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#2C2C2C';
    ctx.strokeText('🗼 词兽之塔', towerPos.x, towerPos.y - 14);
    ctx.fillText('🗼 词兽之塔', towerPos.x, towerPos.y - 14);

    // 修墙石堆（金色方块标记，帮助找到村庄里的 4 处石堆）
    try {
      (world.wallSpots || []).length;
      var wspots = (app && app.wallSpots) || [];
      wspots.forEach(function (sp) {
        var q = toOv(sp.pos[0], sp.pos[1]);
        ctx.fillStyle = '#F5C542';
        ctx.strokeStyle = '#2C2C2C'; ctx.lineWidth = 2;
        ctx.fillRect(q.x - 5, q.y - 5, 10, 10);
        ctx.strokeRect(q.x - 5, q.y - 5, 10, 10);
      });
      if (wspots.length) {
        var wv = toOv(GB.quests.VILLAGE_CENTER[0], GB.quests.VILLAGE_CENTER[1]);
        ctx.font = 'bold 12px "PingFang SC",sans-serif';
        ctx.fillStyle = '#2C2C2C';
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3;
        ctx.strokeText('🧱 石堆 ×' + wspots.length, wv.x, wv.y + 26);
        ctx.fillText('🧱 石堆 ×' + wspots.length, wv.x, wv.y + 26);
      }
    } catch (e) {}

    // 玩家位置（发光点）
    var pp = toOv(world.player.position.x, world.player.position.z);
    var pulse = 1 + 0.25 * Math.sin(Date.now() / 260);
    ctx.beginPath(); ctx.arc(pp.x, pp.y, 5.5 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = '#FFD84D'; ctx.fill();
    ctx.strokeStyle = '#2C2C2C'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.font = 'bold 12px "PingFang SC",sans-serif';
    ctx.strokeText('你在这里', pp.x, pp.y + 18);
    ctx.fillText('你在这里', pp.x, pp.y + 18);

    ov.querySelector('.bia-ovlegend').innerHTML = legend.join('') +
      '<span style="margin-left:auto;color:#8a7a5a">⭐ 星星来自答对词兽与修墙</span>';

    ov.querySelector('#bia-ov-close').onclick = function () { ov.remove(); };
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
  };

  MapUI.prototype.close = function () {
    if (this.el && this.el.parentNode) this.el.parentNode.removeChild(this.el);
  };

  GB.mapui = { MapUI: MapUI };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
