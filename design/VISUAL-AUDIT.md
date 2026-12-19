# 视觉与美术审计 · 守望谷四战线(2026-12-19)

> 方法:Emil Kowalski 设计工程框架(动效/组件/性能)逐项对照代码实测 + 儿童教育游戏视觉设计文献调研 + 调色板/对比度/触区的程序化提取(全部命令可复跑)。
> 结论先行:**有值得优化的点,但都不在"画得更华丽"——在一致性、可及性、反馈手感三个系统层**。逐项证据如下。

## 一、现状盘点(程序化提取)

| 维度 | 实测 |
|---|---|
| 调色板 | 四战线各自成立但**无共享 token**:金色 #FFD84D 跨四线复用(签名色,好);spell 蓝绿夜空/神庙紫/侦探羊皮纸/账房绿——各线 5-7 色,互不引用,靠"手抄"保持一致 |
| 对比度 | 主体全部 ≥4.7:1(WCAG AA 过);最弱是侦探副文案 4.70(贴线) |
| 字体 | PingFang SC 系统栈(零加载,离线正确);正文 13-16.5px,注释最小 11px |
| 动效 | transition 全项目仅 **3 处**(词块/战线卡);:active 反馈 4/5 文件有,**账房 0 处**;无 cubic-bezier 自定义曲线;无 stagger;无 prefers-reduced-motion |
| 触区 | 侦探行 44px ✓;skip 钮 92×46 ✓;账房输入 110×50 ✓ |
| 渲染 | 拼写全 Canvas(兽/粒子/parallax);其余 DOM+CSS;粒子只用 transform/opacity ✓ |

## 二、文献基线(外部,标注可信度)

- 儿童教育游戏 UI 色彩研究(色相/明度/饱和度三要素分析,学前样本——**我们的 10 岁偏大,方向参考**):高饱和暖色+明度分层有效,但需克制([IEEE 色彩应用研究](https://ieeexplore.ieee.org/abstract/document/11155261#1)、[KCI 同题研究](https://kci.go.kr/kciportal/ci/sereArticleSearch/ciSereArtiView.kci?sereArticleSearchBean.artiId=ART002660507#1),B-)
- Duolingo ABC 的教训:hyper-playful 高饱和+夸张角色动画**瞄准更低龄**;对 8-12 岁应"playful but trustworthy,friendly not infantile"([儿童教育应用视觉方向论文](https://theses.cz/id/ngfa37/zaverecna_prace_Archive.pdf?zpet=%2Fvyhledavani%2F%3Fsearch%3Dtom%C3%A1%C5%A1%20hradeck%C3%BD%26start%3D39#13) 与 [Duolingo Math/ABC 案例分析](https://mobeybou.com/wp-content/uploads/2026/01/27439_Desenvolvimento-de-uma-aplicacao-infantil-de-contos-tradicionais_MafaldaAraujo.pdf#4),B-)——**我们的深色+点缀金方向对 10 岁反而是对的,不该学前化**
- 3D 风格对比(6-12 岁,简化 vs 风格化 vs 写实):**简化和风格化记忆成绩无差,写实明显增加制作成本不增益**([IEEE 3D 风格对比](https://ieeexplore.ieee.org/document/11276037#1),B)——佐证"程序化矢量>堆细节"
- 8-12 岁儿童游戏测试:多模态(音效/语音提示)显著支撑持续注意,文字过载是负面([OzCHI 系统综述+试玩](https://dl.acm.org/doi/10.1145/3847401.3847413#4),B)

## 三、审计发现(Emil 框架逐项,全部代码实锚)

### A. 值得优化(优先级排序)

| # | Before | After(建议) | Why |
|---|---|---|---|
| A1 | 账房**零 :active 反馈**(submit 按钮/输入框无按压感) | 全线按钮统一 `transform:scale(0.97);transition:transform 160ms cubic-bezier(0.23,1,0.32,1)` | 按压无反馈=UI"没在听"(Emil 核心律);其余三线已各自实现,唯账房漏——**同一产品手感不一致比缺更糟** |
| A2 | 颜色手抄散落:5 文件各写 hex,金色出现 4 种写法路径 | 抽 `world/palette.css` 共享 token(--gold/--ink/--paper...),构建内联 | 目前改一个品牌色要改 5 处;token 化=视觉一致性有单一事实源 |
| A3 | 全项目**无 prefers-reduced-motion** | 粒子/震屏/浮字在 reduce 时降级为透明度渐变 | 儿童前庭敏感真实存在;且成本 10 行 |
| A4 | 震屏/胜利彩带等 Canvas 帧动画无统一时长语义 | 命中震 240ms、受创 320ms、彩带 2.2s 已隐含对——**写死为常量并注释**(帧内散着 240/650/1800 魔法数) | Emil:动效值是组件人格,应命名可见 |
| A5 | 侦探副文案 4.70:1 贴 AA 线 | `#6b675e` → `#5a5346`(≈5.5:1) | 注释文字小字号,留余量 |
| A6 | 卡片入场 `animation-delay: ci*120ms`(侦探)是唯一 stagger | 四战线结算列表/词块入槽统一 30-80ms 阶梯(现 120ms 偏慢) | stagger 超过 80ms 显慢(Emil 表) |
| A7 | 外壳战线卡 hover 位移无 hover 媒体查询门 | `@media (hover:hover) and (pointer:fine)` 包裹 | 触屏点按会触发假 hover(矩阵探针已测触屏) |

### B. 判断后**不值得**做的(防过度工程)

| 项 | 不做的理由 |
|---|---|
| 3D/WebGL 升级 | 文献:简化 2D 与 3D 学习效果无差、成本暴增(B);且 spell Canvas 已达"风格化"档 |
| 前学龄化(大圆角/吉祥物/高饱和轰炸) | 目标 10 岁非学前;ABC 风格反例文献明确"not infantile" |
| spring 物理动画框架 | 单文件零依赖是硬约束;CSS 曲线已够;交互无拖拽需求 |
| 字体品牌化(自定义 webfont) | 离线/file:// 约束+PingFang 中文栈已达标;加载字体伤 file:// 启动 |
| 更多粒子/屏幕特效 | E1/诱人细节效应:酷但无关的元素**降学习**;现有剂量已按契约校准 |

## 四、裁决

**有优化空间,但属于"打磨一致性"而非"加大美术投入"**——7 个 A 项全部 ≤ 半天工作量、零逻辑风险(纯 CSS/常量层),其中 A1/A2/A5 三项建议本轮直接做;A3/A4/A6/A7 可同批。B 项明确不做,防方向漂移。

**如实声明**:视觉"好不好看"的最终判据与趣味性同——待真实儿童试玩(截图已存 qa/screenshots/ 16 张,但本模型不可读图,以上全部基于代码/计算提取)。
