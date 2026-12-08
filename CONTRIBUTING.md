# Contributing to Apps You Own

We welcome submissions from indie developers and users for high-craft Apple apps (iOS, iPadOS, macOS, watchOS) that users can genuinely own without a forced recurring subscription.

## Inclusion Rules

1. **Clear ownership pricing**: Every app must fit one of three transparent models:
   - `pay-once`: Upfront purchase or single one-time unlock with zero recurring subscription tier.
   - `free-forever`: Core app is 100% free (open-source, library-funded, or zero-paywall).
   - `lifetime-option`: Offers a subscription alongside an explicit, permanent one-time lifetime unlock.
2. **No subscription-only apps**: Apps that lock core functionality behind recurring-only plans will be closed.
3. **Honest trade-off required**: Every entry includes a short `skipIf` note stating who should skip the app.

## Option A: Quick Submission (No Git Required)

- [Submit an App](https://github.com/appsyouown/apps-you-own/issues/new?template=submit-app.yml)
- [Submit a Live Deal or Offer Code](https://github.com/appsyouown/apps-you-own/issues/new?template=submit-deal.yml)

## Option B: Open a Pull Request (Fastest)

1. Copy any existing file in `data/apps/` and create `data/apps/<your-slug>.json`.
2. Fill in `name`, `tagline`, `summary`, `skipIf`, `category` (see `data/categories.json`), `pricing`, and `stores.apple.id`.
3. Run locally:
   ```bash
   npm run sync:store
   npm run check
   ```
4. Commit your new file plus updated `dist/catalog.json` and `README.md`, then open a PR.

## Submitting a Live Deal or Offer Code

Add an object to `active` in `data/deals.json` with a verifiable `sourceUrl` (App Store link, official announcement, or Offer Code redemption URL) and a real `expiresAt` (`YYYY-MM-DD`). Deals automatically archive into `history` after expiration so visitors never hit dead codes.
