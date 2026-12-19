/* 第 6 轮 e2e：资源泄漏/区域切换清理/性能优化验证
 * 运行：node tests/e2e-round6.cjs */
const { spawn } = require('node:child_process');
const _ws = require('ws');
const WebSocket = _ws.WebSocket || _ws;
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.dirname(path.dirname(__filename));
const PORT = 8180;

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
    '--user-data-dir=/tmp/bia-r6-' + Date.now(),
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--no-sandbox',
    'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  chrome.stderr.on('data', d => {
    const m = String(d).match(/ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\/(\S+)/);
    if (!m) return;
    main(m[1]).catch(e => { console.log('ERR', e.message); chrome.kill(); server.close(); process.exit(1); });
  });
  setTimeout(() => { console.log('global timeout'); chrome.kill(); process.exit(1); }, 120000);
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
    setTimeout(() => r(null), 25000);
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

  /* ===== 1. 石墙 mesh 不随区域切换泄漏 ===== */
  // 记录场景物体数
  const countScene = () => ev("GB.app.world.scene.children.length");
  // 村庄（有 2 堵墙 mesh）→ 森林 → 村庄 → 森林，若泄漏 scene 会持续增长
  await ev("GB.app.enterZone('village')");
  await sleep(300);
  const c1 = await countScene();
  for (let i = 0; i < 4; i++) {
    await ev("GB.app.enterZone(i % 2 ? 'village' : 'forest')");
    await sleep(250);
  }
  const c2 = await countScene();
  // 允许词兽等正常波动（森林 3 怪），但墙 mesh 不该叠加：4 次切换泄漏会 +8 堵
  ck('石墙 mesh 不泄漏', Math.abs(c2 - c1) < 8, 'scene ' + c1 + ' → ' + c2);

  /* ===== 2. 村民任务面板切区清理 ===== */
  await ev("GB.app.state.stars = 25;"); // 解锁海滩（5⭐ 门槛）
  await ev("GB.app.enterZone('beach')");
  await sleep(3200); // 任务弹出
  const hasMission = await ev("!!document.querySelector('.bia-mission')");
  ck('海滩村民任务弹出', hasMission);
  await ev("GB.app.enterZone('forest')");
  await sleep(300);
  ck('切区后任务面板已清理', await ev("!document.querySelector('.bia-mission')"));

  /* ===== 3. mission 代际防竞态：快速切区后任务不该弹 ===== */
  await ev("GB.app._missionOpen = false");
  await ev("GB.app.enterZone('beach')");
  await sleep(200); // 2.5s 计时器还没到
  await ev("GB.app.enterZone('forest')"); // 快速切走
  await sleep(3200); // 等 2.5s 回调触发（应作废）
  ck('快速切区后任务不误弹', await ev("!document.querySelector('.bia-mission')"));

  /* ===== 4. 战斗结束相机恢复 ===== */
  await ev("GB.app.enterZone('forest')");
  await sleep(400);
  await ev("(function(){if(!GB.app.beasts.some(function(b){return !b.dead;})){GB.app._respawnOne(GB.quests.zoneById('forest'));}})()");
  await ev("(function(){GB.app.beasts.forEach(function(b){b.cooldownUntil=0;}); var b=GB.app.beasts.find(function(x){return !x.dead;}); if(b){GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);}})()");
  await sleep(600);
  // 未开战则重试
  await ev("(function(){if(!GB.app.activeBattleUI){GB.app._respawnOne(GB.quests.zoneById('forest')); GB.app.beasts.forEach(function(b){b.cooldownUntil=0;}); var b=GB.app.beasts.find(function(x){return !x.dead;}); if(b){GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);}}})()");
  await sleep(600);
  // 记录战斗中相机位置（守卫：没开战就跳过相机检查）
  const battleOpen4 = await ev('!!GB.app.activeBattleUI');
  if (battleOpen4) {
    const camInBattle = await ev("({x: GB.app.world.camera.position.x, z: GB.app.world.camera.position.z})");
    // 先转向（改变 facing）再逃跑：resume() 里 update(0) 会用新朝向算相机位置
    await ev("GB.app.world.player.rotation.y += 0.6");
    // 逃跑结束战斗
    await ev("GB.app.activeBattleUI.battle.escaped()");
    const camAfter = await ev("(async()=>{var last={x:GB.app.world.camera.position.x, z:GB.app.world.camera.position.z}; for(var i=0;i<20;i++){var p=GB.app.world.camera.position; if(!p) break; var d=Math.abs(p.x-(" + camInBattle.x + "))+Math.abs(p.z-(" + camInBattle.z + ")); if(d>0.01) return {x:p.x, z:p.z}; last={x:p.x,z:p.z}; await new Promise(r=>setTimeout(r,300));} return last;})()");
    if (camAfter) {
      const moved = Math.abs(camAfter.x - camInBattle.x) + Math.abs(camAfter.z - camInBattle.z);
      ck('战斗结束相机立即接回玩家', moved > 0.01, '位移 ' + moved.toFixed(2));
    } else {
      ck('战斗结束相机立即接回玩家', false, '相机查询失败');
    }
  } else {
    ck('战斗结束相机立即接回玩家', false, '战斗未能开启（环境不稳）');
  }

  /* ===== 5. 引信帧循环优化不破坏功能 ===== */
  await ev("(function(){GB.app.beasts.forEach(function(b){b.cooldownUntil=0;}); var b=GB.app.beasts.find(x=>!x.dead)||GB.app.beasts[0]; if(b){GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);}})()");
  await sleep(600);
  // 未开战则重试（前序场景可能消耗了怪）
  await ev("(function(){if(!GB.app.activeBattleUI){GB.app._respawnOne(GB.quests.zoneById('forest')); GB.app.beasts.forEach(function(b){b.cooldownUntil=0;}); var b=GB.app.beasts.find(x=>!x.dead); if(b){GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);}}})()");
  await sleep(600);
  const fuseWorks = await ev("(function(){var ui=GB.app.activeBattleUI; if(!ui) return 'no-battle'; if(ui.battle.isSpell()) return 'spell-mode'; ui.updateFuse(); var num=document.querySelector('#bia-fusenum'); return !!(num && String(num.textContent).match(/s$/));})()");
  ck('引信 UI 正常刷新', fuseWorks === true, String(fuseWorks));
  // 换题后缓存失效自动重建（守卫：战斗在才测）
  if (await ev('!!GB.app.activeBattleUI')) {
    await ev("GB.app.activeBattleUI.battle.fuse = 0.01; GB.app.activeBattleUI.battle.tick(0.02)");
    await sleep(400);
    ck('引信重置后仍刷新', await ev("(function(){var ui=GB.app.activeBattleUI; if(!ui) return false; ui.updateFuse(); return document.querySelector('#bia-fusenum') !== null;})()"));
  } else {
    ck('引信重置后仍刷新', false, '战斗未能开启');
  }

  /* ===== 6. 长跑稳定性：200 帧 + 内存基线 ===== */
  const mem = await ev("(function(){for(var i=0;i<200;i++){GB.app.frame(0.016);} return (performance.memory ? Math.round(performance.memory.usedJSHeapSize/1048576) : 'n/a');})()");
  ck('200 帧连跑无异常', errors.length === 0, 'heap ' + mem + 'MB');

  ck('全程无异常', errors.length === 0, errors.slice(0, 1).join('|'));
  const fails = R.filter(x => !x);
  console.log('=====' + (R.length - fails.length) + '/' + R.length + '=====');
  chrome.kill();
  server.close();
  process.exit(fails.length ? 1 : 0);
}
