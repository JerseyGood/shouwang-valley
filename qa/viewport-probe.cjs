/* 三原型 × 三视口布局探针:横向溢出检查 + 关键控件尺寸 + 截图存档
 * 运行:node qa/viewport-probe.cjs
 */
'use strict';
const { spawn } = require('node:child_process');
const _ws = require('ws'); const WebSocket = _ws.WebSocket || _ws;
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'qa', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });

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

async function probe(url, width, height, mobile, shotPath) {
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new', '--remote-debugging-port=0', '--no-first-run',
    '--user-data-dir=/tmp/bia-vp-' + Date.now() + Math.random().toString(36).slice(2, 5),
    '--mute-audio', '--no-sandbox', 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  const wsUrl = await new Promise(resolve => {
    chrome.stderr.on('data', d => { const m = String(d).match(/ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\/(\S+)/); if (m) resolve(m[0]); });
  });
  const list = await (await fetch('http://127.0.0.1:' + wsUrl.match(/:(\d+)\//)[1] + '/json/list')).json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.on('open', r));
  let id = 0; const pending = new Map();
  ws.on('message', d => { const m = JSON.parse(d); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); setTimeout(() => r(null), 20000); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => (await send('Runtime.evaluate', { expression: expr, returnByValue: true }))?.result?.result?.value;
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: 5 });
  await send('Page.navigate', { url });
  await new Promise(r => setTimeout(r, 900));
  const layout = await ev(`(function(){
    function $(s){ return document.querySelector(s); }
    function info(el){ if(!el) return null; var r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), visible: r.width > 0 && r.height > 0 }; }
    return {
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
      input: info($('input') || $('textarea')),
      mainBtn: info($('.fire') || $('.submit') || $('.solve')),
      smallestTile: (function(){ var t = document.querySelectorAll('.tile'); var min = null; t.forEach(function(x){ var r = x.getBoundingClientRect(); if (!min || r.height < min.h) min = { w: Math.round(r.width), h: Math.round(r.height) }; }); return min; })()
    };
  })()`);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  if (shot?.result?.data) fs.writeFileSync(shotPath, Buffer.from(shot.result.data, 'base64'));
  try { chrome.kill(); } catch (_) {}
  return layout;
}

(async () => {
  const protos = [['spell-fortress', 8801], ['grammar-blocks', 8802], ['detective-case', 8803]];
  const viewports = [
    { name: 'tablet-768', width: 768, height: 1024, mobile: true },
    { name: 'phone-390', width: 390, height: 844, mobile: true },
    { name: 'desktop-1100', width: 1100, height: 760, mobile: false },
  ];
  let bad = 0;
  for (const [dir, port] of protos) {
    const server = await serve(path.join(ROOT, 'prototypes', dir), port);
    for (const vp of viewports) {
      const shot = path.join(OUT, dir + '-' + vp.name + '.png');
      const r = await probe('http://127.0.0.1:' + port + '/index.html', vp.width, vp.height, vp.mobile, shot);
      const flag = (r.overflowX ? '❌ 横向溢出' : '✅ 无溢出') + (r.input && r.input.h < 40 ? ' ❌ 输入框过小' : '') + (r.mainBtn && r.mainBtn.h < 40 ? ' ❌ 主按钮过小' : '') + (r.smallestTile && r.smallestTile.h < 40 ? ' ⚠️ 词块较矮' : '');
      if (r.overflowX) bad++;
      console.log(`${dir} @ ${vp.name}: ${flag} · input=${JSON.stringify(r.input)} btn=${JSON.stringify(r.mainBtn)} tile=${JSON.stringify(r.smallestTile)}`);
    }
    server.close();
  }
  console.log(bad === 0 ? 'LAYOUT-OK' : 'LAYOUT-ISSUES:' + bad);
  process.exit(bad ? 1 : 0);
})();
