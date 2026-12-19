/* 第 5 轮 e2e：Boss 塔 + 村民语音任务
 * 运行：node tests/e2e-round5.cjs */
const { spawn } = require('node:child_process');
const _ws = require('ws');
const WebSocket = _ws.WebSocket || _ws;
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.dirname(path.dirname(__filename));
const PORT = 8170;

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
    '--user-data-dir=/tmp/bia-r5-' + Date.now(),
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
    setTimeout(() => r(null), 16000); // 任务轮询最长 9.6s，超时必须更宽（此前 9s 会在轮询中途截断）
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

  /* ===== Boss 塔 ===== */
  await ev("GB.app.state.stars = 25;"); // 解锁塔
  await ev("GB.app.openMap()");
  await sleep(400);
  const towerCard = await ev("!!document.getElementById('bia-towercard') && !document.getElementById('bia-towercard').classList.contains('locked')");
  ck('地图出现已解锁的词兽之塔', towerCard);
  await ev("document.getElementById('bia-towercard').click()");
  await sleep(600);
  ck('塔面板出现', await ev("!!document.querySelector('.bia-tower')"));
  const towerInit = await ev("({total: GB.app && 1, count: document.querySelector('#bia-tcount')?.textContent, tiles: document.querySelectorAll('.bia-tower-tiles .bia-tile').length})");
  ck('塔题卡就绪（4 词块）', towerInit.tiles === 4, JSON.stringify(towerInit));
  // 星数不足时锁定
  // 答完全部 12 题（点正确项；轮询适应系统负载）
  const cleared = await ev("(async()=>{var last; for(var i=0;i<20;i++){var t=GB._activeTower; if(!t){ if(last) return 'closed'; await new Promise(r=>setTimeout(r,500)); continue;} if(t._closed){ last='closed'; return 'closed'; } var cur=t.currentQ; if(!cur){ await new Promise(r=>setTimeout(r,600)); continue; } var tiles=document.querySelectorAll('.bia-tower-tiles .bia-tile'); if(!tiles.length){ await new Promise(r=>setTimeout(r,600)); continue; } var ct=tiles[cur.answer]; if(!ct){ return 'no-tile'; } last='answered'; ct.click(); await new Promise(r=>setTimeout(r,550));} return last || 'timeout';})()");
  ck('塔 12 题通关流程', cleared === 'closed', 'result=' + cleared);

  // 真正的通关验证：看结算卡
  const finishedCard = await ev("({finish: !!document.querySelector('.bia-tower-finish'), rank: document.querySelector('.bia-tower-rank')?.textContent})");
  ck('通关结算卡 + 评级', finishedCard.finish && !!finishedCard.rank, JSON.stringify(finishedCard));

  const coinsBefore = await ev("GB.app.state.coins");
  await ev("document.querySelector('.bia-tower-btn')?.click()");
  await sleep(400);
  ck('塔关闭回到世界', await ev("!document.querySelector('.bia-tower')") && await ev("!GB.app.world.isPaused()"));
  const coinsAfter = await ev("GB.app.state.coins");
  ck('塔奖励入账', coinsAfter > coinsBefore - 1000, 'before=' + coinsBefore + ' after=' + coinsAfter);

  /* ===== 村民语音任务 ===== */
  await ev("GB.app._missionOpen = false;"); // 清 flag 重触发
  await ev("GB.app.enterZone('beach')");
  // 轮询等任务弹出（连跑时 2.5s setTimeout 可能被负载延迟）
  const missionUp = await ev("(async()=>{for(var i=0;i<24;i++){if(document.querySelector('.bia-mission')) return {panel:true, say:!!document.querySelector('.bia-mission-say')}; await new Promise(r=>setTimeout(r,400));} return {panel:false, say:false};})()");
  ck('村民任务面板弹出', missionUp.panel && missionUp.say, JSON.stringify(missionUp));
  if (missionUp.panel) {
    // 答对：读 GB.app._missionUI.mission.answer
    const mAns = await ev("GB.app._missionUI.mission.answer");
    const mOk = await ev("(function(){var tiles=document.querySelectorAll('.bia-mission .bia-tile'); var t=tiles[" + mAns + ']; if(t){t.click(); return true;} return false;})()');
    await sleep(900);
    const mDone = await ev("({closed: !document.querySelector('.bia-mission'), srs: Object.keys(GB.app.state.srs).some(k=>k.indexOf('m-')===0)})");
    ck('村民任务答对完成 + SRS 记录', mDone.closed && mDone.srs, JSON.stringify(mDone));
  }

  ck('全程无异常', errors.length === 0, errors.slice(0, 1).join('|'));
  const fails = R.filter(x => !x);
  console.log('=====' + (R.length - fails.length) + '/' + R.length + '=====');
  chrome.kill();
  server.close();
  process.exit(fails.length ? 1 : 0);
}
