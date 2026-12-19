/* 方块岛大冒险 · 新手引导（前 10 分钟纯游玩，不出现题目）
 * 设计：玩家出生在安全村庄——收集金币/开宝箱/与长者对话三类纯游玩任务；
 * 全部完成后"武器充能"解锁战斗与题目。词兽在新手期沉睡（可见但不可触发）。
 * 纯逻辑 + 世界布置钩子。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  var GOALS = { npc: 1, coins: 12, chest: 1 }; // 10 分钟目标：12 枚（QA：10 枚太快，1-3 分钟就结束）

  function ensure(state) {
    if (!state.tutorial) {
      state.tutorial = { npc: false, coins: 0, chests: 0, unlocked: false, unlockedAt: 0, picked: {}, openedChests: {} };
    }
    var t = state.tutorial;
    if (!t.picked) t.picked = {};          // 旧档补齐（防资源重生）
    if (!t.openedChests) t.openedChests = {};
    return t;
  }

  function unlocked(state) {
    return ensure(state).unlocked;
  }

  function progress(state) {
    var t = ensure(state);
    return {
      npc: t.npc ? 1 : 0, npcGoal: GOALS.npc,
      coins: Math.min(t.coins, GOALS.coins), coinsGoal: GOALS.coins,
      chests: Math.min(t.chests, GOALS.chest), chestsGoal: GOALS.chest,
      done: t.npc && t.coins >= GOALS.coins && t.chests >= GOALS.chest
    };
  }

  /* 检查并执行解锁（幂等：返回 true 仅在本次调用解锁时） */
  function unlockedNow(state, now) {
    var t = ensure(state);
    if (t.unlocked) return false;
    var p = progress(state);
    if (!p.done) return false;
    t.unlocked = true;
    t.unlockedAt = now || Date.now();
    return true;
  }

  /* BFS 洪水填充：从村庄出发沿陆地（h>=0.55）可达的网格集合
   * 返回 Set("i,j"）。用于保证金币/宝箱真的走到（直线隔水 = 玩家困惑）。 */
  function reachSet(terrain, villageCenter) {
    var seen = {};
    var queue = [];
    var i0 = Math.round(villageCenter[0] - terrain.x0);
    var j0 = Math.round(villageCenter[1] - terrain.z0);
    function gridH(i, j) {
      if (i < 0 || j < 0 || i > terrain.w || j > terrain.d) return -1;
      return terrain.grid[i][j];
    }
    if (gridH(i0, j0) < 0.55) {
      // 村庄格异常（理论上不会）：扫全图找任意陆地起点
      for (var i = 0; i <= terrain.w && queue.length === 0; i++) for (var j = 0; j <= terrain.d; j++) {
        if (gridH(i, j) >= 0.55) { queue.push([i, j]); break; }
      }
    } else queue.push([i0, j0]);
    while (queue.length) {
      var cell = queue.shift();
      var key = cell[0] + ',' + cell[1];
      if (seen[key]) continue;
      seen[key] = true;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (o) {
        var ni = cell[0] + o[0], nj = cell[1] + o[1];
        if (ni < 0 || nj < 0 || ni > terrain.w || nj > terrain.d) return;
        if (seen[ni + ',' + nj]) return;
        if (gridH(ni, nj) >= 0.55) queue.push([ni, nj]);
      });
    }
    return seen;
  }
  function reachable(terrain, villageCenter, wx, wz) {
    var i = Math.round(wx - terrain.x0), j = Math.round(wz - terrain.z0);
    return !!reachSet(terrain, villageCenter)[i + ',' + j];
  }

  /* 金币散布：沿可走陆地确定性采样 + 一条从村庄指向森林的引导轨迹 */
  function planCoins(terrain, villageCenter, forestCenter, count, spawnPoint) {
    var spawn = spawnPoint || [villageCenter[0], villageCenter[1] + 4]; // 默认出生点（村庄南侧）
    var out = [];
    var used = {};
    var reach = reachSet(terrain, villageCenter);
    function take(wx, wz) {
      var key = Math.round(wx) + ',' + Math.round(wz);
      if (used[key]) return false;
      var hh = terrain.heightAt(wx, wz);
      if (hh < 0.8 || hh > 4.2) return false;
      var gi = Math.round(wx - terrain.x0), gj = Math.round(wz - terrain.z0);
      if (!reach[gi + ',' + gj]) return false; // 与村庄陆地不连通（隔水）→ 不放
      // 出生点 3 格内不放币（否则故事卡还没关就被磁铁吸走）
      var sdx = wx - spawn[0], sdz = wz - spawn[1];
      if (Math.sqrt(sdx * sdx + sdz * sdz) < 3) return false;
      used[key] = true;
      out.push({ x: wx, z: wz, y: Math.floor(hh) });
      return true;
    }
    // 引导轨迹：村庄 → 森林（6 枚，间隔约 3 格）
    var dx = forestCenter[0] - villageCenter[0], dz = forestCenter[1] - villageCenter[1];
    var len = Math.sqrt(dx * dx + dz * dz);
    for (var s = 1; s <= 6; s++) {
      var t = s / 7;
      take(villageCenter[0] + dx * t, villageCenter[1] + dz * t);
    }
    // 全岛散布：网格步进采样可走陆地
    var step = 2;
    for (var i = 0; i <= terrain.w && out.length < count; i += step) {
      for (var j = 0; j <= terrain.d && out.length < count; j += step) {
        var wx = terrain.x0 + i + (j % 2) * 0.7, wz = terrain.z0 + j + (i % 2) * 0.7;
        // 离村庄至少 2 格（出生点不堆金币），且不与其他金币重叠
        var dvx = wx - villageCenter[0], dvz = wz - villageCenter[1];
        if (Math.sqrt(dvx * dvx + dvz * dvz) < 2.5) continue;
        take(wx, wz);
        if (out.length >= count) break;
      }
    }
    return out;
  }

  /* 宝箱：村庄周边 + 各象限 1 个（落点由调用方用螺旋搜索保证在岸上） */
  function planChests(terrain, villageCenter, zoneCenters) {
    var reach = reachSet(terrain, villageCenter);
    function ok(wx, wz) {
      var i = Math.round(wx - terrain.x0), j = Math.round(wz - terrain.z0);
      return !!reach[i + ',' + j];
    }
    var out = [];
    var rel = [[3, -2], [-4, 2], [2, 4]];
    rel.forEach(function (o) {
      var x = villageCenter[0] + o[0], z = villageCenter[1] + o[1];
      if (ok(x, z)) out.push({ x: x, z: z });
    });
    (zoneCenters || []).forEach(function (c) {
      var x = c[0] + 2, z = c[1] + 2;
      if (ok(x, z)) out.push({ x: x, z: z });
    });
    return out;
  }

  GB.onboard = {
    GOALS: GOALS,
    isPicked: function (state, x, z) { return !!(ensure(state).picked || {})[Math.round(x) + ',' + Math.round(z)]; },
    markPicked: function (state, x, z) { ensure(state).picked[Math.round(x) + ',' + Math.round(z)] = 1; },
    isChestOpened: function (state, x, z) { return !!(ensure(state).openedChests || {})[Math.round(x) + ',' + Math.round(z)]; },
    markChestOpened: function (state, x, z) { ensure(state).openedChests[Math.round(x) + ',' + Math.round(z)] = 1; },
    reachSet: reachSet,
    reachable: reachable,
    ensure: ensure,
    unlocked: unlocked,
    progress: progress,
    unlockedNow: unlockedNow,
    planCoins: planCoins,
    planChests: planChests
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
