/* 任务/世界配置测试 */
'use strict';
const GB = Object.assign(globalThis, require('../js/game/questions.js')).GB;
require('../js/game/quests.js');

const { test } = require('node:test');
const assert = require('node:assert');

test('六区域齐全且题型各异', () => {
  const types = GB.quests.ZONES.map(z => z.type);
  assert.strictEqual(new Set(types).size, 7);
  assert.strictEqual(GB.quests.ZONES.length, 7);
});

test('星星门槛单调不减且首个为 0', () => {
  const needs = GB.quests.ZONES.map(z => z.starNeed);
  assert.strictEqual(needs[0], 0);
  for (let i = 1; i < needs.length; i++) {
    assert.ok(needs[i] >= needs[i - 1], `第${i}个门槛回落`);
  }
});

test('每个区域的题池非空', () => {
  GB.quests.ZONES.forEach(z => {
    const pool = GB.questions.byZone(z.id);
    assert.ok(pool.length >= 5, z.id + ' 池子太小: ' + pool.length);
  });
});

test('isUnlocked 门槛正确', () => {
  const forest = GB.quests.zoneById('forest');
  const snow = GB.quests.zoneById('snow');
  assert.ok(GB.quests.isUnlocked(forest, 0));
  assert.ok(!GB.quests.isUnlocked(snow, 19));
  assert.ok(GB.quests.isUnlocked(snow, 20));
});

test('rewards：Boss 区翻倍，复仇加成', () => {
  const normal = GB.quests.rewards('forest', false);
  const boss = GB.quests.rewards('volcano', false);
  const rev = GB.quests.rewards('forest', true);
  assert.strictEqual(normal.coins, 10);
  assert.strictEqual(boss.coins, 30);
  assert.strictEqual(rev.coins, 18);
});

test('beastHp：普通 3，复仇封顶 6', () => {
  assert.strictEqual(GB.quests.beastHp(false, 0), 3);
  assert.strictEqual(GB.quests.beastHp(true, 0), 3);
  assert.strictEqual(GB.quests.beastHp(true, 2), 5);
  assert.strictEqual(GB.quests.beastHp(true, 99), 6);
});

test('buildingFromWalls：双墙 12 块解锁大船', () => {
  let walls = { bridge: [1, 2, 3], letter: [] };
  let b = GB.quests.buildingFromWalls(walls);
  assert.strictEqual(b.smithy, true);
  assert.strictEqual(b.library, false);
  walls = { bridge: Array.from({ length: 12 }, (_, i) => i + 1), letter: [] };
  b = GB.quests.buildingFromWalls(walls);
  assert.strictEqual(b.library, true);
  assert.strictEqual(b.post, false);
  walls.letter = Array.from({ length: 12 }, (_, i) => i + 1);
  b = GB.quests.buildingFromWalls(walls);
  assert.strictEqual(b.post, true);
  assert.strictEqual(b.ship, true);
});

test('zoneById 未知 id 返回 null', () => {
  assert.strictEqual(GB.quests.zoneById('nope'), null);
});
