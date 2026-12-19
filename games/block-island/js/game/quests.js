/* 方块岛大冒险 · 世界/任务配置（纯逻辑）
 * 区域 = 题型，星星门槛 = 软性难度爬坡。
 */
(function (root) {
  'use strict';
  var GB = root.GB = root.GB || {};

  /* 村庄中心（坐标已对照实际地形验证：5×5 陆地、建筑落点全部在岸上）
   * 注意：改地形 seed/尺寸后必须重算，否则建筑/词兽会落水。 */
  var VILLAGE_CENTER = [-12, 8];

  var ZONES = [
    { id: 'village', name: 'Village 村庄', type: 'cloze',  color: '#E8871E', starNeed: 0,  beast: null,        center: [-12, 8],   desc: '修墙补完形，重建家园' },
    { id: 'forest',  name: 'Forest 森林',  type: 'grammar', color: '#3E9B4F', starNeed: 0,  beast: 'creeper',  center: [-8, -9], desc: '语法爬行者出没' },
    { id: 'beach',   name: 'Beach 海滩',   type: 'listening', color: '#46B5A5', starNeed: 5, beast: 'crab',     center: [13, -4], desc: '听发音选意思' },
    { id: 'cave',    name: 'Cave 洞穴',    type: 'spelling', color: '#D64545', starNeed: 10, beast: 'slime',    center: [12, -11], desc: '拼写兽巢穴' },
    { id: 'lab',     name: 'Lab 实验室',   type: 'science', color: '#B0468C', starNeed: 15, beast: 'ghost',    center: [8, 13],   desc: '科学幽灵出没' },
    { id: 'snow',    name: 'Snow 雪山',    type: 'vocab',   color: '#7B5CC6', starNeed: 20, beast: 'zombie',   center: [0, 0],    desc: '雪峰同义词僵尸' },
    { id: 'volcano', name: 'Volcano 火山', type: 'reading', color: '#3F8CC9', starNeed: 35, beast: 'dragon',   center: [-7, -4],  desc: 'Boss 阅读魔龙' }
  ];

  function zoneById(id) {
    return ZONES.find(function (z) { return z.id === id; }) || null;
  }
  function isUnlocked(zone, stars) { return stars >= zone.starNeed; }

  /* 胜利奖励 */
  function rewards(zoneId, revenge) {
    var base = { coins: 10, xp: 12, stars: 1 };
    if (zoneId === 'volcano') { base.coins = 30; base.xp = 40; base.stars = 5; }
    if (revenge) { base.coins += 8; base.xp += 10; }
    return base;
  }

  /* 战斗血量：普通 3，复仇 = 3 + wrong 次数（封顶 6） */
  function beastHp(revenge, wrongCount) {
    return revenge ? Math.min(6, 3 + (wrongCount || 0)) : 3;
  }

  /* 村庄建筑：修墙进度驱动 */
  function buildingFromWalls(walls) {
    var b = { smithy: true, library: false, post: false, ship: false };
    var bridgeDone = (walls.bridge || []).length >= 12;
    var letterDone = (walls.letter || []).length >= 12;
    b.library = bridgeDone;
    b.post = letterDone;
    b.ship = bridgeDone && letterDone;
    return b;
  }

  GB.quests = { ZONES: ZONES, VILLAGE_CENTER: VILLAGE_CENTER, zoneById: zoneById, isUnlocked: isUnlocked, rewards: rewards, beastHp: beastHp, buildingFromWalls: buildingFromWalls };
  if (typeof module !== 'undefined' && module.exports) module.exports = GB;
})(typeof window !== 'undefined' ? window : globalThis);
