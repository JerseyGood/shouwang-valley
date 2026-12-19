/* 三原型内容数据一致性单测(node --test)
 * 运行:node --test qa/
 * 说明:从三个单文件 HTML 中提取 <script> 数据数组做静态校验,不模拟 DOM。
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
function readProto(dir) {
  return fs.readFileSync(path.join(ROOT, 'prototypes', dir, 'index.html'), 'utf8');
}
/** 提取 script 并在无 DOM 沙箱中执行到抛错为止,捕获已赋值的全局数据。
 *  原型脚本顶层会访问 document,所以先注入一个万能 Proxy 假 DOM。 */
function extractData(file, varNames) {
  const html = readProto(file);
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(m, file + ' 必须含 <script>');
  const sandbox = new Proxy({}, { get: () => new Proxy(function () {}, { get: () => sandboxProxy(), apply: () => sandboxProxy(), construct: () => sandboxProxy() }) });
  function sandboxProxy() { return new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : sandboxProxy()), apply: () => sandboxProxy(), construct: () => sandboxProxy(), set: () => true }); }
  sandbox.window = sandbox; sandbox.document = sandbox;
  const captured = {};
  const ctx = vm.createContext(sandbox);
  // 逐个 varName:直接执行"提取该数组字面量"更稳,这里改为在沙箱里把 document 换成抛错前的数据段。
  // 简化方案:用正则截取 `var NAME = ... ;`(数组/对象字面量以分号结尾)在沙箱求值。
  const src = m[1];
  for (const name of varNames) {
    const re = new RegExp('var\\s+' + name + '\\s*=\\s*');
    const hit = src.match(re);
    assert.ok(hit, file + ' 缺少 var ' + name);
    const start = hit.index + hit[0].length;
    const isBrace = src[start] === '[' || src[start] === '{';
    // 字符串感知截取:数组/对象按括号配平,标量取到语句结尾的 ";"
    let depth = 0, i = start, inStr = null, out = '';
    for (; i < src.length; i++) {
      const c = src[i];
      if (inStr) { out += c; if (c === '\\') { out += src[++i]; continue; } if (c === inStr) inStr = null; continue; }
      if (c === '"' || c === "'") { inStr = c; out += c; continue; }
      if (isBrace) {
        if (c === '[' || c === '{') depth++;
        if (c === ']' || c === '}') depth--;
        if (depth === 0) { out += c; i++; break; }
      } else if (c === ';' || c === ',') { break; }
      out += c;
    }
    // JSON 往返归一化,消除 vm 跨 realm 原型差异;标量表达式(PUZZLES.length 等)在已捕获变量上下文中求值
    const val = vm.runInNewContext('(' + out + ')', Object.assign({}, captured));
    captured[name] = JSON.parse(JSON.stringify(val));
  }
  return captured;
}

test('拼写要塞:词表规模/唯一性/字段完整', () => {
  const { WORDS, ROUND } = extractData('spell-fortress', ['WORDS', 'ROUND']);
  assert.ok(WORDS.length >= ROUND, '词表必须 ≥ ROUND,否则一轮会出现 undefined');
  const words = WORDS.map(w => w.w);
  assert.equal(new Set(words).size, words.length, '词必须唯一(重复词会让 misses 统计串扰)');
  for (const w of WORDS) {
    assert.match(w.w, /^[a-z]+$/, '拼写答案必须全小写字母:' + w.w);
    assert.ok(w.m && w.m.length > 0, '缺中文释义:' + w.w);
    assert.ok(w.p && w.p.startsWith('/'), '音标格式异常:' + w.w);
  }
});

test('语法方块:词块多重集与答案一致 + 首词大写', () => {
  const { PUZZLES, TOTAL } = extractData('grammar-blocks', ['PUZZLES', 'TOTAL']);
  assert.equal(PUZZLES.length, TOTAL, 'TOTAL 必须等于 PUZZLES.length(不得硬编码)');
  for (let i = 0; i < PUZZLES.length; i++) {
    const p = PUZZLES[i];
    // 多重集相等而非源码顺序相等:允许数据段按任意顺序列词块,防"源码顺序=答案顺序"制度化泄露
    const tiles = p.words.slice().sort().join(' ');
    const ans = p.answer.split(' ').sort().join(' ');
    assert.equal(tiles, ans, `第${i + 1}题 words 必须恰好是 answer 的多重集`);
    assert.ok(p.cn && p.point && p.why, `第${i + 1}题缺 cn/point/why(错误反馈要求"为什么")`);
    const dup = p.words.filter((w, k) => p.words.indexOf(w) !== k);
    assert.deepEqual(dup, [], `第${i + 1}题词块重复会使"点槽退回"逻辑错乱`);
    assert.match(p.words[0], /^[A-Z]/, `第${i + 1}题首词块必须大写(句首大写是显式教学点)`);
    // 句中允许的例外:专有名词/缩略(其余必须小写——"大写闩"只由句首+专名构成)
    const PROPER = new Set(['Tom', 'Ben', 'Cara', 'Leo', 'Sara', 'Ali', 'Bala', 'I\'m', 'TV', 'Monday', 'Friday']);
    for (let k = 1; k < p.words.length; k++) {
      const w = p.words[k];
      assert.ok(/^[a-z0-9']+$/.test(w) || PROPER.has(w), `第${i + 1}题非首词块必须小写或专名白名单(否则大写闩失效):` + w);
    }
  }
});

test('侦探案卷:证据链存在、真凶不自证、句子唯一(账本依赖)', () => {
  const { SUSPECTS, CARDS, CULPRIT, CHAIN, CAP } = extractData('detective-case', ['SUSPECTS', 'CARDS', 'CULPRIT', 'CHAIN', 'CAP']);
  assert.ok(SUSPECTS.includes(CULPRIT), '真凶必须在指认名单里');
  const allLines = [], chainAuthors = [];
  for (const c of CARDS) {
    for (const l of c.lines) {
      allLines.push(l.t);
      if (l.chain) {
        assert.ok(CHAIN.includes(l.t), 'chain 证据必须原样出现在 CHAIN 数组:' + l.t);
        if (c.who.startsWith(CULPRIT)) chainAuthors.push(l.t);
      }
    }
  }
  assert.deepEqual(chainAuthors, [], '证据链不能由真凶自己的证词构成(自述不能作定罪核心)');
  assert.equal(new Set(allLines).size, allLines.length, '证词句子必须全局唯一(账本按文本索引)');
  for (const k of CHAIN) assert.ok(allLines.includes(k), 'CHAIN 条目必须存在于证词:' + k);
  assert.ok(CAP >= CHAIN.length, '账本容量必须 ≥ 链条长度(任何证据组合都必须可达,消灭顺序运气)');
  assert.ok(CAP <= allLines.length, '账本容量不应 ≥ 全部句子(保留"记什么"的判断空间)');
});

test('侦探案卷:案发日与推翻不在场证明的证据必须同日(教育准确性)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'prototypes', 'detective-case', 'index.html'), 'utf8');
  assert.ok(/Monday afternoon|周一/.test(html), '故事必须明确案发日(周一)——R4 中文化后匹配「周一」或原文');
  const { CARDS } = extractData('detective-case', ['CARDS']);
  // 不在场证明句(真凶卡内、提及 library)与推翻它的证据(提及 library + Monday)必须同日对撞
  let alibi = null, alibiKiller = null;
  for (const c of CARDS) for (const l of c.lines) {
    if (/library/i.test(l.t) && /4 to 5/i.test(l.t)) alibi = l.t;
    if (/library/i.test(l.t) && /Monday/i.test(l.t) && l.chain) alibiKiller = l.t;
  }
  assert.ok(alibi, '真凶必须有"在图书馆"的不在场证明句');
  assert.ok(alibiKiller, '必须存在同日(周一)推翻该不在场证明的链条证据,否则揭晓的推理无效');
});

test('守望谷不变量 I1:故事文本与学习内容集合不相交(反贴皮/反泄露)', () => {
  const story = JSON.parse(JSON.stringify(require(path.join(ROOT, 'prototypes', 'world', 'story-data.js'))));
  // 收集全部故事文本
  const texts = [];
  const ch = story.chapters.spell.ch1;
  ch.intro.forEach(x => texts.push(x.t));
  ch.waveBeats.forEach(x => texts.push(x.t));
  if (ch.bossBeat) texts.push(ch.bossBeat.t);
  ['win', 'lose', 'quit'].forEach(k => ch.outro[k].forEach(x => texts.push(x.t)));
  Object.values(ch.outro.vera).forEach(t => texts.push(t));
  const blob = texts.join(' ');
  // 学习内容集合:拼写词表全部单词 + 语法答案词 + 侦探链条句
  const { WORDS } = extractData('spell-fortress', ['WORDS']);
  const { PUZZLES } = extractData('grammar-blocks', ['PUZZLES']);
  const { CARDS } = extractData('detective-case', ['CARDS']);
  const leaked = [];
  for (const w of WORDS) {
    // 词级匹配:故事里出现完整英文单词(允许单字符词误报过滤)
    if (w.w.length >= 4 && new RegExp('\\b' + w.w + '\\b', 'i').test(blob)) leaked.push('spell:' + w.w);
  }
  for (const p of PUZZLES) {
    for (const tok of p.answer.split(' ')) {
      if (!/^[0-9]+$/.test(tok) && tok.length >= 4 && new RegExp('\\b' + tok.replace(/[^a-zA-Z]/g, '') + '\\b', 'i').test(blob)) leaked.push('grammar:' + tok);
    }
  }
  for (const c of CARDS) {
    for (const l of c.lines) {
      if (l.chain) {
        // 链条句的任意 ≥4 字母实词出现在故事里即算泄露
        for (const tok of l.t.split(/[^A-Za-z]+/)) {
          if (tok.length >= 4 && new RegExp('\\b' + tok + '\\b', 'i').test(blob)) leaked.push('detective:' + tok);
        }
      }
    }
  }
  assert.deepEqual(leaked, [], '故事文本不得携带学习内容(泄露词):' + JSON.stringify(leaked));
});

test('守望谷不变量 I4:故事剂量合规(单屏≤25汉字/节拍≤8s/开场≤30s)', () => {
  const story = JSON.parse(JSON.stringify(require(path.join(ROOT, 'prototypes', 'world', 'story-data.js'))));
  const ch = story.chapters.spell.ch1;
  const countZh = t => (t.match(/[\u4e00-\u9fff]/g) || []).length;
  const screens = [...ch.intro, ...ch.waveBeats, ch.bossBeat, ...ch.win ? [] : []].filter(Boolean);
  for (const s of screens) {
    assert.ok(countZh(s.t) <= 25, '单屏汉字超限(≤25):"' + s.t + '"=' + countZh(s.t));
    assert.ok(s.d <= 8000, '单屏时长超限(≤8s):"' + s.t + '"');
  }
  const introMs = ch.intro.reduce((a, b) => a + b.d, 0);
  assert.ok(introMs <= 30000, '开场总时长 ≤30s,实际 ' + introMs + 'ms');
  ['win', 'lose', 'quit'].forEach(k => {
    for (const s of ch.outro[k]) {
      assert.ok(countZh(s.t) <= 25, '结算屏汉字超限:"' + s.t + '"');
      assert.ok(s.d <= 8000, '结算屏时长超限:"' + s.t + '"');
    }
  });
});

/* ================= 雾中账房(R11 · AEIS 数学战线) ================= */
function extractLedger(varNames) {
  const html = readProto('ledger-math');
  const m = html.match(/<script>\n'use strict';[\s\S]*?<\/script>/);
  assert.ok(m, 'ledger-math 必须含主 script');
  const src = m[0];
  const captured = {};
  for (const name of varNames) {
    const re = new RegExp('var\\s+' + name + '\\s*=\\s*');
    const hit = src.match(re);
    assert.ok(hit, 'ledger-math 缺少 var ' + name);
    const start = hit.index + hit[0].length;
    let depth = 0, i = start, inStr = null, out = '';
    for (; i < src.length; i++) {
      const c = src[i];
      if (inStr) { out += c; if (c === '\\') { out += src[++i]; continue; } if (c === inStr) inStr = null; continue; }
      if (c === '"' || c === "'") { inStr = c; out += c; continue; }
      if (c === '[' || c === '{') depth++;
      if (c === ']' || c === '}') depth--;
      if (depth === 0 && (c === ';' || c === ',')) break;
      if (depth > 0 || c === '{' || c === '[' || c === '}' || c === ']') out += c;
      else out += c;
      if (depth === 0 && (c === '}' || c === ']')) { break; }
    }
    captured[name] = JSON.parse(JSON.stringify(vm.runInNewContext('(' + out + ')', {})));
  }
  return captured;
}

test('账房:题目结构完整(5 题/步数/答案整数/why+公式齐备)', () => {
  const { PROBLEMS } = extractLedger(['PROBLEMS']);
  assert.equal(PROBLEMS.length, 5, '原型应 5 题一局(自然终局)');
  let blanks = 0;
  for (const p of PROBLEMS) {
    assert.ok(p.id && p.title && p.text, '每题需 id/title/text');
    for (const st of p.steps) {
      blanks++;
      assert.ok(Number.isInteger(st.answer) && st.answer >= 0, st.label + ' 答案须非负整数');
      assert.ok(st.why && st.why.length > 4, st.label + ' 缺 why(错误反馈契约)');
      assert.ok(st.formula && st.formula.indexOf('___') >= 0, st.label + ' 公式须挖空(不含答案的模板)');
    }
  }
  assert.equal(blanks, 13, '13 个作答空');
});

test('账房:反馈防泄露(题干/公式/释义均不含该步答案)', () => {
  const { PROBLEMS } = extractLedger(['PROBLEMS']);
  for (const p of PROBLEMS) {
    for (const st of p.steps) {
      // 1) 题干不含任何步骤答案(词边界,避免 24 命中 124)
      for (const st2 of p.steps) {
        const re = new RegExp('(^|[^0-9])' + st2.answer + '([^0-9]|$)');
        assert.ok(!re.test(p.text), p.title + ' 题干泄露答案 ' + st2.answer);
      }
      // 2) 公式不含自己的答案(题干给定数字允许)
      const reA = new RegExp('(^|[^0-9])' + st.answer + '([^0-9]|$)');
      assert.ok(!reA.test(st.formula), p.title + ' 公式泄露答案 ' + st.answer);
      // 3) why 允许含答案(它是完整解答,三错后才出现)
      // 4) 释义零数字
      for (const [term, cn] of Object.entries(p.terms || {})) {
        assert.ok(!/[0-9]/.test(cn), '释义不得含数字:' + cn);
      }
    }
  }
});

test('账房:故事文本与数学内容隔离(剂量/静态故事无答案)', () => {
  const story = JSON.parse(JSON.stringify(require(path.join(ROOT, 'prototypes', 'world', 'story-data.js'))));
  const ch = story.chapters.ledger.ch1;
  const texts = [...ch.intro, ...ch.outro.win, ...ch.outro.lose, ...ch.outro.quit].map(x => x.t);
  const blob = texts.join(' ');
  assert.ok(!/[0-9]/.test(blob), 'ledger 故事文本不得含任何数字(与数学内容集合隔离)');
  const { PROBLEMS } = extractLedger(['PROBLEMS']);
  for (const p of PROBLEMS) for (const st of p.steps) {
    assert.ok(blob.indexOf(String(st.answer)) < 0, '故事泄露答案 ' + st.answer);
  }
});
