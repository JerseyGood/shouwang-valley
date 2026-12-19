/* 触屏 e2e（第 27 轮）：触屏开局 / 浮动摇杆走路 / 按钮不误触 / 面板手指滚动
 * 背景：旧版摇杆 display:none 且只监听自身触摸 → 触屏永远无法移动（无任何单测覆盖）
 */
'use strict';
const { spawn } = require('node:child_process');
const _ws = require('ws'); const WebSocket = _ws.WebSocket || _ws;
const http = require('node:http'); const fs = require('node:fs'); const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const PORT = 8340;
const R = []; const errors = [];
const ck = (n, o, d) => { R.push(!!o); console.log((o ? '✅' : '❌') + ' ' + n + (d ? ' · ' + d : '')); };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': path.extname(file) === '.js' ? 'application/javascript' : 'text/html' });
  fs.createReadStream(file).pipe(res);
});

let chrome;
server.listen(PORT, () => {
  chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new', '--remote-debugging-port=0', '--no-first-run',
    '--user-data-dir=/tmp/bia-touch-e2e-' + Date.now(),
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--mute-audio', '--no-sandbox', 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  chrome.stderr.on('data', d => {
    const m = String(d).match(/ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\/(\S+)/);
    if (!m) return;
    (async () => {
      const list = await (await fetch('http://127.0.0.1:' + m[1] + '/json/list')).json();
      const page = list.find(t => t.type === 'page');
      const ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise(r => ws.on('open', r));
      let id = 0; const pending = new Map();
      ws.on('message', d => {
        const msg = JSON.parse(d);
        if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
        if (msg.method === 'Runtime.exceptionThrown') errors.push((msg.params.exceptionDetails.exception?.description || '').slice(0, 160));
      });
      const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); setTimeout(() => r(null), 20000); ws.send(JSON.stringify({ id: i, method, params })); });
      const ev = async expr => {
        const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
        if (r && r.result && r.result.exceptionDetails) return undefined;
        return r?.result?.result?.value;
      };
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
      const tap = async (x, y) => { await touch('touchStart', x, y); await sleep(50); await touch('touchEnd', x, y); };

      try {
        await send('Runtime.enable'); await send('Page.enable');
        await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
        await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
        await send('Page.bringToFront');
        await send('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/' });
        await sleep(4000);

        const b = await ev("(function(){var r=document.getElementById('btn-start').getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()");
        await tap(b.x, b.y); await sleep(4200);
        ck('触屏点「开始冒险」能开局', await ev('!!(window.GB && GB.app)'));
        const sk = await ev("(function(){var e=document.querySelector('.bia-story-skip'); if(!e) return null; var r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()");
        if (sk) { await tap(sk.x, sk.y); await sleep(400); }

        // 浮动摇杆：按住画面拖动
        const p0 = await ev("({x: GB.app.world.player.position.x, z: GB.app.world.player.position.z})");
        await touch('touchStart', 195, 560);
        for (let i = 1; i <= 6; i++) { await touch('touchMove', 195 + i * 10, 560); await sleep(50); }
        await sleep(200);
        await touch('touchEnd', 255, 560);
        await sleep(300);
        const p1 = await ev("({x: GB.app.world.player.position.x, z: GB.app.world.player.position.z})");
        const moved = Math.abs(p1.x - p0.x) + Math.abs(p1.z - p0.z);
        ck('触屏拖动画面能走路', moved > 0.2, '位移 ' + moved.toFixed(2));

        // 点 HUD 按钮：开面板但不驱动角色
        const mb = await ev("(function(){var e=document.querySelector('.bia-mapbtn'); if(!e) return null; var r=e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};})()");
        if (mb) { await tap(mb.x, mb.y); await sleep(600); }
        ck('触屏点地图能打开', await ev("!!document.querySelector('.bia-mappanel')"));
        const p2 = await ev("({x: GB.app.world.player.position.x, z: GB.app.world.player.position.z})");
        ck('点面板按钮不会让角色乱跑', Math.abs(p2.x - p1.x) + Math.abs(p2.z - p1.z) < 0.05, JSON.stringify(p2));

        // 手机窄屏：面板手指滚动
        const before = await ev("(function(){var p=document.querySelector('.bia-mappanel'); return {top:p.scrollTop, h:p.scrollHeight, c:p.clientHeight};})()");
        await touch('touchStart', 195, 700);
        for (let i = 1; i <= 10; i++) { await touch('touchMove', 195, 700 - i * 45); await sleep(30); }
        await touch('touchEnd', 195, 250);
        await sleep(500);
        const after = await ev("(function(){var p=document.querySelector('.bia-mappanel'); return {top:p.scrollTop, h:p.scrollHeight, c:p.clientHeight};})()");
        ck('手机窄屏地图面板可手指滚动', after && after.h > after.c && after.top > before.top + 10, JSON.stringify(before) + ' → ' + JSON.stringify(after));

        // 摇杆在竖屏可见且不与 HUD 重叠
        const layout = await ev(`(function(){
          var r = function (s) { var e = document.querySelector(s); if (!e) return null; var b = e.getBoundingClientRect(); return {x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height)}; };
          var j = r('#joystick'), h = r('.bia-hud.hearts'), c = r('.bia-hud.coins');
          function overlap(a,b){ if(!a||!b) return false; return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y; }
          return { joy: j, overlapHearts: overlap(j,h), overlapCoins: overlap(j,c), opacity: getComputedStyle(document.querySelector('#joystick')).opacity };
        })()`);
        ck('竖屏摇杆可见且不压 HUD', layout && layout.joy && Number(layout.opacity) > 0.2 && !layout.overlapHearts && !layout.overlapCoins, JSON.stringify(layout));

        ck('全程无异常', errors.length === 0, errors.slice(0, 1).join('|'));
      } catch (e) {
        ck('套件执行', false, e.message);
      }
      const fails = R.filter(x => !x);
      console.log('=====' + (R.length - fails.length) + '/' + R.length + '=====');
      try { chrome.kill(); } catch (_) {}
      server.close();
      process.exit(fails.length ? 1 : 0);
    })().catch(e => { console.log('ERR', e.message); try { chrome.kill(); } catch (_) {} server.close(); process.exit(1); });
  });
});
setTimeout(() => { console.log('timeout'); process.exit(1); }, 120000);
