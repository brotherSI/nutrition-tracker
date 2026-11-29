# Initial build: 2026-10-31

## What was built

A single-page calorie tracker with no login, running at localhost:3000 through `npm run dev`:

- A search bar over 24 common foods, each with calories, protein, carbs, fat and serving size
- One-click adding, with entries saved to a local SQLite database
- A daily food log with Remove buttons
- A sticky header showing the calorie total, plus protein, carbs and fat

## Architecture

```
Browser                                Server
CalorieTracker (state, API calls)
├─ DailySummary                        app/api/log/route.ts       GET, POST
├─ FoodSearch  (lib/foods.ts)   ───►   app/api/log/[id]/route.ts  DELETE
└─ FoodLog                                     │
                                       lib/db.ts ──► data/calories.db
```

**UI flow**

1. On load, the app fetches today's entries and shows the total.
2. Typing filters the food list instantly in the browser.
3. **Add** posts the food ID and local date, then refetches the day's entries.
4. **Remove** deletes the entry, then refetches.
5. If a request fails, an error message appears and the list stays as it was.

**Data:** one table, `log_entries`, with `id`, `date`, `food_id`, `name`, `serving_size`, `calories`, `protein`, `carbs`, `fat` and `created_at`, indexed on `date`.

## Technical choices

| Choice | Why | Trade-off |
| --- | --- | --- |
| SQLite through built-in `node:sqlite` | A real local database with no native compile step, which avoids Windows build-tool problems with `better-sqlite3` | Needs Node 22.13 or newer. The module is newer than `better-sqlite3`; only `lib/db.ts` would change if it had to be swapped |
| Food list in a TypeScript file | The list is fixed reference data, so it's simple, type-checked and instantly searchable in the browser | Custom foods will need a database table later |
| Log entries copy the food's values | Editing the food list can't rewrite past days | Some data is duplicated |
| Browser sends the local date | The day rolls over at the user's midnight, not in UTC | The server trusts the client's date, which is fine for a local single-user app |
| Refetch after each change | One source of truth and little client code. It also picks up a new day if the tab stays open past midnight | One extra request per action, which is negligible locally |
| Hand-written project setup | `create-next-app` rejects the folder name `Calorie Tracker` (capital letter and space) | Config files were written by hand, with the package named `calorie-tracker` |
| No component or state libraries | The app is small enough for React state and Tailwind | None for now |

## Verification

Run on Windows 11 with Node 24.19:

- `npm run lint` and `npm run build` pass.
- API success paths and all 400 and 404 cases return the expected status.
- Entries survived a full dev server restart.
- A scripted Microsoft Edge session passed for search, add, totals, page refresh, a simulated failed add, remove, the empty state and no sideways scrolling at 375 px wide, with no console errors.

The API and browser test scripts were temporary and aren't in the repo.

## Known issues

- `npm audit` reports 16 moderate vulnerabilities in dev-only ESLint packages. Production dependencies report none. The suggested `npm audit fix --force` would make a breaking ESLint change, so it wasn't applied.
- `npm install` warns that the install script for `unrs-resolver`, an ESLint dependency, wasn't approved. Lint still passes without it.
- ESLint 9.39 prints a deprecation warning during install. It was left in place for now because `eslint-config-next` installed cleanly with it.
- Nutrition values are approximate.
