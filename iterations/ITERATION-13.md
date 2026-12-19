# Iteration 13(R7)· 移动端与输入(2026-12-18)

## 实际执行
- 视口矩阵 9/9(三战线 × 平板/手机/桌面)无溢出,控件达标。
- 手机端侦探标注菜单**实测溢出被抓**(y=1115 > 844 视口)→ 修复:position:fixed + 视口钳制 + chip.scrollIntoView;复测 offscreen:false,菜单位 y=507。
- 桌面端 e2e 17/17 回归确认 fixed 改动无破坏。

## 如实未验证(环境限制)
- 真机软键盘弹出/收起对布局的实际影响(headless 无软键盘);
- IME 组词期间 Esc 行为(代码有 compositionstart 守卫,行为待真机);
- iOS Safari/Android Chrome 差异。
以上三项已列入 DELIVERY-NOTE 的家长观察点。

## 下一轮(R8):难度自适应 + 跨会话存档迁移
拼写学习科学调参落地:会话词池配比(lv1≤2 且位 1-2)、Boss=最高 lv(已做)、连错 rush 坡度 70→95→120、字母揭示延到第 3 错。
