import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const APPS_DIR = path.join(ROOT, 'data', 'apps');
const DIST_DIR = path.join(ROOT, 'dist');

const APPLE_ID_RE = /apps\.apple\.com\/[^\s"')]*(?:id|\/)(\d{8,12})/i;
const DEAL_KEYWORDS = /\b(ios|ipad|mac|macos|iphone|apple|lifetime|one[- ]time|pay[- ]once|no sub|free|freebies|deal|sale|discount|%\s*off)\b/i;

function decodeHtml(str) {
  return String(str ?? '')
    .replace(/&#8217;/g, "'")
    .replace(/&#8216;/g, "'")
    .replace(/&#8220;/g, '"')
    .replace(/&#8221;/g, '"')
    .replace(/&#8211;/g, '-')
    .replace(/&#038;/g, '&')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchRss(source, url, filterFn) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'AppsYouOwn-DealRadar/1.0 (+https://appsyouown.com)' },
    });
    if (!res.ok) {
      console.warn(`[radar] ${source} returned HTTP ${res.status}`);
      return [];
    }
    const xml = await res.text();
    const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
    const results = [];
    for (const b of blocks.slice(0, 20)) {
      const title = decodeHtml(b.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
      const link = decodeHtml(b.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] ?? '');
      const pubDate = decodeHtml(b.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1] ?? '');
      const desc = decodeHtml(b.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1] ?? '');
      if (!title || !link) continue;
      if (filterFn && !filterFn({ title, desc, raw: b })) continue;

      const idMatch = b.match(APPLE_ID_RE);
      const createdAt = pubDate && !Number.isNaN(Date.parse(pubDate))
        ? new Date(pubDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10);

      results.push({
        source,
        kind: source === '9to5Toys iOS Deals' ? 'deal-roundup' : 'indie-launch',
        title,
        url: link,
        appleId: idMatch ? idMatch[1] : null,
        score: source === '9to5Toys iOS Deals' ? 50 : 10,
        createdAt,
      });
    }
    return results;
  } catch (err) {
    console.warn(`[radar] Failed ${source}: ${err.message}`);
    return [];
  }
}

async function fetchHackerNews() {
  const queries = [
    'ios app lifetime',
    'macos app one-time',
    'Show HN iOS app',
  ];
  const seen = new Set();
  const out = [];
  for (const q of queries) {
    try {
      const url = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=8`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'AppsYouOwn-DealRadar/1.0 (+https://appsyouown.com)' },
      });
      if (!res.ok) continue;
      const json = await res.json();
      for (const hit of json.hits ?? []) {
        if (!hit.objectID || seen.has(hit.objectID)) continue;
        seen.add(hit.objectID);
        const title = hit.title || '';
        const text = `${title} ${hit.url || ''}`;
        if (!DEAL_KEYWORDS.test(text)) continue;
        const idMatch = (hit.url || '').match(APPLE_ID_RE);
        out.push({
          source: 'Hacker News',
          kind: 'indie-launch',
          title,
          url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
          appleId: idMatch ? idMatch[1] : null,
          score: hit.points ?? 0,
          createdAt: (hit.created_at || new Date().toISOString()).slice(0, 10),
        });
      }
    } catch (err) {
      console.warn(`[radar] HN query failed (${q}): ${err.message}`);
    }
  }
  return out;
}

async function fetchRedditOAuthIfConfigured() {
  const clientId = process.env.REDDIT_CLIENT_ID;
  const clientSecret = process.env.REDDIT_CLIENT_SECRET;
  if (!clientId || !clientSecret) return [];

  try {
    const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const tokRes = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'script:appsyouown.radar:v1.0 (by /u/appsyouown)',
      },
      body: 'grant_type=client_credentials',
    });
    if (!tokRes.ok) return [];
    const { access_token } = await tokRes.json();
    if (!access_token) return [];

    const out = [];
    for (const sub of ['AppHookup', 'iosapps', 'macapps']) {
      const r = await fetch(`https://oauth.reddit.com/r/${sub}/new?limit=20`, {
        headers: {
          Authorization: `Bearer ${access_token}`,
          'User-Agent': 'script:appsyouown.radar:v1.0 (by /u/appsyouown)',
        },
      });
      if (!r.ok) continue;
      const json = await r.json();
      for (const { data: p } of json?.data?.children ?? []) {
        if (!p || p.stickied) continue;
        const combined = `${p.title ?? ''} ${p.selftext ?? ''} ${p.url ?? ''}`;
        if (!DEAL_KEYWORDS.test(combined)) continue;
        const idMatch = combined.match(APPLE_ID_RE);
        out.push({
          source: `r/${sub}`,
          kind: 'reddit-deal',
          title: p.title,
          url: `https://www.reddit.com${p.permalink}`,
          appleId: idMatch ? idMatch[1] : null,
          score: p.score ?? 0,
          createdAt: new Date((p.created_utc ?? 0) * 1000).toISOString().slice(0, 10),
        });
      }
    }
    return out;
  } catch (err) {
    console.warn(`[radar] Reddit OAuth failed: ${err.message}`);
    return [];
  }
}

async function main() {
  const appFiles = (await fs.readdir(APPS_DIR)).filter((f) => f.endsWith('.json'));
  const byAppleId = new Map();
  for (const file of appFiles) {
    const app = JSON.parse(await fs.readFile(path.join(APPS_DIR, file), 'utf8'));
    if (app.stores?.apple?.id) byAppleId.set(String(app.stores.apple.id), app.slug);
  }

  const [toys, macStories, hn, reddit] = await Promise.all([
    fetchRss(
      '9to5Toys iOS Deals',
      'https://9to5toys.com/guides/apps/feed/',
      ({ title }) => /\b(ios|ipad|mac|apple)\b/i.test(title) && !/\bandroid\b/i.test(title),
    ),
    fetchRss(
      'MacStories',
      'https://www.macstories.net/feed/',
      ({ title, desc }) => /\b(app|ios|ipad|mac|indie|review|update|free|one-time|lifetime)\b/i.test(`${title} ${desc}`),
    ),
    fetchHackerNews(),
    fetchRedditOAuthIfConfigured(),
  ]);

  const cutoff = new Date(Date.now() - 14 * 86400 * 1000).toISOString().slice(0, 10);
  const candidates = [...toys, ...reddit, ...macStories, ...hn]
    .filter((item) => item.createdAt >= cutoff)
    .map((item) => ({
      ...item,
      catalogSlug: item.appleId ? byAppleId.get(item.appleId) ?? null : null,
    }))
    .sort((a, b) => Number(Boolean(b.catalogSlug)) - Number(Boolean(a.catalogSlug)) || b.createdAt.localeCompare(a.createdAt) || b.score - a.score)
    .slice(0, 25);

  const today = new Date().toISOString().slice(0, 10);
  const md = [
    `# Daily Deal Radar (${today})`,
    '',
    `Found **${candidates.length}** recent Apple deal roundups and indie launches across 9to5Toys iOS Deals, MacStories, Hacker News${reddit.length ? ', and Reddit' : ''}.`,
    'Review genuine pay-once/lifetime drops below and add verified deals to `data/deals.json`.',
    '',
    '| Match | Source | Date | Title | Link |',
    '| --- | --- | --- | --- | --- |',
    ...candidates.map((c) => {
      const match = c.catalogSlug ? `\`${c.catalogSlug}\`` : c.kind;
      const title = c.title.replace(/\|/g, '\\|').slice(0, 88);
      return `| ${match} | ${c.source} | ${c.createdAt} | ${title} | [Open](${c.url}) |`;
    }),
    '',
  ].join('\n');

  await fs.mkdir(DIST_DIR, { recursive: true });
  await fs.writeFile(path.join(DIST_DIR, 'deal-candidates.json'), JSON.stringify({ date: today, candidates }, null, 2) + '\n', 'utf8');
  await fs.writeFile(path.join(DIST_DIR, 'deal-candidates.md'), md, 'utf8');
  console.log(`[radar] Saved ${candidates.length} live candidates to dist/deal-candidates.md`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
