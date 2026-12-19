/* SRS 自适应加权出题测试（第 2 轮迭代新增） */
'use strict';
const GB = Object.assign(globalThis, require('../js/game/questions.js')).GB;
require('../js/game/srs.js');

const { test } = require('node:test');
const assert = require('node:assert');

test('pick 带 stats：低正确率题型被加权（统计显著）', () => {
  const now = 1000000;
  // 加权改变的是"前 20 次抽出"的题型分布：低正确率题型应该先出
  const grammar = GB.questions.byType('grammar').slice(0, 20);
  const vocab = GB.questions.byType('vocab').slice(0, 20);
  const pool = grammar.concat(vocab);
  const stats = {
    grammar: { right: 3, wrong: 7 },   // 30% → 权重 2.2
    vocab: { right: 9, wrong: 1 }      // 90% → 权重 1.0
  };
  // 跑多次实验：统计前 12 次抽出中语法的平均占比（无权重期望 6，加权期望 ~8.25）
  let totalGrammarInFirst12 = 0;
  const RUNS = 300;
  for (let run = 0; run < RUNS; run++) {
    const srs = {};
    let g = 0;
    for (let i = 0; i < 12; i++) {
      const q = GB.srs.pick(srs, pool, now, stats);
      if (q.type === 'grammar') g++;
      srs[q.id] = { box: 0, due: Infinity, wrong: 0, right: 0, last: 0 };
    }
    totalGrammarInFirst12 += g;
  }
  const avg = totalGrammarInFirst12 / RUNS;
  // 期望 ~8.25/12（语法块 44 vs 词汇块 20 → 44/64*12 ≈ 8.25）
  assert.ok(avg > 7.0, `前 12 次语法平均 ${avg.toFixed(2)} 应显著高于无加权的 6.0`);
});

test('pick 带 stats：样本 <3 不加权', () => {
  const now = 1000000;
  const grammar = GB.questions.byType('grammar').slice(0, 20);
  const vocab = GB.questions.byType('vocab').slice(0, 20);
  const pool = grammar.concat(vocab);
  const stats = {
    grammar: { right: 0, wrong: 2 },   // 样本 2，不加权
    vocab: { right: 0, wrong: 0 }
  };
  const srs = {};
  let g = 0, v = 0;
  for (let i = 0; i < 40; i++) {
    const q = GB.srs.pick(srs, pool, now, stats);
    if (q.type === 'grammar') g++; else v++;
    srs[q.id] = { box: 0, due: Infinity, wrong: 0, right: 0, last: 0 };
  }
  // 无加权 → 约 50/50（允许 ±35 波动）
  assert.ok(Math.abs(g - v) < 28, `无加权应接近均匀：g=${g} v=${v}`);
});

test('pick 带 stats：高正确率题型不加权', () => {
  const now = 1000000;
  const grammar = GB.questions.byType('grammar').slice(0, 20);
  const pool = grammar.concat(GB.questions.byType('vocab').slice(0, 20));
  const stats = {
    grammar: { right: 9, wrong: 1 },  // 90% → 权重 1
    vocab: { right: 9, wrong: 1 }
  };
  const srs = {};
  let g = 0, v = 0;
  for (let i = 0; i < 40; i++) {
    const q = GB.srs.pick(srs, pool, now, stats);
    if (q.type === 'grammar') g++; else v++;
    srs[q.id] = { box: 0, due: Infinity, wrong: 0, right: 0, last: 0 };
  }
  assert.ok(Math.abs(g - v) < 28, `都 90% 时应接近均匀：g=${g} v=${v}`);
});

test('stats 传 null/undefined 不炸', () => {
  const pool = GB.questions.byType('grammar').slice(0, 5);
  const q = GB.srs.pick({}, pool, 1000000, null);
  assert.ok(q && q.id);
  const q2 = GB.srs.pick({}, pool, 1000000);
  assert.ok(q2 && q2.id);
});
