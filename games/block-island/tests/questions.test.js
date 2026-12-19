/* 题库完整性测试 */
'use strict';
const GB = Object.assign(globalThis, require('../js/game/questions.js')).GB;
require('../js/game/quests.js');

const { test } = require('node:test');
const assert = require('node:assert');

test('题库校验零错误', () => {
  const errors = GB.questions.validate();
  assert.deepStrictEqual(errors, []);
});

test('题量符合扩容后结构', () => {
  const q = GB.questions;
  assert.strictEqual(q.byType('grammar').length, 40);
  assert.strictEqual(q.byType('vocab').length, 40);
  assert.strictEqual(q.byType('cloze').length, 24);   // 2 篇 × 12 空
  assert.strictEqual(q.byType('reading').length, 10); // 2 篇 × 5 题
  assert.strictEqual(q.byType('spelling').length, 20);
  assert.strictEqual(q.byType('listening').length, 12);
  assert.strictEqual(q.byType('science').length, 20);
  assert.strictEqual(q.QUESTIONS.length, 166);
});

test('每道选择题恰有一个正确选项且选项不重复', () => {
  GB.questions.QUESTIONS.forEach(q => {
    if (q.type === 'spelling') return;
    assert.strictEqual(q.options.length, 4, q.id + ' 选项数');
    assert.strictEqual(new Set(q.options).size, 4, q.id + ' 选项重复');
    assert.ok(q.answer >= 0 && q.answer <= 3, q.id + ' answer 越界');
    const correct = q.options.filter((o, i) => i !== q.answer && o === q.options[q.answer]);
    assert.strictEqual(correct.length, 0, q.id + ' 正确项不唯一');
  });
});

test('完形语篇空位标记与题目一一对应', () => {
  GB.questions.CLOZE_PASSAGES.forEach(p => {
    const blanks = (p.text.match(/\|\d+\|/g) || []).map(s => parseInt(s.slice(1, -1), 10));
    const qs = GB.questions.clozeFor(p.id);
    assert.strictEqual(blanks.length, 12, p.id + ' 空位数');
    blanks.forEach((n, i) => assert.strictEqual(qs[i].blank, n, p.id + ' 第' + n + '空顺序'));
  });
});

test('题目分区都在任务配置内', () => {
  const zoneIds = new Set(GB.quests.ZONES.map(z => z.id));
  GB.questions.QUESTIONS.forEach(q => {
    assert.ok(zoneIds.has(q.zone), q.id + ' 未知分区 ' + q.zone);
  });
});

test('byId / clozeFor 可检索', () => {
  assert.strictEqual(GB.questions.byId('g-01').options[1], 'walks');
  assert.strictEqual(GB.questions.clozeFor('bridge').length, 12);
  assert.strictEqual(GB.questions.clozeFor('bridge')[0].blank, 1);
});

test('自定义词注入生成合法词汇题', () => {
  const qs = GB.questions.makeCustomQuestions([
    { word: 'elephant', meaning: '大象' },
    { word: 'tiger', meaning: '老虎' }
  ]);
  assert.strictEqual(qs.length, 2);
  qs.forEach(q => {
    assert.strictEqual(q.options.length, 4);
    assert.strictEqual(new Set(q.options).size, 4);
    assert.ok(q.options[q.answer].length > 0);
    assert.strictEqual(q.options[q.answer], (q.prompt === 'elephant' ? '大象' : '老虎'));
  });
});

test('自定义词注入忽略脏数据', () => {
  const qs = GB.questions.makeCustomQuestions([
    { word: '', meaning: '空单词' },
    null,
    { word: 'ok' },
    { word: 'apple', meaning: '苹果' }
  ]);
  assert.strictEqual(qs.length, 1);
  assert.strictEqual(qs[0].prompt, 'apple');
});
