/* 2D 等距渲染数据测试（v2 世界）
 * 验证：地形数据完整性 + 等距投影数学 + 颜色分带（不依赖 DOM/canvas）
 */
'use strict';
const GB = Object.assign(globalThis, require('../js/game/questions.js')).GB;
require('../js/game/world.js');

const { test } = require('node:test');
const assert = require('node:assert');

test('地形数据：1849 格、高度范围合理、坐标映射正确', () => {
  const t = GB.world.makeTerrain(42, 42);
  let n = 0;
  for (let i = 0; i <= 42; i++) for (let j = 0; j <= 42; j++) {
    assert.ok(typeof t.grid[i][j] === 'number');
    n++;
  }
  assert.strictEqual(n, 1849);
  // 世界坐标 ↔ 网格映射：村庄 (-12,8) 应是草地高度
  const hv = t.heightAt(-12, 8);
  assert.ok(hv >= 1.0 && hv <= 4.2, '村庄应是草地: ' + hv);
});

test('等距投影：isoSX/isoSY 数学正确', () => {
  assert.strictEqual(GB.world.isoSX(0, 0), 0);
  assert.strictEqual(GB.world.isoSX(1, 0), 32);      // +x → 屏幕右
  assert.strictEqual(GB.world.isoSX(0, 1), -32);     // +z → 屏幕左
  assert.strictEqual(GB.world.isoSY(1, 1, 0), 32);   // 对角 → 屏幕下
  // 高程抬升
  assert.strictEqual(GB.world.isoSY(0, 0, 5), -70);
});

test('颜色分带：水/沙/草/石/雪按高度', () => {
  const t = GB.world.makeTerrain(42, 42);
  assert.strictEqual(t.topColor(0.2), '#3F8CC9');
  assert.strictEqual(t.topColor(0.6), '#D9C97E');
  assert.strictEqual(t.topColor(2.5), '#6DBE45');
  assert.strictEqual(t.topColor(4.8), '#8B8B8B');
  assert.strictEqual(t.topColor(6.2), '#EAF4FA');
});

test('词兽外观：lab ghost 已注册', () => {
  const b = GB.world.makeBeast('ghost', false);
  assert.strictEqual(b.kind, 'ghost');
  assert.ok(typeof b.position.set === 'function');
  const r = GB.world.makeBeast('ghost', true);
  assert.strictEqual(r.revenge, true);
});
