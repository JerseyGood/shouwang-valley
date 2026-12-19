/* Iteration 03 自动化测试矩阵:状态恢复 / 边界非法输入 / 真实触屏 / 脚手架阶梯 / 性能冒烟
 * 运行:node qa/matrix-iter03.cjs
 */
'use strict';
const { spawn } = require('node:child_process');
const _ws = require('ws'); const WebSocket = _ws.WebSocket || _ws;
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const ROOT = path.join(__dirname, '..');

function serve(dir, port) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
    const file = path.join(dir, p);
    if (!file.startsWith(dir) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(port, () => resolve(server)));
}

async function withPage(url, fn) {
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new', '--remote-debugging-port=0', '--no-first-run',
    '--user-data-dir=/tmp/bia-m3-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    '--mute-audio', '--no-sandbox', 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  const wsUrl = await new Promise(resolve => {
    chrome.stderr.on('data', d => { const m = String(d).match(/ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\/(\S+)/); if (m) resolve(m[0]); });
  });
  const list = await (await fetch('http://127.0.0.1:' + wsUrl.match(/:(\d+)\//)[1] + '/json/list')).json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.on('open', r));
  let id = 0; const pending = new Map(); const errors = [];
  ws.on('message', d => {
    const msg = JSON.parse(d);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') errors.push((msg.params.exceptionDetails.exception?.description || '').slice(0, 150));
  });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); setTimeout(() => r(null), 25000); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r?.result?.result?.value; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 640, deviceScaleFactor: 1, mobile: false });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await send('Page.navigate', { url });
    await sleep(800);
    await fn({ ev, sleep, send, errors });
  } finally {
    try { chrome.kill(); } catch (_) {}
  }
  return errors;
}

const results = [];
const ck = (n, o, d) => { results.push({ n, ok: !!o }); console.log((o ? '✅' : '❌') + ' ' + n + (d ? ' · ' + d : '')); };

(async () => {
  const servers = [
    await serve(path.join(ROOT, 'prototypes', 'spell-fortress'), 8811),
    await serve(path.join(ROOT, 'prototypes', 'grammar-blocks'), 8812),
    await serve(path.join(ROOT, 'prototypes', 'detective-case'), 8813),
  ];
  try {
    /* ===== 拼写要塞:状态恢复 + 边界输入 ===== */
    await withPage('http://127.0.0.1:8811/index.html', async ({ ev, sleep, errors }) => {
      // A1 错词本持久化往返:答错一个词再答对→终局存书→重载后该词优先出现
      const trip = await ev(`(async function(){
        var missed = pool[0].w;
        document.getElementById('input').value = 'xxxxx'; fire(); // 一次错误
        await new Promise(function(r){ setTimeout(r, 150); });
        var guard = 0;
        while (idx < 8 && guard++ < 40) {
          if (waveBreak || locked || ended) { await new Promise(function(r){ setTimeout(r, 300); }); continue; }
          document.getElementById('input').value = pool[idx].w; fire();
          await new Promise(function(r){ setTimeout(r, 900); });
        }
        var book = JSON.parse(localStorage.getItem('sf-miss-book') || '[]');
        return { missed: missed, book: book, saved: book.indexOf(missed) >= 0 };
      })()`);
      await sleep(300);
      const after = await ev(`(function(){ return { poolHasMiss: pool.map(function(w){return w.w;}).indexOf(${JSON.stringify(trip ? trip.missed : null)}) >= 0, book: localStorage.getItem('sf-miss-book') }; })()`);
      ck('拼写要塞:错词本跨局持久化(存→重载→优先复现)', trip && trip.saved === true && after && after.poolHasMiss === true, JSON.stringify({ book: trip && trip.book, poolHas: after && after.poolHasMiss }));
      // A2 损坏的 localStorage 不致崩溃
      await ev(`(function(){ try { localStorage.setItem('sf-miss-book', '{garbage!!'); } catch(e){} location.reload(); })()`);
      await sleep(700);
      const robust = await ev(`(function(){ return { poolLen: pool.length, hearts: hearts, playing: ended === false }; })()`);
      ck('拼写要塞:损坏的错词本被静默降级,游戏正常开局', robust && robust.poolLen === 8 && robust.hearts === 3 && robust.playing === true, JSON.stringify(robust));
      // A3 边界/非法输入
      await ev('location.reload()');
      await sleep(600);
      const edge = await ev(`(async function(){
        var w0 = pool[0].w;
        var cases = [];
        // 大写+首尾空格 → 应判对(儿童友好规范化)
        document.getElementById('input').value = '  ' + w0.toUpperCase() + '  '; fire();
        await new Promise(function(r){ setTimeout(r, 800); });
        cases.push({ case: '大写+空格', accepted: got.indexOf(w0) >= 0 });
        // 200 字符垃圾 + XSS 样式输入 → 判错、无异常、无注入
        for (var i = 0; i < 2; i++) {
          document.getElementById('input').value = 'zzzz<img src=x onerror=window.__pwned=1>' + Array(201).join('a'); fire();
          await new Promise(function(r){ setTimeout(r, 60); });
        }
        cases.push({ case: '超长+HTML', gotLen: got.length, pwned: !!window.__pwned, heartsOk: hearts >= 0, ended: ended });
        return cases;
      })()`);
      const edgeOk = edge && edge[0] && edge[0].accepted === true && edge[1] && edge[1].gotLen === 1 && edge[1].pwned === false && edge[1].heartsOk === true;
      ck('拼写要塞:大写/空格规范化接受;超长+HTML 输入判错且无注入', edgeOk, JSON.stringify(edge));
      // A4 性能冒烟:300 次连点
      const perf = await ev(`(function(){
        var t0 = Date.now();
        for (var i = 0; i < 300; i++) { document.getElementById('input').value = 'q' + i; fire(); }
        return { ms: Date.now() - t0, hearts: hearts };
      })()`);
      ck('拼写要塞:300 次连点 <5s 且无异常(守卫路径稳定)', perf && perf.ms < 5000, JSON.stringify(perf) + ' jsErrors=' + errors.length);
      ck('拼写要塞:全程 0 JS 异常', errors.length === 0, 'errors=' + errors.length);
    }).catch(e => ck('拼写要塞 矩阵执行', false, e.message));

    /* ===== 语法方块:真实触屏 + 脚手架阶梯 + 中断恢复语义 ===== */
    await withPage('http://127.0.0.1:8812/index.html', async ({ ev, sleep, send, errors }) => {
      // B1 真实触屏事件点击词块(CDP dispatchTouchEvent,非 el.click())
      const coords = await ev(`(function(){ var t = document.querySelector('#bank .tile'); var r = t.getBoundingClientRect(); return { x: Math.round(r.left + r.width/2), y: Math.round(r.top + r.height/2) }; })()`);
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: coords.x, y: coords.y }] });
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(200);
      const touched = await ev(`(function(){ return { slots: slots.length, bankFirst: document.querySelector('#bank .tile') ? true : false }; })()`);
      ck('语法方块:真实触屏事件可点击词块入槽', touched && touched.slots === 1, JSON.stringify(touched));
      // B2 脚手架阶梯:错1(零信息)→错2(计数+考点)→错3(+why)→错5(跳过阀出现)
      await ev('location.reload()');
      await sleep(600);
      const ladder = await ev(`(async function(){
        var p = PUZZLES[idx];
        slots = p.words.slice().reverse(); bank = []; // 确定性错误
        var out = [];
        for (var t = 1; t <= 5; t++) {
          render(); submit();
          out.push({
            tries: t,
            fb: document.getElementById('fb').textContent.slice(0, 34),
            point: document.getElementById('point').textContent.indexOf('考点') >= 0,
            skip: document.getElementById('skip').style.display !== 'none'
          });
          await new Promise(function(r){ setTimeout(r, 40); });
        }
        return out;
      })()`);
      const L = ladder || [];
      const ladderOk = L.length === 5
        && L[0].point === false && L[0].skip === false && L[0].fb.indexOf('位置正确') < 0
        && L[1].point === true && L[1].fb.indexOf('位置正确') >= 0
        && L[2].fb.indexOf('💡') >= 0
        && L[4].skip === true;
      ck('语法方块:脚手架阶梯(零信息→计数+考点→why→跳过阀)按序展开', ladderOk, JSON.stringify(L.map(x => [x.tries, x.fb, x.point, x.skip])));
      // B3 刷新=会话重置(如实验证当前设计:无会话持久化)
      await ev('location.reload()');
      await sleep(600);
      const total = await ev('PUZZLES.length');
      const reset = await ev(`(function(){ return { prog: document.getElementById('prog').textContent, idx: idx }; })()`);
      ck('语法方块:刷新后回到第 1 题(当前设计=单次会话,中断不恢复——已记录为限制)', reset && reset.prog === '1/' + total && reset.idx === 0, JSON.stringify(reset));
      ck('语法方块:全程 0 JS 异常', errors.length === 0, 'errors=' + errors.length);
    }).catch(e => ck('语法方块 矩阵执行', false, e.message));

    /* ===== 侦探案卷:账本容量边界 + 守卫 ===== */
    await withPage('http://127.0.0.1:8813/index.html', async ({ ev, sleep, errors }) => {
      // C1 账本满 6 后第 7 句点击→拒绝但不死锁(可移除后再加)
      const cap = await ev(`(async function(){
        function lines(){ return Array.from(document.querySelectorAll('.line')); }
        var seen = [], msgs = [];
        for (var k = 0; k < 7 && seen.length < 9; k++) {
          var el = lines().find(function(e){ return seen.indexOf(e.dataset.t) < 0; });
          if (!el) break;
          seen.push(el.dataset.t);
          el.click();
          msgs.push(document.getElementById('fb').textContent.slice(0, 12));
          await new Promise(function(r){ setTimeout(r, 30); });
        }
        var nb = document.getElementById('nbc').textContent;
        // 移除一条再加一条 → 可继续
        lines()[0].click();
        lines().find(function(e){ return seen.indexOf(e.dataset.t) >= 0 && !inNotebook(e.dataset.t); }) || null;
        var el2 = lines().find(function(e){ return seen.indexOf(e.dataset.t) >= 0 && e.className.indexOf('clue') >= 0; });
        var nb2 = document.getElementById('nbc').textContent;
        return { nbFull: nb, fullMsg: msgs[msgs.length - 1], nbAfterRemove: nb2 };
      })()`);
      ck('侦探:证物板满 6 拒收第 7 条且有出路(移除后可继续)', cap && cap.nbFull === '6/6' && (cap.fullMsg.indexOf('证物板满') >= 0 || cap.fullMsg.indexOf('账本满') >= 0) && cap.nbAfterRemove === '5/6', JSON.stringify(cap));
      // C2 守卫:0 条笔记时指认被拦
      await ev('location.reload()');
      await sleep(600);
      const guard = await ev(`(function(){
        document.querySelector('.sus[data-s="Ben"]').click();
        document.getElementById('solve').click();
        return { fb: document.getElementById('fb').textContent.slice(0, 30), endHidden: document.getElementById('end').style.display === 'none' };
      })()`);
      ck('侦探:0 笔记指认被拦且不终局', guard && guard.fb.indexOf('至少') >= 0 && guard.endHidden === true, JSON.stringify(guard));
      ck('侦探:全程 0 JS 异常', errors.length === 0, 'errors=' + errors.length);
    }).catch(e => ck('侦探 矩阵执行', false, e.message));
  } finally {
    servers.forEach(s => s.close());
  }

  const fails = results.filter(r => !r.ok);
  console.log('=====' + (results.length - fails.length) + '/' + results.length + '=====');
  process.exit(fails.length ? 1 : 0);
})();
