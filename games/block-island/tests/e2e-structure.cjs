/* 结构级渲染验证：逐瓦片采样烘焙地形，验证每个菱形中心像素 = 该格应有颜色
 * 这是第 10 轮教训后的关键测试——数量验证/颜色占比都骗得过，逐瓦片结构骗不过。
 * 运行：node tests/e2e-structure.cjs */
const { spawn } = require('node:child_process');
const _ws = require('ws');
const WebSocket = _ws.WebSocket || _ws;
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.dirname(path.dirname(__filename));
const PORT = 8230;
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
    '--user-data-dir=/tmp/bia-struct-' + Date.now(),
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--no-sandbox',
    'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  chrome.stderr.on('data', d => {
    const m = String(d).match(/ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\/(\S+)/);
    if (!m) return;
    main(m[1]).catch(e => { console.log('ERR', e.stack ? e.stack.split('\n').slice(0, 3).join('|') : e.message); try { chrome.kill(); } catch (_) {} server.close(); process.exit(1); });
  });
  setTimeout(() => { console.log('global timeout'); try { chrome.kill(); } catch (_) {} process.exit(1); }, 150000);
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
  await send('Page.enable');
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/` });
  await sleep(4000);
  await ev("document.getElementById('btn-start').click()");
  await sleep(4500);

  const R = [];
  const ck = (n, o, d) => { R.push(o); console.log((o ? '✅' : '❌') + ' ' + n + (d ? ' · ' + d : '')); };

  /* ===== 逐瓦片结构验证 ===== */
  const result = await ev(`(function(){
    var baked = GB.app.world._baked;
    if (!baked) return 'no-baked';
    var gctx = baked.canvas.getContext('2d');
    var img = gctx.getImageData(0, 0, baked.canvas.width, baked.canvas.height).data;
    function px(x, y) { var k = (y * baked.canvas.width + x) * 4; return [img[k], img[k+1], img[k+2], img[k+3]]; }
    var t = GB.app.world.terrain;
    var mism = 0, ok = 0, occ = 0, samples = [];
    function qtop(h) { return h < 0.35 ? 0.35 : Math.floor(h); }
    function occluded(i, j, top) {
      for (var k = 1; i + k <= t.w && j + k <= t.d; k++) {
        var topF = qtop(t.grid[i + k][j + k]);
        if (topF - top >= (32 * k - 16) / 14) return true;
      }
      return false;
    }
    function shade2(hex, f) {
      var r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
      return 'rgb(' + Math.round(r*f) + ',' + Math.round(g*f) + ',' + Math.round(b*f) + ')';
    }
    function isSideFace(d) {
      var pals = ['#6DBE45', '#D9C97E', '#8B8B8B', '#EAF4FA', '#3F8CC9', '#C9AE79'];
      for (var p = 0; p < pals.length; p++) {
        var c = hex2rgb(pals[p]);
        var fs = [0.62, 0.45];
        for (var s = 0; s < fs.length; s++) {
          var r = Math.round(c[0] * fs[s]), g2 = Math.round(c[1] * fs[s]), b = Math.round(c[2] * fs[s]);
          if (Math.abs(d[0]-r) <= 6 && Math.abs(d[1]-g2) <= 6 && Math.abs(d[2]-b) <= 6) return true;
        }
      }
      return false;
    }
    function hex2rgb(h) {
      if (h.slice(0,4) === 'rgb(') { var p = h.slice(4,-1).split(','); return [parseInt(p[0],10), parseInt(p[1],10), parseInt(p[2],10)]; }
      return [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
    }
    for (var i = 0; i <= t.w; i++) for (var j = 0; j <= t.d; j++) {
      var wx = t.x0 + i, wz = t.z0 + j;
      var h = t.grid[i][j];
      var top = qtop(h);
      if (occluded(i, j, top)) { occ++; continue; }
      var sx = Math.round((wx - wz) * 32 + baked.OX);
      var sy = Math.round((wx + wz) * 16 - top * 14 + baked.OY);
      var d = px(sx, sy);
      var isPath = GB.app.world.pathSet && h >= 0.35 && GB.app.world.pathSet[Math.round(wx) + ',' + Math.round(wz)];
      var ec = isPath ? '#C9AE79' : t.topColor(h);
      // 双色棋盘：草/雪 (i+j) 偶数格用明度变体——预期色与渲染保持一致
      if (!isPath && ec === '#6DBE45' && (i + j) % 2 === 0) ec = shade2(ec, 0.93);
      if (!isPath && ec === '#EAF4FA' && (i + j) % 2 === 0) ec = shade2(ec, 0.96);
      var e = hex2rgb(ec);
      if (Math.abs(d[0]-e[0])<=10 && Math.abs(d[1]-e[1])<=10 && Math.abs(d[2]-e[2])<=10) ok++;
      else if (h < 0.35 && d[2] > d[0]) ok++;  // 水面半透明混色
      else if (isSideFace(d)) occ++;            // 前排柱子的侧面（合法遮挡）
      else { mism++; if (mism <= 6) samples.push({ i: i, j: j, h: h, got: [d[0], d[1], d[2]], exp: e, path: isPath, sx: sx, sy: sy }); }
    }
    return { ok: ok, mism: mism, occ: occ, samples: samples, total: t.w * t.d + t.w + t.d + 1 };
  })()`);
  ck('逐瓦片结构采样（正确 ' + result.ok + ' + 合法遮挡 ' + result.occ + '）',
    typeof result === 'object' && result.mism <= 60,
    '边界抗锯齿 ' + result.mism + '/' + result.total + '（阈值 60；结构崩坏会是 800+）' + (result.samples && result.samples.length ? ' · 样例 ' + JSON.stringify(result.samples.slice(0, 4)) : ''));

  /* ===== 动态实体落在可见瓦片上 ===== */
  const ent = await ev(`(function(){
    var w = GB.app.world;
    var p = w.player.position;
    var sc = { sx: Math.round((p.x - p.z) * 32 + w._baked.OX), sy: Math.round((p.x + p.z) * 16 - p.y * 14 + w._baked.OY) };
    var gctx = w._baked.canvas.getContext('2d');
    if (sc.sx < 0 || sc.sy < 0 || sc.sx >= w._baked.canvas.width || sc.sy >= w._baked.canvas.height) return {ok:false, why:'out-of-canvas', sc:sc};
    var d = gctx.getImageData(sc.sx, Math.max(0, sc.sy - 10), 1, 1).data;
    return {ok: d[3] > 0, why:'alpha=' + d[3], sc: sc};
  })()`);
  ck('玩家脚下是已渲染瓦片', ent.ok === true, JSON.stringify(ent));

  /* ===== 词兽全部在可见瓦片上 ===== */
  const beastsOk = await ev(`(function(){
    var w = GB.app.world;
    var gctx = w._baked.canvas.getContext('2d');
    var bad = 0, n = 0;
    GB.app.beasts.forEach(function(b){
      if (b.dead) return;
      n++;
      var p = b.mesh.position;
      var sy = Math.round((p.x + p.z) * 16 - Math.max(w.findGroundY(p.x, p.z), 0.35) * 14 + w._baked.OY);
      var sx = Math.round((p.x - p.z) * 32 + w._baked.OX);
      if (sx < 0 || sy < 0 || sx >= w._baked.canvas.width || sy >= w._baked.canvas.height) { bad++; return; }
      var d = gctx.getImageData(sx, sy, 1, 1).data;
      if (d[3] === 0) bad++;
    });
    return {bad: bad, total: n};
  })()`);
  ck('词兽全部站在渲染瓦片上', beastsOk.bad === 0, JSON.stringify(beastsOk));

  ck('全程无异常', errors.length === 0, errors.slice(0, 1).join('|'));
  const fails = R.filter(x => !x);
  console.log('=====' + (R.length - fails.length) + '/' + R.length + '=====');
  try { chrome.kill(); } catch (_) {}
  server.close();
  process.exit(fails.length ? 1 : 0);
}
