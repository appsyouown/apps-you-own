export const PRICING_MODELS = new Set([
  'free-forever',
  'pay-once',
  'lifetime-option',
]);

export const PLATFORMS = new Set([
  'ios',
  'ipados',
  'macos',
  'watchos',
  'visionos',
  'android',
  'windows',
  'web',
]);

export const DEAL_TYPES = new Set([
  'price-drop',
  'free-promo',
  'offer-code',
  'lifetime-sale',
]);

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function validateApp(app, categorySlugs, fileName = '') {
  const errors = [];
  const ctx = fileName ? `[${fileName}] ` : `[${app?.slug ?? 'unknown'}] `;

  if (!app || typeof app !== 'object') {
    return [`${ctx}App must be a JSON object`];
  }
  if (!app.slug || !SLUG_RE.test(app.slug)) {
    errors.push(`${ctx}Invalid slug: ${app.slug}`);
  }
  if (fileName && `${app.slug}.json` !== fileName) {
    errors.push(`${ctx}Filename must match slug (${app.slug}.json)`);
  }
  if (!app.name || typeof app.name !== 'string' || app.name.length > 80) {
    errors.push(`${ctx}Missing or oversized name`);
  }
  if (!app.tagline || typeof app.tagline !== 'string' || app.tagline.length < 15 || app.tagline.length > 140) {
    errors.push(`${ctx}tagline must be 15-140 chars (got ${app.tagline?.length ?? 0})`);
  }
  if (!app.summary || typeof app.summary !== 'string' || app.summary.length < 40 || app.summary.length > 420) {
    errors.push(`${ctx}summary must be 40-420 chars (got ${app.summary?.length ?? 0})`);
  }
  if (!app.skipIf || typeof app.skipIf !== 'string' || app.skipIf.length < 20 || app.skipIf.length > 240) {
    errors.push(`${ctx}skipIf must be 20-240 chars (genuine trade-off required)`);
  }
  if (!app.category || !categorySlugs.has(app.category)) {
    errors.push(`${ctx}Unknown category: ${app.category}`);
  }
  if (!Array.isArray(app.platforms) || app.platforms.length === 0) {
    errors.push(`${ctx}platforms must be a non-empty array`);
  } else {
    for (const p of app.platforms) {
      if (!PLATFORMS.has(p)) errors.push(`${ctx}Unknown platform: ${p}`);
    }
  }
  if (!app.pricing || typeof app.pricing !== 'object') {
    errors.push(`${ctx}Missing pricing object`);
  } else {
    if (!PRICING_MODELS.has(app.pricing.model)) {
      errors.push(`${ctx}Invalid pricing.model: ${app.pricing.model}`);
    }
    if (!app.pricing.label || typeof app.pricing.label !== 'string') {
      errors.push(`${ctx}Missing pricing.label`);
    }
    if (!app.pricing.notes || typeof app.pricing.notes !== 'string') {
      errors.push(`${ctx}Missing pricing.notes`);
    }
  }
  if (app.featured !== undefined && typeof app.featured !== 'boolean') {
    errors.push(`${ctx}featured must be a boolean`);
  }
  if (!app.developer || typeof app.developer !== 'string') {
    errors.push(`${ctx}Missing developer`);
  }
  if (!app.stores || typeof app.stores !== 'object') {
    errors.push(`${ctx}Missing stores object`);
  } else if (app.stores.apple) {
    if (!app.stores.apple.id || !/^\d+$/.test(String(app.stores.apple.id))) {
      errors.push(`${ctx}Invalid stores.apple.id`);
    }
    if (!app.stores.apple.url || !String(app.stores.apple.url).startsWith('https://apps.apple.com/')) {
      errors.push(`${ctx}Invalid stores.apple.url`);
    }
  } else if (!app.stores.directUrl) {
    errors.push(`${ctx}App must have stores.apple or stores.directUrl`);
  }
  if (!app.addedAt || !ISO_DATE_RE.test(app.addedAt)) {
    errors.push(`${ctx}Invalid addedAt (YYYY-MM-DD required)`);
  }
  if (app.verifiedAt && !ISO_DATE_RE.test(app.verifiedAt)) {
    errors.push(`${ctx}Invalid verifiedAt (YYYY-MM-DD required)`);
  }
  return errors;
}

export function validateDeals(dealsData, appSlugs) {
  const errors = [];
  if (!dealsData || typeof dealsData !== 'object') {
    return ['deals.json must be an object'];
  }
  for (const bucket of ['active', 'history']) {
    if (!Array.isArray(dealsData[bucket])) {
      errors.push(`deals.json.${bucket} must be an array`);
      continue;
    }
    for (const deal of dealsData[bucket]) {
      const ctx = `[deal:${deal?.id ?? 'unknown'}] `;
      if (!deal.id || typeof deal.id !== 'string') errors.push(`${ctx}Missing id`);
      if (!deal.appSlug || !appSlugs.has(deal.appSlug)) errors.push(`${ctx}Unknown appSlug: ${deal.appSlug}`);
      if (!DEAL_TYPES.has(deal.dealType)) errors.push(`${ctx}Invalid dealType: ${deal.dealType}`);
      if (!deal.title || typeof deal.title !== 'string') errors.push(`${ctx}Missing title`);
      if (deal.dealPrice === undefined || deal.dealPrice === null) errors.push(`${ctx}Missing dealPrice`);
      if (!deal.verifiedAt || !ISO_DATE_RE.test(deal.verifiedAt)) errors.push(`${ctx}Invalid verifiedAt`);
      if (!deal.expiresAt || !ISO_DATE_RE.test(deal.expiresAt)) errors.push(`${ctx}Invalid expiresAt`);
    }
  }
  return errors;
}
