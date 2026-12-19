/* 守望谷构建:把 world/story-data.js 内联进各战线 dist 单文件
 * 用法:node prototypes/world/build.cjs [game]
 * 产物:dist/<game>/index.html —— file:// 离线可玩,e2e 可直接指向
 * 模式抄 games/block-island/tools/build-single-file.cjs(本仓库已验证的做法)
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');           // prototypes/
const DIST = path.join(ROOT, '..', 'dist');        // 工作区 dist/

const GAMES = process.argv[2] ? [process.argv[2]] : ['spell-fortress', 'detective-case', 'grammar-blocks', 'ledger-math'];
const story = fs.readFileSync(path.join(ROOT, 'world', 'story-data.js'), 'utf8');

for (const game of GAMES) {
  const src = path.join(ROOT, game, 'index.html');
  if (!fs.existsSync(src)) { console.error('missing: ' + src); continue; }
  let out = fs.readFileSync(src, 'utf8')
    .replace(/<script src="world\/story-data\.js"><\/script>/, '<script>\n' + story + '\n</script>');
  const hits = (out.match(/<script src=/g) || []).length;
  if (hits) console.error('⚠️ ' + game + ' 仍有 ' + hits + ' 个外部 script,需处理');
  const outDir = path.join(DIST, game);
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'index.html');
  fs.writeFileSync(outPath, out, 'utf8');
  console.log('✅ dist/' + game + '/index.html (' + (Buffer.byteLength(out) / 1024).toFixed(0) + ' KB)');
}
