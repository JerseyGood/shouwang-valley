/* 方块岛大冒险 · 词兽实体（3D 世界里的怪物 AI + 战斗触发） */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  /* 词兽：区域内游荡，玩家靠近时逼近并触发战斗 */
  function Beast(world, opts) {
    this.zone = opts.zone;
    this.kind = opts.kind;               // creeper/slime/zombie/crab/dragon
    this.revenge = !!opts.revenge;
    this.question = opts.question;       // SRS pick 出的题
    this.mesh = GB.world.makeBeast(this.kind, this.revenge);
    var c = opts.center || [0, 0];
    this.mesh.position.set(c[0], world.findGroundY(c[0], c[1]), c[1]);
    world.addBeastMesh(this.mesh);
    this.world = world;
    this.state = 'wander';
    this.speed = this.revenge ? 1.4 : 0.9;
    this.wanderTarget = this._newWanderTarget();
    this.triggerDist = 2.6;
    this.onTrigger = opts.onTrigger || function () {};
    this.onSleepHint = opts.onSleepHint || null;
    this.dead = false;
    this.cooldownUntil = 0; // 战斗结束后的追击冷却（防止逃跑后瞬间被重新抓住）
    this._t = 0;
  }

  Beast.prototype._newWanderTarget = function () {
    var base = this.mesh.position;
    var r = 3.5;
    return [
      base.x + (Math.random() - 0.5) * 2 * r,
      base.z + (Math.random() - 0.5) * 2 * r
    ];
  };

  Beast.prototype.update = function (dt) {
    if (this.dead) return;
    if (this.dormant) {
      this._t += dt;
      this.mesh.position.y = Math.max(0.35, Math.floor(this.world.findGroundY(this.mesh.position.x, this.mesh.position.z))) + Math.sin(this._t * 2) * 1.5;
      // 新手期接近沉睡词兽：给提示（6 秒冷却，避免刷屏）
      var pdx = this.world.player.position.x - this.mesh.position.x;
      var pdz = this.world.player.position.z - this.mesh.position.z;
      if (Math.sqrt(pdx * pdx + pdz * pdz) < 2.4 && (!this._sleepHintAt || this._t - this._sleepHintAt > 6)) {
        this._sleepHintAt = this._t;
        if (this.onSleepHint) this.onSleepHint(this);
      }
      return;
    }
    this._t += dt;
    var now = this._t;
    var p = this.world.player.position;
    var m = this.mesh.position;
    var dx = p.x - m.x, dz = p.z - m.z;
    var dist = Math.sqrt(dx * dx + dz * dz);

    // 复仇光环脉动
    if (this.mesh.userData.aura) {
      var s = 1 + Math.sin(this._t * 4) * 0.08;
      this.mesh.userData.aura.scale.set(s, s, s);
    }
    // 怪物上下浮动 + 身体小幅摆动（生命感）
    this.mesh.userData.body.position.y = this.mesh.userData.body.userData.baseY || this.mesh.userData.body.position.y;
    var bob = Math.sin(this._t * 3) * 0.06;
    this.mesh.position.y = this.world.findGroundY(m.x, m.z) + bob;

    if (this.state === 'wander') {
      // 游荡走向目标点（不允许走进水里：目标块高度 < 0.55 则换目标）
      var tdx = this.wanderTarget[0] - m.x, tdz = this.wanderTarget[1] - m.z;
      var tdist = Math.sqrt(tdx * tdx + tdz * tdz);
      if (tdist < 0.4 || this.world.findGroundY(this.wanderTarget[0], this.wanderTarget[1]) < 0.55) {
        this.wanderTarget = this._newWanderTarget();
      }
      else {
        var nx1 = m.x + (tdx / tdist) * this.speed * 0.5 * dt;
        var nz1 = m.z + (tdz / tdist) * this.speed * 0.5 * dt;
        if (this.world.findGroundY(nx1, nz1) >= 0.55) { m.x = nx1; m.z = nz1; }
        else this.wanderTarget = this._newWanderTarget();
      }
      this.mesh.rotation.y = Math.atan2(tdx, tdz) + Math.PI;
      // 冷却期（刚结束战斗的怪几秒内不再追玩家）
      if (this.cooldownUntil && now < this.cooldownUntil) return;
      // 玩家进入警戒半径 → 逼近（但自己在水里则只换目标不追）
      if (dist < 6 && this.world.findGroundY(m.x, m.z) >= 0.55) this.state = 'chase';
    } else if (this.state === 'chase') {
      if (dist > 9) { this.state = 'wander'; return; }
      if (this.cooldownUntil && now < this.cooldownUntil) { this.state = 'wander'; return; }
      if (dist > this.triggerDist) {
        var nx2 = m.x + (dx / dist) * this.speed * dt;
        var nz2 = m.z + (dz / dist) * this.speed * dt;
        // 追击也不入水
        if (this.world.findGroundY(nx2, nz2) >= 0.55) {
          m.x = nx2; m.z = nz2;
          this.mesh.rotation.y = Math.atan2(dx, dz) + Math.PI;
        } else { this.state = 'wander'; return; }
      } else {
        this.state = 'triggered';
        this.onTrigger(this);
      }
    } else if (this.state === 'triggered') {
      // 触发后停在原地（战斗 UI 接管）
    }
  };

  Beast.prototype.die = function () {
    this.dead = true;
    this.world.removeBeastMesh(this.mesh);
  };

  /* 每区域生成 N 只词兽（普通 + 到期复仇） */
  function spawnZoneBeasts(world, zone, questions, srsState, now, onTrigger, count, stats, onSleepHint) {
    var out = [];
    count = count || 3;
    var pool = questions.filter(function (q) { return q.zone === zone.id; });
    // 复仇怪：该区域内 SRS 有错且到期的题
    var revQuestions = pool.filter(function (q) {
      var e = srsState[q.id];
      return e && e.wrong > 0 && e.due <= now;
    });
    for (var i = 0; i < count; i++) {
      var isRev = i < Math.min(2, revQuestions.length);
      var q = isRev ? revQuestions[i] : GB.srs.pick(srsState, pool, now, stats);
      var c = zone.center.slice();
      // 分散
      c[0] += (i - (count - 1) / 2) * 3.2;
      c[1] += (i % 2 === 0 ? 1 : -1) * 2.4;
      // 散布落水兜底：螺旋找最近陆地（词兽不下沉）
      if (world.findGroundY(c[0], c[1]) < 0.55) {
        var found = null;
        for (var r = 0; r <= 8 && !found; r += 1) {
          for (var a = 0; a < Math.PI * 2; a += Math.PI / 8) {
            var sx = Math.round(c[0] + Math.sin(a) * r);
            var sz = Math.round(c[1] + Math.cos(a) * r);
            if (world.findGroundY(sx, sz) >= 0.55) { found = [sx, sz]; break; }
          }
        }
        if (found) c = found;
      }
      var b = new Beast(world, {
        zone: zone, kind: zone.beast, revenge: isRev,
        question: q, center: c, onTrigger: onTrigger, onSleepHint: onSleepHint
      });
      out.push(b);
    }
    return out;
  }

  GB.beast = { Beast: Beast, spawnZoneBeasts: spawnZoneBeasts };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
