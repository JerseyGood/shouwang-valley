/* Boss 塔引擎测试（第 5 轮） */
'use strict';
const GB = Object.assign(globalThis, require('../js/game/questions.js')).GB;
require('../js/game/srs.js');
require('../js/game/tower.js');

const { test } = require('node:test');
const assert = require('node:assert');

test('TowerRun：全对通关（cleared）+ 答对加时', () => {
  const qs = [
    GB.questions.byId('g-01'), GB.questions.byId('g-02'),
    GB.questions.byId('v-01'), GB.questions.byId('v-02')
  ];
  const events = [];
  let fakeNow = 0;
  const run = new GB.tower.TowerRun({
    questions: qs, secondsPerQ: 12, now: () => fakeNow,
    onEvent: ev => events.push(ev)
  });
  assert.strictEqual(run.total, 4);
  // 全答对
  run.answer(qs[0].answer);
  run.answer(qs[1].answer);
  run.answer(qs[2].answer);
  run.answer(qs[3].answer);
  assert.strictEqual(run.state, 'finished');
  assert.strictEqual(run.result, 'cleared');
  assert.strictEqual(run.correct, 4);
  assert.strictEqual(run.wrong, 0);
  // 4 题各 +2 秒
  assert.strictEqual(run.timeLeftMs, 4 * 12 * 1000 + 4 * 2000);
  assert.ok(events.some(e => e.type === 'finish' && e.result === 'cleared'));
});

test('TowerRun：倒计时耗尽（timeout）', () => {
  const qs = [GB.questions.byId('g-01')];
  const events = [];
  const run = new GB.tower.TowerRun({
    questions: qs, secondsPerQ: 1, now: () => 0,
    onEvent: ev => events.push(ev)
  });
  run.tick(1200);
  assert.strictEqual(run.state, 'finished');
  assert.strictEqual(run.result, 'timeout');
  assert.strictEqual(run.timeLeftMs, 0);
  assert.ok(events.some(e => e.type === 'finish' && e.result === 'timeout'));
  // 结束后答题无效
  assert.strictEqual(run.answer(0), null);
});

test('TowerRun：答错不加分只推进', () => {
  const qs = [GB.questions.byId('g-01'), GB.questions.byId('g-02')];
  const run = new GB.tower.TowerRun({ questions: qs, secondsPerQ: 10, now: () => 0, onEvent: () => {} });
  const wrong = (qs[0].answer + 1) % 4;
  run.answer(wrong);
  assert.strictEqual(run.correct, 0);
  assert.strictEqual(run.wrong, 1);
  assert.strictEqual(run.idx, 1);
  assert.strictEqual(run.timeLeftMs, 2 * 10 * 1000); // 没加时
  assert.strictEqual(run.current().id, qs[1].id);
});

test('grade：评级阈值', () => {
  assert.strictEqual(GB.tower.grade(9, 10).rank, 'S');
  assert.strictEqual(GB.tower.grade(8, 10).rank, 'A');
  assert.strictEqual(GB.tower.grade(7, 10).rank, 'B');
  assert.strictEqual(GB.tower.grade(5, 10).rank, 'C');
  assert.strictEqual(GB.tower.grade(3, 10).rank, 'D');
  assert.strictEqual(GB.tower.grade(0, 0).rank, 'D');
});

test('buildQuiz：混合题型、数量正确', () => {
  const srs = {};
  const qs = GB.tower.buildQuiz(12, srs, null, GB.questions.QUESTIONS);
  assert.strictEqual(qs.length, 12);
  const types = new Set(qs.map(q => q.type));
  assert.ok(types.has('grammar'));
  assert.ok(types.has('vocab'));
  assert.ok(types.has('spelling') || types.has('cloze'));
  // 无重复题
  assert.strictEqual(new Set(qs.map(q => q.id)).size, 12);
});

test('buildQuiz：弱项题型尾部加权', () => {
  const srs = {};
  const stats = { grammar: { right: 2, wrong: 8 }, vocab: { right: 9, wrong: 1 } };
  const qs = GB.tower.buildQuiz(8, srs, stats, GB.questions.QUESTIONS);
  const grammarCount = qs.filter(q => q.type === 'grammar').length;
  // 8 题轮转（G,V,S,C ×2）+ 尾部 2 题弱项（去重前）→ grammar 至少 2
  assert.ok(grammarCount >= 2, 'grammar 出现 ' + grammarCount + ' 次');
});
