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
  lines.push('<p align="left">');
  lines.push('  <a href="https://appsyouown.com">');
  lines.push('    <img src="assets/logo.svg" alt="AppsYouOwn logo" width="64" height="64" />');
  lines.push('  </a>');
  lines.push('</p>');
  lines.push('');
  lines.push('# AppsYouOwn');
  lines.push('');
  lines.push('> Open, curated directory & subscription-escape calculator for apps you actually own: pay-once purchases, genuinely free open-source tools, and indie apps with an explicit lifetime unlock. Zero forced subscriptions.');
  lines.push('');
  lines.push(`**[Explore appsyouown.com →](https://appsyouown.com)** · **[Savings Calculator](https://appsyouown.com/calculator)** · **[93 Subscription Swaps](https://appsyouown.com/alternatives)** · **[Open-Source Picks](https://appsyouown.com/apps?oss=1)** · **[Free AI & Resets](https://appsyouown.com/free-ai)** · **[Agents & RSS](https://appsyouown.com/agent)**`);
  lines.push('');
  lines.push(`- **${counts.total} open upstream entries** here (${counts.payOnce} Pay Once, ${counts.lifetimeOption} Lifetime Option, ${counts.freeForever} Free Forever) — expanded to **182+ verified apps (including 62 curated open-source tools)** and **93 side-by-side subscription replacement guides** on [appsyouown.com](https://appsyouown.com)`);
  lines.push(`- **Private Savings Calculator**: audit your monthly app subscriptions locally in-browser and generate a shareable 3-year savings receipt at [appsyouown.com/calculator](https://appsyouown.com/calculator)`);
  lines.push(`- **First-party Daily Deals Radar**: automated daily App Store price drops & official developer discounts (zero sketchy bundle links, auto-expiring) at [appsyouown.com/deals](https://appsyouown.com/deals) ([RSS feed](https://appsyouown.com/deals.xml))`);
  lines.push(`- **Agent-Native JSON API & Skill**: anonymous read-only JSON snapshots & \`/skill.md\` for Claude Code, Cursor, Codex, and RSS readers at [appsyouown.com/agent](https://appsyouown.com/agent)`);
  lines.push(`- **Strict editorial transparency**: read our [Ownership Manifesto](https://appsyouown.com/manifesto), [Editor's Pick & Open-Source Curation Bar](https://appsyouown.com/about), and [Public Changelog](https://appsyouown.com/changelog)`);
  lines.push(`- **Want to suggest an app, missing subscription, or deal?** Use the quick web form at [appsyouown.com/submit](https://appsyouown.com/submit), open an [App Issue](https://github.com/appsyouown/apps-you-own/issues/new?template=submit-app.yml), or submit a Pull Request (see [CONTRIBUTING.md](CONTRIBUTING.md)).`);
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
  lines.push('★ Editor\'s Pick · <sup>*</sup> Transparently marked as an app built by the directory maintainers. Maintainer apps follow the exact same ownership rules and are capped below 15% of the catalog.');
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
