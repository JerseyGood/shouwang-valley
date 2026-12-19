/* 建造模式纯逻辑测试（第 4 轮） */
'use strict';
const GB = Object.assign(globalThis, require('../js/game/questions.js')).GB;
require('../js/game/srs.js');
require('../js/game/progress.js');
require('../js/game/build.js');

const { test } = require('node:test');
const assert = require('node:assert');

test('snap：对齐 2D 等距网格（整数坐标）', () => {
  // 2D 渲染里格中心是整数坐标（非 3D 体素的 0.5）——半格偏移会让方块骑在四格交界
  assert.strictEqual(GB.build.snap(0), 0);
  assert.strictEqual(GB.build.snap(0.3), 0);
  assert.strictEqual(GB.build.snap(0.6), 1);
  assert.strictEqual(GB.build.snap(1.3), 1);
  assert.strictEqual(GB.build.snap(1.7), 2);
  assert.strictEqual(GB.build.snap(-0.7), -1);
});

test('snap：对齐后相差恰为 1（连续格子不重叠不跳格）', () => {
  for (let v = -5; v < 5; v += 0.25) {
    const s1 = GB.build.snap(v);
    const s2 = GB.build.snap(v + 1);
    assert.ok(Math.abs(s2 - s1 - 1) < 1e-9, `snap(${v})=${s1} snap(${v + 1})=${s2} 应相差 1`);
  }
});

test('调色板 10 色且 hex 合法', () => {
  assert.strictEqual(GB.build.COLORS.length, 10);
  GB.build.COLORS.forEach(c => {
    assert.ok(Number.isInteger(c.c) && c.c > 0 && c.c <= 0xffffff, '颜色值 ' + c.c);
    assert.ok(c.n && c.n.length > 0);
  });
});

test('建造存档字段默认存在', () => {
  const s = GB.save.defaults(0);
  assert.ok(Array.isArray(s.built));
  assert.strictEqual(s.settings.restReminder, true);
});

test('frontCell：方块底面落在格子高度上，叠放步进 2', () => {
  const built = [];
  const app = {
    state: { built, coins: 100 },
    world: {
      player: { position: { x: -9, z: 10 }, rotation: { y: Math.PI } }, // 朝 +z
      findGroundY: () => 2.37,
      scene: { add: () => ({}), remove: () => {} },
      addBlock: () => ({})
    },
    celebrate: () => {},
    hud: { update: () => {} }
  };
  // 不跑构造器（构造器会碰 DOM）：直接用原型方法测纯逻辑
  const bm = Object.create(GB.build.BuildMode.prototype);
  bm.app = app;
  bm.meshes = {};
  let cell = bm.frontCell();
  assert.strictEqual(cell.y, 2, '底面应等于地面整数高度（此前 +1 导致悬浮）');
  assert.ok(Number.isInteger(cell.x) && Number.isInteger(cell.z), 'x/z 应是整数格坐标');
  // 叠放
  bm.meshes[cell.x + ',' + cell.y + ',' + cell.z] = {};
  cell = bm.frontCell();
  assert.strictEqual(cell.y, 4, '第二块叠在上面（+2）');
});
