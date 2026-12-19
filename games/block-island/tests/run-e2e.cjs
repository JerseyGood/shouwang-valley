/* 统一 e2e 运行器：顺序跑全部 e2e 套件（防 Chrome 残留互相拖垮）
 * 用法：node tests/run-e2e.cjs 或 npm run e2e
 */
'use strict';
const { spawn } = require('node:child_process');
const path = require('node:path');

const SUITES = [
  'tests/e2e-smoke.mjs',
  'tests/e2e-round3.cjs',
  'tests/e2e-round4.cjs',
  'tests/e2e-round5.cjs',
  'tests/e2e-round6.cjs',
  'tests/e2e-keyboard.cjs',
  'tests/e2e-touch.cjs'
];

/* 只杀本游戏 profile 的 Chrome（/tmp/bia-*），不动其他 Chrome；用异步不阻塞 */
function cleanup() {
  return new Promise(resolve => {
    const p = spawn('pkill', ['-9', '-f', 'user-data-dir=/tmp/bia-'], { stdio: 'ignore' });
    p.on('exit', () => resolve());
    p.on('error', () => resolve());
    setTimeout(resolve, 3000); // pkill 兜底超时
  });
}

async function main() {
  const results = [];
  for (const suite of SUITES) {
    await cleanup();
    await new Promise(r => setTimeout(r, 2000)); // 进程退出冷却
    console.log('\n▶ ' + suite);
    // 套件级重试：机器负载高时 Chrome 启动/首屏装配可能超时（固定 sleep 不够），
    // 重试一次即可消除这类批量运行的假失败
    let code = 1;
    for (let attempt = 1; attempt <= 2 && code !== 0; attempt++) {
      if (attempt > 1) {
        console.log('↻ ' + suite + ' 首轮失败，清理后重试一次');
        await cleanup();
        await new Promise(r => setTimeout(r, 3000));
      }
      code = await new Promise(resolve => {
        const p = spawn('node', [suite], { stdio: 'inherit', cwd: path.dirname(__dirname) });
        const killer = setTimeout(() => { console.log('⏱ ' + suite + ' 超时 180s，强制结束'); p.kill('SIGKILL'); }, 180000);
        p.on('exit', c => { clearTimeout(killer); resolve(c === null ? 124 : c); });
      });
    }
    results.push({ suite, code, attempts: code === 0 ? 'ok' : 'failed' });
    console.log('← exit ' + code);
  }
  await cleanup();

  console.log('\n========== E2E 总结 ==========');
  let failed = 0;
  results.forEach(r => {
    const ok = r.code === 0;
    if (!ok) failed++;
    console.log((ok ? '✅' : '❌') + ' ' + r.suite + (ok ? '' : ' (exit ' + r.code + ')'));
  });
  const passed = results.length - failed;
  console.log(passed + '/' + results.length + ' 套件通过');
  process.exit(failed ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
