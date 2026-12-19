/* 键盘操作专项 e2e：方向键移动 / 数字键答题 / M,B 快捷键
 * 运行：node tests/e2e-keyboard.cjs */
const { spawn } = require('node:child_process');
const _ws = require('ws');
const WebSocket = _ws.WebSocket || _ws;
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.dirname(path.dirname(__filename));
const PORT = 8195;
let chrome;

const server = http.createServer((req, res) => {
  var p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  var file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': path.extname(file) === '.js' ? 'application/javascript' : 'text/html' });
  fs.createReadStream(file).pipe(res);
});

server.listen(PORT, () => {
  chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new', '--remote-debugging-port=0', '--no-first-run',
    '--user-data-dir=/tmp/bia-kb-' + Date.now(),
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--no-sandbox',
    'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  chrome.stderr.on('data', d => {
    const m = String(d).match(/ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\/(\S+)/);
    if (!m) return;
    main(m[1]).catch(e => { console.log('ERR', e.stack ? e.stack.split('\n').slice(0, 3).join('|') : e.message); try { chrome.kill(); } catch (_) {} server.close(); process.exit(1); });
  });
  setTimeout(() => { console.log('global timeout'); try { chrome.kill(); } catch (_) {} process.exit(1); }, 120000);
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
    setTimeout(() => r(null), 20000);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    return r?.result?.result?.value;
  };
  // 用 CDP Input.dispatchKeyEvent 派发真实按键
  const pressKey = async (key, code, keyCode, type) => {
    type = type || 'keyDown';
    return send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 640, deviceScaleFactor: 1, mobile: false });
  await send('Page.bringToFront');
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/` });
  await sleep(4000);
  // CDP 键事件需要页面焦点：先真实点击一次 body（Input.dispatchMouseEvent）
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 450, y: 320, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 450, y: 320, button: 'left', clickCount: 1 });
  await sleep(200);

  const R = [];
  const ck = (n, o, d) => { R.push(o); console.log((o ? '✅' : '❌') + ' ' + n + (d ? ' · ' + d : '')); };

  // 开始屏：Enter 开始（焦点已在页面）
  await pressKey('Enter', 'Enter', 13);
  await sleep(4400);
  ck('Enter 开始游戏', await ev('!!GB.app'));
  await ev("GB.onboard.ensure(GB.app.state).unlocked = true; GB.save.save(GB.app.state);");

  /* ===== 1. WASD：按键状态 + 手动帧推进（headless 下 rAF 不跑，真实浏览器正常）===== */
  // 暴露 keys 状态用于测试（world 挂调试口）
  const pos0 = await ev("({x: GB.app.world.player.position.x, z: GB.app.world.player.position.z})");
  await pressKey('w', 'KeyW', 87);
  await sleep(300);
  const wHeld = await ev("GB.app.world._testKeysDown ? GB.app.world._testKeysDown('w') : 'no-hook'");
  // 手动推进帧（等价 rAF 一帧 60ms）
  await ev("for (var i = 0; i < 10; i++) GB.app.world._testStep(0.06)");
  await pressKey('w', 'KeyW', 87, 'keyUp');
  const pos1 = await ev("({x: GB.app.world.player.position.x, z: GB.app.world.player.position.z})");
  const movedW = Math.abs(pos1.z - pos0.z) + Math.abs(pos1.x - pos0.x);
  ck('W 键按住状态被记录', wHeld === true, String(wHeld));
  ck('W 键前进（手动帧推进 10 帧）', movedW > 0.5, '位移 ' + movedW.toFixed(2));

  /* ===== 2. 方向键映射 ===== */
  const pos2 = await ev("({x: GB.app.world.player.position.x, z: GB.app.world.player.position.z})");
  await pressKey('ArrowUp', 'ArrowUp', 38);
  await sleep(200);
  const arrowHeld = await ev("GB.app.world._testKeysDown ? GB.app.world._testKeysDown('w') : 'no-hook'");
  await ev("for (var i = 0; i < 10; i++) GB.app.world._testStep(0.06)");
  await pressKey('ArrowUp', 'ArrowUp', 38, 'keyUp');
  const pos3 = await ev("({x: GB.app.world.player.position.x, z: GB.app.world.player.position.z})");
  const movedArrow = Math.abs(pos3.z - pos2.z) + Math.abs(pos3.x - pos2.x);
  ck('↑ 方向键映射到 W', arrowHeld === true, String(arrowHeld));
  ck('↑ 方向键前进', movedArrow > 0.5, '位移 ' + movedArrow.toFixed(2));

  // 左方向键
  await pressKey('ArrowLeft', 'ArrowLeft', 37);
  await sleep(200);
  const leftHeld = await ev("GB.app.world._testKeysDown ? GB.app.world._testKeysDown('a') : 'no-hook'");
  await ev("for (var i = 0; i < 10; i++) GB.app.world._testStep(0.06)");
  await pressKey('ArrowLeft', 'ArrowLeft', 37, 'keyUp');
  const pos5 = await ev("({x: GB.app.world.player.position.x, z: GB.app.world.player.position.z})");
  const movedLeft = Math.abs(pos5.x - pos3.x) + Math.abs(pos5.z - pos3.z);
  ck('← 方向键映射到 A 并平移', leftHeld === true && movedLeft > 0.3, '位移 ' + movedLeft.toFixed(2));

  /* ===== 3. M 键开地图 ===== */
  await pressKey('m', 'KeyM', 77);
  await sleep(400);
  ck('M 键打开地图', await ev("!!document.querySelector('.bia-mappanel')"));
  await pressKey('Escape', 'Escape', 27); // Esc 不一定关，用按钮
  await ev("document.querySelector('#bia-map-back')?.click()");
  await sleep(300);

  /* ===== 4. B 键切建造（建造需先修好村庄两堵墙） ===== */
  await ev("GB.app.state.walls = { bridge: Array.from({length:12},function(_,i){return i+1}), letter: Array.from({length:12},function(_,i){return i+1}) }; GB.save.save(GB.app.state); GB.app._refreshBuildBtn();");
  await sleep(300);
  await pressKey('b', 'KeyB', 66);
  await sleep(400);
  const buildOn = await ev("GB.app.buildMode.active === true && document.getElementById('bia-buildbtn').textContent.indexOf('建造中') !== -1");
  ck('B 键进入建造（按钮文字同步）', buildOn);
  await pressKey('b', 'KeyB', 66);
  await sleep(300);
  ck('B 键退出建造', await ev("GB.app.buildMode.active === false"));

  /* ===== 5. 数字键 1-4 答题 ===== */
  await ev("GB.app.enterZone('forest')");
  await sleep(400);
  await ev("(function(){if(!GB.app.beasts.some(function(b){return !b.dead;})){GB.app._respawnOne(GB.quests.zoneById('forest'));}})()");
  await ev("(function(){GB.app.beasts.forEach(function(b){b.cooldownUntil=0;}); var b=GB.app.beasts.find(function(x){return !x.dead;}); if(b){GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); for(var i=0;i<3;i++) b.update(0.05);}})()");
  // 战斗面板有 450ms 出场延迟；批量跑时机器慢，改用轮询（最多 6 秒）
  let battleOn = false;
  for (let i = 0; i < 30 && !battleOn; i++) { await sleep(200); battleOn = await ev('!!GB.app.activeBattleUI'); }
  ck('战斗开启', battleOn);
  if (battleOn) {
    // 用数字键答对（answer 索引 → 键 1-4）
    const ansIdx = await ev('GB.app.activeBattleUI.battle.question.answer');
    const key = String(ansIdx + 1);
    const hpBefore = await ev('GB.app.activeBattleUI.battle.hp');
    await pressKey(key, 'Digit' + key, 48 + ansIdx);
    await sleep(400);
    const hpAfter = await ev('GB.app.activeBattleUI.battle.hp');
    ck('数字键 ' + key + ' 答对（怪掉血）', hpAfter === hpBefore - 1, 'hp ' + hpBefore + '→' + hpAfter);
    // 战斗结束后数字键监听应被清理
    await ev('GB.app.activeBattleUI.battle.escaped()');
    await sleep(400);
    const handlerGone = await ev("(function(){var ui=GB.app.activeBattleUI; return !ui || !ui._numKeyHandler;})()");
    ck('战斗结束数字键监听清理', handlerGone);
  }

  ck('全程无异常', errors.length === 0, errors.slice(0, 1).join('|'));
  const fails = R.filter(x => !x);
  console.log('=====' + (R.length - fails.length) + '/' + R.length + '=====');
  try { chrome.kill(); } catch (_) {}
  server.close();
  process.exit(fails.length ? 1 : 0);
}
