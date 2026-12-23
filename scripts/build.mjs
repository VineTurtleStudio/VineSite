// Vine 系列子站构建脚本：读取 site.config.json + data/，生成首页、详情页、404、sitemap、robots。
// 零依赖，Node >= 20。用法：node scripts/build.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
const roadmap = JSON.parse(readFileSync(join(root, 'data/roadmap.json'), 'utf8'));
const projectsDir = join(root, 'data/projects');
const projects = readdirSync(projectsDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(projectsDir, f), 'utf8')))
  .sort((a, b) => a.order - b.order);
const bySlug = new Map(projects.map((p) => [p.slug, p]));
const FAMILY_ORDER = ['reading', 'tools', 'creative'];
const STATUS_NAMES = { stable: '正式版', beta: '测试版', preview: '预览版', wip: '开发中', concept: '原型' };
const TODAY = new Date().toISOString().slice(0, 10);

const tpl = {
  layout: readFileSync(join(root, 'templates/layout.html'), 'utf8'),
  home: readFileSync(join(root, 'templates/home.html'), 'utf8'),
  detail: readFileSync(join(root, 'templates/detail.html'), 'utf8'),
  notfound: readFileSync(join(root, 'templates/404.html'), 'utf8'),
};

function esc(s = '') {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
function attr(s = '') {
  return esc(s).replaceAll("'", '&#39;');
}
function isExternal(href = '') {
  return /^https?:\/\//i.test(href);
}
function extAttrs(href = '') {
  return isExternal(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
}
function fill(tplStr, map) {
  return tplStr.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in map ? map[k] : m));
}

/* ---------- 公共片段 ---------- */

function renderHeader() {
  const links = FAMILY_ORDER.map(
    (key) => `<a href="/#${key}">${esc(cfg.families[key].name)}</a>`
  ).join('\n      ');
  return `<header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="/" aria-label="Vine 系列首页">
        <img src="/assets/brand/mark.svg" width="34" height="34" alt="">
        <span class="brand-text"><strong>Vine</strong> 系列</span>
      </a>
      <nav class="site-nav" aria-label="产品分类">
        ${links}
        <a class="nav-out" href="${attr(cfg.mainSite.url)}" target="_blank" rel="noopener noreferrer">${esc(cfg.mainSite.name)} <span aria-hidden="true">↗</span></a>
      </nav>
    </div>
  </header>`;
}

function renderFooter() {
  return `<footer class="site-footer">
    <div class="wrap footer-inner">
      <div class="footer-about">
        <p class="footer-brand">Vine 系列 · ${esc(cfg.org.name)}</p>
        <p class="footer-note">本地优先的桌面、移动与自托管工具。数据留在自己手里。</p>
      </div>
      <div class="footer-links">
        <a href="${attr(cfg.mainSite.url)}" target="_blank" rel="noopener noreferrer">${esc(cfg.mainSite.name)}</a>
        <a href="${attr(cfg.org.github)}" target="_blank" rel="noopener noreferrer">GitHub</a>
        <a href="/sitemap.xml">站点地图</a>
      </div>
    </div>
    <p class="wrap footer-copy">© ${TODAY.slice(0, 4)} ${esc(cfg.org.name)} · vine.grapeleafi.top</p>
  </footer>`;
}

function renderLayout({ title, description, canonical, ogType = 'website', ogImage, ogAlt, bodyClass = '', content, extraHead = '' }) {
  return fill(tpl.layout, {
    title: esc(title),
    description: esc(description),
    canonical: esc(canonical),
    ogType,
    siteName: esc(cfg.name),
    ogImage: esc(ogImage),
    ogAlt: esc(ogAlt || title),
    themeColor: '#12271C',
    bodyClass,
    extraHead,
    header: renderHeader(),
    footer: renderFooter(),
    content,
  });
}

function statusPill(p) {
  const label = p.statusLabel || STATUS_NAMES[p.status] || p.status;
  return `<span class="status status-${attr(p.status)}" title="${attr(STATUS_NAMES[p.status] || '')}">${esc(label)}</span>`;
}

function platformChips(p, max = 99) {
  const list = p.platforms || [];
  const shown = list.slice(0, max).map((x) => `<span class="chip">${esc(x)}</span>`);
  if (list.length > max) shown.push(`<span class="chip chip-more">+${list.length - max}</span>`);
  return shown.join('');
}

function projectCard(p, extraClass = '') {
  const fam = cfg.families[p.family];
  return `<a class="pcard family-${attr(p.family)} ${extraClass}" href="/projects/${attr(p.slug)}/">
      <div class="pcard-top">
        <img class="pcard-icon" src="${attr(p.icon)}" width="64" height="64" alt="" loading="lazy">
        ${statusPill(p)}
      </div>
      <div class="pcard-body">
        <h3 class="pcard-name">${esc(p.name)}</h3>
        <p class="pcard-sub">${esc(p.subtitle)}</p>
        <p class="pcard-tagline">${esc(p.tagline)}</p>
      </div>
      <div class="pcard-foot">
        <div class="pcard-chips">${platformChips(p, 3)}</div>
        <span class="pcard-go" aria-hidden="true">查看 <span>→</span></span>
      </div>
    </a>`;
}

/* ---------- 首页 ---------- */

function renderHome() {
  const openRepos = projects.filter((p) => p.repo).length;
  const online = projects.filter((p) => p.homepage).length;
  const stats = [
    [projects.length, '款产品'],
    [FAMILY_ORDER.length, '个分类'],
    [openRepos, '个开源仓库'],
    [online, '个在线服务'],
  ]
    .map(([n, label]) => `<div class="stat"><strong>${n}</strong><span>${label}</span></div>`)
    .join('\n          ');

  const jump = FAMILY_ORDER.map((key) => {
    const n = projects.filter((p) => p.family === key).length;
    return `<a class="jump jump-${key}" href="#${key}">${esc(cfg.families[key].name)} <span>${n}</span></a>`;
  }).join('\n          ');

  const sections = FAMILY_ORDER.map((key) => {
    const fam = cfg.families[key];
    const list = projects.filter((p) => p.family === key);
    return `<section class="family-band family-${key}" id="${key}">
      <div class="wrap">
        <header class="family-head">
          <p class="family-en">${esc(fam.en)}</p>
          <h2 class="family-name">${esc(fam.name)}</h2>
          <p class="family-tagline">${esc(fam.tagline)}</p>
        </header>
        <div class="card-grid">
          ${list.map((p) => projectCard(p)).join('\n          ')}
        </div>
      </div>
    </section>`;
  }).join('\n\n    ');

  const road = `<section class="roadmap" id="roadmap">
      <div class="wrap">
        <header class="family-head">
          <p class="family-en">In the works</p>
          <h2 class="family-name">${esc(roadmap.heading)}</h2>
          <p class="family-tagline">${esc(roadmap.note)}</p>
        </header>
        <div class="road-grid">
          ${roadmap.items
            .map(
              (item) => `<article class="road-item family-${attr(item.family)}">
            ${
              item.icon
                ? `<img class="road-icon" src="${attr(item.icon)}" width="56" height="56" alt="" loading="lazy">`
                : `<span class="road-dot" aria-hidden="true"></span>`
            }
            <div class="road-body">
              <h3>${esc(item.name)} <span class="road-sub">${esc(item.subtitle)}</span></h3>
              <p>${esc(item.desc)}</p>
            </div>
            <span class="chip chip-meta">${esc(item.meta)}</span>
          </article>`
            )
            .join('\n          ')}
        </div>
      </div>
    </section>`;

  const content = fill(tpl.home, {
    heroStats: stats,
    heroJump: jump,
    familySections: sections,
    roadmap: road,
  });

  return renderLayout({
    title: cfg.title,
    description: cfg.description,
    canonical: `${cfg.url}/`,
    ogImage: `${cfg.url}/assets/og/og-cover.png`,
    bodyClass: 'page-home',
    content,
  });
}

/* ---------- 详情页 ---------- */

function renderCtas(p) {
  const items = p.get?.items || [];
  const primary = items.find((i) => i.primary && i.href && !i.pending);
  const out = [];
  if (primary) {
    out.push(
      `<a class="btn btn-primary" href="${attr(primary.href)}"${extAttrs(primary.href)}>${esc(
        /github\.com/.test(primary.href) ? '查看仓库' : primary.name === '在线访问' ? '立即访问' : '立即前往'
      )} <span aria-hidden="true">→</span></a>`
    );
  } else if (p.get?.kind === 'preview') {
    out.push(`<a class="btn btn-ghost" href="#get">查看获取状态</a>`);
  }
  if (p.get?.kind === 'downloads' && (items.length > 1 || items.some((i) => i.pending))) {
    out.push(`<a class="btn btn-ghost" href="#get">获取方式</a>`);
  }
  if (p.repo && (!primary || primary.href !== p.repo)) {
    out.push(
      `<a class="btn btn-ghost" href="${attr(p.repo)}" target="_blank" rel="noopener noreferrer">GitHub 仓库 <span aria-hidden="true">↗</span></a>`
    );
  }
  if (p.license) out.push(`<span class="license-tag">${esc(p.license)} 许可</span>`);
  return out.join('\n              ');
}

function renderMetaRow(p) {
  const rows = [];
  const fam = cfg.families[p.family];
  rows.push(['分类', fam.name]);
  if (p.version && p.version !== 'dev' && p.version !== '开发版') rows.push(['版本', p.version]);
  else if (p.version === 'dev' || p.version === '开发版') rows.push(['版本', '开发版']);
  if (p.updated) rows.push(['最近更新', p.updated]);
  if (p.stack?.length) rows.push(['技术栈', p.stack.join(' · ')]);
  if (p.license) rows.push(['许可', p.license]);
  return rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
}

function renderShots(p) {
  if (!p.shots?.length) return '';
  const title = p.shotsTitle || '界面预览';
  const note = p.shotsNote ? `<p class="section-note">${esc(p.shotsNote)}</p>` : '';
  return `<section class="section" id="shots">
        <div class="wrap">
          <h2 class="section-title">${esc(title)}</h2>
          ${note}
          <div class="gallery">
            ${p.shots
              .map(
                (s, i) => `<figure class="shot">
              <button class="shot-btn" type="button" data-index="${i}" aria-label="放大查看：${attr(s.alt || s.caption || '')}">
                <img src="${attr(s.src)}" alt="${attr(s.alt || '')}" loading="lazy">
              </button>
              ${s.caption ? `<figcaption>${esc(s.caption)}</figcaption>` : ''}
            </figure>`
              )
              .join('\n            ')}
          </div>
        </div>
      </section>`;
}

function renderHighlights(p) {
  if (!p.highlights?.length) return '';
  const title = p.type === 'product' ? '核心功能' : '功能与特性';
  return `<section class="section" id="features">
        <div class="wrap">
          <h2 class="section-title">${esc(title)}</h2>
          <div class="feature-grid">
            ${p.highlights
              .map(
                (h, i) => `<article class="feature">
              <span class="feature-no">${String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3>${esc(h.title)}</h3>
                <p>${esc(h.desc)}</p>
              </div>
            </article>`
              )
              .join('\n            ')}
          </div>
        </div>
      </section>`;
}

function renderApps(p) {
  if (!p.apps?.length) return '';
  const total = p.apps.length;
  return `<section class="section" id="apps">
        <div class="wrap">
          <h2 class="section-title">包含的应用 <span class="title-count">${total} 个</span></h2>
          <p class="section-note">一个宿主主面板加一组独立工具，每个工具都能脱离宿主单独运行。</p>
          <div class="app-grid">
            ${p.apps
              .map(
                (a) => `<article class="app-item${a.state === '开发中' ? ' app-wip' : ''}">
              <div class="app-head">
                <h3>${esc(a.name)}</h3>
                <span class="app-state">${esc(a.state || '可用')}</span>
              </div>
              <p class="app-role">${esc(a.role)}</p>
              <p class="app-desc">${esc(a.desc)}</p>
              <p class="app-form">${esc(a.form)}</p>
            </article>`
              )
              .join('\n            ')}
          </div>
        </div>
      </section>`;
}

function renderFormats(p) {
  if (!p.formats?.length) return '';
  return `<section class="section" id="formats">
        <div class="wrap narrow">
          <h2 class="section-title">支持的格式</h2>
          <dl class="format-list">
            ${p.formats.map((f) => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('\n            ')}
          </dl>
        </div>
      </section>`;
}

function actionLabel(item) {
  if (item.pending || !item.href) return '即将开放';
  if (/源码仓库/.test(item.name)) return '查看仓库';
  if (/\/releases\//.test(item.href)) return '下载';
  if (item.primary) return '立即前往';
  return '打开';
}

function renderGet(p) {
  const get = p.get;
  if (!get) return '';
  const items = get.items || [];
  const kind = get.kind || 'none';
  if (kind === 'preview') {
    return `<section class="section" id="get">
        <div class="wrap narrow">
          <h2 class="section-title">${esc(get.title || '获取方式')}</h2>
          <div class="callout callout-preview">
            <span class="callout-mark" aria-hidden="true">◌</span>
            <p>${esc(get.note || '')}</p>
          </div>
        </div>
      </section>`;
  }
  if (!items.length) {
    return `<section class="section" id="get">
        <div class="wrap narrow">
          <h2 class="section-title">${esc(get.title || '获取方式')}</h2>
          <div class="callout"><p>${esc(get.note || '')}</p></div>
        </div>
      </section>`;
  }
  const rows = items
    .map((item) => {
      const pending = item.pending === true || !item.href;
      const btnCls = pending ? 'btn btn-disabled' : item.primary ? 'btn btn-primary' : 'btn btn-light';
      const btn = pending
        ? `<span class="${btnCls}" aria-disabled="true">${esc(actionLabel(item))}</span>`
        : `<a class="${btnCls}" href="${attr(item.href)}"${extAttrs(item.href)}>${esc(actionLabel(item))}</a>`;
      return `<li class="dl-row${item.primary ? ' dl-picked' : ''}${pending ? ' dl-pending' : ''}">
            <div class="dl-main">
              <p class="dl-name">${esc(item.name)}</p>
              ${item.meta ? `<p class="dl-meta">${esc(item.meta)}</p>` : ''}
              ${item.note ? `<p class="dl-note">${esc(item.note)}</p>` : ''}
            </div>
            ${btn}
          </li>`;
    })
    .join('\n          ');
  return `<section class="section" id="get">
        <div class="wrap${
          kind === 'downloads' ? '' : ' narrow'
        }">
          <h2 class="section-title">${esc(get.title || '获取方式')}</h2>
          ${get.note ? `<p class="section-note">${esc(get.note)}</p>` : ''}
          <ul class="dl-list">
          ${rows}
          </ul>
        </div>
      </section>`;
}

function renderRelease(p) {
  const r = p.release;
  if (!r) return '';
  const meta = [r.tag ? `tag ${r.tag}` : '', r.date ? `发布于 ${r.date}` : '', r.repo ? `仓库 ${r.repo}` : '']
    .filter(Boolean)
    .map(esc)
    .join(' · ');
  const notes = (r.notes || []).length
    ? `<ul class="plain-list release-notes">
            ${r.notes.map((n) => `<li>${esc(n)}</li>`).join('\n            ')}
          </ul>`
    : '';
  const asset = r.file
    ? `<dl class="release-asset">
            <div><dt>安装包</dt><dd>${esc(r.file)}</dd></div>
            ${r.size ? `<div><dt>大小</dt><dd>${esc(r.size)}</dd></div>` : ''}
            ${r.sha256 ? `<div><dt>SHA-256</dt><dd class="release-hash">${esc(r.sha256)}</dd></div>` : ''}
          </dl>`
    : '';
  const actions = [
    r.url
      ? `<a class="btn btn-light" href="${attr(r.url)}"${extAttrs(r.url)}>查看 GitHub Release <span aria-hidden="true">↗</span></a>`
      : '',
    r.download
      ? `<a class="btn btn-primary" href="${attr(r.download.href)}"${extAttrs(r.download.href)}>${esc(r.download.label || '下载')} <span aria-hidden="true">→</span></a>`
      : '',
  ]
    .filter(Boolean)
    .join('\n            ');
  return `<section class="section" id="release">
        <div class="wrap narrow">
          <h2 class="section-title">最新发行${r.version ? ` <span class="title-count">${esc(r.version)}</span>` : ''}</h2>
          ${r.note ? `<p class="section-note">${esc(r.note)}</p>` : ''}
          <div class="release-box">
          ${meta ? `<p class="release-meta">${meta}</p>` : ''}
          ${notes}
          ${asset}
          ${actions ? `<div class="cta-row">\n            ${actions}\n          </div>` : ''}
          </div>
        </div>
      </section>`;
}

function renderRequirements(p) {
  if (!p.requirements?.length) return '';
  return `<section class="section" id="requirements">
        <div class="wrap narrow">
          <h2 class="section-title">系统要求与说明</h2>
          <ul class="plain-list">
            ${p.requirements.map((r) => `<li>${esc(r)}</li>`).join('\n            ')}
          </ul>
        </div>
      </section>`;
}

function renderChangelog(p) {
  if (!p.changelog?.length) return '';
  return `<section class="section" id="changelog">
        <div class="wrap narrow">
          <h2 class="section-title">版本与近期更新</h2>
          <ol class="timeline">
            ${p.changelog
              .map(
                (c) => `<li>
              <time>${esc(c.date)}</time>
              <p>${esc(c.text)}</p>
            </li>`
              )
              .join('\n            ')}
          </ol>
        </div>
      </section>`;
}

function renderProgress(p) {
  if (!p.progress?.length) return '';
  return `<section class="section" id="progress">
        <div class="wrap narrow">
          <h2 class="section-title">当前进度</h2>
          <ul class="progress-list">
            ${p.progress
              .map(
                (x) => `<li class="${x.done ? 'is-done' : 'is-todo'}">
              <span class="progress-mark" aria-hidden="true">${x.done ? '✓' : '·'}</span>
              <span>${esc(x.text)}</span>
              <span class="progress-state">${x.done ? '已完成' : '计划中'}</span>
            </li>`
              )
              .join('\n            ')}
          </ul>
        </div>
      </section>`;
}

function renderRelated(p) {
  const list = (p.related || []).map((s) => bySlug.get(s)).filter(Boolean);
  if (!list.length) return '';
  return `<section class="section" id="related">
        <div class="wrap">
          <h2 class="section-title">相关项目</h2>
          <div class="card-grid card-grid-3">
            ${list.map((r) => projectCard(r, 'pcard-compact')).join('\n            ')}
          </div>
        </div>
      </section>`;
}

function buildJsonLd(p) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: p.name,
    description: p.tagline,
    url: `${cfg.url}/projects/${p.slug}/`,
    image: cfg.url + p.icon,
    operatingSystem: (p.platforms || []).join(', '),
    applicationCategory: p.family === 'creative' ? 'MultimediaApplication' : 'UtilitiesApplication',
    inLanguage: 'zh-CN',
    publisher: { '@type': 'Organization', name: cfg.org.name, url: cfg.org.github },
  };
  if (p.version && !['dev', '开发版', '0.x'].includes(p.version)) data.softwareVersion = p.version;
  if (p.license) data.license = p.license;
  if (p.updated) data.dateModified = p.updated;
  if (p.release?.url) data.releaseNotes = p.release.url;
  const sameAs = [p.repo, p.homepage].filter(Boolean);
  if (sameAs.length) data.sameAs = sameAs;
  if (Array.isArray(p.shots) && p.shots.length) data.screenshot = cfg.url + p.shots[0].src;
  const dl = (p.get?.items || []).find((it) => it && !it.pending && /\/releases\//.test(it.href || ''));
  if (dl) {
    data.downloadUrl = dl.href;
    data.offers = { '@type': 'Offer', price: '0', priceCurrency: 'CNY' };
  } else if (p.repo) {
    data.offers = { '@type': 'Offer', price: '0', priceCurrency: 'CNY' };
  }
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
}

function renderDetail(p) {
  const fam = cfg.families[p.family];
  const body = [
    renderShots(p),
    renderHighlights(p),
    renderApps(p),
    renderFormats(p),
    renderGet(p),
    renderRelease(p),
    renderProgress(p),
    renderRequirements(p),
    renderChangelog(p),
    renderRelated(p),
  ]
    .filter(Boolean)
    .join('\n\n      ');

  const content = fill(tpl.detail, {
    family: attr(p.family),
    familyName: esc(fam.name),
    name: esc(p.name),
    icon: attr(p.icon),
    status: attr(p.status),
    statusLabel: esc(p.statusLabel || STATUS_NAMES[p.status] || p.status),
    subtitle: esc(p.subtitle),
    tagline: esc(p.tagline),
    platformChips: platformChips(p),
    ctas: renderCtas(p),
    summary: esc(p.summary),
    metaRow: renderMetaRow(p),
    body,
    jsonld: buildJsonLd(p),
  });

  return renderLayout({
    title: `${p.name} — ${p.subtitle} · Vine 系列`,
    description: `${p.tagline}。${p.summary.slice(0, 80)}`,
    canonical: `${cfg.url}/projects/${p.slug}/`,
    ogType: 'website',
    ogImage: `${cfg.url}/assets/og/${p.slug}.png`,
    ogAlt: `${p.name} — ${p.subtitle}`,
    bodyClass: `page-detail family-${p.family}`,
    content,
  });
}

/* ---------- 404 / sitemap / robots / CNAME ---------- */

function render404() {
  const content = tpl.notfound;
  return renderLayout({
    title: '404 — 页面不存在 · Vine 系列',
    description: '页面不存在。回到 Vine 系列首页查看全部产品。',
    canonical: `${cfg.url}/404.html`,
    ogImage: `${cfg.url}/assets/og/og-cover.png`,
    bodyClass: 'page-404',
    content,
    extraHead: '<meta name="robots" content="noindex">',
  });
}

function renderSitemap() {
  const urls = [
    `<url><loc>${cfg.url}/</loc><lastmod>${TODAY}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
    ...projects.map(
      (p) =>
        `<url><loc>${cfg.url}/projects/${p.slug}/</loc><lastmod>${
          p.updated || TODAY
        }</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>`
    ),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join(
    '\n'
  )}\n</urlset>\n`;
}

/* ---------- 输出 ---------- */

function write(rel, data) {
  const file = join(root, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data, 'utf8');
}

rmSync(join(root, 'projects'), { recursive: true, force: true });
write('index.html', renderHome());
for (const p of projects) {
  write(`projects/${p.slug}/index.html`, renderDetail(p));
}
write('404.html', render404());
write('sitemap.xml', renderSitemap());
write(
  'robots.txt',
  `User-agent: *\nAllow: /\n\nSitemap: ${cfg.url}/sitemap.xml\n`
);
write('CNAME', 'vine.grapeleafi.top\n');
write('.nojekyll', '');

const missingOg = projects.filter((p) => !existsSync(join(root, 'assets/og', `${p.slug}.png`)));
console.log(`[build] 首页 1 页，详情页 ${projects.length} 页，404 1 页`);
console.log(`[build] 项目：${projects.map((p) => p.slug).join(', ')}`);
if (missingOg.length) console.log(`[build] 提示：以下项目尚未生成 OG 图：${missingOg.map((p) => p.slug).join(', ')}`);