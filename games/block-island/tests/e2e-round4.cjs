/* 第 4 轮 e2e：自由建造模式 / 25 分钟休息提醒 / 旧档兼容
 * 运行：node tests/e2e-round4.cjs */
const { spawn } = require('node:child_process');
const _ws = require('ws');
const WebSocket = _ws.WebSocket || _ws;
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.dirname(path.dirname(__filename));
const PORT = 8150;

const server = http.createServer((req, res) => {
  var p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  var file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': path.extname(file) === '.js' ? 'application/javascript' : 'text/html' });
  fs.createReadStream(file).pipe(res);
});

let chrome;

server.listen(PORT, () => {
  chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new', '--remote-debugging-port=0', '--no-first-run',
    '--user-data-dir=/tmp/bia-r4-' + Date.now(),
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--no-sandbox',
    'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  chrome.stderr.on('data', d => {
    const m = String(d).match(/ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\/(\S+)/);
    if (!m) return;
    main(m[1]).catch(e => { console.log('ERR', e.message); chrome.kill(); server.close(); process.exit(1); });
  });
  setTimeout(() => { console.log('global timeout'); chrome.kill(); process.exit(1); }, 110000);
});

async function main(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.on('open', r));
  let id = 0; const pending = new Map(); const errors = [];
  ws.on('message', d => {
    const msg = JSON.parse(d);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
  });
  const send = (method, params = {}) => new Promise(r => {
    const i = ++id; pending.set(i, r);
    setTimeout(() => r(null), 9000);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    return r?.result?.result?.value;
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  await send('Runtime.enable');
  // 保持页面"可见"：防止后台 tab 的 setTimeout 节流拖垮 8 秒胜利卡等定时器
  await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 640, deviceScaleFactor: 1, mobile: false });
  await send('Page.bringToFront');
  await send('Page.enable');
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/` });
  await sleep(4000);
  await ev("document.getElementById('btn-start').click()");
  await sleep(4200);
  await ev("GB.onboard.ensure(GB.app.state).unlocked = true; GB.save.save(GB.app.state);");

  const R = [];
  const ck = (n, o, d) => { R.push(o); console.log((o ? '✅' : '❌') + ' ' + n + (d ? ' · ' + d : '')); };

  /* ===== 建造模式（需先修好村庄两堵墙解锁） ===== */
  await ev("GB.app.state.walls = { bridge: Array.from({length:12},function(_,i){return i+1}), letter: Array.from({length:12},function(_,i){return i+1}) }; GB.save.save(GB.app.state); GB.app._refreshBuildBtn();");
  ck('建造按钮存在', await ev("!!document.getElementById('bia-buildbtn')"));
  // 给足金币
  await ev("GB.app.state.coins = 50; GB.app.hud.update();");
  await ev("document.getElementById('bia-buildbtn').click()");
  await sleep(300);
  ck('建造面板出现', await ev("GB.app.buildMode.active === true && !!document.querySelector('.bia-buildbar')"));
  // 放 3 块砖（不同色）：注意叠 3 层会触发建造挑战奖励 +15，所以扣费断言要算上奖励
  await ev("GB.app.state.buildCh = {}; GB.save.save(GB.app.state);");
  const placed1 = await ev("(function(){var bm=GB.app.buildMode; var n0=GB.app.state.built.length; bm.place(); bm.sel=5; bm.place(); bm.sel=8; bm.place(); return {n0:n0, n:GB.app.state.built.length, coins:GB.app.state.coins, ch: GB.app.state.buildCh};})()");
  ck('连放 3 块砖扣费（含挑战奖励）', placed1.n === placed1.n0 + 3 && placed1.coins === 47 + (placed1.ch && placed1.ch.stack3 ? 15 : 0), JSON.stringify(placed1));
  // 场景里真的有方块 mesh
  ck('3D 场景出现方块', await ev("Object.keys(GB.app.buildMode.meshes).length === 3"));
  // 拆 1 块返还
  const removed1 = await ev("(function(){var bm=GB.app.buildMode; var n0=GB.app.state.built.length; var c0=GB.app.state.coins; bm.remove(); return {n:GB.app.state.built.length, coins:GB.app.state.coins, n0:n0, c0:c0};})()");
  ck('拆 1 块返还 1 金币', removed1.n === removed1.n0 - 1 && removed1.coins === removed1.c0 + 1, JSON.stringify(removed1));
  // 金币不足拦截
  await ev("GB.app.state.coins = 0;");
  const broke = await ev("(function(){var bm=GB.app.buildMode; var n0=GB.app.state.built.length; bm.place(); return GB.app.state.built.length - n0;})()");
  ck('金币不足放砖被拦', broke === 0, 'delta=' + broke);
  await ev("GB.app.state.coins = 50; GB.save.save(GB.app.state);");
  // 存档持久化
  const saved = await ev("JSON.parse(localStorage.getItem('bia-save-v1'))");
  ck('建造方块存入存档', Array.isArray(saved.built) && saved.built.length === 2, 'built=' + saved.built.length);
  // 退出建造再进：方块复原
  await ev("document.getElementById('bia-buildbtn').click()"); // exit
  await sleep(200);
  await ev("(function(){Object.values(GB.app.buildMode.meshes).forEach(function(m){GB.app.world.scene.remove(m);}); GB.app.buildMode.meshes={};})()");
  await ev("document.getElementById('bia-buildbtn').click()"); // re-enter
  await sleep(300);
  ck('重进建造复原方块', await ev("Object.keys(GB.app.buildMode.meshes).length === 2"));
  // 建造模式下词兽不触发战斗
  await ev("GB.app.enterZone('forest')");
  await sleep(400);
  await ev("(function(){var b=GB.app.beasts[0]; b.cooldownUntil=0; GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);})()");
  await sleep(600);
  ck('建造模式下不被抓入战斗', await ev("GB.app.activeBattleUI === null || GB.app.activeBattleUI === undefined"));
  await ev("document.getElementById('bia-buildbtn').click()"); // exit build
  await sleep(200);

  /* ===== 25 分钟休息提醒 ===== */
  // 直接把 playMs 推到边界
  await ev("GB.app.playMs = 24 * 60 * 1000;");
  await ev("GB.app.frame(60.5)");
  await sleep(300);
  ck('25 分钟弹休息卡', await ev("!!document.querySelector('.bia-buildbar') !== false && document.body.textContent.includes('休息一下')"));
  ck('休息卡暂停世界', await ev("GB.app.world.isPaused() === true"));
  // 点继续
  await ev("(function(){var btn=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('休息好了')); if(btn) btn.click();})()");
  await sleep(300);
  ck('点继续后恢复', await ev("GB.app.world.isPaused() === false"));
  // 关闭开关后不再弹
  await ev("GB.app.state.settings.restReminder = false;");
  await ev("GB.app.playMs = 49 * 60 * 1000; GB.app.restShownAt = 24 * 60 * 1000;");
  await ev("GB.app.frame(60.5)");
  await sleep(200);
  ck('开关关闭后不弹', await ev("!document.body.textContent.includes('休息一下')"));

  /* ===== 旧档兼容（缺 built/settings 字段）===== */
  const compat = await ev("(function(){var s={version:1,coins:5,hearts:3}; localStorage.setItem('bia-save-v1', JSON.stringify(s)); var l=GB.save.load(0); return {builtOk:Array.isArray(l.built), restOk:(l.settings.restReminder!==undefined), coins:l.coins};})()");
  ck('旧档补齐 built/settings 字段', compat.builtOk && compat.restOk && compat.coins === 5, JSON.stringify(compat));

  ck('全程无异常', errors.length === 0, errors.slice(0, 1).join('|'));
  const fails = R.filter(x => !x);
  console.log('=====' + (R.length - fails.length) + '/' + R.length + '=====');
  chrome.kill();
  server.close();
  process.exit(fails.length ? 1 : 0);
}
