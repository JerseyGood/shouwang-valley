# 工作区结构 · Games Workspace

> 这是第 1 个游戏（方块岛大冒险）。本目录约定为"多游戏工作区"：每个游戏独立一个文件夹，共享同一套测试/构建/部署思路。

## 目录

```
game/                                  ← 工作区根目录（当前）
├── games/
│   ├── README.md                      ← 新游戏怎么加
│   └── block-island/                  ← 游戏 #1：方块岛大冒险
│       ├── index.html                 ← 入口（浏览器直接打开可玩）
│       ├── favicon.svg
│       ├── js/game/*.js               ← 全部游戏逻辑（无框架、无构建步骤）
│       ├── tools/
│       │   ├── build-single-file.cjs  ← 打单文件 HTML（微信发送/离线玩）
│       │   └── deploy-gh-pages.sh     ← 构建 + 推送 GitHub Pages
│       ├── tests/                     ← 单元测试 + e2e（CDP 无头浏览器）
│       └── docs/
│           ├── DESIGN.md              ← 设计文档
│           ├── STORY.md               ← 世界观《词语风暴》
│           ├── ART-STYLE.md           ← 美术方向
│           ├── PLAY-GUIDE.md          ← 家长引导指南
│           ├── ITERATION-LOG.md       ← 33 轮迭代日志
│           ├── RETROSPECTIVE.md       ← 项目复盘（经验教训）
│           ├── DELIVERY.md            ← 交付/部署说明
│           ├── QA-REPORT.md / QA-KID-REPORT.md
│           └── screenshots/           ← 所有截图与样张（含 A/B 样张、QA 证据）
├── dist/
│   └── block-island/                  ← 构建产物 + GitHub Pages 仓库（含 .git）
├── archives/                          ← 与本游戏无关的旧资料（研究报告/ETF/旧 mockup）
├── node_modules/
├── package.json                       ← 工作区脚本（test / e2e / build / deploy）
└── .gitignore
```

## 常用命令（在根目录执行）

| 命令 | 作用 |
|---|---|
| `npm test` | 跑单测（104 条） |
| `npm run e2e` | 跑全部 e2e 套件（7 套，含触屏） |
| `npm run test:all` | 单测 + e2e |
| `npm run build` | 生成单文件 `dist/block-island/block-island.html` |
| `npm run deploy -- "说明"` | 构建并推送到 GitHub Pages |

## 新增游戏 #2 的步骤

1. `cp -R games/block-island games/<new-game>`（或新建空目录，照搬 `tools/` 与 `tests/` 骨架）
2. 改 `games/<new-game>/package.json` 的 name / description
3. 改 `tools/build-single-file.cjs` 里 `OUT_DIR`（或让脚本接收参数）
4. 改 `tools/deploy-gh-pages.sh` 里的 `DIST` 与 Pages 仓库地址
5. 在根 `package.json` 加一组脚本（如 `"test:new": "cd games/<new-game> && node --test tests/*.test.js"`）
6. `dist/<new-game>/` 作为它的 Pages 仓库目录

**约定（重要）**
- 游戏代码只依赖相对路径（`js/game/...`），保证 `index.html` 双击可玩
- 每个游戏自带测试与文档，不互相依赖
- 共享的是"方法"（纯函数化、分层测试、像素验收、角色扮演 QA），不是代码
- 截图/样张统一放 `docs/screenshots/`，不散落在 tests/


## 迁移记录（2026-12-06）

从"单游戏根目录"迁移到"多游戏工作区"：

| 之前 | 现在 |
|---|---|
| `index.html` / `js/` / `favicon.svg`（根目录） | `games/block-island/` |
| `tests/`（代码+132 张截图混在一起） | `games/block-island/tests/`（只放测试代码） |
| 根目录 7 份 md | `games/block-island/docs/` |
| `dist/`（Pages 仓库） | `dist/block-island/` |
| `龙虾三万研究报告.md` / `etf_research/` / `mockups/` / `three.min.js` | `archives/` |

迁移后校验：`npm test` 104/104 通过、`npm run build` 产物正常、单个 e2e 套件可跑。
