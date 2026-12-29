# Sulit Crafts Manager

Products, stock, sales and expenses for Sulit Crafts (PWA). All data is stored **only on the device** (IndexedDB via Dexie). No backend, works offline. Same setup as people-log.

## Features
- **Products:** title, category, type (Engravable / Handmade / Custom, any mix), material, description, original price, materials expenses, selling price, available pcs, up to 4 photos. Search looks in the title, category, type, material and description. Filter by category or type
- **Product ideas:** title, notes, category, photos. *Make it a product* opens the product form filled in; the idea is removed once the product is created
- **Suggested selling price:** total expense + a percent, rounded up to the next ₱5. Starts at 200% under ₱50, 150% up to ₱200, 100% above
- **Sales:** date, product, pcs, price, sold on (Website / Facebook / Store), seller fees. Saving takes pcs from stock; deleting gives them back. Selling more than the stock is allowed (made to order)
- **Monthly report:** sales − item expenses − seller fees − other expenses = net profit, per category and per place sold, plus all months
- **Other expenses:** ink, electricity… A *one-time buy* (machine, printer) counts in net profit but not in the minimum percent
- **Damaged pcs:** lowers stock and counts as an expense
- **Categories:** add, rename, delete. Deleting keeps the products and past sales
- **Backup:** export/import JSON (photos included), with a reminder every 30 days

## Rules worth knowing
- A sale keeps the title, category and cost the product had when it was sold. Editing or deleting the product never changes past reports. Renaming a category does update past sales.
- Minimum percent = (other expenses + seller fees) ÷ item expenses, last 3 months, one-time buys left out. Shown only after 10 pcs sold in that time.

## Develop
```bash
npm install
npm run dev
npm test            # unit tests (Vitest)
npm run lint
```

## Project structure
```
src/
  App.tsx        page switcher + bottom tabs
  nav.ts         page types, phone back button
  db.ts          Dexie schema, types, constants
  lib/
    money.ts     peso formatting, total expense, profit, suggested price
    records.ts   save / delete everything that touches stock (one transaction each)
    reports.ts   monthly numbers, minimum percent
    backup.ts    export / import JSON, reminder
    time.ts      dates and months
    search.ts    product and idea search
    images.ts    photo compression
    photos.ts    saved and newly picked photos in a form
    categories.ts, text.ts   small shared helpers
    dialog.ts    in-app confirm and message boxes
    useSaving.ts, useRemembered.ts   form saving, searches kept between pages
  components/    shared parts (lists, form fields, tabs…)
  pages/         one file per screen
```

**Database changes:** never edit an existing `this.version(n)` in `db.ts` — add a new version so installed phones upgrade safely.

## Deploy (GitHub Pages)
Pushing to `main` runs `.github/workflows/deploy.yml`, which builds and deploys to `https://<username>.github.io/<repo>/`. Repo → Settings → Pages → Source must be **GitHub Actions**.

**Icons:** never delete or rename files in `public/`. Phones keep an old copy of the page for a while and still ask for the old names (`apple-touch-icon.png`, `icon-192.png`, `icon-512.png` hold the same logo for that reason).

## Install
- **iPhone:** open the URL in **Safari** → Share → **Add to Home Screen**. Always open it from the icon.
- **Android:** open the URL in **Chrome** → tap **Install** on the in-app banner.

Open it once while online after installing; after that it works offline. Deleting the app deletes its data, so export a backup regularly.
