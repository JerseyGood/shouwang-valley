/* R9 对抗性状态机集成套件(红队修正案定位:机械完整性验证,非体验验证)
 * 运行:node qa/adversarial-integration.cjs
 * 覆盖:
 *  A. 5 型状态机漫游 bot(dist 完整树):完成型/速通型/中途弃档型/坏档重开型/跨战线乱序型
 *  B. 红线 lint:reward/unlock 路径零 RNG、零 Date 触发;无"缺席/想你了"式文案
 *  C. 贴皮检测:双存档夹具 diff(导师/地图对状态的响应);跨战线事件消费
 *  D. 存档:损坏降级 + v1 版本拒绝错版本
 *  E. bot 胜率复测门(≤5%)
 */
'use strict';
const { spawn } = require('node:child_process');
const _ws = require('ws'); const WebSocket = _ws.WebSocket || _ws;
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const results = [];
const ck = (n, o, d) => { results.push({ n, ok: !!o }); console.log((o ? '✅' : '❌') + ' ' + n + (d ? ' · ' + d : '')); };

function serveTree(port) {
  const server = http.createServer((req, res) => {
    var p = decodeURIComponent(req.url.split('?')[0]);
    // 目录形式路径补 index.html(/spell-fortress/ → dist/spell-fortress/index.html)
    if (/(^|\/)$/.test(p)) p = p + 'index.html';
    var file = (p === '/' || p === '/world' || p === '/world/') ? path.join(DIST, 'world', 'index.html')
      : (p.indexOf('/world/') === 0) ? path.join(DIST, p) : path.join(DIST, p.replace(/^\//, ''));
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': /\.html/.test(file) ? 'text/html' : 'application/javascript' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => server.listen(port, () => r(server)));
}

async function withPage(url, fn, viewport) {
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new', '--remote-debugging-port=0', '--no-first-run',
    '--user-data-dir=/tmp/adv-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    '--mute-audio', '--no-sandbox', 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  const wsUrl = await new Promise(r => chrome.stderr.on('data', d => { const m = String(d).match(/ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\/(\S+)/); if (m) r(m[0]); }));
  const list = await (await fetch('http://127.0.0.1:' + wsUrl.match(/:(\d+)\//)[1] + '/json/list')).json();
  const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => ws.on('open', r));
  let id = 0; const pending = new Map(); const errors = [];
  ws.on('message', d => {
    const m = JSON.parse(d);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception?.description || '').slice(0, 150));
  });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); setTimeout(() => r(null), 30000); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async e => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }))?.result?.result?.value;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const nav = async u => { await send('Page.navigate', { url: u }); await sleep(700); };
  try {
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', viewport || { width: 900, height: 800, deviceScaleFactor: 1, mobile: false });
    await nav(url);
    await fn({ ev, sleep, send, nav, errors });
  } finally { try { chrome.kill(); } catch (_) {} }
  return errors;
}

(async () => {
  const server = await serveTree(8980);
  const BASE = 'http://127.0.0.1:8980';

  /* ===== B. 红线 lint(静态) ===== */
  {
    const files = ['world/index.html', 'spell-fortress/index.html', 'detective-case/index.html', 'grammar-blocks/index.html', 'ledger-math/index.html']
      .map(f => fs.readFileSync(path.join(DIST, f), 'utf8'));
    const blob = files.join('\n');
    // reward/unlock 路径零 RNG:advanceChapter/save/reward 相关行不含 Math.random
    const risky = [];
    files.forEach((src, i) => {
      src.split('\n').forEach((line, ln) => {
        if (/advanceChapter|unlock|reward|chapter\+\+|visited\[/.test(line) && /Math\.random|Date\.now|getDay/.test(line)) {
          risky.push(i + ':' + ln);
        }
      });
    });
    ck('B1 红线 lint:推进/解锁/奖励路径零 RNG 零时间触发', risky.length === 0, JSON.stringify(risky));
    // 否定式合规声明("无金币/抽卡/签到/连登"枚举)是允许的:整段删除否定枚举后再匹配
    const stripNegations = t => t
      .replace(/无\s*[^,。;;\n]{0,30}/g, m => /[签到连登抽卡金币倒计时每日登录]/.test(m) ? '' : m); // 删含关键词的"无…"枚举段
    const clean = stripNegations(blob);
    const dark = [/想你了/, /神秘章节/, /签到/, /连登/, /每日登录/, /限时领取/, /倒计时/].filter(p => clean.match(p));
    ck('B2 红线 lint:无缺席触发/签到/倒计时文案(排除否定式声明)', dark.length === 0, JSON.stringify(dark.map(String)));
    const cliff = blob.match(/cliffhanger|未完待续|欲知后事/g);
    ck('B3 章内无悬念钩子(预告只在结算屏纯文本)', !cliff, JSON.stringify(cliff));
  }

  /* ===== A. 5 型状态机 bot ===== */
  // A1 完成型:外壳→跳过维拉→地图→拼写战线→跳过开场→8 词全对→结算+回地图
  let a1errors = await withPage(BASE + '/world/', async ({ ev, sleep, nav }) => {
    await ev('document.getElementById("btnStart").click()');
    await ev('document.getElementById("btnSkipVera").click()');
    const jumped = await ev('(function(){ document.querySelectorAll(".front")[0].click(); return "nav"; })()');
    await sleep(1200);
    const inGame = await ev('(function(){ return { isSpell: !!document.getElementById("input"), hash: location.hash }; })()');
    ck('A1 完成型:外壳→战线跳转成功', !!(inGame && inGame.isSpell), JSON.stringify(inGame));
    await ev('document.getElementById("storySkip").click()');
    await sleep(200);
    await ev(`(async function(){
      var guard = 0;
      while (typeof idx !== "undefined" && idx < 8 && guard++ < 50) {
        if (waveBreak || locked || ended || document.getElementById("story").style.display !== "none") { await new Promise(function(r){ setTimeout(r, 400); }); continue; }
        document.getElementById("input").value = pool[idx].w; fire();
        await new Promise(function(r){ setTimeout(r, 950); });
      }
    })()`);
    await sleep(800);
    const done = await ev('(function(){ var e = document.getElementById("end"); return { end: e.style.display !== "none", mapEntry: !!document.querySelector("a[href*=world]") }; })()');
    ck('A1 完成型:8 词终局+结算含回地图入口', !!(done && done.end && done.mapEntry), JSON.stringify(done));
    // 回地图
    await ev('document.querySelector("a[href*=world]").click()');
    await sleep(900);
    const backMap = await ev('(function(){ return { atWorld: !!document.getElementById("mapStamp"), stamp: document.getElementById("mapStamp") ? document.getElementById("mapStamp").textContent : "" }; })()');
    ck('A1 完成型:结算→回地图,访问被记录(1/N)', !!(backMap && backMap.atWorld && /走过 1\/\d+ 条战线/.test(backMap.stamp)), JSON.stringify(backMap));
  });
  ck('A1 完成型全程 0 JS 异常', a1errors.length === 0, 'errors=' + a1errors.length);

  // A2 速通型:三战线顺序快速进出(每线只跳过/退出),验证不死锁
  let a2errors = await withPage(BASE + '/world/index.html#map', async ({ ev, sleep, nav }) => {
    const fronts = ['.front:nth-child(1)', '.front:nth-child(2)', '.front:nth-child(3)'];
    let okCount = 0;
    for (const sel of fronts) {
      await ev('(function(){ document.querySelector("' + sel + '").click(); })()');
      await sleep(1000);
      const landed = await ev('(function(){ return { isGame: !!document.querySelector(".solve, #submit, #fire") || !!document.getElementById("input") }; })()');
      if (landed && landed.isGame) okCount++;
      await nav(BASE + '/world/index.html#map');
    }
    ck('A2 速通型:三战线快进快出全部可达', okCount === 3, 'ok=' + okCount);
  });
  ck('A2 速通型 0 JS 异常', a2errors.length === 0, 'errors=' + a2errors.length);

  // A3 弃档型:拼写中途 Escape → quit 结算;重载 → 干净开局
  let a3errors = await withPage(BASE + '/spell-fortress/', async ({ ev, sleep, nav }) => {
    // 开场叙事可能存在:先收敛到可玩态(对齐 A3-debug 探针验证过的时序)
    await sleep(800);
    await ev(`(async function(){
      var g = 0;
      while (g++ < 30 && document.getElementById("story").style.display !== "none") {
        document.getElementById("storySkip").click();
        await new Promise(function(r){ setTimeout(r, 350); });
      }
    })()`);
    await sleep(300);
    await ev('document.getElementById("input").value = "x"; fire()');
    await sleep(200);
    await ev('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))');
    await sleep(400);
    const quit = await ev('(function(){ var e = document.getElementById("end"); return { quit: e.style.display !== "none" && e.textContent.indexOf("今晚练到这里") >= 0 }; })()');
    ck('A3 弃档型:中途 Escape=中性退出', !!(quit && quit.quit), JSON.stringify(quit));
    await nav(BASE + '/spell-fortress/');
    await sleep(800);
    await ev(`(async function(){
      var g = 0;
      while (g++ < 30 && document.getElementById("story").style.display !== "none") {
        document.getElementById("storySkip").click();
        await new Promise(function(r){ setTimeout(r, 350); });
      }
    })()`);
    await sleep(300);
    const fresh = await ev('(function(){ return { idx: typeof idx !== "undefined" ? idx : -1, hearts: typeof hearts !== "undefined" ? hearts : -1 }; })()');
    ck('A3 弃档型:重载后干净开局(中断不恢复=设计如此,已记录)', !!(fresh && fresh.idx === 0 && fresh.hearts === 3), JSON.stringify(fresh));
  });
  ck('A3 弃档型 0 JS 异常', a3errors.length === 0, 'errors=' + a3errors.length);

  // A4 坏档型:注入损坏 world.save → 外壳静默降级
  let a4errors = await withPage(BASE + '/world/', async ({ ev, sleep, nav }) => {
    await ev('(function(){ localStorage.setItem("world.save.v1", "{garbage!!"); location.reload(); })()');
    await sleep(800);
    const robust = await ev('(function(){ return { title: !!document.getElementById("btnStart"), map: !!document.getElementById("mapStamp") }; })()');
    ck('A4 坏档型:损坏 world.save 静默降级,外壳正常', !!(robust && robust.title), JSON.stringify(robust));
    // v2 拒绝
    await ev('(function(){ localStorage.setItem("world.save.v1", JSON.stringify({ version: 99, chapter: 9 })); location.reload(); })()');
    await sleep(800);
    const v99 = await ev('(function(){ var s = JSON.parse(localStorage.getItem("world.save.v1")); return s.version; })()');
    const stamp = await ev('(function(){ return document.getElementById("mapStamp").textContent; })()');
    ck('A4 坏档型:未知版本被拒绝重置(v99 不被采纳)', v99 !== 99 || stamp.indexOf("第 1 章") >= 0, 'v=' + v99 + ' stamp=' + stamp);
  });
  ck('A4 坏档型 0 JS 异常', a4errors.length === 0, 'errors=' + a4errors.length);

  // A5 跨战线乱序型:直接 hash 乱序直达三战线,各可开局
  let a5errors = await withPage(BASE + '/world/', async ({ ev, sleep, nav }) => {
    const targets = ['#game=detective', '#game=grammar', '#game=spell', '#game=ledger'];
    let ok = 0;
    const expected = targets.length;
    for (const t of targets) {
      await nav(BASE + '/world/index.html' + t);
      await sleep(900);
      // 战线可能有首访开场叙事:收敛后再判定
      await ev(`(async function(){ var g=0; while (g++<30 && document.getElementById("story") && document.getElementById("story").style.display!=="none"){ var sk=document.getElementById("storySkip"); if(sk) sk.click(); await new Promise(function(r){ setTimeout(r,300); }); } })()`);
      await sleep(400);
      const landed = await ev('(function(){ return { game: !!document.querySelector(".solve, #submit, #fire") || !!document.getElementById("input") || !!document.getElementById("stepInput") }; })()');
      if (landed && landed.game) ok++;
    }
    ck('A5 乱序直达:hash 路由四战线任意序可达', ok === expected, 'ok=' + ok + '/' + expected);
  });
  ck('A5 乱序型 0 JS 异常', a5errors.length === 0, 'errors=' + a5errors.length);

  /* ===== C. 贴皮检测:双存档夹具 ===== */
  {
    // 夹具 1:全战线未访;夹具 2:拼写已访。地图印章应不同(状态响应)
    let r1 = null, r2 = null;
    await withPage(BASE + '/world/', async ({ ev, sleep }) => {
      await ev('(function(){ localStorage.setItem("world.save.v1", JSON.stringify({ version: 1, chapter: 1, visited: {} })); location.reload(); })()');
      await sleep(700);
      r1 = await ev('(function(){ return document.getElementById("mapStamp").textContent; })()');
    });
    await withPage(BASE + '/world/', async ({ ev, sleep }) => {
      await ev('(function(){ localStorage.setItem("world.save.v1", JSON.stringify({ version: 1, chapter: 1, visited: { spell: true } })); location.reload(); })()');
      await sleep(700);
      r2 = await ev('(function(){ return document.getElementById("mapStamp").textContent; })()');
    });
    ck('C1 贴皮检测:双存档夹具 → 地图响应不同', r1 !== r2, JSON.stringify({ r1, r2 }));
  }

  /* ===== E. bot 胜率复测(门) ===== */
  {
    let wins = 0, N = 20;
    let e5 = await withPage(BASE + '/detective-case/', async ({ ev, sleep, nav }) => {
      for (let g = 0; g < N; g++) {
        await nav(BASE + '/detective-case/');
        await sleep(400);
        const r = await ev(`(function(){
          function lines(){ return Array.from(document.querySelectorAll(".line")); }
          for (var k = 0; k < 6; k++) { var el = lines()[k]; if (el._skip && !el._full) el._skip(); el.click(); }
          document.querySelectorAll(".chip").forEach(function(c){ var n = Math.floor(Math.random()*4); for (var i=0;i<n;i++) c.click(); });
          var counts = { Ben:0, Cara:0, Leo:0 };
          document.querySelectorAll(".chip").forEach(function(c){ ["Ben","Cara","Leo"].forEach(function(nm){ if (c.dataset.t.indexOf(nm) >= 0) counts[nm]++; }); });
          var best = Object.keys(counts).sort(function(a,b){ return counts[b]-counts[a]; })[0];
          var sus = document.querySelector(".sus[data-s=" + JSON.stringify(best) + "]");
          sus.click();
          document.getElementById("solve").click();
          return document.getElementById("fb").textContent.indexOf("破案") >= 0;
        })()`);
        if (r) wins++;
      }
    });
    ck('E1 侦探不读英文 bot 胜率 ≤5%(' + N + '局)', (wins / N) <= 0.05, 'wins=' + wins + '/' + N);
    ck('E1 全程 0 JS 异常', e5.length === 0, 'errors=' + e5.length);
  }

  server.close();
  const fails = results.filter(r => !r.ok);
  console.log('=====' + (results.length - fails.length) + '/' + results.length + '=====');
  process.exit(fails.length ? 1 : 0);
})();
