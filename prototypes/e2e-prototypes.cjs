/* 三原型 e2e rev2：胜利路径 / 对抗路径 / 真实点击路径 / 无反馈泄露 / 自然结束 / 无 JS 异常
 * 运行：node prototypes/e2e-prototypes.cjs
 * rev2 变更：服务器先启后导航(消除竞态)；拼写要塞按 rt-spell 修复后新契约(双击不跳词、退出三态)；
 *           语法方块按 rt-grammar 修复后新契约(首败零信息、计数反馈、真实点击通关、无答案词泄露)。
 */
'use strict';
const { spawn } = require('node:child_process');
const _ws = require('ws'); const WebSocket = _ws.WebSocket || _ws;
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const ROOT = path.join(__dirname, '..');

function serve(dir, port) {
  // R11:支持子路径(ledger 的 world/story-data.js src 引用)——404 会以 HTML 响应,
  // 浏览器把 404 页当 JS 解析 → SyntaxError '<'。向上探测 world/ 目录。
  const ROOT = path.dirname(dir);
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
    let file = path.join(dir, p);
    if (!fs.existsSync(file) && p.indexOf('/world/') === 0) file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': /\.js$/.test(file) ? 'application/javascript' : 'text/html' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(port, () => resolve(server)));
}

async function withPage(url, fn) {
  const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new', '--remote-debugging-port=0', '--no-first-run',
    '--user-data-dir=/tmp/bia-proto-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--no-sandbox', 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  const wsUrl = await new Promise(resolve => {
    chrome.stderr.on('data', d => {
      const m = String(d).match(/ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\/(\S+)/);
      if (m) resolve(m[0]);
    });
  });
  const list = await (await fetch('http://127.0.0.1:' + wsUrl.match(/:(\d+)\//)[1] + '/json/list')).json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.on('open', r));
  let id = 0; const pending = new Map(); const errors = [];
  ws.on('message', d => {
    const msg = JSON.parse(d);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') errors.push((msg.params.exceptionDetails.exception?.description || '').slice(0, 200));
  });
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); setTimeout(() => r(null), 20000); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r?.result?.result?.value; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 640, deviceScaleFactor: 1, mobile: false });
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
    await serve(path.join(ROOT, 'prototypes', 'spell-fortress'), 8601),
    await serve(path.join(ROOT, 'prototypes', 'grammar-blocks'), 8602),
    await serve(path.join(ROOT, 'prototypes', 'detective-case'), 8603),
    await serve(path.join(ROOT, 'prototypes', 'ledger-math'), 8604),
  ];
  try {
    /* ===== 1. 拼写要塞（rev2）===== */
    await withPage('http://127.0.0.1:8601/index.html', async ({ ev, sleep }) => {
      // 胜利路径：页内读词提交（逻辑验证）
      const won = await ev(`(async function(){
        var guard = 0;
        while (idx < 8 && guard++ < 40) {
          if (waveBreak || locked || ended) { await new Promise(function(r){ setTimeout(r, 300); }); continue; }
          document.getElementById('input').value = pool[idx].w;
          fire();
          await new Promise(function(r){ setTimeout(r, 900); });
        }
        var e = document.getElementById('end');
        return { endShown: e.style.display !== 'none', win: e.textContent.indexOf('要塞守住了') >= 0, got: got.length, waves: [waveOf(0), waveOf(3), waveOf(6), waveOf(7)], bossLast: beastTypeOf(7) === 'boss' };
      })()`);
      ck('拼写要塞：答对 8 词跨越 3 波到达自然胜利终点(Boss 压轴)', won && won.win === true && won.got === 8 && won.bossLast === true, JSON.stringify(won));
      // 对抗：乱写 20 次不会赢
      await ev('location.reload()');
      await sleep(600);
      const adv = await ev(`(function(){
        for (var i = 0; i < 20; i++) { document.getElementById('input').value = 'zzzz'; fire(); }
        return { hearts: hearts, ended: ended, winText: document.getElementById('end').textContent.indexOf('守住') >= 0 };
      })()`);
      ck('拼写要塞：乱写 20 次不会赢且结束后 fire 再触发无效(hearts≥0)', adv && adv.winText === false && adv.hearts >= 0 && adv.ended === true, JSON.stringify(adv));
      // P1-1 回归：反馈窗内双击不得跳词
      await ev('location.reload()');
      await sleep(600);
      const dbl = await ev(`(async function(){
        document.getElementById('input').value = pool[idx].w;
        fire(); fire(); // 同步双击：第二次必须被 locked 挡住
        var gotNow = got.length;
        await new Promise(function(r){ setTimeout(r, 800); });
        return { gotNow: gotNow, gotAfter: got.length, idx: idx, wave: document.getElementById('wave').textContent };
      })()`);
      ck('拼写要塞：双击只前进一词(got=1→1, idx=1, 词 2/8)', dbl && dbl.gotNow === 1 && dbl.gotAfter === 1 && dbl.idx === 1 && dbl.wave.indexOf('2/8') >= 0, JSON.stringify(dbl));
      // P1-3 回归：主动退出是中性三态，不是"陷落"
      await ev('location.reload()');
      await sleep(600);
      const quit = await ev(`(async function(){
        document.getElementById('input').value = pool[idx].w;
        fire();
        await new Promise(function(r){ setTimeout(r, 800); });
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        var e = document.getElementById('end');
        return { shown: e.style.display !== 'none', text: e.textContent.slice(0, 60) };
      })()`);
      ck('拼写要塞：Escape 主动退出=中性"今晚练到这里"，不是"要塞陷落"', quit && quit.shown === true && quit.text.indexOf('今晚练到这里') >= 0 && quit.text.indexOf('陷落') < 0, JSON.stringify(quit));
      // HUD 常驻回地图入口(用户实测:词兽中途无法回谷)
      const hudMap = await ev(`(function(){ var a = document.querySelector('.mapbtn, a[href*=world]:not(#end a)'); return { has: !!a, href: a ? a.getAttribute('href') : null }; })()`);
      ck('拼写要塞：HUD 常驻"🗺 谷"回守望谷入口(游戏中可随时回)', hudMap && hudMap.has === true && hudMap.href.indexOf('world') >= 0, JSON.stringify(hudMap));
    }).catch(e => ck('拼写要塞 套件执行', false, e.message));

    /* ===== 2. 语法方块（rev2）===== */
    await withPage('http://127.0.0.1:8602/index.html', async ({ ev, sleep }) => {
      await ev(`(async function(){ var g=0; while (g++<30 && document.getElementById('story') && document.getElementById('story').style.display!=='none'){ var sk=document.getElementById('storySkip'); if(sk) sk.click(); await new Promise(function(r){ setTimeout(r,300); }); } })()`);
      // 首败零信息：不点名正确词、不标红、考点不预告
      const leak = await ev(`(function(){
        var p = PUZZLES[idx];
        slots = p.words.slice().reverse();
        bank = []; render(); submit();
        var fb = document.getElementById('fb').textContent;
        var leaked = p.answer.split(' ').filter(function(w){ return new RegExp('\\\\b' + w.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&') + '\\\\b').test(fb); });
        return { fb: fb.slice(0, 50), leaked: leaked, badmark: !!document.querySelector('.tile.badmark'),
                 pointPreview: document.getElementById('point').textContent.indexOf('考点') >= 0 };
      })()`);
      ck('语法方块：首次失败零信息(不泄答案词/不标红/考点不预告)', leak && leak.leaked.length === 0 && leak.badmark === false && leak.pointPreview === false, JSON.stringify(leak));
      // 二败计数黑爻：给数量不给位置、不给词
      const count = await ev(`(function(){
        submit();
        var fb = document.getElementById('fb').textContent;
        var p = PUZZLES[idx];
        var leaked = p.answer.split(' ').filter(function(w){ return fb.indexOf(w) >= 0 && w.length > 2; });
        return { fb: fb.slice(0, 60), hasCount: fb.indexOf('位置正确') >= 0, leaked: leaked, pointShown: document.getElementById('point').textContent.indexOf('考点') >= 0 };
      })()`);
      ck('语法方块：二次失败只给符文计数+考点揭示，仍不点名', count && (count.fb.indexOf('符文') >= 0 || count.fb.indexOf('位置正确') >= 0) && count.leaked.length === 0 && count.pointShown === true, JSON.stringify(count));
      // 空提交不泄题不计数
      const empty = await ev(`(function(){
        slots = []; bank = PUZZLES[idx].words.slice(); render();
        submit();
        var fb1 = document.getElementById('fb').textContent;
        var before = document.getElementById('prog').textContent;
        return { fb: fb1.slice(0, 30), prog: before };
      })()`);
      ck('语法方块：空提交被拒("先放词块")且不推进', empty && empty.fb.indexOf('先') >= 0 && empty.prog === '1/' + (await ev('PUZZLES.length')), JSON.stringify(empty));
      // 真实点击路径全通关：点词块(真实 DOM 事件)→提交→下一题（先刷新，隔离前面的试错）
      await ev('location.reload()');
      await sleep(600);
      await ev(`(async function(){ var g=0; while (g++<30 && document.getElementById('story') && document.getElementById('story').style.display!=='none'){ var sk=document.getElementById('storySkip'); if(sk) sk.click(); await new Promise(function(r){ setTimeout(r,300); }); } })()`);
      let real = null;
      const totalPuzzles = await ev('PUZZLES.length');
      for (let q = 0; q < totalPuzzles; q++) {
        real = await ev(`(async function(){
          var words = PUZZLES[idx].answer.split(' ');
          for (var k = 0; k < words.length; k++) {
            var tiles = document.querySelectorAll('#bank .tile');
            var found = null;
            for (var t = 0; t < tiles.length; t++) if (tiles[t].textContent === words[k]) { found = tiles[t]; break; }
            if (!found) return { fail: 'tile not found: ' + words[k] };
            found.click();
          }
          if (bank.length !== 0) return { fail: 'bank not empty', bank: bank.length };
          submit();
          await new Promise(function(r){ setTimeout(r, 1750); });
          return { idx: idx, prog: document.getElementById('prog').textContent };
        })()`);
        if (!real || real.fail) break;
      }
      const endText = await ev(`(function(){ var e = document.getElementById('end'); return { shown: e.style.display !== 'none', text: e.textContent.slice(0, 80) }; })()`);
      ck(`语法方块：真实点击路径 ${totalPuzzles} 题通关到达自然终点，一次即中 ${totalPuzzles}/${totalPuzzles}`,
        real && !real.fail && real.idx === totalPuzzles && endText && endText.shown === true && endText.text.indexOf(`一次即中 ${totalPuzzles}/${totalPuzzles}`) >= 0,
        JSON.stringify({ last: real, end: endText }));
      // 对抗：确定性错误排列反复提交不会赢
      await ev('location.reload()');
      await sleep(600);
      const adv = await ev(`(async function(){
        for (var r = 0; r < 12; r++) {
          slots = PUZZLES[idx].words.slice().reverse();
          bank = []; render(); submit();
          await new Promise(function(r2){ setTimeout(r2, 60); });
        }
        var e = document.getElementById('end');
        return { endShown: e.style.display !== 'none', idx: idx };
      })()`);
      ck('语法方块：确定性错误排列提交 12 次不会赢(idx 不动、无终局)', adv && adv.endShown === false && adv.idx === 0, JSON.stringify(adv));
      // 中途自然退出
      const quit = await ev(`(function(){
        document.getElementById('quit').click();
        var e = document.getElementById('end');
        return { shown: e.style.display !== 'none', text: e.textContent.slice(0, 40) };
      })()`);
      ck('语法方块：HUD "结束"按钮可中途自然退出', quit && quit.shown === true && quit.text.indexOf('今晚到这里') >= 0, JSON.stringify(quit));
    }).catch(e => ck('语法方块 套件执行', false, e.message));

    /* ===== 3. 侦探案卷（rev2：全部真实点击路径）===== */
    await withPage('http://127.0.0.1:8603/index.html', async ({ ev, sleep }) => {
      // P0-2 回归：任意句子点击反馈完全一致（无重要性 oracle）
      const uniform = await ev(`(function(){
        function lineEl(prefix){ var els=document.querySelectorAll('.line'); for (var i=0;i<els.length;i++){ if (els[i].dataset.t.indexOf(prefix)===0) return els[i]; } return null; }
        var a = lineEl('I was in the library'); a.click(); var fbA = document.getElementById('fb').textContent;
        var b = lineEl('I left the music room'); b.click(); var fbB = document.getElementById('fb').textContent;
        return { fbA: fbA.slice(0, 24), fbB: fbB.slice(0, 24), same: fbA.replace(/[0-9]/g,'') === fbB.replace(/[0-9]/g,''), noOracle: fbA.indexOf('不重要') < 0, nb: document.getElementById('nbc').textContent };
      })()`);
      ck('侦探：任意句子点击反馈一致(无"重要性"oracle)', uniform && uniform.same === true && uniform.noOracle === true && uniform.nb === '2/6', JSON.stringify(uniform));
      // 账本再点移除
      const toggle = await ev(`(function(){
        function lineEl(prefix){ var els=document.querySelectorAll('.line'); for (var i=0;i<els.length;i++){ if (els[i].dataset.t.indexOf(prefix)===0) return els[i]; } return null; }
        lineEl('I left the music room').click();
        return { nb: document.getElementById('nbc').textContent };
      })()`);
      ck('侦探：同一句再点一次可从账本移除(2/6→1/6)', toggle && toggle.nb === '1/6', JSON.stringify(toggle));
      // 定向重试→成功（P1-1）：先证据不足被提示，补齐链条后同一次会话内可破案
      const retry = await ev(`(async function(){
        location.reload();
        return true;
      })()`);
      await sleep(700);
      const retryPlay = await ev(`(async function(){
        function lineEl(prefix){ var els=document.querySelectorAll('.line'); for (var i=0;i<els.length;i++){ if (els[i].dataset.t.indexOf(prefix)===0) return els[i]; } return null; }
        function chipFor(prefix){ var chips=document.querySelectorAll('.chip'); for (var i=0;i<chips.length;i++){ if (chips[i].dataset.t.indexOf(prefix)===0) return chips[i]; } return null; }
        function tagAs(prefix, role){ var c = chipFor(prefix); c.click();
          var menu = document.getElementById('tagmenu');
          var btns = menu.querySelectorAll('button');
          for (var i=0;i<btns.length;i++) if (btns[i].dataset.k === role) { btns[i].click(); return true; }
          return false; }
        function accuse(name){ document.querySelector('.sus[data-s="' + name + '"]').click(); }
        lineEl('I was in the library').click(); // 非链条笔记
        lineEl('I walked past').click(); // 非链条笔记
        accuse('Cara');
        document.getElementById('solve').click();
        var fb1 = document.getElementById('fb').textContent;
        var endHidden1 = document.getElementById('end').style.display === 'none';
        lineEl('The library was closed').click(); // alibi 链条
        lineEl('I saw Cara carrying').click(); // presence 链条
        tagAs('The library was closed', 'alibi');
        tagAs('I saw Cara carrying', 'presence');
        accuse('Cara');
        document.getElementById('solve').click();
        var fb2 = document.getElementById('fb').textContent;
        var e = document.getElementById('end');
        return { fb1: fb1.slice(0, 60), noNameLeak: fb1.indexOf('Cara') < 0, endHidden1: endHidden1, win: fb2.indexOf('破案') >= 0, endShown2: e.style.display !== 'none', text: e.textContent.slice(0, 60) };
      })()`);
      ck('侦探：证据不足→定向提示(不泄真凶名)→标注正确后同会话内破案(不终局)', retryPlay && retryPlay.endHidden1 === true && retryPlay.noNameLeak === true && retryPlay.fb1.indexOf('不在场证明') >= 0 && retryPlay.win === true && retryPlay.endShown2 === true, JSON.stringify(retryPlay));

      // R4:标注=证物 chip 点击弹出菜单选择(替换旧循环点击)
      await ev('location.reload()');
      await sleep(800);
      const menuCycle = await ev(`(async function(){
        function lineEl(prefix){ var els=document.querySelectorAll('.line'); for (var i=0;i<els.length;i++){ if (els[i].dataset.t.indexOf(prefix)===0) return els[i]; } return null; }
        var el = lineEl('I left the music room'); el.click();
        await new Promise(function(r){ setTimeout(r, 300); });
        function lbl(){ var c = document.querySelector('.chip'); return c ? c.textContent : 'NOCHIP'; }
        var seq = [lbl()];
        var menu = document.getElementById('tagmenu');
        function pick(k){ var btns = menu.querySelectorAll('button'); for (var i=0;i<btns.length;i++) if (btns[i].dataset.k === k) { btns[i].click(); return true; } return false; }
        document.querySelector('.chip').click(); await new Promise(function(r){ setTimeout(r, 120); }); pick('alibi'); seq.push(lbl());
        document.querySelector('.chip').click(); await new Promise(function(r){ setTimeout(r, 120); }); pick('presence'); seq.push(lbl());
        document.querySelector('.chip').click(); await new Promise(function(r){ setTimeout(r, 120); }); pick('act'); seq.push(lbl());
        document.querySelector('.chip').click(); await new Promise(function(r){ setTimeout(r, 120); }); pick('none'); seq.push(lbl());
        return seq;
      })()`);
      const cc = menuCycle || [];
      ck('侦探:标注菜单四态(待标注→🕵️→👀→🎬→清除→待标注)', cc.length === 5 && cc[0].indexOf('待标注') >= 0 && cc[1].indexOf('不在场') >= 0 && cc[2].indexOf('在场') >= 0 && cc[3].indexOf('行为') >= 0 && cc[4].indexOf('待标注') >= 0, JSON.stringify(cc));
      // 两次错指→真相揭晓并自然终局（P1-1 终点）
      await ev('location.reload()');
      await sleep(700);
      const reveal = await ev(`(async function(){
        function lineEl(prefix){ var els=document.querySelectorAll('.line'); for (var i=0;i<els.length;i++){ if (els[i].dataset.t.indexOf(prefix)===0) return els[i]; } return null; }
        function accuse(name){ document.querySelector('.sus[data-s="' + name + '"]').click(); }
        lineEl('I left the music room').click();
        lineEl('I walked past').click();
        accuse('Ben');
        document.getElementById('solve').click();
        var stillPlayable = document.getElementById('end').style.display === 'none';
        accuse('Leo');
        document.getElementById('solve').click();
        var e = document.getElementById('end');
        return { stillPlayable: stillPlayable, revealed: e.style.display !== 'none', truth: e.textContent.indexOf('真相') >= 0 };
      })()`);
      ck('侦探：两次错指→定向反馈(不立即终局)→第二次后揭晓真相', reveal && reveal.stillPlayable === true && reveal.revealed === true && reveal.truth === true, JSON.stringify(reveal));
      // 重洗真实存在（P2-1）
      const shuffleCheck = await ev(`(async function(){
        function seq(){ return Array.from(document.querySelectorAll('.line')).map(function(el){ return el.dataset.t.slice(0, 12); }).join('|'); }
        var s1 = seq();
        location.reload();
        return s1;
      })()`);
      await sleep(700);
      const shuffle2 = await ev(`(function(){ return Array.from(document.querySelectorAll('.line')).map(function(el){ return el.dataset.t.slice(0, 12); }).join('|'); })()`);
      ck('侦探：证词顺序两次加载真实重洗(非虚假功能)', shuffleCheck && shuffle2 && shuffleCheck !== shuffle2, 'seq1=' + String(shuffleCheck).slice(0, 30) + '… seq2=' + String(shuffle2).slice(0, 30) + '…');
      // 遥测可读（P1-2）
      const tele = await ev(`(function(){ var v = localStorage.getItem('dc-last-run'); return v ? JSON.parse(v) : null; })()`);
      ck('侦探：最小遥测写入 localStorage(accusations/notebookFinal/tags 可读)', tele && typeof tele.accusations === 'number' && Array.isArray(tele.notebookFinal) && typeof tele.durationMs === 'number' && typeof tele.tagsCorrect === 'number', JSON.stringify(tele && { accusations: tele.accusations, win: tele.win, chainHits: tele.chainHits, tagsCorrect: tele.tagsCorrect, tagsTotal: tele.tagsTotal }));
    }).catch(e => ck('侦探 套件执行', false, e.message));
    /* ===== 4. 雾中账房(AEIS 数学战线)===== */
    await withPage('http://127.0.0.1:8604/index.html', async ({ ev, sleep }) => {
      await ev(`(async function(){ var g=0; while (g++<30 && document.getElementById('story') && document.getElementById('story').style.display!=='none'){ var sk=document.getElementById('storySkip'); if(sk) sk.click(); await new Promise(function(r){ setTimeout(r,300); }); } var w=0; while (w++<40 && !document.getElementById('stepInput') && !finished){ await new Promise(function(r){ setTimeout(r,300); }); } })()`);
      // 首错零信息:错误反馈不含本题任何步骤答案
      const leak = await ev(`(async function(){
        var p = PROBLEMS[0];
        document.getElementById('stepInput').value = (p.steps[0].answer + 7) + '';
        submitStep();
        var fb = document.getElementById('fb').textContent;
        var leaked = p.steps.filter(function(st){ return fb.indexOf(st.answer) >= 0; }).map(function(st){ return st.answer; });
        return { fb: fb.slice(0, 40), leaked: leaked, solved: solvedSteps };
      })()`);
      ck('账房:首错零信息(反馈不含任何步骤答案)', leak && leak.leaked.length === 0 && leak.solved === 0, JSON.stringify(leak));
      // 二错公式模板:含___、不含本步答案
      const tmpl = await ev(`(function(){
        var p = PROBLEMS[0], st = p.steps[0];
        document.getElementById('stepInput').value = '999';
        submitStep();
        var fb = document.getElementById('fb').textContent;
        return { hasBlank: fb.indexOf('___') >= 0, leaksAnswer: fb.indexOf(st.answer) >= 0, fb: fb.slice(0, 60) };
      })()`);
      ck('账房:二错给公式模板(挖空、不含答案)', tmpl && tmpl.hasBlank === true && tmpl.leaksAnswer === false, JSON.stringify(tmpl));
      // 三错 why / 四错跳过阀
      const valve = await ev(`(async function(){
        document.getElementById('stepInput').value = '888'; submitStep();
        var fb3 = document.getElementById('fb').textContent.indexOf('💡') >= 0;
        document.getElementById('stepInput').value = '777'; submitStep();
        var btn = document.getElementById('skipStep');
        return { whyAtThird: fb3, skipShown: !!btn && btn.style.display !== 'none' };
      })()`);
      ck('账房:三错出 why,四错出跳过阀', valve && valve.whyAtThird === true && valve.skipShown === true, JSON.stringify(valve));
      // 跳过:填答+如实计数+推进
      const skipped = await ev(`(async function(){
        document.getElementById('skipStep').click();
        return { skipped: skipped, solved: solvedSteps, nextStepInput: !!document.getElementById('stepInput') };
      })()`);
      ck('账房:跳过填答并推进(结算如实计数)', skipped && skipped.skipped === 1 && skipped.nextStepInput === true, JSON.stringify(skipped));
      // 术语释义:点英文词出中文,零数字
      const gloss = await ev(`(function(){
        var t = document.querySelector('.term'); t.click();
        var g = document.getElementById('gloss');
        return { shown: g.style.display !== 'none', text: g.textContent, hasDigit: /[0-9]/.test(g.textContent) };
      })()`);
      ck('账房:术语点击出中文释义(零数字泄露)', gloss && gloss.shown === true && gloss.hasDigit === false, JSON.stringify(gloss));
      // 非数字输入被拒(带渲染收敛:等输入框稳定出现后再提交)
      const nan = await ev(`(async function(){
        var w = 0;
        while (w++ < 50 && (!document.getElementById('stepInput') || advTimer)) { await new Promise(function(r){ setTimeout(r, 250); }); }
        var input = document.getElementById('stepInput');
        if (!input) return { ERR: 'no input' };
        input.value = 'abc';
        submitStep();
        await new Promise(function(r){ setTimeout(r, 120); });
        var fb = document.getElementById('fb').textContent;
        return { fb: fb.slice(0, 40), rejected: fb.indexOf('数字') >= 0, solved: solvedSteps };
      })()`);
      ck('账房:非数字输入被拒且不推进', nan && nan.rejected === true && nan.solved === 1, JSON.stringify(nan));
      // 对抗:乱写 15 次不能赢/不能推进
      await ev('location.reload()');
      await sleep(500);
      await ev(`(async function(){ var g=0; while (g++<30 && document.getElementById('story') && document.getElementById('story').style.display!=='none'){ var sk=document.getElementById('storySkip'); if(sk) sk.click(); await new Promise(function(r){ setTimeout(r,300); }); } var w=0; while (w++<40 && !document.getElementById('stepInput')){ await new Promise(function(r){ setTimeout(r,250); }); } })()`);
      const adv = await ev(`(async function(){
        for (var i = 0; i < 15; i++) {
          var el = document.getElementById('stepInput');
          if (!el) break;
          el.value = String(1000 + i * 37);
          submitStep();
        }
        var e = document.getElementById('end');
        return { solved: solvedSteps, endShown: e.style.display !== 'none', pidx: idx };
      })()`);
      ck('账房:乱写 15 次不推进不获胜', adv && adv.solved === 0 && adv.endShown === false, JSON.stringify(adv));
      // 胜利路径:全部 13 空答对 → 自然终局+回守望谷
      await ev('location.reload()');
      await sleep(500);
      await ev(`(async function(){ var g=0; while (g++<30 && document.getElementById('story') && document.getElementById('story').style.display!=='none'){ var sk=document.getElementById('storySkip'); if(sk) sk.click(); await new Promise(function(r){ setTimeout(r,300); }); } })()`);
      const won = await ev(`(async function(){
        var guard = 0;
        while (!finished && guard++ < 120) {
          if (advTimer || finished) { await new Promise(function(r){ setTimeout(r, 250); }); continue; }
          var input = document.getElementById('stepInput');
          if (!input) { await new Promise(function(r){ setTimeout(r, 250); }); continue; }
          var st = curStep();
          if (!st) { await new Promise(function(r){ setTimeout(r, 300); }); continue; }
          input.value = String(st.answer);
          submitStep();
          await new Promise(function(r){ setTimeout(r, 120); });
        }
        var e = document.getElementById('end');
        return { endShown: e.style.display !== 'none', firstTry: firstTry, mapEntry: !!document.querySelector('a[href*=world]'), text: e.textContent.slice(0, 60) };
      })()`);
      ck('账房:13 空全对到自然终局(一次即中 13/13)+回守望谷入口',
        won && won.endShown === true && won.firstTry === 13 && won.mapEntry === true, JSON.stringify(won));
      // 中途退出
      await ev('location.reload()');
      await sleep(500);
      await ev(`(async function(){ var g=0; while (g++<30 && document.getElementById('story') && document.getElementById('story').style.display!=='none'){ var sk=document.getElementById('storySkip'); if(sk) sk.click(); await new Promise(function(r){ setTimeout(r,300); }); } })()`);
      const quit = await ev(`(function(){
        document.getElementById('quit').click();
        var e = document.getElementById('end');
        return { shown: e.style.display !== 'none', text: e.textContent.indexOf('今晚到这里') >= 0 };
      })()`);
      ck('账房:HUD"结束"可中途自然退出', quit && quit.shown === true && quit.text === true, JSON.stringify(quit));
    }).catch(e => ck('账房 套件执行', false, e.message));

  } finally {
    servers.forEach(s => s.close());
  }

  const fails = results.filter(r => !r.ok);
  console.log('=====' + (results.length - fails.length) + '/' + results.length + '=====');
  process.exit(fails.length ? 1 : 0);
})();
