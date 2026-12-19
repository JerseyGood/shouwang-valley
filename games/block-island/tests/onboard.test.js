/* 新手引导逻辑测试（前 10 分钟纯游玩门控） */
'use strict';
const GB = Object.assign(globalThis, require('../js/game/questions.js')).GB;
require('../js/game/srs.js');
require('../js/game/progress.js');
require('../js/game/quests.js');
require('../js/game/world.js');
require('../js/game/onboard.js');

const { test } = require('node:test');
const assert = require('node:assert');

test('新手默认未解锁，字段自动补齐', () => {
  const s = GB.save.defaults(0);
  assert.strictEqual(GB.onboard.unlocked(s), false);
  assert.strictEqual(s.tutorial.coins, 0);
  const s2 = { coins: 5 }; // 旧档无 tutorial
  GB.onboard.ensure(s2);
  assert.ok(s2.tutorial && typeof s2.tutorial.coins === 'number');
});

test('进度计数与完成判定', () => {
  const s = GB.save.defaults(0);
  let p = GB.onboard.progress(s);
  assert.strictEqual(p.done, false);
  assert.strictEqual(p.coinsGoal, 12); // QA 建议：10 枚 1-3 分钟就结束，提到 12
  s.tutorial.npc = true;
  s.tutorial.coins = 12;
  p = GB.onboard.progress(s);
  assert.strictEqual(p.done, false); // 还差宝箱
  s.tutorial.chests = 1;
  p = GB.onboard.progress(s);
  assert.strictEqual(p.done, true);
});

test('unlockedNow 幂等：只在首次解锁返回 true', () => {
  const s = GB.save.defaults(0);
  s.tutorial.npc = true; s.tutorial.coins = 12; s.tutorial.chests = 2;
  assert.strictEqual(GB.onboard.unlockedNow(s, 1000), true);
  assert.strictEqual(GB.onboard.unlocked(s), true);
  assert.strictEqual(GB.onboard.unlockedNow(s, 2000), false);
  assert.strictEqual(s.tutorial.unlockedAt, 1000);
});

test('金币不足时即使宝箱/NPC 完成也不解锁', () => {
  const s = GB.save.defaults(0);
  s.tutorial.npc = true; s.tutorial.coins = 11; s.tutorial.chests = 3;
  assert.strictEqual(GB.onboard.unlockedNow(s, 0), false);
  assert.strictEqual(GB.onboard.unlocked(s), false);
});

test('金币规划：数量达标、全在可走陆地、不与出生点重叠', () => {
  const t = GB.world.makeTerrain(42, 42);
  const coins = GB.onboard.planCoins(t, [-12, 8], [-8, -9], 42);
  assert.strictEqual(coins.length, 42);
  coins.forEach(c => {
    const hh = t.heightAt(c.x, c.z);
    assert.ok(hh >= 0.8 && hh <= 4.2, '金币在可走草地/沙滩: ' + hh);
    const d = Math.sqrt((c.x + 12) ** 2 + (c.z - 8) ** 2);
    assert.ok(d >= 2.0, '离村庄中心 2 格以上（引导轨迹从村边开始）');
  });
  // 无重复
  const keys = new Set(coins.map(c => Math.round(c.x) + ',' + Math.round(c.z)));
  assert.strictEqual(keys.size, coins.length);
  // 前 6 枚构成村庄→森林引导轨迹
  const first = coins[0];
  const dToForestLine = Math.abs(first.x - (-12)) + Math.abs(first.z - 8);
  assert.ok(first.x > -12, '引导轨迹朝森林方向');
});

test('宝箱规划：隔水的自动剔除（QA 发现：直线不可达会困惑玩家）', () => {
  const t = GB.world.makeTerrain(42, 42);
  const zones = GB.quests.ZONES.filter(z => z.id !== 'village').map(z => z.center);
  const chests = GB.onboard.planChests(t, [-12, 8], zones);
  assert.ok(chests.length >= 6 && chests.length <= 9, '数量 ' + chests.length + '（9 减隔水剔除）');
  // 每个宝箱必须与村庄陆地连通（QA 第 1 轮发现 1 个隔水宝箱）
  chests.forEach(c => {
    assert.strictEqual(GB.onboard.reachable(t, [-12, 8], c.x, c.z), true,
      '宝箱 (' + c.x + ',' + c.z + ') 与村庄不连通');
  });
});

test('金币规划：全部与村庄连通（QA 发现 15 枚隔水金币）', () => {
  const t = GB.world.makeTerrain(42, 42);
  const coins = GB.onboard.planCoins(t, [-12, 8], [-8, -9], 42);
  coins.forEach(c => {
    assert.strictEqual(GB.onboard.reachable(t, [-12, 8], c.x, c.z), true,
      '金币 (' + c.x + ',' + c.z + ') 与村庄不连通');
  });
});
