import fs from 'node:fs/promises';
import path from 'node:path';
import { lookupAppleApps, extractArtwork, extractScreenshots } from './lib/itunes.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const APPS_DIR = path.join(ROOT, 'data', 'apps');
const DEALS_PATH = path.join(ROOT, 'data', 'deals.json');

function isoDate(offsetDays = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

async function main() {
  const today = isoDate(0);
  const expires = isoDate(3);
  const files = (await fs.readdir(APPS_DIR)).filter((f) => f.endsWith('.json')).sort();
  const apps = [];
  for (const file of files) {
    apps.push({ file, data: JSON.parse(await fs.readFile(path.join(APPS_DIR, file), 'utf8')) });
  }

  const ids = apps.map((a) => a.data.stores?.apple?.id).filter(Boolean);
  console.log(`Syncing ${ids.length} Apple App Store entries...`);
  const liveMap = await lookupAppleApps(ids, 'us');

  const dealsData = JSON.parse(await fs.readFile(DEALS_PATH, 'utf8'));
  const existingDealIds = new Set([
    ...(dealsData.active ?? []).map((d) => d.id),
    ...(dealsData.history ?? []).map((d) => d.id),
  ]);

  let updatedApps = 0;
  let detectedDrops = 0;

  for (const { file, data } of apps) {
    const apple = data.stores?.apple;
    if (!apple?.id) continue;
    const live = liveMap.get(String(apple.id));
    if (!live) continue;

    const prevPrice = typeof apple.storePrice === 'number' ? apple.storePrice : 0;
    const nextPrice = typeof live.price === 'number' ? live.price : prevPrice;

    // Detect genuine App Store upfront price drop (e.g. $9.99 -> $4.99 or Free)
    if (prevPrice > 0 && nextPrice < prevPrice && prevPrice - nextPrice >= 0.5) {
      const discountPct = Math.round(((prevPrice - nextPrice) / prevPrice) * 100);
      const dealId = `${data.slug}-drop-${today}`;
      if (!existingDealIds.has(dealId)) {
        dealsData.active.unshift({
          id: dealId,
          appSlug: data.slug,
          title: nextPrice === 0 ? `${data.name} temporarily free on the App Store` : `${data.name} dropped ${discountPct}% on the App Store`,
          dealType: nextPrice === 0 ? 'free-promo' : 'price-drop',
          originalPrice: `$${prevPrice.toFixed(2)}`,
          dealPrice: nextPrice === 0 ? 'Free' : `$${nextPrice.toFixed(2)}`,
          discountPercent: discountPct,
          promoCode: null,
          redeemUrl: apple.url,
          sourceName: 'Apple App Store Price Monitor',
          sourceUrl: apple.url,
          verifiedAt: today,
          expiresAt: expires,
          note: `Auto-detected upfront App Store price drop from $${prevPrice.toFixed(2)} to ${nextPrice === 0 ? 'Free' : `$${nextPrice.toFixed(2)}`}.`,
        });
        existingDealIds.add(dealId);
        detectedDrops++;
      }
    }

    apple.storePrice = nextPrice;
    apple.formattedPrice = live.formattedPrice || (nextPrice === 0 ? 'Free' : `$${nextPrice.toFixed(2)}`);
    if (live.averageUserRating) apple.rating = Number(live.averageUserRating.toFixed(2));
    if (typeof live.userRatingCount === 'number') apple.ratingCount = live.userRatingCount;
    if (live.version) apple.version = live.version;
    const art = extractArtwork(live);
    if (art) apple.icon = art;
    const shots = extractScreenshots(live, 4);
    if (shots.length) apple.screenshots = shots;

    if (data.pricing.model === 'pay-once' && nextPrice > 0 && data.pricing.upfrontPrice > 0) {
      data.pricing.upfrontPrice = nextPrice;
      data.pricing.lifetimePrice = nextPrice;
      data.pricing.label = `${apple.formattedPrice} one-time`;
    }

    data.verifiedAt = today;
    await fs.writeFile(path.join(APPS_DIR, file), JSON.stringify(data, null, 2) + '\n', 'utf8');
    updatedApps++;
  }

  if (detectedDrops > 0) {
    dealsData.updatedAt = today;
    await fs.writeFile(DEALS_PATH, JSON.stringify(dealsData, null, 2) + '\n', 'utf8');
  }

  console.log(`Synced ${updatedApps} apps. Auto-detected ${detectedDrops} upfront price drop(s).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
