/* 战斗状态机测试 */
'use strict';
const GB = Object.assign(globalThis, require('../js/game/questions.js')).GB;
require('../js/game/battle.js');
require('../js/game/quests.js');

const { test } = require('node:test');
const assert = require('node:assert');

function spy() {
  const events = [];
  const b = new GB.Battle({
    question: GB.questions.byId('g-01'),
    onEvent: ev => events.push(ev)
  });
  return { b, events };
}

test('答对造成伤害，三血击败触发 win', () => {
  const { b, events } = spy();
  b.answer(1); b.answer(1); b.answer(1);
  assert.strictEqual(b.state, 'done');
  assert.strictEqual(b.result, 'win');
  assert.strictEqual(b.combo, 3);
  assert.ok(events.some(e => e.type === 'win'));
});

test('答错：怪回血、引信重置、combo 归零', () => {
  const { b, events } = spy();
  b.answer(1); // hp 3→2
  b.answer(0); // 错：hp 2→3
  assert.strictEqual(b.hp, 3);
  assert.strictEqual(b.combo, 0);
  assert.strictEqual(b.wrong, 1);
  assert.strictEqual(b.fuse, b.fuseMax);
  assert.ok(events.some(e => e.type === 'wrong' && e.correctIndex === 1));
});

test('引信烧尽：爆炸事件 + 怪回血 + 引信重置', () => {
  const { b, events } = spy();
  b.answer(1); // hp 2
  b.fuse = 0.01;
  b.tick(0.02);
  assert.strictEqual(b.hp, 3);
  assert.ok(events.some(e => e.type === 'explode'));
  assert.strictEqual(b.fuse, b.fuseMax);
});

test('战斗结束后不再作答', () => {
  const { b } = spy();
  b.answer(1); b.answer(1); b.answer(1);
  const events = [];
  b.onEvent = ev => events.push(ev);
  b.answer(1);
  assert.strictEqual(events.length, 0);
  b.escaped();
  assert.strictEqual(b.result, 'win'); // 不覆盖已有结果
});

test('逃跑：结果为 escape', () => {
  const { b, events } = spy();
  b.escaped();
  assert.strictEqual(b.result, 'escape');
  assert.strictEqual(b.state, 'done');
  assert.ok(events.some(e => e.type === 'escape'));
});

test('拼写模式：正确顺序拼出单词获胜', () => {
  const q = GB.questions.byId('s-01'); // dangerous
  const events = [];
  const b = new GB.Battle({ question: q, onEvent: ev => events.push(ev) });
  assert.ok(b.isSpell());
  const letters = b._scrambled();
  assert.strictEqual(letters.length, 'dangerous'.length);
  // 按 word 顺序找到对应乱序下标
  let used = [];
  for (const ch of 'dangerous') {
    const idx = letters.findIndex((l, i) => !l.used && l.ch === ch && !used.includes(i));
    b.answerLetter(idx);
    used.push(idx);
  }
  assert.strictEqual(b.result, 'win');
  assert.strictEqual(b.spellProgress.join(''), 'dangerous');
});

test('拼写模式：拼错触发 spellWrong 且不推进', () => {
  const q = GB.questions.byId('s-01');
  const b = new GB.Battle({ question: q, onEvent: () => {} });
  const letters = b._scrambled();
  // 找一个首字母不对的下标
  const wrongIdx = letters.findIndex(l => l.ch !== 'd');
  b.answerLetter(wrongIdx);
  assert.strictEqual(b.spellProgress.length, 0);
  assert.strictEqual(b.wrong, 1);
});

test('复仇战：血量与引信更紧', () => {
  const q = GB.questions.byId('g-01');
  const b1 = new GB.Battle({ question: q, onEvent: () => {}, level: 2 });
  const b2 = new GB.Battle({ question: q, onEvent: () => {}, revenge: true, hp: GB.quests.beastHp(true, 2), level: 2 });
  assert.strictEqual(b1.maxHp, 3);
  assert.strictEqual(b2.maxHp, 5);
  assert.ok(b2.fuseMax < b1.fuseMax);
});

test('乱序字母确实被打乱（多次抽样）', () => {
  const q = GB.questions.byId('s-03'); // village
  let scrambledOnce = false;
  for (let i = 0; i < 10; i++) {
    const b = new GB.Battle({ question: q, onEvent: () => {} });
    if (b._scrambled().map(l => l.ch).join('') !== 'village') { scrambledOnce = true; break; }
  }
  assert.ok(scrambledOnce);
});
