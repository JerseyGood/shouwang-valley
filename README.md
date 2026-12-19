# 守望谷 · Lexicon Keeper

给一个 10 岁(Cambridge A2 Key 英语基础)孩子做的教育游戏——一座"词语正在消失"的魔法山谷,四条战线,把词和数字救回来。**无金币、无抽卡、无签到,玩到故事讲完就自然结束。**

## 玩

```bash
open dist/world/index.html     # 入口:标题→维拉导师→章节地图→四战线
```

零依赖、零网络、零账号(file:// 双击即玩,手机平板浏览器亦可)。

| 战线 | 学什么 | 核心玩法 |
|---|---|---|
| 🏹 拼写战线(词兽要塞) | 英文拼写 recall | 看中文默写单词=射箭击退词兽;3 波 8 词,错词本下次优先复现 |
| 🔍 侦探事务所 | 英文阅读+证据推理 | 读英文证词、记证物、**给每条证据标注作用**(标注即理解),两次错指定向提示 |
| 🏛 语法神庙 | 英文句法 | 把打乱词块重排成正确句子(12 题三殿难度曲线 A2→B1);首错零信息→符文计数→why |
| 🧮 雾中账房 | 数学(AEIS P4/P5 题型) | 多步骤英文应用题(余量分数/比例/百分比/平均数)逐步手算;bar model 只由正确步骤渲染 |

## 项目原则(为什么长这样)

- **学习动作=玩法动作**(Habgood & Ainsworth 内在整合):默写/词序/证据标注/手算就是玩法本身,不是"做题换奖励"
- **错误=信息**:首错零信息(保护回忆测量)→ 渐进提示 → 跳过阀,永不羞辱
- **自然结束**:每会话 6-12 分钟,章节走完即收束,无悬念钩子
- 设计依据与证据分级:`research/EVIDENCE-REGISTER.md`(E1-E20) · `research/AEIS-MATH-RESEARCH.md` · `design/PRODUCT-PRINCIPLES.md`

## 测试(全部真实执行,零虚报)

```bash
node prototypes/e2e-prototypes.cjs        # 27/27 学习内核契约
node qa/matrix-iter03.cjs                 # 12/12 状态/边界/触屏
node --test qa/unit-prototypes.test.cjs   #  9/9 内容一致性+反泄露不变量
node qa/adversarial-integration.cjs       # 20/20 5型bot/红线lint/贴皮检测
node qa/viewport-probe.cjs                # 9 视口布局
```

含对抗验证:"不读英文"作弊 bot 在侦探战线胜率 0%(20 局);奖励路径零 RNG 零时间触发(逐处 grep 判定)。

## 结构

```
prototypes/            四战线源码(单文件 HTML+world/叙事数据)
dist/                  离线交付版(构建产物,直接玩这个)
design/                原则/故事契约/视觉审计/决策日志
research/              证据登记+AEIS 数学调研
qa/                    测试矩阵/试玩方案/交付说明
iterations/            ITERATION-00~18 全程迭代记录(红队评审史)
games/block-island/    既有主游戏(104 单测,未动)
FINAL-REPORT-v2-DRAFT.md  最终报告(DRAFT:待真实儿童试玩数据转正)
```

## 状态与诚实声明

- 机械质量:五套件全绿、0 JS 异常(独立红队 agent 复核)
- **趣味性/学习效果 = 设计评估,未经真实儿童验证**——试玩方案见 `qa/PLAYTEST-PLAN.md`(预注册阈值),交付说明见 `qa/DELIVERY-NOTE.md`
- 侦探 1 案 / 语法 12 题 / 数学 5 题(仿题型原创);AEIS 题目难度未经真题比对

## 构建

```bash
node prototypes/world/build.cjs    # 源码(含 <script src>)→ dist 单文件(内联)
```
