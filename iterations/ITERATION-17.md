# Iteration 17(R11)· 雾中账房:AEIS P4/P5 数学战线(2026-12-19)

## 需求
用户:"research AEIS P4/P5 exam Math 的挑战,找到更适合 math 类型的游戏并融合进来。"

## 研究(research/AEIS-MATH-RESEARCH.md,证据分级)
- **[SEAB 官方](https://www.seab.gov.sg/aeis/test-details/#1) / [MOE](https://www.moe.gov.sg/international-students/aeis/test-details#1)(等级 A)**:P4/5 数学**单科定录取**(2022 起无英语笔试);Part 1=30 选择题 35min,Part 2=8 简答+6 开放题 50min,**要写步骤**,禁计算器。
- P5 主题(等级 A/B,MOE 教材目录+权威培训方):**分数四则/"余量的分数"、比例、百分比、平均数/速率**、面积体积角度。
- AEIS 特有难点([eduKate](https://edukatepunggol.com/2026/11/06/what-happens-in-aeis-primary-4-5-mathematics-open-ended-worked-solutions/#1),B):多步骤建模+全英文题干+步骤书写。
- 类型决策:多步骤"账本链"作答器 ✅(recall 产出+Part 2 同构);拒绝选择题刷题器(再认)、拖拽 bar model(oracle 风险)、算术跑酷(时间压力违 E10/P8)。

## 实现(prototypes/ledger-math/index.html,26KB 单文件)
- **5 题原创(仿 MOE 题型)**:分数之整体(P4 热身)→ 余量的分数(P4/5 杀手)→ 比例 3:5(P5 签名,带 ratio bar 画板)→ 百分比折扣 → 平均数求第四数;13 个作答空 ≈6 分钟。
- **反馈阶梯(与三战线同契约)**:首错零信息("账本对不上")→ 二错公式模板(挖空算式)→ 三错 why → ≥4 错跳过阀(填答+如实计数)。
- **bar model 只由正确步骤渲染**(防 oracle,同语法符文);ratio 题画单位格。
- **术语点查中文**(stickers=贴纸…),零数字泄露(单测断言);英文题干=AEIS 同构,数学英语双练。
- 世界整合:雾蚀也偷数量,维拉账本空白,玩家=计量官;开场 2 屏/结算镜像/题中静默;回守望谷入口;外壳第 4 战线卡(走过 N/4);story-data ledger 章节;遥测 lm-last-run。

## 测试(全部实际执行)
| 套件 | 结果 |
|---|---|
| e2e(账房 9 项:首错零信息/公式模板/why+跳过阀/跳过推进/术语/非数字/乱写不赢/13 空通关/中途退出) | **26/26 ×2** |
| 单测(结构完整/反馈防泄露/故事-数学隔离) | **9/9** |
| 对抗套件(A5 四战线/B 系 lint 含 ledger/A1 动态分母) | **20/20** |
| 全量回归+block-island | **104/104** |
| 截图 3 张(qa/screenshots/ledger-math-*) | 存档 |

## 本轮抓到并修掉的真实 bug
1. **双反斜杠转义错误**(write 工具层级):end() 按钮字符串 `\\\\'` → 主 script 整块 SyntaxError → 页面全死。教训:**多轮转义写入后必须 node --check 主块**——已把"语法自检"加入构建流程意识。
2. e2e serve 不支持 /world/ 子路径(story-data 404 以 HTML 响应被当 JS)——连锁修了语法方块的开场叙事时序(此前 404 恰好"跳过"了 story)。
3. 跳过未计 solvedSteps(推进计数);对抗 A1/A5 断言适配四战线。

## 如实未验证
- 5 题为**仿题型原创**(MOE 原题不外流),未经真题比对——难度感待真实儿童校准(研究文档已标 C)。
- 数学战线趣味性=设计评估;AEIS 备考有效性(步骤迁移到纸笔)未测。
