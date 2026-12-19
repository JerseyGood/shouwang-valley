/* 单文件构建：把所有 <script src> 内联进一个 HTML，便于微信发送/离线双击/网盘分发。
 * 用法（在工作区根目录）：npm run build
 * 产物：dist/block-island/block-island.html（无任何外部依赖，file:// 直接可玩）
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');            // games/block-island
const OUT_DIR = path.join(ROOT, '..', '..', 'dist', 'block-island'); // 工作区 dist/
const OUT_NAME = process.argv[2] || 'block-island.html';

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

// 1) 内联本地脚本（按出现顺序）
let out = html.replace(/<script src="([^"]+)"><\/script>/g, function (m, src) {
  if (/^https?:\/\//.test(src)) return m; // 外链保留（理论上没有）
  const file = path.join(ROOT, src);
  if (!fs.existsSync(file)) throw new Error('missing script: ' + src);
  const code = fs.readFileSync(file, 'utf8');
  return '<script>\n/* ==== ' + src + ' ==== */\n' + code + '\n</script>';
});

// 2) 内联 favicon（避免 404）
const fav = path.join(ROOT, 'favicon.svg');
if (fs.existsSync(fav)) {
  const svg = fs.readFileSync(fav, 'utf8');
  const b64 = Buffer.from(svg).toString('base64');
  out = out.replace('<link rel="icon" href="favicon.svg" type="image/svg+xml">',
    '<link rel="icon" href="data:image/svg+xml;base64,' + b64 + '" type="image/svg+xml">');
}

// 3) 移除 Google Fonts（国内可能被墙；字体回退到 PingFang/微软雅黑）
out = out.replace(/<link rel="preconnect"[^>]*>\s*\n?/g, '');
out = out.replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>\s*\n?/g, '');

// 4) 提示信息
out = out.replace('<div class="start-foot">9-10 岁 · AEIS P4/P5 + PET B1 备考 · 存档自动保存在本机</div>',
  '<div class="start-foot">9-10 岁 · AEIS P4/P5 + PET B1 备考 · 存档自动保存在本机（单文件离线版）</div>');

fs.mkdirSync(OUT_DIR, { recursive: true });
const outPath = path.join(OUT_DIR, OUT_NAME);
fs.writeFileSync(outPath, out, 'utf8');

const kb = (Buffer.byteLength(out, 'utf8') / 1024).toFixed(0);
console.log('✅ 单文件构建完成: ' + outPath + '（' + kb + ' KB）');
console.log('   双击即可离线游玩；也可上传到任意静态托管。');
