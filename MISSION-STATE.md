# MISSION STATE（每轮迭代后更新）
最后更新:R11 数学战线「雾中账房」完成(守望谷现为四战线)

## 已完成(2026-12-16~18,响应用户"完整性/故事性"批评的 10 轮计划)
- **5 角色评审先行**(红队计划攻击/学习科学/游戏设计/叙事设计/模拟玩家×2 轮+终审):红队修正案三件事全部兑现——①R1 砍半做垂直切片+真实用户门交付 ②回归纪律前移每轮 ③R10 无数据自动降级 DRAFT。
- R1 世界观契约(design/STORY-CONTRACT.md v1.0,剂量 D1-D2/题中静默/信息性镜像)+拼写战线叙事+构建管线(模块源码→dist 单文件)。
- R2 统一外壳(标题/维拉/章节地图/hash 路由/world.save.v1)。
- R3 真实用户门:dist 完整树+qa/DELIVERY-NOTE.md 交家长(尚未回收数据);bot 门 5.0%。
- R4 侦探事务所 2.0(打字机证词/证物板红绳/菜单标注)+玩家复测修正(弓手/三战线回地图/维拉点击)。
- R5 语法神庙(殿门/浮尘/符文反馈/叙事)。
- R6 程序化兽形(解剖/类型特征/眼睛跟踪输入框/图形王冠)。
- R7 移动端(标注菜单溢出实测修复)+视口 9/9。
- R8 学习科学心流调参(lv 配比/揭示延后/充能 lv2 门槛/rush 递增)+章节推进(与胜负脱钩,第 3 章封顶)。
- R9 对抗性集成套件 qa/adversarial-integration.cjs(5 型 bot/红线 lint/贴皮检测/坏档/胜率门)。
- R11 雾中账房(AEIS P4/P5 数学战线,用户需求):5 题仿 MOE 多步应用题/13 空/bar model 反 oracle/术语点查;研究见 research/AEIS-MATH-RESEARCH.md。

## 测试状态(四套件+主游戏,0 JS 异常)
e2e 26/26 · 矩阵 12/12 · 单测 9/9 · 对抗 20/20 · block-island 104/104

## 未解决
- **真实儿童数据未回收**(交付已备:dist+DELIVERY-NOTE;R10 终审裁决是否 DRAFT 依据此项)。
- 真机软键盘/IME/iOS 未测(环境限制,已列家长观察点)。
- 侦探/语法的叙事镜像仍比拼写薄(共享 outro 数据结构已备,内容未写)。
- 玩家提的"地图长得像作业本封底"(R6 兽形已升级,地图美术仍简)。

## 中断恢复
- 读 MISSION-STATE.md + iterations/ITERATION-06~15.md + qa/TEST-RESULTS.md。
- 测试入口:node prototypes/e2e-prototypes.cjs;node qa/matrix-iter03.cjs;node --test qa/unit-prototypes.test.cjs;node qa/adversarial-integration.cjs。
- 构建:node prototypes/world/build.cjs(三战线 dist)。
- 交付:dist/ 树 + qa/DELIVERY-NOTE.md。
