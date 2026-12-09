import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CATEGORIES_PATH = path.join(ROOT, 'data', 'categories.json');
const APPS_DIR = path.join(ROOT, 'data', 'apps');
const DEALS_PATH = path.join(ROOT, 'data', 'deals.json');
const DIST_DIR = path.join(ROOT, 'dist');
const CATALOG_PATH = path.join(DIST_DIR, 'catalog.json');
const README_PATH = path.join(ROOT, 'README.md');

const PLATFORM_LABELS = {
  ios: 'iOS',
  ipados: 'iPadOS',
  macos: 'macOS',
  watchos: 'watchOS',
  visionos: 'visionOS',
  android: 'Android',
  windows: 'Windows',
  web: 'Web',
};

const PRICING_BADGES = {
  'pay-once': 'Pay Once',
  'free-forever': 'Free Forever',
  'lifetime-option': 'Lifetime Option',
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function popularityScore(app) {
  const rating = app.stores?.apple?.rating ?? 4.5;
  const count = Math.min(app.stores?.apple?.ratingCount ?? 0, 80000);
  // Balanced score rewarding iconic indie pay-once ownership & Editor's Picks without megacorp review counts monopolizing top slots
  const volumeWeight = Math.log10(count + 10);
  const ownershipBonus =
    app.pricing.model === 'pay-once'
      ? 1.32
      : app.pricing.model === 'lifetime-option'
        ? 1.05
        : 0.94;
  const featuredBonus = app.featured ? 1.15 : 1.0;
  return Number((rating * volumeWeight * ownershipBonus * featuredBonus).toFixed(3));
}

function escapeMd(text) {
  return String(text ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' ').trim();
}

function formatPlatforms(platforms) {
  return platforms.map((p) => PLATFORM_LABELS[p] || p).join(', ');
}

function generateReadme({ apps, categories, activeDeals, today }) {
  const counts = {
    total: apps.length,
    featured: apps.filter((a) => a.featured).length,
    payOnce: apps.filter((a) => a.pricing.model === 'pay-once').length,
    freeForever: apps.filter((a) => a.pricing.model === 'free-forever').length,
    lifetimeOption: apps.filter((a) => a.pricing.model === 'lifetime-option').length,
  };

  const lines = [];
  lines.push('<div align="center">');
  lines.push('  <a href="https://appsyouown.com">');
  lines.push('    <img src="assets/logo.svg" alt="AppsYouOwn logo" width="76" height="76" />');
  lines.push('  </a>');
  lines.push('  <h1>AppsYouOwn</h1>');
  lines.push('  <p><strong>Stop paying monthly for apps you can actually own.</strong><br/>Curated pay-once, lifetime, and open-source alternatives to 93 mainstream subscription apps.</p>');
  lines.push('  <p>');
  lines.push('    <a href="https://appsyouown.com"><img src="https://img.shields.io/badge/Live_Site-appsyouown.com-C44229?style=flat-square" alt="Live site" /></a>');
  lines.push('    <a href="https://appsyouown.com/alternatives"><img src="https://img.shields.io/badge/Subscriptions-93_mapped-1F2937?style=flat-square" alt="93 subscriptions mapped" /></a>');
  lines.push('    <a href="https://appsyouown.com/apps"><img src="https://img.shields.io/badge/Verified_Apps-182_owned-0F766E?style=flat-square" alt="182 verified apps" /></a>');
  lines.push('    <a href="https://appsyouown.com/apps?oss=1"><img src="https://img.shields.io/badge/Open_Source-62_curated-047857?style=flat-square" alt="62 open-source picks" /></a>');
  lines.push('    <a href="https://appsyouown.com/about#editorial-standards"><img src="https://img.shields.io/badge/Editor%27s_Picks-%E2%89%A415%25_cap-B45309?style=flat-square" alt="Editor picks cap" /></a>');
  lines.push('    <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-2563EB?style=flat-square" alt="PRs welcome" /></a>');
  lines.push('    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-475569?style=flat-square" alt="MIT License" /></a>');
  lines.push('  </p>');
  lines.push('  <p>');
  lines.push('    <a href="https://appsyouown.com"><strong>Explore appsyouown.com →</strong></a> ·');
  lines.push('    <a href="https://appsyouown.com/calculator">Savings Calculator</a> ·');
  lines.push('    <a href="https://appsyouown.com/alternatives">93 Swaps</a> ·');
  lines.push('    <a href="https://appsyouown.com/free-ai">Free AI &amp; Resets</a> ·');
  lines.push('    <a href="https://appsyouown.com/agent">Agents &amp; RSS</a> ·');
  lines.push('    <a href="https://github.com/appsyouown/apps-you-own/discussions">Discussions</a>');
  lines.push('  </p>');
  lines.push('  <br/>');
  lines.push('  <a href="https://appsyouown.com">');
  lines.push('    <picture>');
  lines.push('      <source media="(prefers-color-scheme: dark)" srcset="assets/preview-dark.png" />');
  lines.push('      <source media="(prefers-color-scheme: light)" srcset="assets/preview-light.png" />');
  lines.push('      <img src="assets/preview-light.png" alt="AppsYouOwn preview — pay-once and open-source subscription alternatives" width="92%" />');
  lines.push('    </picture>');
  lines.push('  </a>');
  lines.push('</div>');
  lines.push('');
  lines.push('## Popular Subscription Escapes (3-Year Savings)');
  lines.push('');
  lines.push('| Subscription | 3-Yr Cost | Verified Pay-Once / Open-Source Swaps | Save over 3 yrs |');
  lines.push('| --- | ---: | --- | ---: |');
  lines.push('| [**ChatGPT Plus**](https://appsyouown.com/alternatives/chatgpt-plus) | ~$720 | [TypingMind](https://appsyouown.com/app/typingmind) ($39 once, BYOK) · [BoltAI](https://appsyouown.com/app/boltai) ($79 once) + [Free AI APIs](https://appsyouown.com/free-ai) | **up to $681** |');
  lines.push('| [**Loom Business**](https://appsyouown.com/alternatives/loom) | ~$540 | [OBS Studio](https://appsyouown.com/app/obs-studio) (Free OSS) · [CleanShot X](https://appsyouown.com/app/cleanshot-x) ($29 once) | **up to $540** |');
  lines.push('| [**Adobe Photoshop**](https://appsyouown.com/alternatives/adobe-photo) | ~$360 | [Pixelmator Pro](https://appsyouown.com/app/pixelmator-pro) ($49.99 once) · [GIMP 3](https://appsyouown.com/app/gimp) (Free OSS) | **up to $360** |');
  lines.push('| [**Notion Plus**](https://appsyouown.com/alternatives/notion) | ~$360 | [Obsidian](https://appsyouown.com/app/obsidian) (Free forever) · [Anytype](https://appsyouown.com/app/anytype) (Free OSS) | **up to $360** |');
  lines.push('| [**CapCut Pro**](https://appsyouown.com/alternatives/capcut-pro) | ~$360 | [DaVinci Resolve](https://appsyouown.com/app/davinci-resolve) (Free) · [OpenCut](https://appsyouown.com/app/opencut) (Free OSS) | **up to $360** |');
  lines.push('| [**Dropbox / Google One**](https://appsyouown.com/alternatives/dropbox) | ~$360 | [Syncthing](https://appsyouown.com/app/syncthing) (Free OSS) · [Immich](https://appsyouown.com/app/immich) (Self-hosted) | **up to $360** |');
  lines.push('| [**Todoist Pro**](https://appsyouown.com/alternatives/todoist) | ~$180 | [Things 3](https://appsyouown.com/app/things-3) ($9.99 once) · [GoodTask](https://appsyouown.com/app/goodtask) (~$9.99 unlock) | **up to $170** |');
  lines.push('| [**Xmind Pro**](https://appsyouown.com/alternatives/xmind) | ~$177 | [SimpleMind Pro](https://appsyouown.com/app/simplemind-pro) ($10.99 once) · [Mind Map Pal](https://appsyouown.com/app/mindmappal) (Lifetime) | **up to $166** |');
  lines.push('| [**1Password**](https://appsyouown.com/alternatives/1password) | ~$108 | [Bitwarden](https://appsyouown.com/app/bitwarden) (Free OSS) · [2FAS](https://appsyouown.com/app/2fas) (Free OSS) | **up to $108** |');
  lines.push('| [**Goodnotes / Notability**](https://appsyouown.com/alternatives/goodnotes) | ~$45 | [CollaNote](https://appsyouown.com/app/collanote) ($13.90 unlock) · [Apple Freeform](https://appsyouown.com/app/freeform) (Free) | **up to $45** |');
  lines.push('');
  lines.push('> Compare all **93 mainstream subscriptions** with interactive 3-year cost charts and a private local calculator at **[appsyouown.com/calculator](https://appsyouown.com/calculator)**.');
  lines.push('');
  lines.push('## What You Get');
  lines.push('');
  lines.push(`- **${counts.total} open upstream entries** in this repo (${counts.payOnce} Pay Once, ${counts.lifetimeOption} Lifetime Option, ${counts.freeForever} Free Forever) — expanded to **182 verified apps (including 62 curated open-source picks)** and **93 side-by-side subscription guides** on [appsyouown.com](https://appsyouown.com)`);
  lines.push(`- **Private 3-Year Savings Calculator**: runs 100% locally in your browser with zero login and exportable receipt cards at [appsyouown.com/calculator](https://appsyouown.com/calculator)`);
  lines.push(`- **First-Party Daily Deals Radar**: automated daily App Store price drops & official developer discounts (zero third-party bundle aggregators, auto-expiring) at [appsyouown.com/deals](https://appsyouown.com/deals) ([RSS](https://appsyouown.com/deals.xml))`);
  lines.push(`- **Free Global AI Hub & Reset Timers**: 22 verified free overseas AI APIs/credits for BYOK apps + live local-timezone reset clocks at [appsyouown.com/free-ai](https://appsyouown.com/free-ai) & [appsyouown.com/ai-resets](https://appsyouown.com/ai-resets)`);
  lines.push(`- **Strict Editorial Rules (enforced in code)**: zero paid placements, Editor's Picks capped at ≤15%, and maintainer-built apps permanently excluded from Editor's Picks — read [our standards](https://appsyouown.com/about) & [public changelog](https://appsyouown.com/changelog)`);
  lines.push(`- **Suggest an app or swap**: use [appsyouown.com/submit](https://appsyouown.com/submit), join [GitHub Discussions](https://github.com/appsyouown/apps-you-own/discussions), or open a PR (see [CONTRIBUTING.md](CONTRIBUTING.md)).`);
  lines.push('');
  lines.push('## For AI Agents, CLI & RSS Readers');
  lines.push('');
  lines.push('Connect Claude Code, Cursor, Codex, OpenCode, Antigravity, or scripts directly — anonymous, read-only, zero API key (full guide at **[appsyouown.com/agent](https://appsyouown.com/agent)**):');
  lines.push('');
  lines.push('```bash');
  lines.push('# Agent Skill instructions');
  lines.push('curl -s https://appsyouown.com/skill.md');
  lines.push('');
  lines.push('# Full subscription swap graph & 3-year savings JSON');
  lines.push('curl -s https://appsyouown.com/api/v1/alternatives.json');
  lines.push('');
  lines.push('# Verified owned apps catalog JSON & daily deals RSS 2.0');
  lines.push('curl -s https://appsyouown.com/api/v1/catalog.json');
  lines.push('curl -s https://appsyouown.com/deals.xml');
  lines.push('```');
  lines.push('');

  lines.push('## Pricing Definitions');
  lines.push('');
  lines.push('| Label | What it means |');
  lines.push('| --- | --- |');
  lines.push('| **Pay Once** | Single upfront purchase or single one-time unlock with zero recurring subscription tier. |');
  lines.push('| **Free Forever** | Core app is 100% free (open-source, library-funded, or zero-paywall indie tool). |');
  lines.push('| **Lifetime Option** | Offers an optional recurring plan alongside a clear, permanent one-time lifetime unlock so you never have to subscribe. |');
  lines.push('');

  lines.push('## Active Deals & Price Drops');
  lines.push('');
  if (activeDeals.length > 0) {
    lines.push('| App | Deal | Price | Code | Expires |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const deal of activeDeals) {
      const app = apps.find((a) => a.slug === deal.appSlug);
      const name = app ? `[${app.name}](https://appsyouown.com/app/${app.slug})` : deal.appSlug;
      const priceText = deal.originalPrice ? `~~${deal.originalPrice}~~ **${deal.dealPrice}**` : `**${deal.dealPrice}**`;
      const codeText = deal.promoCode ? `\`${deal.promoCode}\`` : 'Direct drop';
      lines.push(`| ${name} | ${escapeMd(deal.title)} | ${priceText} | ${codeText} | ${deal.expiresAt} |`);
    }
  } else {
    lines.push(`No verified active deals right now (last checked ${today}). Our automated daily radar monitors App Store price drops, r/AppHookup, r/iosapps, and indie submissions. [Submit a verified lifetime deal or Offer Code](https://github.com/appsyouown/apps-you-own/issues/new?template=submit-deal.yml).`);
  }
  lines.push('');

  lines.push('## Categories');
  lines.push('');
  for (const cat of categories) {
    const catApps = apps.filter((a) => a.category === cat.slug);
    lines.push(`- [${cat.name}](#${cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}) (${catApps.length})`);
  }
  lines.push('');

  for (const cat of categories) {
    const catApps = apps
      .filter((a) => a.category === cat.slug)
      .sort((a, b) => b.popularityScore - a.popularityScore);
    if (catApps.length === 0) continue;

    lines.push(`## ${cat.name}`);
    lines.push('');
    lines.push(cat.description);
    lines.push('');
    lines.push('| App | Pricing | Platforms | What it does |');
    lines.push('| --- | --- | --- | --- |');
    for (const app of catApps) {
      const badges = [];
      if (app.featured) badges.push('★');
      if (app.maintainerApp) badges.push('<sup>*</sup>');
      const suffix = badges.length ? ' ' + badges.join(' ') : '';
      const link = `[**${escapeMd(app.name)}**](https://appsyouown.com/app/${app.slug})${suffix}`;
      const pricingCol = `${PRICING_BADGES[app.pricing.model]} (${escapeMd(app.pricing.label)})`;
      lines.push(`| ${link} | ${pricingCol} | ${formatPlatforms(app.platforms)} | ${escapeMd(app.tagline)} |`);
    }
    lines.push('');
  }

  lines.push('---');
  lines.push('');
  lines.push('★ Editor\'s Pick · <sup>*</sup> Transparently marked as an app built by the directory maintainers. Maintainer apps follow the exact same ownership rules and are capped below 15% of the catalog (and permanently ineligible for Editor\'s Picks).');
  lines.push('');
  lines.push('## Contributors');
  lines.push('');
  lines.push('<a href="https://github.com/appsyouown/apps-you-own/graphs/contributors">');
  lines.push('  <img src="https://contrib.rocks/image?repo=appsyouown/apps-you-own" alt="AppsYouOwn contributors" />');
  lines.push('</a>');
  lines.push('');
  lines.push('<details>');
  lines.push('  <summary><strong>📈 Star History</strong></summary>');
  lines.push('  <br/>');
  lines.push('  <a href="https://star-history.com/#appsyouown/apps-you-own&Date">');
  lines.push('    <picture>');
  lines.push('      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=appsyouown/apps-you-own&type=Date&theme=dark" />');
  lines.push('      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=appsyouown/apps-you-own&type=Date" />');
  lines.push('      <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=appsyouown/apps-you-own&type=Date" />');
  lines.push('    </picture>');
  lines.push('  </a>');
  lines.push('</details>');
  lines.push('');
  lines.push(`*Auto-generated from \`data/\` on ${today}. Edit files in \`data/apps/\` or \`data/deals.json\` and run \`npm run build\`.*`);
  lines.push('');
  return lines.join('\n');
}

async function main() {
  const today = todayIso();
  const categories = JSON.parse(await fs.readFile(CATEGORIES_PATH, 'utf8'));
  const appFiles = (await fs.readdir(APPS_DIR)).filter((f) => f.endsWith('.json')).sort();
  const rawApps = [];
  for (const file of appFiles) {
    rawApps.push(JSON.parse(await fs.readFile(path.join(APPS_DIR, file), 'utf8')));
  }

  // Auto-archive expired deals from active -> history
  const dealsData = JSON.parse(await fs.readFile(DEALS_PATH, 'utf8'));
  const stillActive = [];
  const historyMap = new Map((dealsData.history ?? []).map((d) => [d.id, d]));
  let archivedCount = 0;

  for (const deal of dealsData.active ?? []) {
    if (deal.expiresAt < today) {
      historyMap.set(deal.id, { ...deal, archivedAt: today });
      archivedCount++;
    } else {
      stillActive.push(deal);
    }
  }

  if (archivedCount > 0) {
    const updatedDeals = {
      updatedAt: today,
      active: stillActive,
      history: [...historyMap.values()].sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt)),
    };
    await fs.writeFile(DEALS_PATH, JSON.stringify(updatedDeals, null, 2) + '\n', 'utf8');
    console.log(`Archived ${archivedCount} expired deal(s) to history.`);
  }

  const historyList = [...historyMap.values()].sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt));
  const activeByApp = new Map();
  for (const deal of stillActive) {
    if (!activeByApp.has(deal.appSlug)) activeByApp.set(deal.appSlug, []);
    activeByApp.get(deal.appSlug).push(deal);
  }
  const historyByApp = new Map();
  for (const deal of historyList) {
    if (!historyByApp.has(deal.appSlug)) historyByApp.set(deal.appSlug, []);
    historyByApp.get(deal.appSlug).push(deal);
  }

  const apps = rawApps
    .map((app) => ({
      ...app,
      featured: Boolean(app.featured),
      popularityScore: popularityScore(app),
      activeDeals: activeByApp.get(app.slug) ?? [],
      dealHistory: historyByApp.get(app.slug) ?? [],
    }))
    .sort((a, b) => b.popularityScore - a.popularityScore);

  const catalog = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    updatedDate: today,
    stats: {
      totalApps: apps.length,
      featuredCount: apps.filter((a) => a.featured).length,
      payOnceCount: apps.filter((a) => a.pricing.model === 'pay-once').length,
      lifetimeOptionCount: apps.filter((a) => a.pricing.model === 'lifetime-option').length,
      freeForeverCount: apps.filter((a) => a.pricing.model === 'free-forever').length,
      activeDealsCount: stillActive.length,
      archivedDealsCount: historyList.length,
    },
    categories: categories.map((c) => ({
      ...c,
      count: apps.filter((a) => a.category === c.slug).length,
    })),
    deals: {
      active: stillActive,
      history: historyList,
    },
    apps,
  };

  await fs.mkdir(DIST_DIR, { recursive: true });
  await fs.writeFile(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8');

  const readme = generateReadme({ apps, categories, activeDeals: stillActive, today });
  await fs.writeFile(README_PATH, readme, 'utf8');

  console.log(`Built dist/catalog.json (${apps.length} apps) and regenerated README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
