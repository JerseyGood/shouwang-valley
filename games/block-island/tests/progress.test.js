/* 存档与进度测试 */
'use strict';
const GB = Object.assign(globalThis, require('../js/game/questions.js')).GB;
require('../js/game/srs.js');
require('../js/game/progress.js');

const { test } = require('node:test');
const assert = require('node:assert');

// 注入内存版 localStorage（root 是 globalThis）
const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: k => mem.delete(k)
};

test('默认档字段齐全', () => {
  const s = GB.save.defaults(1000);
  assert.strictEqual(s.version, 1);
  assert.strictEqual(s.coins, 30);
  assert.strictEqual(s.hearts, 5);
  assert.ok(s.srs && s.stats && s.customWords && s.walls && s.village);
  assert.strictEqual(s.village.smithy, true);
});

test('save → load 往返一致', () => {
  const s = GB.save.defaults(1000);
  s.coins = 99; s.xp = 250; s.hearts = 7;
  GB.save.save(s);
  const t = GB.save.load(2000);
  assert.strictEqual(t.coins, 99);
  assert.strictEqual(t.xp, 250);
  assert.strictEqual(t.hearts, 7);
});

test('旧档缺字段自动补默认', () => {
  mem.set(GB.save.KEY, JSON.stringify({ version: 1, coins: 5, hearts: 3 }));
  const s = GB.save.load(3000);
  assert.strictEqual(s.coins, 5);
  assert.strictEqual(s.hearts, 3);
  assert.strictEqual(s.maxHearts, 10);      // 补齐
  assert.deepStrictEqual(s.walls, {});      // 补齐
  assert.ok(Array.isArray(s.customWords)); // 补齐
});

test('损坏档重开新档', () => {
  mem.set(GB.save.KEY, '{{{not json');
  const s = GB.save.load(4000);
  assert.strictEqual(s.coins, 30);
});

test('addXp 升级边界', () => {
  const s = GB.save.defaults(0);
  assert.ok(!GB.save.addXp(s, 99));
  assert.strictEqual(s.level, 1);
  assert.ok(GB.save.addXp(s, 1));           // 100 xp → lv2
  assert.strictEqual(s.level, 2);
  assert.ok(!GB.save.addXp(s, 50));         // 150 → 仍在 lv2
  assert.ok(GB.save.addXp(s, 50));          // 200 → lv3
  assert.strictEqual(s.level, 3);
});

test('changeHearts 夹在 0..maxHearts', () => {
  const s = GB.save.defaults(0);
  assert.strictEqual(GB.save.changeHearts(s, +100), 10);
  assert.strictEqual(GB.save.changeHearts(s, -3), 7);
  assert.strictEqual(GB.save.changeHearts(s, -100), 0);
  assert.strictEqual(GB.save.changeHearts(s, +1), 1);
});

test('recordAnswer 同步驱动统计与 SRS', () => {
  const s = GB.save.defaults(100000);
  GB.save.recordAnswer(s, 'g-01', 'grammar', true, 100000);
  assert.deepStrictEqual(s.stats.grammar, { right: 1, wrong: 0 });
  assert.strictEqual(s.srs['g-01'].box, 1);
  GB.save.recordAnswer(s, 'g-01', 'grammar', false, 100000);
  assert.deepStrictEqual(s.stats.grammar, { right: 1, wrong: 1 });
  assert.strictEqual(s.srs['g-01'].box, 0);
  assert.strictEqual(s.srs['g-01'].wrong, 1);
});

test('masteredList：box>=2 且答对过', () => {
  const s = GB.save.defaults(0);
  GB.save.recordAnswer(s, 'v-01', 'vocab', true, 1000);
  GB.save.recordAnswer(s, 'v-02', 'vocab', true, 1000);
  GB.save.recordAnswer(s, 'v-03', 'vocab', false, 1000);
  // v-01 box1 不算，v-02 box1 不算——需两次对
  assert.strictEqual(GB.save.masteredList(s), 0);
  GB.save.recordAnswer(s, 'v-01', 'vocab', true, 1000);
  assert.strictEqual(GB.save.masteredList(s), 1);
});

test('wipe 清档', () => {
  const s = GB.save.defaults(0);
  GB.save.save(s);
  GB.save.wipe();
  assert.strictEqual(mem.size, 0);
});

test('localStorage 不可用时静默降级', () => {
  const old = globalThis.localStorage;
  globalThis.localStorage = undefined;
  const s = GB.save.load(5000);           // 不抛错
  assert.strictEqual(s.coins, 30);
  assert.strictEqual(GB.save.save(s), false);
  GB.save.wipe();                         // 不抛错
  globalThis.localStorage = old;
});
