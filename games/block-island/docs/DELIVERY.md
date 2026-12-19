# 让孩子玩到 · 交付指南（新加坡 ↔ 中国）

游戏是**纯前端网页**，不需要服务器、不联网也能玩（除了语音朗读需要浏览器 TTS，离线也有）。

---

## 方案 A：单文件发送（最快，5 分钟）

产物：`dist/block-island/block-island.html`（约 288 KB，单文件，无任何外部依赖）

**在工作区根目录执行：`npm run build`**

**步骤**
1. 把 `dist/block-island/block-island.html` 通过**微信/QQ/邮件/网盘**发给孩子
2. 孩子**双击用浏览器打开**（Chrome/Edge/Safari 都行）——直接玩，无需安装、无需联网

**各设备注意事项**
| 设备 | 做法 |
|---|---|
| Windows / Mac 电脑 | 下载 → 双击 → 浏览器打开 ✅ 最稳 |
| iPad / iPhone | 微信里发 HTML 文件会被拦。用**邮件**或**网盘**（iCloud/百度网盘）下载后，用「文件」App 分享到 Safari 打开 |
| Android 手机/平板 | 下载后用文件管理器「用浏览器打开」 |
| 微信内置浏览器 | 可尝试打开，但建议「在浏览器中打开」以获得全屏体验 |

**缺点**：每次更新都要重新发文件；换文件路径可能丢进度（存档存在浏览器本地）。

---

## 方案 B：托管上线（推荐长期用，一个链接随时玩）

产物：`dist/block-island/` 下的 `index.html` + `js/` + `favicon.svg`（普通静态网站）

### 选项 1：Cloudflare Pages（免费，国内一般可访问）
1. 注册 cloudflare.com → Pages → 上传 `dist/` 文件夹
2. 得到 `xxx.pages.dev` 链接，发给孩子的微信
3. 以后更新：重新上传覆盖即可，**链接不变 → 存档不丢**

### 选项 2：阿里云 OSS / 腾讯云 COS（国内最快）
1. 开通对象存储（已有阿里云账号即可，费用几分钱）
2. 新建 Bucket → 上传 `dist/` 内所有文件 → 开启「静态网站托管」
3. 用默认域名访问（自定义域名需备案）

### 选项 3：GitHub Pages / Vercel（免费，国内速度一般）
- GitHub Pages：仓库上传文件 → Settings → Pages → 得到 `username.github.io/...` 链接
- Vercel：拖拽 `dist/` 上传 → 得到 `xxx.vercel.app`

**推荐**：能访问 Cloudflare 就用方案 B1；访问慢就换阿里云 OSS（方案 B2，国内秒开）。

---

## 存档迁移（换设备不丢进度）

游戏存档存在浏览器本地（localStorage），**不跨设备同步**。跨设备迁移方法：

1. 旧设备：开始界面右上「👨‍👩‍👧 家长面板」→「💾 存档迁移」→ 点「⬇️ 导出存档」→ 得到一串 `BIA1:...` 代码（已自动复制）
2. 把代码发到新设备（微信/邮件）
3. 新设备：家长面板 → 粘贴到文本框 → 点「⬆️ 导入存档」→ 自动重载，进度完整恢复

---

## 常见问题

**Q：打开是白屏？**
用 Chrome/Edge/Safari 打开，别用 IE；file:// 打开时确保文件完整下载。

**Q：语音朗读（听力题）没声音？**
需要先点一下屏幕（浏览器自动播放策略），iOS 静音键拨到响铃。

**Q：进度丢了？**
同一浏览器同一地址才会保留存档。换了文件路径/域名就相当于新设备 → 用「导出/导入存档」迁移。

**Q：能装到 iPad 主屏幕吗？**
Safari 打开托管链接 → 分享 → 添加到主屏幕，会全屏运行（游戏已做 viewport 适配）。

---

## ✅ 已上线（GitHub Pages）

**链接：https://jerseygood.github.io/block-island/**

- 部署方式：`dist/` 目录推送到仓库 `JerseyGood/block-island` 的 `main` 分支，Pages 自动构建
- **更新方法**：改完游戏后在工作区根目录运行 `npm run deploy -- "更新说明"`，约 1 分钟后线上自动更新（链接不变，存档不丢）
- 国内访问：github.io 通常可访问，但速度一般；如果孩子那边卡，用下面的 Vercel / Cloudflare / 阿里云 OSS 换链接

## 🚀 部署到 Vercel（可选，需一次授权）

Vercel 免费域名是 `xxx.vercel.app`，国内访问不如 GitHub Pages 稳定，但界面简单。步骤：

```bash
cd /Users/jersey/dev/game/dist
npx vercel login     # 会打开浏览器，点授权（只需一次）
npx vercel --prod    # 部署；首次提示项目名，直接回车用默认名
```

部署完成后会打印 `https://<项目名>.vercel.app` 链接，发给孩子的微信即可。

> 也可以纯网页操作：打开 https://vercel.com/new → 拖入 `dist` 文件夹 → Framework 选 "Other" → Deploy。
> 注意：Vercel 免费版中国访问偶尔抽风，建议**同时保留 GitHub Pages 链接**，哪条通用哪条。
