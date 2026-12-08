import fs from 'node:fs/promises';
import path from 'node:path';
import { validateApp, validateDeals } from './lib/schema.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const CATEGORIES_PATH = path.join(ROOT, 'data', 'categories.json');
const APPS_DIR = path.join(ROOT, 'data', 'apps');
const DEALS_PATH = path.join(ROOT, 'data', 'deals.json');

async function main() {
  const categories = JSON.parse(await fs.readFile(CATEGORIES_PATH, 'utf8'));
  const categorySlugs = new Set(categories.map((c) => c.slug));

  const files = (await fs.readdir(APPS_DIR)).filter((f) => f.endsWith('.json')).sort();
  if (files.length === 0) {
    console.error('No app JSON files found in data/apps/');
    process.exit(1);
  }

  const errors = [];
  const seenSlugs = new Set();
  const seenAppleIds = new Set();
  let maintainerCount = 0;

  for (const file of files) {
    let app;
    try {
      app = JSON.parse(await fs.readFile(path.join(APPS_DIR, file), 'utf8'));
    } catch (err) {
      errors.push(`[${file}] Invalid JSON: ${err.message}`);
      continue;
    }

    errors.push(...validateApp(app, categorySlugs, file));

    if (app.slug) {
      if (seenSlugs.has(app.slug)) errors.push(`[${file}] Duplicate slug: ${app.slug}`);
      seenSlugs.add(app.slug);
    }

    const appleId = app.stores?.apple?.id;
    if (appleId) {
      if (seenAppleIds.has(appleId)) errors.push(`[${file}] Duplicate Apple store ID: ${appleId}`);
      seenAppleIds.add(appleId);
    }

    if (app.maintainerApp) maintainerCount++;
  }

  const dealsData = JSON.parse(await fs.readFile(DEALS_PATH, 'utf8'));
  errors.push(...validateDeals(dealsData, seenSlugs));

  if (errors.length > 0) {
    console.error(`Validation failed with ${errors.length} error(s):`);
    for (const e of errors) console.error(' -', e);
    process.exit(1);
  }

  const ratio = ((maintainerCount / files.length) * 100).toFixed(1);
  console.log(`Validation passed: ${files.length} apps, ${categories.length} categories, ${dealsData.active.length} active deals, ${dealsData.history.length} past deals (maintainer apps: ${maintainerCount}/${files.length} = ${ratio}%).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
