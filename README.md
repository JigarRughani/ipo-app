# IPO Tracker (React Native + Expo)

An IPOji-style app: Open / Upcoming / Closed / Listed IPOs, details, GMP, subscription, allotment links,
watchlist, calculator and dark mode. Everything runs on free tools.

## Run

```bash
npm install
npm start          # then press "a" (Android), scan the QR with Expo Go, or press "w" (web)
npm run typecheck
```

## Data (free)

```
GitHub Actions (cron) -> scripts/update-ipos.js -> data/ipos.json -> raw.githubusercontent.com -> app
```

- `npm run update-data` pulls current, upcoming and past IPOs plus subscription numbers from NSE's public
  (undocumented) endpoints and writes `data/ipos.json`.
- `scripts/gmp-source.js` reads the public live-GMP table on investorgain.com for GMP, lot size, exact issue
  size and allotment/listing dates, and adds IPOs NSE does not list (for example BSE SME). It is scraped
  third-party data: check the site's terms before publishing the app, and keep the attribution shown in the app.
  If it fails, the NSE data is still written.
- NSE does **not** provide registrar, financials, listing price or ratings. Add them by hand in
  `data/overrides.json` (key = NSE symbol, see `_example`). They are merged on every update and win over
  scraped values.
- `.github/workflows/update-ipos.yml` refreshes the file every 30 minutes once the repo is on GitHub.
- In `src/config.ts` set `DATA_URL` to
  `https://raw.githubusercontent.com/<user>/<repo>/main/data/ipos.json`.
  Without it the app uses the bundled `data/ipos.json` snapshot (`BUNDLED_SOURCE = 'sample'` switches to
  fictional demo data that includes GMP).

## Structure

- `src/screens` Home, IpoDetail, Watchlist, Tools (calculator), Settings
- `src/services/ipoApi.ts` remote feed -> cache -> bundled fallback
- `src/utils/ipo.ts` status calculation and formatting
- `scripts/update-ipos.js` data pipeline

## Notes

- Not investment advice. GMP is unofficial grey-market data.
- NSE endpoints are unofficial and may change or block cloud IPs; the pipeline keeps the old file on failure.
