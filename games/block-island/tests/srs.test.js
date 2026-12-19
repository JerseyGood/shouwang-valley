/* SRS 间隔重复测试 */
'use strict';
const GB = Object.assign(globalThis, require('../js/game/questions.js')).GB;
require('../js/game/srs.js');

const { test } = require('node:test');
const assert = require('node:assert');
const DAY = GB.srs.DAY;

test('答错：1 天后复仇，box 归零', () => {
  const srs = {};
  const now = 1000000;
  GB.srs.record(srs, 'g-01', false, now);
  const e = srs['g-01'];
  assert.strictEqual(e.box, 0);
  assert.strictEqual(e.wrong, 1);
  assert.strictEqual(e.due, now + 1 * DAY);
  assert.ok(GB.srs.isDue(srs, 'g-01', now + DAY));
  assert.ok(!GB.srs.isDue(srs, 'g-01', now + DAY - 1));
});

test('答对：box 逐级上升，间隔 3/7/14 天', () => {
  const srs = {};
  let now = 1000000;
  GB.srs.record(srs, 'v-01', true, now);
  assert.strictEqual(srs['v-01'].box, 1);
  assert.strictEqual(srs['v-01'].due, now + 3 * DAY);
  now += 3 * DAY;
  GB.srs.record(srs, 'v-01', true, now);
  assert.strictEqual(srs['v-01'].box, 2);
  assert.strictEqual(srs['v-01'].due, now + 7 * DAY);
  now += 7 * DAY;
  GB.srs.record(srs, 'v-01', true, now);
  assert.strictEqual(srs['v-01'].box, 3);
  assert.strictEqual(srs['v-01'].due, now + 14 * DAY);
});

test('复仇列表：只含有错且到期的词', () => {
  const srs = {};
  const now = 1000000;
  GB.srs.record(srs, 's-01', false, now);        // 错，明天到期
  GB.srs.record(srs, 's-02', false, now - 2 * DAY); // 错，已到期
  GB.srs.record(srs, 's-03', true, now);         // 对，未到期
  GB.srs.record(srs, 's-04', true, now - 20 * DAY); // 对，到期但无错
  const rev = GB.srs.revengeList(srs, now + DAY);
  const ids = rev.map(r => r.qid);
  assert.ok(ids.includes('s-01'));
  assert.ok(ids.includes('s-02'));
  assert.ok(!ids.includes('s-03'));
  assert.ok(!ids.includes('s-04'));
  assert.strictEqual(rev.length, 2);
});

test('复仇列表 limit 生效', () => {
  const srs = {};
  const now = 1000000;
  ['s-01', 's-02', 's-03'].forEach(id => GB.srs.record(srs, id, false, now - 5 * DAY));
  assert.strictEqual(GB.srs.revengeList(srs, now, 2).length, 2);
});

test('pick：优先到期复习', () => {
  const srs = {};
  const now = 1000000;
  const pool = [GB.questions.byId('g-01'), GB.questions.byId('g-02'), GB.questions.byId('g-03')];
  GB.srs.record(srs, 'g-02', false, now - 5 * DAY); // g-02 已到期且错过
  const q = GB.srs.pick(srs, pool, now);
  assert.strictEqual(q.id, 'g-02');
});

test('pick：无到期时优先没见过的', () => {
  const srs = {};
  const now = 1000000;
  const pool = [GB.questions.byId('g-01'), GB.questions.byId('g-02')];
  GB.srs.record(srs, 'g-01', true, now);
  const q = GB.srs.pick(srs, pool, now);
  assert.strictEqual(q.id, 'g-02');
});

test('pick：全做过选最久未复习的', () => {
  const srs = {};
  const now = 1000000;
  GB.srs.record(srs, 'g-01', true, now);
  GB.srs.record(srs, 'g-02', true, now - 20 * DAY); // 更早到期
  const pool = [GB.questions.byId('g-01'), GB.questions.byId('g-02')];
  const q = GB.srs.pick(srs, pool, now);
  assert.strictEqual(q.id, 'g-02');
});

test('pick：空池返回 null', () => {
  assert.strictEqual(GB.srs.pick({}, [], 0), null);
});
