#!/bin/bash
# 一键更新线上版本（GitHub Pages）
# 用法（在工作区根目录）：npm run deploy -- "更新说明"
set -e
GAME="$(cd "$(dirname "$0")/.." && pwd)"     # games/block-island
DIST="$(cd "$GAME/../.." && pwd)/dist/block-island"
cd "$GAME"
node tools/build-single-file.cjs
mkdir -p "$DIST"
rm -rf "$DIST/index.html" "$DIST/js" "$DIST/favicon.svg"
cp index.html "$DIST/index.html"
cp -r js "$DIST/js"
cp favicon.svg "$DIST/favicon.svg"
cd "$DIST"
touch .nojekyll
git add -A
git commit -m "${1:-update}" || echo "（无改动）"
git push
echo "✅ 已推送，GitHub Pages 约 1 分钟后自动更新：https://jerseygood.github.io/block-island/"
