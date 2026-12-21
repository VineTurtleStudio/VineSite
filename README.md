# Vine 系列子站

`vine.grapeleafi.top` 的源码：VineTurtle Studio 旗下 Vine 系列产品的介绍页与获取入口。纯静态站，零 npm 依赖，Node 脚本生成页面，托管在 GitHub Pages。

- 线上地址：<https://vine.grapeleafi.top>（2026-12-21 上线）
- 主站：<https://grapeleafi.top>
- 方案文档：`C:\VineTurtleStudio\Docs\Vine子站建设方案.md`

> **当前状态（2026-12-21）**：已部署。仓库 `VineTurtleStudio/VineSite`（Pages 走 `main` 根目录，自定义域名 `vine.grapeleafi.top`，已开 Enforce HTTPS）；Cloudflare 记录 `vine` CNAME → `vineturtlestudio.github.io`（DNS only）；发行仓库 `VineTurtleStudio/vine-releases` 的 Release `vine-suite-2026-12` 已上传 10 个资产：VineChat 3 个、VineDeck 5 个、VineSync 便携版、VineReader Windows 安装包，对应页面下载已开放。VineReader 的 Linux / macOS 条目仍显示「即将开放」（待对应平台出包）。主站 grapeleafi.top 四语首页作品区已加 Vine 子站入口。线上 axe-core（WCAG 2.1 A/AA + best-practice）深浅色共 26 次审计，0 违规。VineDeck、VineHub 已补实机截图（个人路径与内网地址已隐去）。

## 目录

```text
vine-site/
├─ site.config.json           站点配置（域名、主站、组织、三个分类家族）
├─ package.json               build / check / og / serve 脚本
├─ templates/
│  ├─ layout.html             页面骨架（head、顶栏、页脚、灯箱）
│  ├─ home.html               首页内容骨架
│  ├─ detail.html             详情页骨架
│  └─ 404.html
├─ data/
│  ├─ roadmap.json            「还在路上」：VineSinitic、VinePlan
│  └─ projects/<slug>.json    每个项目唯一数据源（文案、功能、截图、下载、相关项目）
├─ scripts/
│  ├─ build.mjs               生成 index.html、projects/<slug>/index.html、404、sitemap、robots、CNAME
│  ├─ check.mjs               校验数据与产物（字段、内部链接、外链属性、敏感模式）
│  ├─ serve.mjs               本地预览（默认 4173）
│  └─ tools/make-og.ps1       Windows：System.Drawing 生成 1200x630 OG 图
├─ assets/
│  ├─ css/site.css            全站样式（深浅色自适应）
│  ├─ js/site.js              截图灯箱
│  ├─ brand/mark.svg          站点标识 / favicon
│  ├─ icons/<slug>.png        512 源 → 256 输出（见下）
│  ├─ shots/<slug>/*.webp     页面截图（宽 ≤ 1600）
│  └─ og/<slug>.png, og-cover.png
├─ projects/                  build 生成，已提交（Pages 直接托管 main 根目录）
├─ index.html / 404.html / sitemap.xml / robots.txt / CNAME / .nojekyll   build 生成
```

## 本地开发

需要 Node ≥ 20 与 PowerShell 7（仅重新生成 OG 图时需要）。本机 Node 若不在 PATH，可用 `C:\VineTurtleStudio\Tools\node-dist\node.exe` 代替 `node`。

```powershell
cd C:\VineTurtleStudio\Projects\vine-site
npm run build      # 生成页面与 sitemap（每次改完 data / 模板 / 样式都要跑）
npm run check      # 校验字段、内部链接、外链 rel、敏感信息
npm run serve      # http://127.0.0.1:4173/ 本地预览
npm run og         # 重新生成 OG 分享图（改了项目名/副标题/图标后跑）
```

## 内容维护

### 改一个项目

编辑 `data/projects/<slug>.json`，然后 `npm run build && npm run check`。

常用字段：

| 字段 | 说明 |
|---|---|
| `status` / `statusLabel` | `stable` 正式版 / `beta` 测试版 / `preview` 预览版 / `wip` 开发中 / `concept` 原型；`statusLabel` 是页面与卡片上显示的文字 |
| `highlights` | 功能卡片（`title` + `desc`） |
| `shots` | 截图：`src`（`/assets/shots/<slug>/xxx.webp`）、`alt`、`caption`；为空数组时页面自动隐藏截图区 |
| `get.kind` | `downloads` 下载/入口列表；`preview` 未发布的说明框；`none` 仅说明或仓库链接 |
| `get.items[].pending` | `true` 时按钮显示「即将开放」且不可点；Release 文件传好后改成 `false` |
| `related` | 相关项目的 slug 列表 |
| `repo` / `homepage` | 只放确认公开可访问的 https 链接（不存在的仓库不要填） |

### 新增一个项目

1. 复制一份现有的 `data/projects/*.json`，改 `slug`、`order`（同分类内排位）、`name`、`icon`。
2. 图标：512 PNG 放 `assets/icons/<slug>.png`（页面统一按 256 输出；换规范图标时直接覆盖同名文件即可，模板不用动）。
3. 截图：用 ffmpeg 转 WebP，宽度不超过 1600，单张控制在 400 KB 内，放到 `assets/shots/<slug>/`。
4. `npm run build && npm run og && npm run check`。

### 截图转 WebP 命令（本机 ffmpeg）

```powershell
& 'C:\VineTurtleStudio\Tools\ffmpeg\extracted\ffmpeg-9.0.2-essentials_build\bin\ffmpeg.exe' -y `
  -i '输入.png' -vf "scale='min(1600,iw)':-2:flags=lanczos" -c:v libwebp -quality 86 -frames:v 1 `
  'assets\shots\<slug>\输出.webp'
```

## 设计约定

- 三个分类家族对应品牌规范 v0.5：`reading` 深湖绿、`tools` 午夜蓝、`creative` 深梅紫。颜色只定义在 `site.css` 顶部与 `site.config.json`。
- 页面与资源全部使用根路径（`/assets/...`），因为站点部署在独立子域根目录。
- 站点不加载任何第三方脚本、字体或统计；截图灯箱与样式都在本地。
- 当前 `assets/icons/` 中除 `vinechat.png`、`vinescore.png` 外，均为按 v0.5 规范生成的**暂行图标**（512 源图存于 `Resources\品牌资产\_子站暂行图标\`）；规范终稿出来后直接覆盖同名文件。
- `vinescore.png` 为现成 512 方图（无圆角透明），页面显示正常；如后续规范图标到位可直接替换。

## 发布清单（阶段 3，2026-12-21 已完成）

首次上线由 API 完成，下面留作操作记录与以后重走流程时对照。

### 已执行记录

1. 新建公开仓库 `VineTurtleStudio/VineSite`，本地 `main` 推送（首版 `5441b8e`，开放下载 `ff5fb84`）。
2. 开启 Pages：Source = **Deploy from a branch**，`main` / `/(root)`；Custom domain `vine.grapeleafi.top`（来自根目录 `CNAME`）；证书批准后开启 **Enforce HTTPS**。
3. Cloudflare：`CNAME vine → vineturtlestudio.github.io`，Proxy = **DNS only（灰云）**，TTL Auto。
4. 新建公开仓库 `VineTurtleStudio/vine-releases`，Release `vine-suite-2026-12` 上传 8 个资产（VineChat 3 + VineDeck 5），并把 `vinechat.json`、`vinedeck.json` 对应条目改为 `"pending": false`（提交 `ff5fb84`）。
5. 补传 `VineSync-portable-win64.zip`、`VineReader-Setup.exe`（Release 共 10 个资产），更新 `vinehub.json`、`vinereader.json`（提交 `85fda35`）。
6. 主站 `VineTurtle/VineTurtle.github.io` 四语首页作品区加 Vine 子站横幅入口（提交 `b7e6476`）。
7. 无障碍修复：浅色模式 `--ink-3` 由 `#6b7b70` 调深为 `#56665c`，满足 WCAG AA 正文对比度（提交 `cf1aea5`）。
8. 补 VineDeck、VineHub 各 1 张实机截图（主机名、内网地址、个人路径已隐去）；`layout.html` 增加 `color-scheme`、`og:image:type/alt`、Twitter 标题描述；JSON-LD 增加 `publisher`、`dateModified`、`screenshot`、`downloadUrl` 与免费 `offers`（提交 `3e5bc90`）。

以下步骤为手动重走时的说明。

### 1. 建仓库并推送

1. GitHub 组织 `VineTurtleStudio` 下新建仓库 `VineSite`（Public，不初始化 README / .gitignore / License）。
2. 本地：

```powershell
cd C:\VineTurtleStudio\Projects\vine-site
git remote add origin https://github.com/VineTurtleStudio/VineSite.git
git branch -M main
git push -u origin main
```

### 2. 开启 GitHub Pages 自定义域名

1. 仓库 **Settings → Pages**：Source 选 **Deploy from a branch**，Branch 选 `main` / `/(root)`，Save。
2. Custom domain 填 `vine.grapeleafi.top`，Save（根目录的 `CNAME` 文件已写好，两边需一致）。
3. 等 DNS 校验通过（见下一步），勾选 **Enforce HTTPS**。

### 3. 配 Cloudflare DNS

在 `grapeleafi.top` 所在 zone 添加记录：

| 字段 | 值 |
|---|---|
| Type | `CNAME` |
| Name | `vine` |
| Target | `vineturtlestudio.github.io` |
| Proxy status | **DNS only（灰云）**，首次验证建议灰云；证书签发并勾上 Enforce HTTPS 后再考虑改 Proxied |
| TTL | Auto |

注意：

- 不要复用 VineChat 的 `cloudflared` 隧道（`chat` / `console` / `dev` 是隧道记录，指向本机）；`vine` 必须直指 GitHub Pages，家里机器离线也能访问。
- 顺手核对一下 `leafi.grapeleafi.top`：目前没有任何 DNS 记录（与主站 README 里写的已部署不一致），不在本次改动范围，但可以一并补上或改掉文档。

### 4. 验证

```powershell
nslookup vine.grapeleafi.top
```

- <https://vine.grapeleafi.top/> 首页正常，`/projects/vinechat/` 等 11 个详情页可打开，`/nope/` 返回 404 页面。
- `https://vine.grapeleafi.top/sitemap.xml`、`/robots.txt`、`/assets/og/og-cover.png` 可访问。

### 5. 上传安装包并开放下载

1. GitHub 新建**公开**仓库 `VineTurtleStudio/vine-releases`（只放发行资产，不用放源码）。
2. 新建 Release（例如 tag `vine-suite-2026-12`，标题随意，勾选 Latest）；把下列文件作为 assets 上传：

| 页面条目 | 本地来源 | 资产文件名（需与 data 中 href 一致） |
|---|---|---|
| VineChat Windows 桌面端 | `Projects\VineChat\dist\` | `VineChat-1.0.0-beta-win64.zip`（12.1 MB） |
| VineChat Android 测试版 | `Projects\VineChat\bin\` | `VineChat-Android.apk`（1.2 MB，Debug 签名） |
| VineChat 服务端 | `Projects\VineChat\bin\` | `vinechat-server.exe`（13.7 MB） |
| VineDeck 五平台 | `Projects\system-monitor\VineDeck\release\` | `VineDeck-v1.0.0-windows-amd64.zip`、`-windows-x86.zip`、`-windows-arm64.zip`、`-linux-amd64.zip`、`-linux-arm64.zip` |
| VineHub · VineSync 便携版 | `Projects\local-tools\VineHub\apps\vineSync\dist-portable\vinesync-portable-v0.1.0.zip` | `VineSync-portable-win64.zip`（5.2 MB；上传时改名为资产名） |
| VineReader Windows | `Projects\vine-reader\src-tauri\target\x86_64-pc-windows-msvc\release\bundle\nsis\VineReader_0.1.0_x64-setup.exe` | `VineReader-Setup.exe`（约 6 MB；`pnpm build:windows` 产出后改名上传） |
| VineReader Linux / macOS | 待对应平台构建 | 暂定 `VineReader-linux-x86_64.AppImage`、`VineReader-macos-arm64.dmg`；出包后按实际文件名改 `data/projects/vinereader.json` 并去掉 `pending` |

3. 在对应的 `data/projects/*.json` 里把该条的 `"pending": true` 改成 `false`（或删掉该字段）。
4. `npm run build && npm run check` → `git commit` → `git push`。

> 下载链接统一是 `https://github.com/VineTurtleStudio/vine-releases/releases/latest/download/<文件名>`；Release 未上传前页面显示「即将开放」，不会出现死链。

### 6. 主站接入（阶段 4，2026-12-21 已完成）

已在 `C:\VineTurtleStudio\VineTurtleStudio`（主站 grapeleafi.top）四语首页 `#page-works` 作品区 `p.work-note` 前加 `a.vine-banner` 横幅入口，指向 `https://vine.grapeleafi.top/`；新增四语 `home.vineBannerTitle/Desc/Go` 文案键与 `CSS/layout.css` 的 `.vine-banner` 亮/暗色及窄屏样式。主站历史文章与 slug 一律未动；子站页脚和顶栏保持回链 `grapeleafi.top` 与 GitHub 组织。提交 `b7e6476`，线上 `zh-CN / zh-TW / en / ja` 四语首页均已生效。

## 已知缺口（后续补素材时对照）

| 项目 | 缺什么 |
|---|---|
| VineReader Linux / macOS | 当前 Windows 机器无法出包，页面两条下载仍为「即将开放」；出包上传后改 `data/projects/vinereader.json` 去掉 `pending` |
| VineHub 其余子工具 | 仅 VineSync 出了便携版；主面板 vine-hub 及 VinePulse / VinePress / VineCurator / VineSeal / VineFerry / VineCursor 未打包 |
| VinePet、VinePlayer、VineFlow、VineToolbox、VineFolio、VineUninstaller | 缺界面截图与公开发行包；页面目前为「项目介绍页」形态，素材齐了升级为软件页 |
| VineToolbox、VineSinitic | 仓库尚未公开，所以页面没有 GitHub 链接 |
| VineDeck、VineHub | 各有 1 张实机主界面截图（`assets/shots/vinedeck/overview.webp`、`assets/shots/vinehub/settings.webp`）；需要更丰富画廊时再补其余页签或子工具界面 |
| 第二梯队项目 | VinePet、VinePlayer、VineFlow、VineToolbox、VineFolio、VineUninstaller 暂无界面截图，页面保持项目介绍页形态 |
| 全部 | `assets/icons/` 仍是暂行图标，等品牌规范 v0.5 终稿导出一套后逐一覆盖 |

## 无障碍审计

- 工具：axe-core v4.10.2，经无头 Edge CDP 对线上 13 个页面 × 深/浅色共 26 次审计（标签 `wcag2a`、`wcag2aa`、`wcag21a`、`wcag21aa`、`best-practice`）。
- 初测：深色 0 违规；浅色存在 `color-contrast`，均来自 `--ink-3`（`#6b7b70`）在米色系底上对比度 3.66–4.4。
- 处理：`:root` 的 `--ink-3` 调深为 `#56665c`（暗色主题值不变），提交 `cf1aea5`。
- 复测：26 次全部 0 违规。
- 注意：改动涉及颜色/背景变量后，建议重跑一次同样审计（临时脚本思路：CDP `Emulation.setEmulatedMedia` 切 `prefers-color-scheme`，注入 `axe.min.js` 后 `axe.run`）。

## 开发注意

- `projects/`、`index.html`、`404.html`、`sitemap.xml`、`robots.txt`、`CNAME`、`.nojekyll` 都是生成产物，但**需要提交**（Pages 走 main 分支根目录）。不要手改生成文件，改 `data/`、`templates/` 或 `scripts/`。
- 敏感模式（邀请码 `VINE-xxxx`、`admin-setup-code`、盘符路径、`127.0.0.1`、内网 IP、`token=` / `password=`）会被 `check.mjs` 拦下；文案里别写本机地址和邀请码。
- 新项目上线时如想加 OG 图，改完 `data/projects/<slug>.json` 后跑 `npm run og`。