// 构建结果与数据校验。用法：node scripts/check.mjs（先运行 build）
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

const cfg = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
const projectsDir = join(root, 'data/projects');
const projects = readdirSync(projectsDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(projectsDir, f), 'utf8')));
const slugs = new Set();
const statuses = ['stable', 'beta', 'preview', 'wip', 'concept'];
const types = ['product', 'project'];

for (const p of projects) {
  const tag = `[${p.slug || p.name || '?'}]`;
  if (!p.slug || !/^[a-z0-9-]+$/.test(p.slug)) err(`${tag} slug 缺失或含非法字符`);
  if (slugs.has(p.slug)) err(`${tag} slug 重复`);
  slugs.add(p.slug);
  for (const key of ['name', 'subtitle', 'tagline', 'family', 'type', 'status', 'statusLabel', 'summary', 'icon', 'order']) {
    if (p[key] === undefined || p[key] === '') err(`${tag} 缺少必填字段 ${key}`);
  }
  if (!cfg.families[p.family]) err(`${tag} family 不在 site.config.json 中：${p.family}`);
  if (!statuses.includes(p.status)) err(`${tag} status 非法：${p.status}`);
  if (!types.includes(p.type)) err(`${tag} type 非法：${p.type}`);
  if (typeof p.order !== 'number') err(`${tag} order 必须是数字`);
  if (p.icon && !existsSync(join(root, p.icon.replace(/^\//, '')))) err(`${tag} 图标不存在：${p.icon}`);
  for (const s of p.shots || []) {
    if (!s.src) err(`${tag} 截图缺少 src`);
    else if (!existsSync(join(root, s.src.replace(/^\//, '')))) err(`${tag} 截图不存在：${s.src}`);
    if (!s.alt) err(`${tag} 截图缺少 alt：${s.src}`);
  }
  for (const key of ['repo', 'homepage']) {
    if (p[key] && !/^https:\/\//.test(p[key])) err(`${tag} ${key} 必须是 https 链接`);
  }
  const orderDup = projects.filter((x) => x.order === p.order);
  if (orderDup.length > 1) err(`${tag} order 与其他项目重复：${p.order}`);
}

for (const p of projects) {
  for (const r of p.related || []) {
    if (!slugs.has(r)) err(`[${p.slug}] related 指向不存在的项目：${r}`);
  }
  if (!(p.get?.items || []).length && p.get?.kind === 'downloads') err(`[${p.slug}] get.kind=downloads 但没有 items`);
  for (const item of p.get?.items || []) {
    if (item.href && !/^https:\/\//.test(item.href)) err(`[${p.slug}] 下载项链接必须是 https：${item.name}`);
    if (item.pending !== true && item.href && !item.href.startsWith(cfg.releasesRepo) && !item.primary) {
      warn(`[${p.slug}] 非 pending 下载项未指向 releasesRepo：${item.name}`);
    }
  }
}

/* ---------- 产物检查 ---------- */

const required = ['index.html', '404.html', 'sitemap.xml', 'robots.txt', 'CNAME', '.nojekyll', 'assets/css/site.css', 'assets/js/site.js', 'assets/brand/mark.svg'];
for (const f of required) if (!existsSync(join(root, f))) err(`缺少构建产物：${f}`);
if (existsSync(join(root, 'CNAME')) && readFileSync(join(root, 'CNAME'), 'utf8').trim() !== 'vine.grapeleafi.top') {
  err('CNAME 内容不是 vine.grapeleafi.top');
}

for (const p of projects) {
  if (!existsSync(join(root, 'projects', p.slug, 'index.html'))) err(`[${p.slug}] 详情页未生成`);
  if (!existsSync(join(root, 'assets/og', `${p.slug}.png`))) warn(`[${p.slug}] 缺少 OG 图 assets/og/${p.slug}.png`);
  if (p.icon && statSync(join(root, 'assets/og')).isDirectory()) {
    /* OG 尺寸检查交给生成脚本 */
  }
}
if (!existsSync(join(root, 'assets/og/og-cover.png'))) warn('缺少首页 OG 图 assets/og/og-cover.png');

/* ---------- HTML 扫描 ---------- */

const htmlFiles = ['index.html', '404.html', ...projects.map((p) => `projects/${p.slug}/index.html`)];
const forbidden = [
  [/\bVINE-[A-Z0-9]{4}\b/, '疑似 VineChat 邀请码'],
  [/admin-setup-code/i, '疑似管理员初始化码文件'],
  [/[A-Za-z]:\\/, '疑似 Windows 绝对路径'],
  [/\b127\.0\.0\.1\b/, '出现本机回环地址'],
  [/\b(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/, '疑似内网 IP'],
  [/token=/i, '疑似 token 参数'],
  [/password=/i, '疑似 password 参数'],
];
const placeholderRe = /\{\{[a-zA-Z0-9_]+\}\}/;

for (const rel of htmlFiles) {
  const file = join(root, rel);
  if (!existsSync(file)) continue;
  const html = readFileSync(file, 'utf8');
  if (placeholderRe.test(html)) err(`${rel} 存在未替换的模板占位符`);

  // 内部链接 / 资源存在性
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = m[1];
    if (url.startsWith('#')) continue;
    if (/^https?:\/\//.test(url)) continue;
    if (url.startsWith('mailto:')) continue;
    let path = url.split('#')[0].split('?')[0];
    if (!path) continue;
    if (!path.startsWith('/')) {
      err(`${rel} 存在相对路径链接（应使用 / 开头）：${url}`);
      continue;
    }
    let target = join(root, path.replace(/^\//, ''));
    if (path.endsWith('/')) target = join(target, 'index.html');
    if (!existsSync(target)) err(`${rel} 内部链接不存在：${url}`);
  }
  // 外链属性
  for (const m of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    if (!/rel="noopener noreferrer"/.test(m[0])) err(`${rel} 外链缺少 rel="noopener noreferrer"：${m[0].slice(0, 80)}`);
  }
  // 敏感模式
  for (const [re, label] of forbidden) {
    const hit = html.match(re);
    if (hit) err(`${rel} 命中敏感模式（${label}）：${hit[0]}`);
  }
}

// 数据文件同样扫描敏感模式（排除 check 脚本自身）
for (const f of readdirSync(projectsDir)) {
  const txt = readFileSync(join(projectsDir, f), 'utf8');
  for (const [re, label] of forbidden) {
    const hit = txt.match(re);
    if (hit) err(`data/projects/${f} 命中敏感模式（${label}）：${hit[0]}`);
  }
}

// sitemap 数量
const sitemap = readFileSync(join(root, 'sitemap.xml'), 'utf8');
const locCount = (sitemap.match(/<loc>/g) || []).length;
if (locCount !== projects.length + 1) err(`sitemap 条目数 ${locCount}，预期 ${projects.length + 1}`);

/* ---------- 汇总 ---------- */

for (const w of warnings) console.log(`[warn]  ${w}`);
for (const e of errors) console.log(`[error] ${e}`);
if (errors.length) {
  console.error(`\n[check] 失败：${errors.length} 个错误，${warnings.length} 个警告`);
  process.exit(1);
}
console.log(`[check] 通过：${projects.length} 个项目，${htmlFiles.length} 个页面，${warnings.length} 个警告`);