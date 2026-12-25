<h1 align="center">Vine 系列子站</h1>

<p align="center">
  <strong>Vine 系列产品的介绍页与获取入口 · <a href="https://vine.grapeleafi.top">vine.grapeleafi.top</a></strong>
</p>

<p align="center">
  <code>静态网站</code> · <code>Node.js 生成</code> · <code>GitHub Pages</code>
</p>

[![CI](https://github.com/VineTurtleStudio/VineSite/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/VineTurtleStudio/VineSite/actions/workflows/ci.yml)

---

`vine.grapeleafi.top` 的源码：藤栖龟舍（VineTurtle Studio）旗下 Vine 系列产品的介绍页与下载入口。纯静态站，零 npm 依赖，由 Node 脚本生成页面，托管在 GitHub Pages。

- 线上地址：<https://vine.grapeleafi.top>
- 主站：<https://grapeleafi.top>
- 下载托管：[VineTurtleStudio/vine-releases](https://github.com/VineTurtleStudio/vine-releases)

## 特性

- 纯静态 HTML / CSS / JS，无框架、无运行时依赖，构建只需要 Node.js
- 每个项目一份 JSON 数据源（文案、功能、截图、下载、相关项目），由脚本生成首页、详情页、404、sitemap、robots 与 `CNAME`
- 深浅色自适应，无第三方脚本、字体或统计，截图灯箱在本地实现
- 内置 `check` 校验：字段完整性、内部链接、外链属性与敏感模式检查
- 按品牌规范分为三个分类家族：`reading`（深湖绿）、`tools`（午夜蓝）、`creative`（深梅紫）

## 快速开始

需要 Node.js ≥ 20；仅重新生成 OG 分享图时需要 PowerShell 7（使用 `System.Drawing`），不依赖第三方包。

```powershell
npm run build      # 生成页面与 sitemap（每次改完 data / 模板 / 样式都要跑）
npm run check      # 校验字段、内部链接、外链 rel、敏感信息
npm run serve      # 本地预览 http://127.0.0.1:4173/
npm run og         # 重新生成 OG 分享图（改了项目名 / 副标题 / 图标后跑）
```

> CI：GitHub Actions 在 `ubuntu-latest` 上运行 `node scripts/build.mjs` 与 `node scripts/check.mjs`，并校验提交的生成页面与脚本产物一致（`sitemap.xml` 首页的 `lastmod` 取构建当天日期，不参与比对）。工作流已配置，首次运行结果待 CI 验证。

## 目录结构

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
│  ├─ roadmap.json            「还在路上」项目
│  └─ projects/<slug>.json    每个项目的唯一数据源
├─ scripts/
│  ├─ build.mjs               生成 index.html、projects/<slug>/index.html、404、sitemap、robots、CNAME
│  ├─ check.mjs               校验数据与产物
│  ├─ serve.mjs               本地预览（默认 4173）
│  └─ tools/make-og.ps1       Windows：生成 1200×630 OG 图
├─ assets/
│  ├─ css/site.css            全站样式（深浅色自适应）
│  ├─ js/site.js              截图灯箱
│  ├─ brand/mark.svg          站点标识 / favicon
│  ├─ icons/<slug>.png        项目图标
│  ├─ shots/<slug>/*.webp     页面截图（宽 ≤ 1600）
│  └─ og/<slug>.png, og-cover.png
├─ projects/                  build 生成，已提交（Pages 直接托管 main 根目录）
└─ index.html / 404.html / sitemap.xml / robots.txt / CNAME / .nojekyll   build 生成
```

## 内容维护

### 改一个项目

编辑 `data/projects/<slug>.json`，然后执行 `npm run build && npm run check`。

常用字段：

| 字段 | 说明 |
|---|---|
| `status` / `statusLabel` | `stable` 正式版 / `beta` 测试版 / `preview` 预览版 / `wip` 开发中 / `concept` 原型；`statusLabel` 是页面与卡片上显示的文字 |
| `highlights` | 功能卡片（`title` + `desc`） |
| `shots` | 截图：`src`（`/assets/shots/<slug>/xxx.webp`）、`alt`、`caption`；为空数组时页面自动隐藏截图区 |
| `get.kind` | `downloads` 下载 / 入口列表；`preview` 未发布的说明框；`none` 仅说明或仓库链接 |
| `get.items[].pending` | `true` 时按钮显示「即将开放」且不可点；Release 文件传好后改成 `false` |
| `related` | 相关项目的 slug 列表 |
| `repo` / `homepage` | 只放确认公开可访问的 https 链接（不存在的仓库不要填） |

### 新增一个项目

1. 复制一份现有的 `data/projects/*.json`，改 `slug`、`order`（同分类内排位）、`name`、`icon`。
2. 图标：512 PNG 放 `assets/icons/<slug>.png`（页面统一按 256 输出）。
3. 截图：转成 WebP，宽度不超过 1600，单张控制在 400 KB 内，放到 `assets/shots/<slug>/`。
4. 执行 `npm run build && npm run og && npm run check`。

转换截图的 ffmpeg 参考命令（本机已安装 ffmpeg 即可）：

```powershell
ffmpeg -y -i '输入.png' -vf "scale='min(1600,iw)':-2:flags=lanczos" `
  -c:v libwebp -quality 86 -frames:v 1 'assets\shots\<slug>\输出.webp'
```

## 设计约定

- 分类家族对应品牌规范 v0.5，颜色只定义在 `site.css` 顶部与 `site.config.json`。
- 页面与资源全部使用根路径（`/assets/...`），站点部署在独立子域根目录。
- 站点不加载任何第三方脚本、字体或统计。
- 改动颜色或背景变量后建议重跑无障碍审计（目标为 WCAG 2.1 A/AA，深浅色均 0 违规）。

## 部署

1. **GitHub Pages**：仓库 `VineTurtleStudio/VineSite` 的 Settings → Pages，Source 选 `Deploy from a branch`，分支 `main`、目录 `/(root)`；Custom domain 填 `vine.grapeleafi.top`（与根目录 `CNAME` 保持一致），证书签发后开启 Enforce HTTPS。
2. **Cloudflare DNS**：在 `grapeleafi.top` 所在 zone 添加 `CNAME vine → vineturtlestudio.github.io`，Proxy status 选 DNS only，TTL Auto。
3. **发行包**：在公开仓库 `VineTurtleStudio/vine-releases` 的 Release 中上传各平台安装包，并保证资产文件名与 `data/projects/*.json` 中的 `href` 一致。下载链接统一形如：

   ```text
   https://github.com/VineTurtleStudio/vine-releases/releases/latest/download/<文件名>
   ```

   Release 尚未上传对应文件时保持 `"pending": true`，页面显示「即将开放」，不会产生死链。
4. **发布检查**：`npm run build && npm run check` 通过后提交并推送 `main`。

## 开发注意

- `projects/`、`index.html`、`404.html`、`sitemap.xml`、`robots.txt`、`CNAME`、`.nojekyll` 都是生成产物，但**需要提交**。不要手改生成文件，改 `data/`、`templates/` 或 `scripts/`。
- 敏感模式（邀请码、`admin-setup-code`、盘符路径、`127.0.0.1`、内网 IP、`token=` / `password=`）会被 `check.mjs` 拦下，文案里不要写本机地址与邀请码。
- 新项目上线时如想加 OG 图，改完 `data/projects/<slug>.json` 后执行 `npm run og`。

## 许可

MIT License