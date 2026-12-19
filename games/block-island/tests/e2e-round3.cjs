/* 第 3 轮迭代 e2e：escape 链路 / 心值机制 / 成就 / 胜利卡防呆
 * 运行：node tests/e2e-round3.mjs（CommonJS 落成 .cjs 更稳） */
const { spawn } = require('node:child_process');
const _ws = require('ws');
const WebSocket = _ws.WebSocket || _ws;
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.dirname(path.dirname(__filename));
const PORT = 8143;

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
    '--user-data-dir=/tmp/bia-r3-' + Date.now(),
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

  /* ===== 场景 1：escape 链（第 3 轮核心修复）===== */
  await ev("GB.app.enterZone('forest')");
  await sleep(400);
  await ev("var b=GB.app.beasts[0]; GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);");
  await sleep(500);
  ck('战斗开启', await ev('!!GB.app.activeBattleUI'));
  await ev('GB.app.activeBattleUI.battle.escaped()');
  await sleep(500);
  const s1 = await ev("({ui: !GB.app.activeBattleUI, resumed: !GB.app.world.isPaused(), wander: GB.app.beasts[0].state==='wander', panel: !!document.querySelector('.bia-qpanel')})");
  ck('escape 清理完整', s1.ui && s1.resumed && s1.wander && !s1.panel, JSON.stringify(s1));
  // 冷却期生效：玩家贴脸站 1 秒不应被重新抓入战斗
  await sleep(1000);
  ck('追击冷却生效（贴脸不抓）', await ev('!GB.app.activeBattleUI'));
  // 用另一只怪测试冷却后再战
  await ev("(function(){var b=GB.app.beasts[1]||GB.app.beasts[0]; b.cooldownUntil=0; GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);})()");
  await sleep(500);
  ck('冷却外可再战', await ev('!!GB.app.activeBattleUI'));
  await ev('GB.app.activeBattleUI.battle.escaped()');
  await sleep(400);

  /* ===== 场景 2：引信爆炸掉心 → 心尽自动撤退 ===== */
  await ev("GB.app.state.hearts = 2; GB.app.hud.renderHearts(); GB.save.save(GB.app.state);");
  // 强制开战：清所有怪冷却 + 贴脸
  await ev("(function(){GB.app.beasts.forEach(function(b){b.cooldownUntil=0;}); var b=GB.app.beasts[0]; GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);})()");
  await sleep(600);
  // 若未开战（冷却重置竞态）再试一次
  await ev("(function(){if(!GB.app.activeBattleUI){GB.app.beasts.forEach(function(b){b.cooldownUntil=0;}); var b=GB.app.beasts[0]; GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);}})()");
  await sleep(400);
  await ev("(function(){var bt=GB.app.activeBattleUI; if(bt){bt.battle.fuse=0.01; bt.battle.tick(0.02);}})()");
  await sleep(300);
  const s2 = await ev("({hearts: GB.app.state.hearts})");
  ck('爆炸扣心 2→1', s2.hearts === 1, JSON.stringify(s2));
  await ev("(function(){var bt=GB.app.activeBattleUI; if(bt){bt.battle.fuse=0.01; bt.battle.tick(0.02);}})()");
  // 轮询撤退完成（150ms 延迟回调在负载下可能晚到）
  const s3 = await ev("(async()=>{for(var i=0;i<15;i++){var r={hearts:GB.app.state.hearts, ui:!GB.app.activeBattleUI, resumed:!GB.app.world.isPaused()}; if(r.hearts===0 && r.ui && r.resumed) return r; await new Promise(r2=>setTimeout(r2,300));} return {hearts:GB.app.state.hearts, ui:!GB.app.activeBattleUI, resumed:!GB.app.world.isPaused()};})()");
  ck('心尽自动撤退', s3.hearts === 0 && s3.ui && s3.resumed, JSON.stringify(s3));

  /* ===== 场景 3：胜利回心 + 成就 + 胜利卡 8 秒自动收 ===== */
  await ev("GB.app.state.hearts = 0; GB.save.save(GB.app.state)");
  // 确保有活怪：全 dead 则补一只
  await ev("(function(){if(!GB.app.beasts.some(function(b){return !b.dead;})){GB.app._respawnOne(GB.quests.zoneById('forest'));}})()");
  await ev("(function(){var b=GB.app.beasts.find(function(x){return !x.dead;}); if(b){b.cooldownUntil=0; GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);}})()");
  await sleep(600);
  await ev("(function(){if(!GB.app.activeBattleUI){GB.app.beasts.forEach(function(b){if(!b.dead){b.cooldownUntil=0;}}); var b=GB.app.beasts.find(function(x){return !x.dead;}); if(b){GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);}}})()");
  await sleep(400);
  const won = await ev("(async()=>{var last; for(var i=0;i<15;i++){var ui=GB.app.activeBattleUI; if(!ui){if(last) return last; await new Promise(r=>setTimeout(r,400)); continue;} var bt=ui.battle; if(bt.state==='done'){last=bt.result; return bt.result;} bt.answer(bt.question.answer); if(bt.state!=='done'){await new Promise(r=>setTimeout(r,1700));}} return last || 'timeout';})()");
  ck('胜利链路（真实路径：答当前题直到怪死）', won === 'win', 'result=' + won);
  await sleep(1000);
  await sleep(8500); // 等胜利卡自动收
  const s4 = await ev("({hearts: GB.app.state.hearts, unlocked: (GB.app.state.unlocked||[]).length, card: !!document.querySelector('.bia-victory')})");
  ck('胜利卡自动收+回心+成就', s4.hearts >= 1 && s4.unlocked >= 1 && !s4.card, JSON.stringify(s4));

  /* ===== 场景 4：残留 UI 时走近新怪自动清挡 ===== */
  await ev("(function(){if(!GB.app.beasts.some(function(b){return !b.dead;})){GB.app._respawnOne(GB.quests.zoneById('forest'));}})()");
  await ev("(function(){var b=GB.app.beasts.find(function(x){return !x.dead;}); if(b){b.cooldownUntil=0; GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);}})()");
  await sleep(600);
  await ev("(function(){if(!GB.app.activeBattleUI){GB.app.beasts.forEach(function(b){if(!b.dead){b.cooldownUntil=0;}}); var b=GB.app.beasts.find(function(x){return !x.dead;}); if(b){GB.app.world.player.position.set(b.mesh.position.x+1,0,b.mesh.position.z); b.update(0.05);}}})()");
  await sleep(400);
  ck('自动清残留后可再战', await ev('!!GB.app.activeBattleUI'));

  ck('全程无异常', errors.length === 0, errors.slice(0, 1).join('|'));

  const fails = R.filter(x => !x);
  console.log('=====' + (R.length - fails.length) + '/' + R.length + '=====');
  chrome.kill();
  server.close();
  process.exit(fails.length ? 1 : 0);
}
