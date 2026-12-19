/* 方块岛大冒险 · 应用主入口
 * 装配：world + beast + battleui + wall + map + save + srs + tts
 * 依赖顺序：questions → srs → progress → quests → world → beast → battleui → tts → wall → mapui → app
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  function App(container) {
    this.container = container;
    this.state = GB.save.load(Date.now());
    GB.save.save(this.state);
    if (this.state.settings && this.state.settings.tts === false) GB.tts.setEnabled(false);

    // 3D 世界（村庄中心传给世界用于建筑/出生点摆放）
    this.world = new GB.world.World(container, { joystick: true, villageCenter: GB.quests.VILLAGE_CENTER });
    this.hud = new GB.bui.HUD(container, this.state, this.world);

    // 自定义词表合并入题池
    this.refreshCustom();

    // 区域状态（当前所在区 + 词兽）
    this.beasts = [];
    this.currentZone = null;
    this.activeBattleUI = null;
    this.activeBeast = null;

    // 进入玩家出生区域：村庄（修墙区）
    this.enterZone('village');

    var self = this;
    // 世界帧循环钩子：更新词兽
    this.world.onFrame = function (dt) {
      self.beasts.forEach(function (b) { b.update(dt); });
    };

    // 初始提示
    this.introTip();

    // 自由建造模式（DESIGN.md：零题目游乐场）
    this.buildMode = new GB.build.BuildMode(this);

    // 新手引导（前 10 分钟纯游玩：金币/宝箱/长者，完成前词兽沉睡、不出题目）
    this.tut = GB.onboard.ensure(this.state);
    this.onboard = GB.onboard; // 【QA 修复】此前缺失导致 unlockedNow TypeError，解锁永不触发
    this._dailyRefresh();
    this._onboardSprites = this._setupOnboardWorld();
    this._syncWeapon();
    this._refreshBuildBtn();
    this._hudChip = this._makeHudChip();
    this._refreshHudChip();
    // 开场三幕故事（首次进入，可跳过，不阻塞玩法）
    this._bindElderTap();
    if (GB.story) { try { GB.story.maybeShowIntro(this); } catch (e) { console.warn('story intro failed', e); } }

    // 键盘快捷键：M 开地图 · B 切建造（键盘玩家的 HUD 按钮等价物）
    var selfKeys = this;
    // 世界暂停时（战斗/面板）仍推进战斗计时，避免引信冻结
    this.world.onPauseFrame = function (dt) { selfKeys._battleTick(dt); };
    this._hotkeyHandler = function (e) {
      // 战斗中：Escape 逃跑（给孩子一个出口，防止不会答就卡死）
      if (selfKeys.activeBattleUI) {
        if (e.key === 'Escape') {
          e.preventDefault();
          try { selfKeys.activeBattleUI.battle.escaped(); } catch (err) {}
        }
        return;
      }
      if (selfKeys._mapOpen) return; // 面板已开时不抢键
      var k = e.key.toLowerCase();
      if (k === 'm') { selfKeys.openMap(); e.preventDefault(); }
      else if (k === 'h') { selfKeys.openHelp(); e.preventDefault(); }
      else if (k === 'b') { selfKeys.toggleBuild(); e.preventDefault(); }
    };
    window.addEventListener('keydown', this._hotkeyHandler);

    // 25 分钟休息提醒（DESIGN.md：对齐注意力 + 护眼）
    this.playMs = 0;
    this.restShownAt = 0;

    GB.app = this;
  }

  /* 战斗计时（引信/COMBO）：世界暂停时也要跑，否则引信会冻结 → 软锁 */
  App.prototype._battleTick = function (dt) {
    if (this.activeBattleUI && this.activeBattleUI.battle) {
      this.activeBattleUI.battle.tick(dt);
      this.activeBattleUI.updateFuse();
    }
  };

  /* 开场提示文案（纯函数：按新手是否解锁给不同引导，可单测） */
  App.prototype.introTipBody = function (state) {
    var locked = !GB.onboard.unlocked(state);
    return locked
      ? '先找 🧙 长者对话 · 捡金币 · 开宝箱<br>完成后武器充能，词兽就会苏醒'
      : '走近词兽开始战斗 · 走到石墙修墙 · 点右上角 🗺 看地图';
  };

  App.prototype.introTip = function () {
    var self = this;
    var tip = document.createElement('div');
    tip.style.cssText = 'position:absolute;left:50%;top:18%;transform:translateX(-50%);z-index:50;' +
      'background:rgba(20,20,20,.88);border:3px solid #000;border-radius:8px;color:#fff;' +
      'padding:10px 18px;font-size:15px;font-weight:600;max-width:340px;text-align:center';
    var tipBody = App.prototype.introTipBody(this.state);
    tip.innerHTML = '🦜 欢迎来到方块岛！<br><span style="font-weight:400;font-size:13px;color:#ccc">' + tipBody + '</span>';
    this.container.appendChild(tip);
    setTimeout(function () {
      tip.style.transition = 'opacity .6s';
      tip.style.opacity = '0';
      setTimeout(function () { tip.remove(); }, 650);
    }, 5000);
  };

  App.prototype.refreshCustom = function () {
    if (this.state.customWords && this.state.customWords.length) {
      GB.customQuestions = GB.questions.makeCustomQuestions(this.state.customWords);
    } else {
      GB.customQuestions = [];
    }
  };

  /* ---------- 区域切换 ---------- */
  App.prototype.enterZone = function (zoneId) {
    var zone = GB.quests.zoneById(zoneId);
    if (!zone) return false;
    if (!GB.quests.isUnlocked(zone, this.state.stars)) return false;
    // 主题 / 区域故事：仅在真正进入后应用（锁区失败不消耗 lore）
    if (this.world && this.world.setZoneTheme) this.world.setZoneTheme(zoneId);
    if (GB.story) {
      var lore = GB.story.zoneLore(this.state, zoneId);
      if (lore) { var self0 = this; setTimeout(function () { self0.celebrate('📖 ' + lore); }, 600); }
    }

    // 清掉旧词兽
    this.beasts.forEach(function (b) { if (!b.dead) b.die(); });
    this.beasts = [];

    // 资源清理：旧区域的石墙 mesh、悬挂的村民任务面板（防泄漏/残留）
    this._zoneGen = (this._zoneGen || 0) + 1; // 使挂起的 mission 回调作废
    if (this.wallSpots) {
      this.wallSpots.forEach(function (s) { if (s.mesh && s.mesh.remove) s.mesh.remove(); });
      this.wallSpots = null;
    }
    if (this._missionUI) { this._missionUI.close(); this._missionUI = null; }

    // 村庄区：显示修墙入口提示，不刷怪（或少量怪）
    var self = this;
    if (zone.id === 'village') {
      this.zoneMode = 'village';
      this.hud.setZone('🏠 ' + zone.name);
      // 村庄里的"石墙"交互物：靠近自动开修墙面板（位置相对村庄中心，已对照地形验证在岸上）
      var vc = GB.quests.VILLAGE_CENTER;
      // 每堵墙两端各一处石堆（共 4 处）——更显眼，也像"一段塌了的墙"
      var layout = [
        { p: 0, dx: -4 }, { p: 0, dx: -2 },
        { p: 1, dx: 2 }, { p: 1, dx: 4 }
      ];
      this.wallSpots = layout.map(function (L) {
        var p = GB.questions.CLOZE_PASSAGES[L.p];
        var wx = vc[0] + L.dx, wz = vc[1] + 5;
        if (self.world.terrain.heightAt(wx, wz) < 0.55) { wz = vc[1] + 4; }
        var done = (self.state.walls[p.id] || []).length >= 12;
        return {
          passage: p,
          pos: [wx, wz],
          done: done,
          mesh: self._makeWallMesh(wx, wz, done)
        };
      });
      // 引导玩家去墙
      this.wallsDoneCount = (this.state.walls[GB.questions.CLOZE_PASSAGES[0].id] || []).length;
    } else {
      this.zoneMode = 'battle';
      this.hud.setZone(zone.name);
      this.wallSpots = null;
      // 刷词兽
      var allQ = GB.questions.QUESTIONS.concat(GB.customQuestions || []);
      this.beasts = GB.beast.spawnZoneBeasts(
        this.world, zone, allQ, this.state.srs, Date.now(),
        function (beast) { self.startBattle(beast); },
        zone.id === 'volcano' ? 2 : 3, this.state.stats,
        function () { self.celebrate('😴 词兽还在沉睡…先完成新手任务唤醒武器！'); }
      );
      this._applyDormant();
      // 海滩区：村民语音求助（PET 听力练习）——新手期不出题目
      if (zone.id === 'beach' && !this._missionOpen && GB.onboard.unlocked(this.state)) {
        this._missionOpen = true;
        var selfM = this;
        var zoneGen = ++this._zoneGen; // 区域代际：快速切区后旧回调作废
        setTimeout(function () {
          selfM._missionOpen = false;
          if (selfM._zoneGen !== zoneGen) return;           // 已切走
          if (selfM.zoneMode !== 'battle') return;           // 状态已变
          if (selfM.currentZone || zone.id !== 'beach') {    // 仍在海滩
            var mUI = new GB.mission.MissionUI(selfM.container, {
              saveState: selfM.state,
              onComplete: function () { selfM.hud.update(); }
            });
            selfM._missionUI = mUI;
          }
        }, 2500);
      }
    }

    // 传送玩家到区域中心附近（落点螺旋搜索最近的陆地，绝不落在水里）
    var c = zone.center;
    var dropX = c[0], dropZ = c[1] + 4;
    if (this.world.terrain.heightAt(dropX, dropZ) < 0.55) dropZ = c[1] - 4;
    var found = null;
    for (var rr = 0; rr <= 8 && !found; rr += 1) {
      for (var aa = 0; aa < Math.PI * 2; aa += Math.PI / 8) {
        var sx = Math.round(dropX + Math.sin(aa) * rr);
        var sz = Math.round(dropZ + Math.cos(aa) * rr);
        if (this.world.terrain.heightAt(sx, sz) >= 0.55) { found = [sx, sz]; break; }
      }
    }
    if (found) this.world.player.position.set(found[0], 0, found[1]);

    this.currentZone = zone;
    // 复仇词兽来袭提醒（该区有复仇怪时）
    if (this.zoneMode === 'battle') {
      var revCount = this.beasts.filter(function (b) { return b.revenge; }).length;
      if (revCount > 0) this.revBanner('🔥 ' + revCount + ' 只复仇词兽正在等你报仇！');
    }
    return true;
  };

  App.prototype.revBanner = function (text) {
    var b = document.createElement('div');
    b.className = 'bia-revbanner';
    b.textContent = text;
    this.container.appendChild(b);
    setTimeout(function () {
      b.style.transition = 'opacity .5s';
      b.style.opacity = '0';
      setTimeout(function () { b.remove(); }, 550);
    }, 3200);
  };

  App.prototype._makeWallMesh = function (x, z) {
    // 2D 版：石墙堆由 world.addWallProp 绘制（返回带 remove() 的句柄）
    return this.world.addWallProp(x, z);
  };

  /* ---------- 玩法帮助面板（给孩子的操作说明） ---------- */
  App.prototype.openHelp = function () {
    if (this._helpEl) { this._helpEl.remove(); this._helpEl = null; return; }
    var rows = [
      ['👣', '走路', '按住屏幕拖动（出现摇杆）· 键盘 WASD / 方向键'],
      ['🪙', '捡金币', '走过去自动吸过来 · 金币每天刷新'],
      ['🎁', '开宝箱', '走到宝箱旁边自动打开（+5 金币）'],
      ['🧙', '找长者', '走近自动说话 · 点他本人可以再听一句'],
      ['🧱', '修石墙', '走到村庄石堆自动弹完形填空，答对 12 空修好一堵'],
      ['👾', '打词兽', '走近自动开打 · 点下面词块或按 1/2/3/4 · Esc 逃跑'],
      ['🗺', '看地图', '右上角地图 / 按 M · 灰的区域是锁住的'],
      ['🏗', '自由建造', '右上角建造 / 按 B · 选颜色 → 放砖（1 金币）'],
      ['🎯', '跟着任务走', '屏幕顶部任务卡一直告诉你下一步 · 点它开地图']
    ];
    var el = document.createElement('div');
    el.style.cssText = 'position:absolute;inset:0;z-index:93;background:rgba(12,12,20,.78);display:flex;' +
      'align-items:center;justify-content:center;padding:16px';
    el.innerHTML = '<div style="background:#F7EDD3;border:4px solid #2C2C2C;border-radius:10px;' +
      'box-shadow:8px 8px 0 rgba(0,0,0,.4);max-width:520px;width:94%;max-height:88%;overflow:auto;padding:18px 20px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">' +
      '<div style="font-family:Fredoka,sans-serif;font-weight:800;font-size:20px;color:#2C2C2C">❓ 怎么玩</div>' +
      '<button id="bia-help-close" style="font-family:Fredoka,sans-serif;font-weight:700;font-size:16px;' +
      'padding:6px 14px;background:#E8871E;color:#fff;border:3px solid #2C2C2C;border-radius:8px;' +
      'box-shadow:3px 3px 0 #2C2C2C;cursor:pointer">知道了</button></div>' +
      rows.map(function (r) {
        return '<div style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:2px dashed rgba(90,70,40,.25)">' +
          '<div style="font-size:22px;line-height:1">' + r[0] + '</div>' +
          '<div><div style="font-weight:800;font-size:15px;color:#2C2C2C">' + r[1] + '</div>' +
          '<div style="font-size:13.5px;color:#5a5142;font-weight:600">' + r[2] + '</div></div></div>';
      }).join('') + '</div>';
    this.container.appendChild(el);
    this._helpEl = el;
    var self = this;
    el.querySelector('#bia-help-close').onclick = function () { el.remove(); self._helpEl = null; };
    el.onclick = function (e) { if (e.target === el) { el.remove(); self._helpEl = null; } };
  };

  /* ---------- 每日刷新：金币第二天重新出现（避免"金币捡完就没事做"） ---------- */
  App.prototype._dailyRefresh = function () {
    var today = new Date().toISOString().slice(0, 10);
    var t = this.tut;
    if (t.coinDay !== today) {
      t.coinDay = today;
      t.picked = {};   // 金币重新刷出（宝箱不刷新，一次性奖励）
      GB.save.save(this.state);
    }
  };

  /* ---------- 武器：解锁后装备木剑 ---------- */
  App.prototype._syncWeapon = function () {
    if (this.world && this.world.player) this.world.player.armed = GB.onboard.unlocked(this.state);
    this._updateWeaponBadge();
  };

  App.prototype._updateWeaponBadge = function () {
    var el = this.container.querySelector('#bia-weapon');
    if (!el) {
      el = document.createElement('div');
      el.id = 'bia-weapon';
      el.style.cssText = 'position:absolute;left:26px;bottom:176px;z-index:41;pointer-events:none;background:rgba(20,20,20,.82);' +
        'border:3px solid #000;border-radius:8px;color:#fff;padding:4px 10px;font-size:13px;font-weight:700';
      this.container.appendChild(el);
    }
    var armed = GB.onboard.unlocked(this.state);
    el.textContent = armed ? '⚔️ 木剑 Lv.' + this.state.level : '⚔️ 未装备';
    el.style.opacity = armed ? '1' : '.55';
  };

  /* ---------- 主线任务：当前该干什么 ---------- */
  App.prototype.objective = function (state) {
    var s = state || this.state;
    if (!GB.onboard.unlocked(s)) {
      var p = GB.onboard.progress(s);
      return { icon: '🧭', text: '新手任务：长者 ' + (p.npc ? '✓' : '') + ' · 金币 ' + p.coins + '/' + p.coinsGoal + ' · 宝箱 ' + p.chests + '/' + p.chestsGoal, target: GB.quests.VILLAGE_CENTER };
    }
    var village = GB.quests.buildingFromWalls(s.walls);
    if (!village.library || !village.post) {
      var done = (village.library ? 1 : 0) + (village.post ? 1 : 0);
      var target = GB.quests.VILLAGE_CENTER;
      if (this.wallSpots) {
        var p0 = this.world ? this.world.player.position : null;
        var best = null, bestD = Infinity;
        this.wallSpots.forEach(function (sp) {
          if (sp.done) return;
          var d = p0 ? Math.hypot(p0.x - sp.pos[0], p0.z - sp.pos[1]) : 0;
          if (d < bestD) { bestD = d; best = sp; }
        });
        if (best) target = best.pos;
      }
      return { icon: '🧱', text: '主线：修复村庄石墙 ' + done + '/2（走到石堆旁答题）', target: target };
    }
    if (s.stars < 20) {
      return { icon: '⭐', text: '主线：打词兽攒星星 ' + s.stars + '/20（词塔需要 20⭐）', target: GB.quests.zoneById('forest').center };
    }
    return { icon: '🗼', text: '主线：挑战词兽之塔（地图右下角）', target: null };
  };

  /* 任务指引箭头：指向当前目标（屏幕底部旋转箭头） */
  App.prototype._updateWaypoint = function () {
    var obj = this.objective(this.state);
    var el = this.container.querySelector('#bia-waypoint');
    if (!obj.target || this.activeBattleUI || this._mapOpen) {
      if (el) el.style.display = 'none';
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = 'bia-waypoint';
      el.style.cssText = 'position:absolute;left:50%;bottom:120px;transform:translateX(-50%);z-index:39;' +
        'color:#FFD84D;font-size:30px;text-shadow:0 0 6px #000,2px 2px 0 #000;pointer-events:none;transition:opacity .3s';
      el.textContent = '➤';
      this.container.appendChild(el);
    }
    var p = this.world.player.position;
    var dx = obj.target[0] - p.x, dz = obj.target[1] - p.z;
    if (Math.hypot(dx, dz) < 4) { el.style.display = 'none'; return; }
    var sx = dx - dz, sy = dx + dz;
    var ang = Math.atan2(sy, sx) * 180 / Math.PI - 90;
    el.style.display = 'block';
    el.style.transform = 'translateX(-50%) rotate(' + ang.toFixed(0) + 'deg)';
  };

  /* ---------- 新手引导 ---------- */
  /* 长者说话（QA：2.2 秒就消失，走到面前已看不到 → 5.2 秒 + 可点击重听） */
  App.prototype._elderSay = function (first) {
    if (!GB.story) return;
    var lines = GB.story.STORY.elder;
    var line = first ? lines.first : lines.more[(this._elderIdx = ((this._elderIdx || 0) + 1) % lines.more.length)];
    this.celebrate('🧙 长者：' + line, 5200);
    this._elderLastAt = Date.now();
  };

  /* 点击/轻触长者：重听一句（不需要精确点击，靠近即可） */
  App.prototype._bindElderTap = function () {
    var self = this;
    var startX = 0, startY = 0, downAt = 0;
    this.container.addEventListener('pointerdown', function (e) {
      startX = e.clientX; startY = e.clientY; downAt = Date.now();
    }, { passive: true });
    this.container.addEventListener('pointerup', function (e) {
      // 轻点（位移小、时间短）且目标不是 UI
      if (Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY) > 12) return;
      if (Date.now() - downAt > 600) return;
      if (e.target && e.target.tagName === 'BUTTON') return;
      var npc = self._onboardSprites && self._onboardSprites.npc;
      if (!npc) return;
      // ① 直接点到长者身上（画面坐标 ±70px）→ 说话
      var sc = self.world.screenOf(npc.position.x, npc.position.z, npc.position.y);
      var dxp = e.clientX - sc.sx, dyp = e.clientY - (sc.sy - 40);
      if (dxp * dxp + dyp * dyp < 70 * 70) { self._elderSay(false); return; }
      // ② 否则：玩家已经站在长者身边（2.2 格内）也算
      var p = self.world.player.position;
      if (Math.hypot(p.x - npc.position.x, p.z - npc.position.z) < 2.2) self._elderSay(false);
    }, { passive: true });
  };

  App.prototype._setupOnboardWorld = function () {
    var world = this.world, v = GB.quests.VILLAGE_CENTER, self_state = this.state;
    var managed = { coins: [], chests: [], npc: null };
    var fc = (GB.quests.zoneById('forest') || { center: [-8, -9] }).center;
    var plan = GB.onboard.planCoins(this.world.terrain, v, fc, 26, [v[0], v[1] + 4]);
    plan.forEach(function (c) {
      if (GB.onboard.isPicked(self_state, c.x, c.z)) return; // 已拾取的不再刷新（防刷资源）
      var o = { type: 'coin', gold: Math.random() < 0.18, position: { x: c.x, y: Math.max(0.35, c.y), z: c.z }, phase: Math.random() * 6.28, taken: false };
      world.scene.add(o);
      managed.coins.push(o);
    });
    var chestPlan = GB.onboard.planChests(this.world.terrain, v, GB.quests.ZONES.filter(function (z) { return z.id !== 'village'; }).map(function (z) { return z.center; }));
    chestPlan.forEach(function (c) {
      var spot = [c.x, c.z];
      if (world.findGroundY(c.x, c.z) < 0.8) {
        for (var r = 1; r <= 5 && spot[0] === c.x; r++) {
          for (var a = 0; a < Math.PI * 2; a += Math.PI / 6) {
            var sx = Math.round(c.x + Math.sin(a) * r), sz = Math.round(c.z + Math.cos(a) * r);
            if (world.findGroundY(sx, sz) >= 0.8) { spot = [sx, sz]; break; }
          }
        }
      }
      if (GB.onboard.isChestOpened(self_state, spot[0], spot[1])) { var opened = { type: 'chest', position: { x: spot[0], y: Math.max(0.35, Math.floor(world.findGroundY(spot[0], spot[1]))), z: spot[1] }, opened: true }; world.scene.add(opened); return; }
      var o = { type: 'chest', position: { x: spot[0], y: Math.max(0.35, Math.floor(world.findGroundY(spot[0], spot[1]))), z: spot[1] }, opened: false };
      world.scene.add(o);
      managed.chests.push(o);
    });
    var nx = v[0] + 1, nz = v[1] - 1;
    var npc = { type: 'npc', position: { x: nx, y: Math.max(0.35, Math.floor(world.findGroundY(nx, nz))), z: nz }, phase: Math.random() * 6.28 };
    world.scene.add(npc);
    managed.npc = npc;
    this._applyDormant();
    return managed;
  };

  App.prototype._applyDormant = function () {
    var sleep = !GB.onboard.unlocked(this.state);
    this.beasts.forEach(function (b) { b.dormant = sleep; });
  };

  App.prototype._makeHudChip = function () {
    var el = document.createElement('div');
    el.id = 'bia-tutchip';
    el.className = 'bia-tutchip';
    this.container.appendChild(el);
    return el;
  };

  App.prototype._refreshHudChip = function () {
    if (!this._hudChip) return;
    var obj = this.objective(this.state);
    this._hudChip.textContent = obj.icon + ' ' + obj.text;
    this._hudChip.style.display = 'block';
    this._hudChip.style.cursor = 'pointer';
    if (!this._hudChip._boundClick) {
      var self0 = this;
      this._hudChip._boundClick = true;
      this._hudChip.onclick = function () { self0.openMap && self0.openMap(); };
    }
  };

  App.prototype._floatText = function (text, sx, sy, gold) {
    var cv = this.world.canvas;
    if (!cv) return;
    var el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = 'position:absolute;left:' + (cv.offsetLeft + sx) + 'px;top:' + (cv.offsetTop + sy) +
      'px;z-index:60;pointer-events:none;font-family:Fredoka,sans-serif;font-weight:800;font-size:' +
      (gold ? 22 : 17) + 'px;color:' + (gold ? '#FFD84D' : '#FFF3B0') +
      ';text-shadow:2px 2px 0 #1a1a1a;transition:transform .6s ease-out,opacity .6s ease-out';
    this.container.appendChild(el);
    requestAnimationFrame(function () {
      el.style.transform = 'translateY(-34px)';
      el.style.opacity = '0';
    });
    setTimeout(function () { el.remove(); }, 700);
  };

  App.prototype._onboardTick = function () {
    // 解锁后仍然可以捡金币/开宝箱（只是不再计入新手任务进度）
    var p = this.world.player.position;
    var self = this;
    var touched = false;
    var now = Date.now();
    this._onboardSprites.coins.forEach(function (c) {
      if (c.taken) return;
      var dx = p.x - c.position.x, dz = p.z - c.position.z;
      var dist = Math.sqrt(dx * dx + dz * dz);
      // 磁铁：2.6 格内金币被吸过来
      if (dist < 2.0 && dist > 0.6) {
        var pull = Math.min(9 * (0.06 + 0.04), 9) * 0.016; // 每帧吸附步进
        c.position.x += dx * pull * 34;
        c.position.z += dz * pull * 34;
      }
      if (dist < 0.75) {
        c.taken = true;
        self.world.scene.remove(c);
        GB.onboard.markPicked(self.state, c.position.x, c.position.z);
        var gain = c.gold ? 3 : 1;
        self.state.coins += gain;
        if (!GB.onboard.unlocked(self.state)) self.tut.coins += gain;
        touched = true;
        // 连击音阶
        if (now - (self._lastCoinAt || 0) < 1500) self._coinStep = (self._coinStep || 0) + 1;
        else self._coinStep = 0;
        self._lastCoinAt = now;
        if (GB.sfx) GB.sfx.SFX.coin(self._coinStep);
        // 飘字
        var sc = self.world.screenOf(c.position.x, c.position.z, c.position.y);
        self._floatText('+' + gain, sc.sx, sc.sy - 26, c.gold);
      }
    });
    this._onboardSprites.chests.forEach(function (c) {
      if (c.opened) return;
      var dx = p.x - c.position.x, dz = p.z - c.position.z;
      if (Math.sqrt(dx * dx + dz * dz) < 1.3) {
        c.opened = true;
        GB.onboard.markChestOpened(self.state, c.position.x, c.position.z);
        self.state.coins += 5;
        if (!GB.onboard.unlocked(self.state)) self.tut.chests += 1;
        touched = true;
        if (GB.sfx) GB.sfx.SFX.chest();
        self.celebrate('🎁 宝箱开启：+5 金币！');
      }
    });
    var npc = this._onboardSprites.npc;
    // 首次：走近触发引导对话；之后：每次靠近（9 秒冷却）都能再聊一句
    if (npc && this.tut.npc && Date.now() - (this._elderLastAt || 0) > 9000) {
      var dEn = Math.hypot(p.x - npc.position.x, p.z - npc.position.z);
      if (dEn < 2.0) this._elderSay(false);
    }
    if (npc && !this.tut.npc) {
      var dxn = p.x - npc.position.x, dzn = p.z - npc.position.z;
      if (Math.sqrt(dxn * dxn + dzn * dzn) < 1.8) {
        this.tut.npc = true;
        touched = true;
        if (GB.sfx) GB.sfx.SFX.chest();
        this._elderSay(true);
      }
    }
    if (touched) {
      GB.save.save(this.state);
      this.hud.update();
      this._refreshHudChip();
      if (this.onboard.unlockedNow(this.state, Date.now())) this._unlockCeremony();
    }
  };

  App.prototype._unlockCeremony = function () {
    var self = this;
    // 全屏金色闪光 + 轻微缩放（仪式感）
    var flash = document.createElement('div');
    flash.style.cssText = 'position:absolute;inset:0;z-index:96;pointer-events:none;background:radial-gradient(circle at 50% 45%, rgba(255,230,140,.95), rgba(255,200,80,.55) 45%, rgba(255,190,60,0) 75%);opacity:0;transition:opacity .28s';
    this.container.appendChild(flash);
    requestAnimationFrame(function () { flash.style.opacity = '1'; });
    setTimeout(function () { flash.style.transition = 'opacity .7s'; flash.style.opacity = '0'; }, 380);
    setTimeout(function () { flash.remove(); }, 1200);
    this.celebrate('⚔️ 武器充能完成！词兽苏醒了——去战斗吧！');
    if (GB.sfx) GB.sfx.SFX.levelup();
    this._refreshHudChip();
    this._syncWeapon();
    this._applyDormant();
    if (GB.achievements) GB.achievements.check(this.state, this.container);
    GB.save.save(this.state);
    setTimeout(function () {
      if (GB.app === self) self.revBanner('🗺 打开地图选择区域，词兽在等你！');
    }, 1200);
  };

  /* 建造模式统一开关（HUD 按钮 / B 键共用） */
  /* 建造解锁条件：修好村庄两堵墙（主线第二章完成） */
  App.prototype.buildUnlocked = function () {
    var v = GB.quests.buildingFromWalls(this.state.walls);
    return !!(v.library && v.post);
  };

  App.prototype._refreshBuildBtn = function () {
    var btn = this.container.querySelector('#bia-buildbtn');
    if (!btn) return;
    var locked = !this.buildUnlocked();
    btn.textContent = locked ? '🔒 建造' : (this.buildMode && this.buildMode.active ? '⏹ 建造中' : '🧱 建造');
    btn.style.opacity = locked ? '.6' : '1';
  };

  App.prototype.toggleBuild = function () {
    if (!this.buildMode) return;
    var bm = this.buildMode;
    var btn = this.container.querySelector('#bia-buildbtn');
    if (!this.buildUnlocked()) {
      this.celebrate('🔒 建造要等村庄修好（修好两堵石墙后解锁）', 3200);
      return;
    }
    if (bm.active) {
      bm.exit();
      if (btn) btn.textContent = '🧱 建造';
    } else {
      bm.enter();
      if (btn) btn.textContent = '⏹ 建造中';
    }
  };

  /* ---------- 战斗 ---------- */
  App.prototype.startBattle = function (beast) {
    // 建造模式是零题目游乐场；新手期词兽沉睡不出题
    if (this.buildMode && this.buildMode.active) return;
    if (!GB.onboard.unlocked(this.state)) {
      if (!this._sleepHintAt || Date.now() - this._sleepHintAt > 8000) {
        this._sleepHintAt = Date.now();
        this.celebrate('😴 词兽还在沉睡…先完成新手任务唤醒武器！');
      }
      if (!beast.dead) { beast.state = 'wander'; beast.cooldownUntil = (beast._t || 0) + 5; }
      return;
    }
    if (this._pendingBattle) return; // 已在 0.45s 延迟窗口内，别重复触发
    // 防呆：残留的已结束战斗 UI（如胜利卡忘点）先结算再清理
    if (this.activeBattleUI) {
      if (this.activeBattleUI.closed || (this.activeBattleUI.battle && this.activeBattleUI.battle.state === 'done')) {
        var staleUI = this.activeBattleUI;
        var staleBeast = this.activeBeast;
        var vc = this.container.querySelector('.bia-victory');
        if (vc) vc.remove();
        if (staleUI.el && staleUI.el.parentNode) staleUI.el.parentNode.removeChild(staleUI.el);
        this.activeBattleUI = null;
        this.activeBeast = null;
        // 结算旧战斗（win：奖励/回心/成就/SRS 不能丢；escape：怪回游荡）
        if (staleBeast) {
          this.onBattleFinish(staleBeast, { result: staleUI.battle.result, rewards: staleUI.opts.rewards || GB.quests.rewards(staleBeast.zone.id, staleBeast.revenge), combo: 0 });
        }
        this.world.resume();
      } else {
        return; // 一场战斗正在进行
      }
    }
    if (!beast.question) {
      // 无题可打（区域题池空）：跳过
      beast.die();
      return;
    }
    this.activeBeast = beast;
    this.world.pause();
    // 先停住世界、让玩家看到词兽 0.45s，再弹出答题面板（QA：一进森林面板就糊上来）
    var selfDelay = this;
    if (this._battleAppearTimer) clearTimeout(this._battleAppearTimer);
    this._pendingBattle = { beast: beast, zone: beast.zone };
    var bm0 = beast.mesh.position, pp0 = this.world.player.position;
    this.world.setFocus((bm0.x + pp0.x) / 2, (bm0.z + pp0.z) / 2);
    this._battleAppearTimer = setTimeout(function () { selfDelay._openBattlePanel(); }, 450);
  };

  /* 真正创建战斗面板（延迟 0.45s 后调用，让玩家先看到词兽） */
  App.prototype._openBattlePanel = function () {
    var pending = this._pendingBattle;
    if (!pending || !pending.beast) return;
    this._pendingBattle = null;
    var beast = pending.beast;
    if (beast.dead || !beast.question) { this.world.resume(); return; }
    if (this.activeBattleUI) return; // 已有战斗
    var self = this;
    var zone = beast.zone;
    var wrongCount = this.state.srs[beast.question.id] ? this.state.srs[beast.question.id].wrong : 0;
    var battle = new GB.Battle({
      question: beast.question,
      revenge: beast.revenge,
      beastName: BEAST_NAMES[beast.kind] || 'Word Beast',
      level: this.state.level,
      hp: GB.quests.beastHp(beast.revenge, wrongCount),
      onEvent: function () {}
    });
    var rewards = GB.quests.rewards(zone.id, beast.revenge);

    // 镜头聚焦：开战即设置（战斗期间世界暂停，帧回调不再执行，不能只靠 frame 里设置）
    var bm = beast.mesh.position, pp = this.world.player.position;
    this.world.setFocus((bm.x + pp.x) / 2, (bm.z + pp.z) / 2);
    var ui = new GB.bui.BattleUI(this.container, battle, {
      beastName: BEAST_NAMES[beast.kind],
      rewards: rewards,
      onFinish: function (res) { self.onBattleFinish(beast, res); },
      onNextQuestion: function () {
        // 同一场战斗的下一题（怪没死时）
        var pool = (GB.questions.QUESTIONS.concat(GB.customQuestions || []))
          .filter(function (q) { return q.zone === zone.id; });
        var nextQ = GB.srs.pick(self.state.srs, pool, Date.now(), self.state.stats);
        if (nextQ) {
          var nextUI = self.activeBattleUI.nextQuestion(nextQ);
          if (nextUI) self.activeBattleUI = nextUI; // app 必须跟踪新 UI（否则旧引用指向已 done 的战斗）
        }
      },
      onAnswer: function (q, correct) {
        // 学习引擎核心：每答一题就落 SRS + 统计 + 存档
        GB.save.recordAnswer(self.state, q.id, q.type, correct, Date.now());
        GB.save.save(self.state);
      },
      onHeartLoss: function () {
        // 引信爆炸：掉 1 颗心（DESIGN.md 承诺的惩罚，但不致死）
        var h = GB.save.changeHearts(self.state, -1);
        GB.save.save(self.state);
        self.hud.renderHearts();
        if (h <= 0) {
          // 心见底：体力不支自动撤退（怪物回游荡+冷却，可回来重试）
          self.celebrate('😮 体力见底，先撤退补充一下！');
          battle.escaped();
        }
      }
    });
    this.activeBattleUI = ui;
    // 换题时重绑事件转发与掉心钩子到新战斗（battleui.nextQuestion 会调）
    var self4 = self;
    this._battleTracker = function (newUI) {
      var nb = newUI.battle;
      nb.onEvent = function (ev) { if (!newUI.closed) newUI.onEvent(ev); };
      // 掉心钩子直接绑进新 UI 的 opts（构造时闭包捕获 battle 变量已换，需重挂）
      newUI.opts.onHeartLoss = function () {
        var h = GB.save.changeHearts(self4.state, -1);
        GB.save.save(self4.state);
        self4.hud.renderHearts();
        if (h <= 0) {
          self4.celebrate('😮 体力见底，先撤退补充一下！');
          nb.escaped();
        }
      };
    };
    // 立即同步战斗事件到 UI（BattleUI 构造后绑定）
    battle.onEvent = function (ev) { if (!ui.closed) ui.onEvent(ev); };
  };

  var BEAST_NAMES = {
    creeper: 'Grammar Creeper 语法爬行者',
    slime: 'Spelling Slime 拼写史莱姆',
    zombie: 'Vocab Zombie 同义词僵尸',
    crab: 'Listening Crab 听力蟹',
    dragon: 'Reading Dragon 阅读魔龙'
  };

  App.prototype.onBattleFinish = function (beast, res) {
    var self = this;
    this.activeBattleUI = null;
    this.activeBeast = null;
    this.world.setFocus(null); // 立即把镜头交还玩家（不依赖下一帧）
    if (res.result === 'win') {
      beast.die();
      var rw = res.rewards;
      this.state.coins += rw.coins;
      this.state.stars += rw.stars;
      this.state.wins++;
      var leveled = GB.save.addXp(this.state, rw.xp);
      // 胜利回 1 心（正反馈，不上限）
      GB.save.changeHearts(this.state, +1);
      GB.save.save(this.state);
      this.hud.update();
      this.hud.renderHearts();
      if (GB.achievements) GB.achievements.check(this.state, this.container);
      if (leveled) { this.levelUpFx(); this._updateWeaponBadge(); if (GB.sfx) GB.sfx.SFX.levelup(); }
      // 从该区移除并重生一只新怪（保持挑战）
      setTimeout(function () {
        if (self.currentZone && self.zoneMode === 'battle' && self.beasts.length < 3) {
          self._respawnOne(self.currentZone);
        }
      }, 1500);
    } else {
      // escape：怪回到游荡 + 6 秒追击冷却（防止原地秒被抓回）
      beast.state = 'wander';
      beast.cooldownUntil = (beast._t || 0) + 6;
    }
    this.world.resume();
  };

  App.prototype._respawnOne = function (zone) {
    var allQ = GB.questions.QUESTIONS.concat(GB.customQuestions || []);
    var self = this;
    var arr = GB.beast.spawnZoneBeasts(this.world, zone, allQ, this.state.srs, Date.now(),
      function (b) { self.startBattle(b); }, 1, this.state.stats,
      function () { self.celebrate('😴 词兽还在沉睡…先完成新手任务唤醒武器！'); });
    if (arr[0]) this.beasts.push(arr[0]);
    this._applyDormant();
  };

  App.prototype.levelUpFx = function () {
    var fx = document.createElement('div');
    fx.style.cssText = 'position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);z-index:85;' +
      'font-family:Fredoka,sans-serif;font-weight:700;font-size:34px;color:#3E9B4F;' +
      'text-shadow:2px 2px 0 #000;animation:biaFloat 1.2s forwards;pointer-events:none';
    fx.textContent = 'LEVEL UP! Lv.' + this.state.level;
    this.container.appendChild(fx);
    setTimeout(function () { fx.remove(); }, 1250);
  };

  /* ---------- 修墙 ---------- */
  App.prototype.updateWallSpots = function () {
    if (!this.wallSpots) return;
    if (!GB.onboard.unlocked(this.state)) return; // 新手期不出题目
    var p = this.world.player.position;
    for (var i = 0; i < this.wallSpots.length; i++) {
      var s = this.wallSpots[i];
      var dx = p.x - s.pos[0], dz = p.z - s.pos[1];
      if (Math.sqrt(dx * dx + dz * dz) < 2.2 && !this._wallOpen) {
        this.openWall(s.passage);
        return;
      }
    }
  };

  App.prototype.openWall = function (passage) {
    if (this._wallOpen) return;
    this._wallOpen = true;
    var self = this;
    var ui = new GB.wall.WallUI(this.container, {
      passage: passage,
      saveState: this.state,
      onProgress: function (n) {
        self.hud.update();
      },
      onComplete: function (p, village) {
        self.state.village = village;
        if (self.wallSpots) self.wallSpots.forEach(function (s) { if (s.passage.id === p.id) { s.done = true; if (s.mesh && s.mesh.setDone) s.mesh.setDone(true); } });
        if (self.buildUnlocked() && !self._buildUnlockedShown) {
          self._buildUnlockedShown = true;
          setTimeout(function () { self.celebrate('🏗 村庄修好了！解锁「自由建造」——去搭你自己的房子吧', 4200); }, 2600);
        }
        self._refreshBuildBtn();
        GB.save.save(self.state);
        if (GB.achievements) GB.achievements.check(self.state, self.container);
        self.closeWall();
        self.celebrate('🎉 ' + (p.id === 'bridge' ? '图书馆修好啦！' : '邮局修好啦！'));
      }
    });
    this.wallUI = ui;
    // 玩家走开自动关（由 updateWallSpots 检测）
  };

  App.prototype.closeWall = function () {
    if (this.wallUI) { this.wallUI.close(); this.wallUI = null; }
    this._wallOpen = false;
  };

  App.prototype.celebrate = function (text, ms) {
    // 单卡替换：新庆祝卡关闭旧卡（提示互相覆盖导致信息丢失）
    if (this._celebrateEl && this._celebrateEl.parentNode) this._celebrateEl.remove();
    var c = document.createElement('div');
    c.style.cssText = 'position:absolute;left:50%;top:30%;transform:translateX(-50%);z-index:88;' +
      'background:var(--paper);border:3px solid var(--ink);border-radius:8px;box-shadow:4px 4px 0 var(--ink);' +
      'padding:12px 22px;font-family:Fredoka,sans-serif;font-weight:700;font-size:20px;color:var(--ink)';
    c.textContent = text;
    this.container.appendChild(c);
    this._celebrateEl = c;
    var self = this;
    setTimeout(function () {
      if (!c.parentNode) return;
      c.style.transition = 'opacity .5s';
      c.style.opacity = '0';
      setTimeout(function () { c.remove(); if (self._celebrateEl === c) self._celebrateEl = null; }, 550);
    }, ms || 2200);
  };

  /* ---------- 地图 ---------- */
  App.prototype.openMap = function () {
    if (this._mapOpen) return;
    this._mapOpen = true;
    var self = this;
    this.world.pause();
    var ui = new GB.mapui.MapUI(this.container, {
      saveState: this.state,
      onZone: function (zoneId) {
        var ok = self.enterZone(zoneId);
        if (ok) {
          ui.close();
          self._mapOpen = false;
          self.world.resume();
          self.celebrate('📍 ' + GB.quests.zoneById(zoneId).name);
        }
      }
    });
    this.mapUI = ui;
    var self2 = this;
    // 关闭按钮把地图关掉
    var back = ui.el.querySelector('#bia-map-back');
    var origOnclick = back.onclick;
    back.onclick = function () {
      origOnclick && origOnclick();
      self2._mapOpen = false;
      self2.world.resume();
    };
    this.mapUI = ui;
  };

  App.prototype.pauseWorld = function () { this.world.pause(); };
  App.prototype.resumeWorld = function () { this.world.resume(); };

  /* ---------- 主循环钩子（world.onFrame 已接词兽） ---------- */
  App.prototype.frame = function (dt) {
    this.beasts.forEach(function (b) { b.update(dt); });
    this.updateWallSpots();
    this._onboardTick();
    if (this.buildMode && this.buildMode.active) {
      var cell = this.buildMode.frontCell();
      this.world.setGhost({ x: cell.x, y: cell.y, z: cell.z, color: '#' + GB.build.COLORS[this.buildMode.sel].c.toString(16).padStart(6, '0') });
    } else if (this.world.setGhost) {
      this.world.setGhost(null);
    }
    if (!this._wpAt || Date.now() - this._wpAt > 150) { this._wpAt = Date.now(); this._updateWaypoint(); }
    // 25 分钟休息提醒（每 25 分钟弹一次，护眼，家长后台可关）
    if (this.state.settings.restReminder !== false) {
      this.playMs += dt * 1000;
      if (this.playMs - this.restShownAt >= 25 * 60 * 1000) {
        this.restShownAt = this.playMs;
        this.restBreak();
      }
    }
    this._battleTick(dt);
    // 镜头聚焦战斗怪（2D 等距相机）
    if (this.activeBeast && this.activeBattleUI) {
      var m = this.activeBeast.mesh.position;
      var p = this.world.player.position;
      this.world.setFocus((m.x + p.x) / 2, (m.z + p.z) / 2);
    } else {
      this.world.setFocus(null);
    }
  };

  App.prototype.restBreak = function () {
    var el = document.createElement('div');
    el.style.cssText = 'position:absolute;inset:0;background:rgba(0,0,0,.62);z-index:120;display:flex;' +
      'align-items:center;justify-content:center';
    var card = document.createElement('div');
    card.style.cssText = 'background:#FAF7F0;border:3px solid #2C2C2C;border-radius:8px;' +
      'box-shadow:4px 4px 0 #2C2C2C;padding:24px 30px;text-align:center;max-width:320px';
    card.innerHTML = '<div style="font-family:Fredoka,sans-serif;font-weight:700;font-size:24px;color:#3E9B4F">⏰ 休息一下！</div>' +
      '<div style="font-size:15px;color:#5c574d;margin:10px 0 4px;font-weight:600">你已经玩了 25 分钟啦</div>' +
      '<div style="font-size:13.5px;color:#8a857a;margin-bottom:14px">站起来看看远处，喝口水，保护眼睛 👀</div>' +
      '<button style="font-family:Fredoka,sans-serif;font-weight:600;font-size:16px;padding:10px 26px;' +
      'background:#3E9B4F;color:#fff;border:3px solid #2C2C2C;border-radius:6px;cursor:pointer;' +
      'box-shadow:4px 4px 0 #2C2C2C">休息好了，继续</button>';
    el.appendChild(card);
    this.container.appendChild(el);
    var self = this;
    this.world.pause();
    if (GB.sfx) GB.sfx.SFX.levelup();
    card.querySelector('button').onclick = function () {
      el.remove();
      self.world.resume();
    };
    // 60 秒后自动收起（不强制打断）
    setTimeout(function () { if (el.parentNode) { el.remove(); self.world.resume(); } }, 60000);
  };

  // 挂进 world.onFrame
  App.prototype._hookFrame = function () {
    var self = this;
    this.world.onFrame = function (dt) { self.frame(dt); };
  };

  GB.App = App;
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
