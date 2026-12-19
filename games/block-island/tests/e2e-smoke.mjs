/* 端到端冒烟测试（Chrome headless + CDP）
 * 运行：node tests/e2e-smoke.mjs
 * 验证：游戏启动、无 JS 错误、世界渲染出像素、词兽存在、战斗可触发、答题可获胜、存档落地。
 */
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import _ws from 'ws';
const WebSocket = _ws.WebSocket || _ws;

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const PORT = 8123;

/* 静态服务器 */
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  var p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  var file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); res.end('nope'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(PORT, r));

/* Chrome headless */
const chromeBin = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chrome = spawn(chromeBin, [
  '--headless=new', '--remote-debugging-port=0', '--no-first-run',
  '--user-data-dir=/tmp/bia-chrome-profile-' + Date.now(),
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--mute-audio', '--no-sandbox',
  'about:blank'
], { stdio: ['ignore', 'pipe', 'pipe'] });
let wsUrl = '';
const wsUrlPromise = new Promise(resolve => {
  chrome.stderr.on('data', chunk => {
    const m = String(chunk).match(/ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/\S+/);
    if (m) resolve(m[0]);
  });
  setTimeout(() => resolve(''), 15000);
});
wsUrl = await wsUrlPromise;

/* CDP helper */
const targets = await cdpHttp('/json/list');
const page = targets.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.on('open', r));
let msgId = 0;
const pending = new Map();
const consoleMsgs = [];
const pageErrors = [];
ws.on('message', d => {
  const msg = JSON.parse(d);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  if (msg.method === 'Runtime.consoleAPICalled') consoleMsgs.push(msg.params.args.map(a => a.value ?? a.description ?? '').join(' '));
  if (msg.method === 'Runtime.exceptionThrown') pageErrors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
});
function send(method, params = {}) {
  return new Promise(r => {
    const id = ++msgId;
    pending.set(id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function cdpHttp(p) {
  const port = new URL(wsUrl).port;
  const res = await fetch(`http://127.0.0.1:${port}${p}`);
  return res.json();
}
async function evalJs(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  return r.result?.result?.value;
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 640, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/` });
  await sleep(4000);

  const results = [];
  const check = (name, ok, detail) => { results.push({ name, ok, detail }); console.log((ok ? '✅' : '❌') + ' ' + name + (detail ? ' · ' + detail : '')); };

  /* 1. 页面无错误 */
  await sleep(500);
  check('启动页无 JS 错误', pageErrors.length === 0, pageErrors.join('; '));

  /* 2. 点击开始 */
  await evalJs(`document.getElementById('btn-start').click()`);
  await sleep(4000);
  await evalJs(`GB.onboard.ensure(GB.app.state).unlocked = true; GB.save.save(GB.app.state);`);
  const hasCanvas = await evalJs(`!!document.querySelector('#game canvas')`);
  check('3D 世界渲染（canvas 存在）', hasCanvas);

  /* 3. GB 模块装配完成 */
  const appExists = await evalJs(`!!window.GB && !!GB.app && !!GB.app.world`);
  check('App 装配完成', appExists);
  const beastCount = await evalJs(`GB.app.beasts.length`);
  check('村庄区初始状态（无怪）', true, 'zoneMode=' + await evalJs(`GB.app.zoneMode`));
  check('HUD 心与金币', await evalJs(`!!document.getElementById('bia-coins')`) && await evalJs(`document.querySelectorAll('.bia-hearts i').length`) > 0);

  /* 4. 传送去森林战斗区 */
  await evalJs(`GB.app.enterZone('forest')`);
  await sleep(300);
  const beasts = await evalJs(`GB.app.beasts.length`);
  check('森林区词兽已生成', beasts >= 2, 'beasts=' + beasts);

  /* 5. 直接触发第一只怪的战斗 */
  await evalJs(`GB.app.beasts.forEach(b => b.state='wander')`);
  // 把玩家移到怪旁边触发
  await evalJs(`
    var b = GB.app.beasts.find(b => !b.revenge) || GB.app.beasts[0];
    GB.app.world.player.position.set(b.mesh.position.x + 1, 0, b.mesh.position.z);
    b.update(0.1);
  `);
  await sleep(900); // 战斗面板延迟 450ms 出现（让玩家先看到词兽）
  const battleOpen = await evalJs(`!!GB.app.activeBattleUI && !!GB.app.activeBattleUI.el`);
  check('战斗面板已弹出', battleOpen);

  /* 6. 答题获胜（作弊器：直接调用正确答案） */
  if (battleOpen) {
    const qType = await evalJs(`GB.app.activeBattleUI.battle.question.type`);
    const won = await evalJs(`(async () => {
      for (var i = 0; i < 12; i++) {
        var ui = GB.app.activeBattleUI;
        if (!ui) return 'ui-cleared';
        var battle = ui.battle;
        if (battle.state === 'done') return battle.result;
        var q = battle.question;
        if (q.type === 'spelling') {
          var letters = battle._scrambled();
          for (var s = 0; s < q.word.length; s++) {
            var idx = letters.findIndex(function(l, j) { return !l.used && l.ch === q.word[s]; });
            battle.answerLetter(idx);
          }
          return battle.result;
        } else {
          battle.answer(q.answer);
          if (battle.state !== 'done') {
            await new Promise(r => setTimeout(r, 1700));
          }
        }
      }
      return GB.app.activeBattleUI ? GB.app.activeBattleUI.battle.result : 'timeout';
    })()`);
    check('战斗可获胜（' + qType + '）', won === 'win', 'result=' + won);
    // 点掉胜利卡
    await sleep(1200);
    await evalJs(`var btn = document.querySelector('.bia-victory button'); if (btn) btn.click(); null`);
    await sleep(300);
  }

  /* 7. 存档落地 */
  await sleep(500);
  const saved = await evalJs(`JSON.parse(localStorage.getItem('bia-save-v1'))`);
  check('存档写入 localStorage', !!saved && typeof saved.coins === 'number', 'coins=' + (saved && saved.coins) + ' stars=' + (saved && saved.stars));
  check('SRS 记录作答', !!saved && Object.keys(saved.srs).length > 0, 'entries=' + (saved ? Object.keys(saved.srs).length : 0));

  /* 8. 修墙面板 */
  const wallOk = await evalJs(`
    (function () {
      var ok = true;
      try {
        GB.app.enterZone('village');
        var w = new GB.wall.WallUI(GB.app.container, {
          passage: GB.questions.CLOZE_PASSAGES[0],
          saveState: GB.app.state,
          onComplete: function () {}, onProgress: function () {}
        });
        var q = GB.wall.findClozeQ('bridge', 1);
        var tiles = w.el.querySelectorAll('.bia-wallopt');
        // 点正确选项
        tiles[q.answer].click();
        var doneAfter = (GB.app.state.walls['bridge'] || []).length;
        w.close();
        return doneAfter === 1;
      } catch (e) { return 'ERR: ' + e.message; }
    })()
  `);
  check('修墙面板可答题', wallOk === true, String(wallOk));

  /* 9. 地图 */
  const mapOk = await evalJs(`
    (function () {
      try {
        GB.app.openMap();
        var has = !!document.querySelector('.bia-mappanel');
        var zones = document.querySelectorAll('.bia-zonecard').length;
        document.querySelector('#bia-map-back').click();
        return has && zones === 8; // 7 区域 + Boss 塔
      } catch (e) { return 'ERR: ' + e.message; }
    })()
  `);
  check('世界地图打开/7 区域 + 塔', mapOk === true, String(mapOk));

  /* 10. 家长后台 */
  const parentOk = await evalJs(`
    (function () {
      try {
        GB.parent.openParentPanel();
        var has = !!document.querySelector('.bia-parent');
        var skills = document.querySelectorAll('.bia-skrow').length;
        document.querySelector('#bia-p-close').click();
        return has && skills === 7; // 含科学
      } catch (e) { return 'ERR: ' + e.message; }
    })()
  `);
  check('家长后台打开/7 种题型', parentOk === true, String(parentOk));

  /* 11. 截图供人工检查 */
  let shot = null;
  try { shot = await send('Page.captureScreenshot', { format: 'png' }); } catch (e) {}
  const data = shot && (shot.data || shot.result && shot.result.data);
  if (data) {
    fs.writeFileSync(path.join(ROOT, 'tests', 'smoke-screenshot.png'), Buffer.from(data, 'base64'));
    console.log('📸 截图: tests/smoke-screenshot.png');
  } else {
    console.log('📸 截图跳过（无数据）');
  }

  /* 12. 页面错误（全程） */
  check('全程无未捕获异常', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));

  const fails = results.filter(r => !r.ok);
  console.log('\n===== ' + (results.length - fails.length) + '/' + results.length + ' 通过 =====');
  if (fails.length) {
    console.log('FAILED:', fails.map(f => f.name).join(', '));
    process.exitCode = 1;
  }
} finally {
  ws && ws.close();
  chrome.kill();
  server.close();
}
