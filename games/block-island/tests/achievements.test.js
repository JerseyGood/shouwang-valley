/* 成就系统测试（第 3 轮新增） */
'use strict';
const GB = Object.assign(globalThis, require('../js/game/questions.js')).GB;
require('../js/game/srs.js');
require('../js/game/progress.js');
require('../js/game/quests.js');
require('../js/game/achievements.js');

const { test } = require('node:test');
const assert = require('node:assert');

test('成就：首战告捷在 wins=1 时解锁', () => {
  const s = GB.save.defaults(0);
  assert.deepStrictEqual(GB.achievements.check(s, null), []);
  s.wins = 1;
  const newly = GB.achievements.check(s, null);
  assert.ok(newly.some(a => a.id === 'first_blood'));
  assert.ok(s.unlocked.includes('first_blood'));
});

test('成就：不重复解锁', () => {
  const s = GB.save.defaults(0);
  s.wins = 1;
  GB.achievements.check(s, null);
  const again = GB.achievements.check(s, null);
  assert.ok(!again.some(a => a.id === 'first_blood'));
});

test('成就：掌握单词数驱动 collector 成就', () => {
  const s = GB.save.defaults(0);
  const now = 1000;
  // 10 个词各答对 2 次（box 2 = 掌握）
  for (let i = 0; i < 10; i++) {
    const q = GB.questions.byType('vocab')[i];
    GB.save.recordAnswer(s, q.id, 'vocab', true, now);
    GB.save.recordAnswer(s, q.id, 'vocab', true, now);
  }
  const newly = GB.achievements.check(s, null);
  assert.ok(newly.some(a => a.id === 'mastered_10'));
  assert.ok(!newly.some(a => a.id === 'mastered_30'));
});

test('成就：修墙驱动泥瓦匠 + 图书馆 + 大船', () => {
  const s = GB.save.defaults(0);
  s.walls.bridge = Array.from({ length: 12 }, (_, i) => i + 1);
  let newly = GB.achievements.check(s, null);
  assert.ok(newly.some(a => a.id === 'wall_one'));
  assert.ok(newly.some(a => a.id === 'library'));
  assert.ok(!newly.some(a => a.id === 'home_run'));
  s.walls.letter = Array.from({ length: 12 }, (_, i) => i + 1);
  newly = GB.achievements.check(s, null);
  assert.ok(newly.some(a => a.id === 'home_run'));
});

test('成就：list 返回全部带解锁状态', () => {
  const s = GB.save.defaults(0);
  s.unlocked = ['first_blood'];
  const list = GB.achievements.list(s);
  assert.strictEqual(list.length, 10);
  assert.ok(list.find(a => a.id === 'first_blood').unlocked);
  assert.ok(!list.find(a => a.id === 'wins_10').unlocked);
});

test('成就：旧档无 unlocked 字段自动兼容', () => {
  const s = GB.save.defaults(0);
  delete s.unlocked;
  s.stars = 35;
  const newly = GB.achievements.check(s, null);
  assert.ok(newly.some(a => a.id === 'stars_10'));
  assert.ok(newly.some(a => a.id === 'stars_35'));
  assert.ok(Array.isArray(s.unlocked));
});
