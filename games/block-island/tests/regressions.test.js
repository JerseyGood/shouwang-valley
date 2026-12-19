/* 回归测试：每个历史上"用户先发现"的 bug 一条，防止再犯。
 * 覆盖：玩家/词兽分派、开场提示阶段化、动画时间单位、解锁后拾取、拾取持久化、
 *       lastSeen、建造放置（水面/朝向/迁移）、填空宽度稳定。
 */
'use strict';
const path = require('node:path');

/* 最小浏览器桩：app.js 顶层会碰 window/document/GB.app */
global.window = { addEventListener: function () {}, location: { href: '' }, devicePixelRatio: 1 };
function el() {
  return {
    style: {}, className: '', innerHTML: '', textContent: '', dataset: {},
    appendChild: function () {}, remove: function () {}, removeChild: function () {},
    querySelector: function () { return null; }, querySelectorAll: function () { return []; },
    addEventListener: function () {}, classList: { add: function () {}, remove: function () {}, contains: function () { return false; } },
    getBoundingClientRect: function () { return { x: 0, y: 0, width: 100, height: 40 }; },
    focus: function () {}, select: function () {}
  };
}
global.document = {
  createElement: function () { return el(); },
  getElementById: function () { return null; },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; },
  addEventListener: function () {},
  head: { appendChild: function () {} },
  body: { appendChild: function () {} }
};
global.requestAnimationFrame = function (fn) { try { fn(0); } catch (e) {} return 0; };
const store = {};
const localStorageStub = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
  setItem: function (k, v) { store[k] = String(v); },
  removeItem: function (k) { delete store[k]; }
};
global.localStorage = localStorageStub;
global.window.localStorage = localStorageStub;

const GB = require('../js/game/questions.js'); // 模块导出即 GB（root 是 window 桩）
require('../js/game/srs.js');
require('../js/game/progress.js');
require('../js/game/quests.js');
require('../js/game/world.js');
require('../js/game/onboard.js');
require('../js/game/build.js');
require('../js/game/wall.js');
require('../js/game/story.js');
require('../js/game/achievements.js');
require('../js/game/app.js');

const { test } = require('node:test');
const assert = require('node:assert');

/* ---------- 1. 玩家不再被当成词兽绘制（第 21 轮 bug） ---------- */
test('renderKey：玩家/词兽/道具各走各的渲染器', () => {
  assert.strictEqual(GB.world.renderKey({ kind: 'player', rotation: { y: 0 } }), 'player', '玩家必须走 drawPlayer');
  assert.strictEqual(GB.world.renderKey({ kind: 'creeper' }), 'beast');
  assert.strictEqual(GB.world.renderKey({ kind: 'slime', revenge: true }), 'beast');
  assert.strictEqual(GB.world.renderKey({ type: 'coin' }), 'coin');
  assert.strictEqual(GB.world.renderKey({ type: 'chest' }), 'chest');
  assert.strictEqual(GB.world.renderKey({ type: 'npc' }), 'npc');
  assert.strictEqual(GB.world.renderKey({ type: 'tree' }), 'tree');
  assert.strictEqual(GB.world.renderKey({ type: 'block' }), 'block');
  assert.strictEqual(GB.world.renderKey({ type: 'windmill' }), 'windmill');
  // 玩家对象不能命中词兽分支（历史 bug：kind='player' → BEAST_LOOKS.creeper）
  assert.notStrictEqual(GB.world.renderKey({ kind: 'player' }), 'beast');
});

/* ---------- 2. 开场提示按阶段给文案（第 22 轮 bug） ---------- */
test('introTipBody：新手期不引导战斗/修墙，解锁后才提', () => {
  const s = GB.save.defaults(0);
  const locked = GB.App.prototype.introTipBody(s);
  assert.ok(locked.indexOf('长者') >= 0, '新手期应引导找长者');
  assert.ok(locked.indexOf('修墙') < 0 && locked.indexOf('战斗') < 0, '新手期不应提修墙/战斗');

  s.tutorial.unlocked = true;
  const open = GB.App.prototype.introTipBody(s);
  assert.ok(open.indexOf('战斗') >= 0 && open.indexOf('修墙') >= 0, '解锁后应引导战斗/修墙');
});

/* ---------- 3. 动画时间单位（第 19 轮 bug：云快 1000 倍） ---------- */
test('timeSec：毫秒转秒（防动画再快 1000 倍）', () => {
  assert.strictEqual(GB.world.timeSec(0), 0);
  assert.strictEqual(GB.world.timeSec(1000), 1);
  assert.strictEqual(GB.world.timeSec(2500), 2.5);
  assert.strictEqual(GB.world.timeSec(undefined), 0);
});

/* ---------- 4. 解锁后仍能开宝箱/捡金币（第 24 轮 bug） ---------- */
function stubApp(state, sprites) {
  const app = Object.create(GB.App.prototype);
  app.state = state;
  app.world = {
    player: { position: { x: 0, y: 0, z: 0 } },
    scene: { children: [], remove: function (o) { var i = this.children.indexOf(o); if (i >= 0) this.children.splice(i, 1); } },
    screenOf: function () { return { sx: 100, sy: 100 }; }
  };
  app._onboardSprites = sprites;
  app.tut = state.tutorial;
  app.onboard = GB.onboard;
  app._floatText = function () {};
  app.hud = { update: function () {} };
  app._refreshHudChip = function () {};
  app.container = { appendChild: function () {}, querySelector: function () { return null; } };
  app.beasts = [];
  app.celebrate = function () {};
  return app;
}

test('_onboardTick：解锁后开宝箱仍然生效（只是不计新手进度）', () => {
  const s = GB.save.defaults(0);
  s.tutorial.unlocked = true;
  s.tutorial.chests = 1;
  const chest = { type: 'chest', position: { x: 0, y: 0, z: 0 }, opened: false };
  const app = stubApp(s, { coins: [], chests: [chest], npc: null });
  const before = s.coins;
  GB.App.prototype._onboardTick.call(app);
  assert.ok(chest.opened, '宝箱应被打开');
  assert.strictEqual(s.coins, before + 5, '应 +5 金币');
  assert.strictEqual(s.tutorial.chests, 1, '解锁后不再累计新手进度');
});

test('_onboardTick：解锁后金币仍然可捡', () => {
  const s = GB.save.defaults(0);
  s.tutorial.unlocked = true;
  const coin = { type: 'coin', position: { x: 0, y: 0, z: 0 }, taken: false };
  const app = stubApp(s, { coins: [coin], chests: [], npc: null });
  const before = s.coins;
  GB.App.prototype._onboardTick.call(app);
  assert.ok(coin.taken, '金币应被拾取');
  assert.strictEqual(s.coins, before + 1);
});

test('_onboardTick：新手期计数照常累加，且达成后解锁', () => {
  const s = GB.save.defaults(0);
  s.tutorial.npc = true;
  s.tutorial.coins = 11; // 差最后一枚
  const coin = { type: 'coin', position: { x: 0, y: 0, z: 0 }, taken: false };
  const app = stubApp(s, { coins: [coin], chests: [{ type: 'chest', position: { x: 99, y: 0, z: 99 }, opened: false }], npc: null });
  s.tutorial.chests = 1;
  GB.App.prototype._onboardTick.call(app);
  assert.strictEqual(s.tutorial.coins, 12, '新手期累加');
  assert.strictEqual(GB.onboard.unlocked(s), true, '12 枚 + 对话 + 宝箱应解锁');
});

/* ---------- 5. 拾取持久化（第 22 轮 P2：防刷资源） ---------- */
test('onboard：picked/openedChests 持久化 + 旧档补字段', () => {
  const s = { tutorial: { npc: true, coins: 1, chests: 0, unlocked: false } }; // 旧档：无 picked
  assert.strictEqual(GB.onboard.isPicked(s, 3, 4), false);
  GB.onboard.markPicked(s, 3, 4);
  assert.strictEqual(GB.onboard.isPicked(s, 3, 4), true);
  assert.strictEqual(GB.onboard.isPicked(s, 4, 4), false, '不同格不应误判');
  GB.onboard.markChestOpened(s, -9, 6);
  assert.strictEqual(GB.onboard.isChestOpened(s, -9, 6), true);
});

/* ---------- 6. lastSeen（第 22 轮 P2：家长面板总游玩） ---------- */
test('progress.save：写入 lastSeen', () => {
  const s = GB.save.defaults(0);
  s.lastSeen = 0;
  GB.save.save(s);
  assert.ok(s.lastSeen > 0, '保存时必须刷新 lastSeen');
});

/* ---------- 7. 建造：水面禁放 / 朝向 / 叠放 / 旧档迁移 ---------- */
function stubBuild(groundH) {
  const built = [];
  const app = {
    state: { built: built, coins: 99 },
    world: {
      player: { position: { x: -9, z: 10 }, rotation: { y: Math.PI } },
      findGroundY: function () { return groundH; },
      scene: { add: function () { return {}; }, remove: function () {} },
      addBlock: function () { return {}; }
    },
    celebrate: function () {},
    hud: { update: function () {} },
    container: { querySelector: function () { return null; } }
  };
  const bm = Object.create(GB.build.BuildMode.prototype);
  bm.app = app;
  bm.state = app.state;
  bm.meshes = {};
  bm.sel = 0;
  bm.bar = { querySelector: function () { return null; } };
  return bm;
}

test('建造：水面上放砖被拒绝，不扣金币', () => {
  const bm = stubBuild(0.2); // 水面
  const before = bm.state.coins;
  bm.place();
  assert.strictEqual(bm.state.built.length, 0, '不应放下方块');
  assert.strictEqual(bm.state.coins, before, '不应扣金币');
});

test('建造：朝向决定放置位置（rotation.y 生效）', () => {
  const bm = stubBuild(2.4);
  bm.app.world.player.rotation.y = Math.PI;   // 朝 +z
  const a = bm.frontCell();
  bm.app.world.player.rotation.y = Math.PI / 2; // 朝 -x
  const b = bm.frontCell();
  assert.notDeepStrictEqual([a.x, a.z], [b.x, b.z], '不同朝向应放在不同格');
  assert.strictEqual(a.y, 2, '底面=地面高度');
});

test('建造：同格叠放步进 +2', () => {
  const bm = stubBuild(2.4);
  bm.app.world.player.rotation.y = Math.PI;
  bm.place();
  bm.place();
  bm.place();
  const ys = bm.state.built.map(function (b) { return b.y; });
  assert.deepStrictEqual(ys, [2, 4, 6]);
});

test('建造：旧档迁移（半格→整数、悬浮高度→地面、水上块丢弃）', () => {
  const bm = stubBuild(2.4);
  bm.app.world.findGroundY = function (x, z) { return x === 99 ? 0.2 : 2.4; };
  bm.state.built = [
    { x: -8.5, y: 4, z: 8.5, c: 1 },   // 旧半格 + 悬浮
    { x: -8.5, y: 6, z: 8.5, c: 2 },   // 同格叠放
    { x: 99, y: 3, z: 99, c: 3 }       // 水上旧块 → 丢弃
  ];
  bm._migrate();
  const list = bm.state.built;
  assert.strictEqual(list.length, 2, '水上块应丢弃');
  assert.ok(Number.isInteger(list[0].x) && Number.isInteger(list[0].z), '坐标应为整数');
  assert.strictEqual(list[0].y, 2, '底面回到地面');
  assert.strictEqual(list[1].y, 4, '叠放步进 2');
});

/* ---------- 8. 填空宽度稳定（第 23 轮 bug：填空页面晃动） ---------- */
test('wall.renderSentence：同一个空的"挖空"和"已填"宽度一致', () => {
  const passage = GB.questions.CLOZE_PASSAGES ? GB.questions.CLOZE_PASSAGES[0] : null;
  // 兼容：优先从题库取段落
  const p = passage || (function () {
    const q = GB.questions.QUESTIONS.filter(function (x) { return x.type === 'cloze'; })[0];
    return q ? GB.questions.passageOf(q.passageId) : null;
  })();
  assert.ok(p, '需要至少一段完形填空语篇');

  const empty = GB.wall.renderSentence(p, [], 1);
  const filled = GB.wall.renderSentence(p, [1], 2);
  const widthOf = function (html, cls) {
    const m = html.match(new RegExp('class="' + cls + '" style="width:([0-9.]+)em"'));
    return m ? m[1] : null;
  };
  const wEmpty = widthOf(empty, 'hole');
  const wFilled = widthOf(filled, 'filled');
  assert.ok(wEmpty, '挖空应有固定宽度');
  assert.ok(wFilled, '已填应有固定宽度');
  assert.strictEqual(wEmpty, wFilled, '填空前后宽度必须一致（否则行重排导致页面晃动）');
});

test('wall.blankWidthEm：宽度随最长选项增长', () => {
  const p = (GB.questions.CLOZE_PASSAGES && GB.questions.CLOZE_PASSAGES[0]) || null;
  if (!p) return; // 题库结构变化时跳过（其它测试已覆盖段落存在性）
  const n = 1;
  const q = GB.wall.findClozeQ(p.id, n);
  if (!q) return;
  const maxLen = Math.max.apply(null, q.options.map(function (o) { return o.length; }));
  const em = parseFloat(GB.wall.blankWidthEm(p.id, n));
  assert.ok(em >= 3.4, '最小宽度 3.4em');
  assert.ok(em >= maxLen * 0.62, '宽度需容纳最长选项');
});

/* ---------- 9. SRS 选题：都做过时选最久没复习的（此前未覆盖） ---------- */
test('srs.pick：全部做过时选 due 最早的', () => {
  const now = Date.now();
  const pool = [{ id: 'a', zone: 'forest' }, { id: 'b', zone: 'forest' }, { id: 'c', zone: 'forest' }];
  const state = {};
  GB.srs.ensureEntry(state, 'a');
  GB.srs.ensureEntry(state, 'b');
  GB.srs.ensureEntry(state, 'c');
  state.a.due = now + 3 * 86400000; state.a.seen = 3;
  state.b.due = now - 2 * 86400000; state.b.seen = 3;
  state.c.due = now + 1 * 86400000; state.c.seen = 3;
  const picked = GB.srs.pick(state, pool, now, {});
  assert.strictEqual(picked.id, 'b', '应选最久没复习的（due 最早）');
});

test('srs.pick：新题优先（都未做过时从新鲜池选）', () => {
  const now = Date.now();
  const pool = [{ id: 'x', zone: 'forest' }, { id: 'y', zone: 'forest' }];
  const picked = GB.srs.pick({}, pool, now, {});
  assert.ok(pool.some(function (q) { return q.id === picked.id; }), '应从池中选一题');
});

/* ---------- 10. 区域故事只讲一次 ---------- */
test('story.zoneLore：每个区域只返回一次，未知区域不返回', () => {
  const s = GB.save.defaults(0);
  const first = GB.story.zoneLore(s, 'forest');
  assert.ok(first && first.length > 0, '首次进入森林应有故事');
  const second = GB.story.zoneLore(s, 'forest');
  assert.strictEqual(second, null, '第二次不再重复');
  assert.strictEqual(GB.story.zoneLore(s, 'no-such-zone'), null);
});

/* ---------- 11. 修墙：nextBlank 顺序 + 完成判定 ---------- */
test('wall.nextBlank：按 1..12 顺序返回第一个未完成的空', () => {
  const w = Object.create(GB.wall.WallUI.prototype);
  w.done = [2, 5];
  assert.strictEqual(w.nextBlank(), 1);
  w.done = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  assert.strictEqual(w.nextBlank(), 12);
  w.done = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  assert.strictEqual(w.nextBlank(), null);
});

/* ---------- 12. 成就：只解锁一次，不重复 ---------- */
test('achievements.check：成就只解锁一次', () => {
  const s = GB.save.defaults(0);
  s.coins = 999; // 触发金币类成就
  const first = GB.achievements.check(s, null);
  const second = GB.achievements.check(s, null);
  assert.ok(Array.isArray(first), 'check 返回新解锁列表');
  assert.strictEqual(second.length, 0, '已解锁的成就不会重复');
});

/* ---------- 13. 建造：拆除返还金币 + 无块提示 ---------- */
test('建造：拆砖返还 1 金币，并移除存档记录', () => {
  const bm = stubBuild(2.4);
  bm.app.world.player.rotation.y = Math.PI;
  bm.place();
  const coinsAfterPlace = bm.state.coins;
  assert.strictEqual(bm.state.built.length, 1);
  bm.remove();
  assert.strictEqual(bm.state.built.length, 0, '存档记录应移除');
  assert.strictEqual(bm.state.coins, coinsAfterPlace + 1, '应返还 1 金币');
});

test('建造：没有可拆方块时给提示且不改动金币', () => {
  const bm = stubBuild(2.4);
  let said = null;
  bm.app.celebrate = function (t) { said = t; };
  const before = bm.state.coins;
  bm.remove();
  assert.ok(said && said.indexOf('没有') >= 0, '应提示这里没有可拆的方块');
  assert.strictEqual(bm.state.coins, before);
});

/* ---------- 14. 金币规划：出生点 3 格内不放币（第 22 轮 P2） ---------- */
test('onboard.planCoins：出生点 3 格内没有金币', () => {
  const t = GB.world.makeTerrain(42, 42);
  const village = GB.quests.VILLAGE_CENTER;
  const spawn = [village[0], village[1] + 4];
  const coins = GB.onboard.planCoins(t, village, [-8, -9], 26, spawn);
  coins.forEach(function (c) {
    const d = Math.sqrt(Math.pow(c.x - spawn[0], 2) + Math.pow(c.z - spawn[1], 2));
    assert.ok(d >= 3, '金币 (' + c.x.toFixed(1) + ',' + c.z.toFixed(1) + ') 距出生点 ' + d.toFixed(2) + ' 格');
  });
});

/* ---------- 15. 数据一致性：每段完形填空 12 个空都有且仅有一题 ---------- */
test('完形填空数据：每段 12 个空、无缺题、无重复', () => {
  const passages = GB.questions.CLOZE_PASSAGES || [];
  assert.ok(passages.length >= 1, '至少一段完形填空');
  passages.forEach(function (p) {
    const blanks = {};
    GB.questions.QUESTIONS.forEach(function (q) {
      if (q.type === 'cloze' && q.passageId === p.id) blanks[q.blank] = (blanks[q.blank] || 0) + 1;
    });
    for (let i = 1; i <= 12; i++) {
      assert.ok(blanks[i], '段落 ' + p.id + ' 缺第 ' + i + ' 空的题目（会导致面板提前关闭）');
      assert.strictEqual(blanks[i], 1, '段落 ' + p.id + ' 第 ' + i + ' 空题目重复');
    }
  });
});

/* ---------- 16. 故事重看入口（第 26 轮：用户可以再次打开开场故事） ---------- */
test('story：看过之后 maybeShowIntro 不再自动弹，但 playIntro 可强制重播', () => {
  const s = GB.save.defaults(0);
  assert.strictEqual(typeof GB.story.playIntro, 'function', '需要提供强制重播入口');
  GB.story.ensure(s).introSeen = true;
  const fakeApp = { state: s, container: { appendChild: function () {} } };
  assert.strictEqual(GB.story.maybeShowIntro(fakeApp), false, '已看过不再自动弹');
});

/* ---------- 17. 主线任务指引（用户："核心任务在哪里触发"） ---------- */
test('objective：按状态给出当前主线目标', () => {
  const s = GB.save.defaults(0);
  let o = GB.App.prototype.objective(s);
  assert.ok(o.text.indexOf('新手') >= 0, '未解锁 → 新手任务');

  s.tutorial.unlocked = true;
  o = GB.App.prototype.objective(s);
  assert.ok(o.text.indexOf('修复村庄') >= 0, '解锁后未修墙 → 修复村庄');

  s.walls = { bridge: Array.from({ length: 12 }, (v, i) => i + 1), letter: Array.from({ length: 12 }, (v, i) => i + 1) };
  s.stars = 5;
  o = GB.App.prototype.objective(s);
  assert.ok(o.text.indexOf('星星') >= 0, '墙修完但星星不足 → 攒星星');

  s.stars = 25;
  o = GB.App.prototype.objective(s);
  assert.ok(o.text.indexOf('词兽之塔') >= 0, '星星够 → 词塔');
});

/* ---------- 18. 金币每日刷新（用户："金币拿完了还会有别的任务吗"） ---------- */
test('_dailyRefresh：跨天后金币重新刷出（picked 清空）', () => {
  const s = GB.save.defaults(0);
  const app = Object.create(GB.App.prototype);
  app.state = s;
  app.tut = s.tutorial;
  s.tutorial.coinDay = '2000-01-01';
  s.tutorial.picked = { '1,1': 1, '2,2': 1 };
  app._dailyRefresh();
  assert.deepStrictEqual(s.tutorial.picked, {}, '跨天应清空已拾取记录（金币重生）');
  assert.ok(s.tutorial.coinDay && s.tutorial.coinDay !== '2000-01-01', '记录当天日期');
  // 同一天再调用不应重复清空
  s.tutorial.picked = { '3,3': 1 };
  app._dailyRefresh();
  assert.strictEqual(Object.keys(s.tutorial.picked).length, 1, '同一天不清空');
});

/* ---------- 19. 武器：解锁后装备 ---------- */
test('_syncWeapon：解锁后玩家装备木剑', () => {
  const s = GB.save.defaults(0);
  const app = Object.create(GB.App.prototype);
  app.state = s;
  app.world = { player: {} };
  app.container = { querySelector: function () { return null; }, appendChild: function () {} };
  app._syncWeapon();
  assert.strictEqual(app.world.player.armed, false, '未解锁不装备');
  s.tutorial.unlocked = true;
  app._syncWeapon();
  assert.strictEqual(app.world.player.armed, true, '解锁后装备武器');
});


/* ---------- 20. 建造：修好村庄后解锁 + 挑战奖励 ---------- */
test('buildUnlocked：修好两堵墙才解锁建造', () => {
  const s = GB.save.defaults(0);
  const app = Object.create(GB.App.prototype);
  app.state = s;
  assert.strictEqual(app.buildUnlocked(), false, '未修墙不解锁');
  s.walls = { bridge: Array.from({ length: 12 }, (v, i) => i + 1) };
  assert.strictEqual(app.buildUnlocked(), false, '只修一堵不解锁');
  s.walls.letter = Array.from({ length: 12 }, (v, i) => i + 1);
  assert.strictEqual(app.buildUnlocked(), true, '两堵都修好解锁');
});

test('建造挑战：叠 3 层给 15 金币，只奖励一次', () => {
  const s = GB.save.defaults(0);
  s.coins = 100;
  const bm = Object.create(GB.build.BuildMode.prototype);
  bm.state = s;
  const app = { state: s, hud: { update: function () {} }, celebrate: function () {} };
  bm.app = app;
  bm.bar = { querySelector: function () { return null; } };
  s.built = [
    { x: 0, y: 0, z: 0, c: 1 }, { x: 0, y: 2, z: 0, c: 2 }, { x: 0, y: 4, z: 0, c: 3 }
  ];
  bm._checkChallenges();
  assert.strictEqual(s.buildCh.stack3, true, '叠 3 层应达成');
  const after = s.coins;
  assert.strictEqual(after, 115, '奖励 15 金币');
  bm._checkChallenges();
  assert.strictEqual(s.coins, after, '同一挑战不重复奖励');
});
