# Nutrition Tracker

A web app for logging what you eat today, with a Trends page for looking back. There's no login. A sticky header shows the app name, the date and a Today / Trends switch. On Today, a summary panel shows calories and protein against daily goals plus a macro breakdown, and the log groups food by meal. Trends shows a week, month or year: average calories and protein, days within goal, column charts against the goal line, the macro split and a table of the numbers. Everything is stored in SQLite: a local file in development, a hosted Turso database in production.

There are three ways to add food, shown as tabs. Each adds to the meal picked above the tabs (Breakfast, Lunch, Dinner or Snack), which defaults to a guess from the time of day:

1. **Quick add:** search the built-in list of 24 common foods and add one serving with one click. A search with no matches offers to describe it instead.
2. **Describe:** type what you ate in plain English, and Gemini estimates each food.
3. **Photo:** take a photo with the camera or upload one, and Gemini identifies and estimates each food.

Describe and Photo both show a review list first. Every food is ticked by default; the user unticks anything they didn't eat, then adds the rest to the log.

## Running it

Requires Node.js 22.13 or newer. It's been tested on Node 24.19.

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint
npm run build    # production build; start it with: npm start
```

Without `TURSO_DATABASE_URL`, the database file `data/calories.db` is created automatically on first use. Delete it to reset the log and goals. AI lookups need `GEMINI_API_KEY` in `.env`.

## Tech stack

- Next.js 16 (App Router) with React 19
- TypeScript
- Tailwind CSS 4, with design tokens in `app/globals.css`
- Fonts through `next/font/google`: Bricolage Grotesque (headings, numbers) and Figtree (body)
- SQLite through `@libsql/client`: a local file, or Turso when `TURSO_DATABASE_URL` is set
- Google Gemini (`gemini-3.5-flash-lite`) through the `@google/genai` SDK for AI nutrition estimates

## Folder structure

```
app/
  layout.tsx             Root layout, fonts and page metadata
  page.tsx               Today: renders NutritionTracker
  trends/page.tsx        Trends: renders Trends
  globals.css            Tailwind import, design tokens, focus ring, animations
  api/log/route.ts       GET a day's entries; POST a quick-add food or confirmed AI items
  api/log/[id]/route.ts  DELETE an entry
  api/goal/route.ts      GET and PUT the daily calorie and protein goals
  api/summary/route.ts   GET week, month or year totals and averages for analytics
  api/streaks/route.ts   GET the current and best logging streak
  api/ai/text/route.ts   POST a meal description, get a Gemini estimate
  api/ai/image/route.ts  POST a meal photo, get a Gemini estimate
components/
  NutritionTracker.tsx   Page state: entries, goals, meal, errors, toasts; saves and reloads
  AppHeader.tsx          Sticky bar: logo, app name, date, Today/Trends nav, thin goal-progress strip
  Trends.tsx             Trends page: period switch and stepping, stat tiles, charts, macro split, table
  ColumnChart.tsx        Columns with a stepped goal line, gridlines and hover/focus tooltips
  DailySummary.tsx       Calorie and protein goals (bars + inline goal editing) and macro breakdown
  AddFoodPanel.tsx       Meal picker and the three tabs; inactive tabs stay mounted
  FoodSearch.tsx         Quick add: search box and food list with per-row add state
  DescribeMeal.tsx       Describe: text box, lookup, review
  PhotoMeal.tsx          Photo: Take photo / Upload photo, preview, optional note, lookup, review
  CameraCapture.tsx      In-page webcam viewfinder for laptops (getUserMedia)
  AiReview.tsx           Shared review list with checkboxes and "Add N to <meal>"
  FoodLog.tsx            Today's meals: four groups with subtotals and entry cards
  StreakBadge.tsx        Flame pill with the logging streak and best, lit once today is logged
  ThemeToggle.tsx        Light/dark switch in the header, saved in localStorage
  MacroLine.tsx          "P 31 g  C 0 g  F 3.6 g" with colour-coded initials
  Celebration.tsx        Confetti and a message for streak milestones (none with reduced motion)
  Toast.tsx              Bottom confirmation ("Added Banana to Breakfast.")
  ErrorNotice.tsx        Inline error box
  Spinner.tsx            Loading indicator with a Cancel button
  icons.tsx              Inline SVG icons and the logo mark
  useAiLookup.ts         Hook for one lookup at a time: loading, result, error, cancel
lib/
  foods.ts               The built-in food list and findFood()
  db.ts                  libSQL connection (file or Turso), schema, migration, async queries (server only)
  gemini.ts              Gemini client, prompt, schema, output checks, errors (server only)
  ai-client.ts           Browser helpers for the AI routes, plus photo resizing
  nutrition.ts           Client-safe helpers: totals, number formats, macros, goal status, mealForNow
  types.ts               Food, LogEntry, Meal, MEALS, Goals and GOAL_LIMITS, summary and AI types
  dates.ts               Date validation, period ranges (Monday-start weeks) and stepping, localToday, displayDate
  summary.ts             periodStats and summarize: daily totals into week/month/year summaries
  streaks.ts             computeStreak: current and best runs of days with food logged
data/                    Local SQLite database (created at runtime, ignored by git)
docs/                    Decision logs, named YYYY-MM-DD-topic.md
PLAN.md                  What we built, what we improved, roadmap
AGENTS.md                Generated and re-added by `next dev`; not hand-written
```

## API

| Route | Body or query | Success | Errors |
| --- | --- | --- | --- |
| `GET /api/log` | `?date=YYYY-MM-DD` | 200 `{ entries }`, newest first | 400 invalid date |
| `POST /api/log` (quick add) | `{ date, meal?, foodId }` | 201 `{ entry }` | 400 invalid input, 404 unknown food |
| `POST /api/log` (AI items) | `{ date, meal?, source: "ai-text" \| "ai-photo", items: [...] }` | 201 `{ entries }` | 400 invalid input |
| `DELETE /api/log/[id]` | none | 204 | 400 invalid ID, 404 unknown entry |
| `GET /api/goal` | none | 200 `{ goal, proteinGoal }` (2000 and 100 if never set) | none |
| `PUT /api/goal` | `{ goal?, proteinGoal?, date? }`, at least one goal; whole numbers, calories 500 to 10,000, protein 10 to 500 g | 200 `{ goal, proteinGoal }` | 400 invalid goal or date |
| `GET /api/summary` | `?period=week\|month\|year&date=YYYY-MM-DD` | 200 summary of the period containing `date` | 400 invalid period or date |
| `GET /api/streaks` | `?date=YYYY-MM-DD` (the browser's today) | 200 `{ current, best, today }` | 400 invalid date |
| `POST /api/ai/text` | JSON `{ description }`, up to 500 characters | 200 estimate | 400 invalid input |
| `POST /api/ai/image` | multipart form: `image` file, optional `description` note | 200 estimate | 400 invalid input, 413 over 5 MB, 415 not JPEG/PNG/WebP/HEIC/HEIF |

`meal` is one of `breakfast`, `lunch`, `dinner`, `snack`, and defaults to `snack`. Every entry returned includes its `meal`.

**AI items.** Each item has `name`, `servingSize`, `calories`, `protein`, `carbs` and `fat`. Limits: 1 to 20 items per request; `name` and `servingSize` up to 100 characters (`servingSize` can be empty); `calories` 0 to 10,000; each macro 0 to 1,000 g. All items are saved in one transaction, and one invalid item rejects the whole request.

**Estimates.** Both AI routes return `{ items: [...], totals: { calories, protein, carbs, fat } }`. `items` is empty when Gemini finds no food. Besides the errors above they can return 500 (key missing), 429 (rate limit), 502 (Gemini failed or returned unusable output), 503 (Gemini busy) and 504 (no answer within 90 seconds). Every error body is `{ error }` with a message written for users, which the UI shows as is.

**Summaries.** `GET /api/summary` returns `{ period, start, end, daysInPeriod, stats, days, months? }`. Weeks run Monday to Sunday; months and years are calendar ones. `days` lists only days with food logged, each with its totals, entry count and that day's `calorieGoal`/`proteinGoal`. `stats` has `daysLogged`, `average` (per logged day, so empty days don't drag it down), `total`, `daysWithinCalorieGoal` and `daysProteinGoalReached`. Year summaries add `months`: the same stats for each of the 12 months. Values are rounded to one decimal.

**Streaks.** The streak rewards the habit of logging, not hitting targets: `lib/streaks.ts` counts consecutive days with at least one entry, whatever the calories or protein. A day with nothing logged breaks it. Today never breaks it (`today: "pending"` keeps the run ending yesterday alive until midnight) and joins it once food is logged (`"done"`). `StreakBadge` sits in the "Today's meals" header and is lit once today is logged. It's read-only, computed from `log_entries`; nothing extra is stored. Reaching a milestone in `STREAK_MILESTONES` (1, 3, 7, 30 and 365 days) by adding food shows `Celebration` once; `localStorage["streak-celebrated"]` holds `date:count` so reloading or re-adding doesn't repeat it.

## Database

- `log_entries`: one row per serving, with `date`, `food_id`, `meal`, a snapshot of name, serving and nutrition, and `created_at`.
- `settings`: key/value rows; `calorie_goal` and `protein_goal` hold the current goals.
- `day_goals`: the goals that applied on each date, so analytics judge past days by the goal of the time. Logging food records the day's goals if not yet recorded; changing a goal (the client sends `date`) overwrites that day's record. Setup backfills logged days that have none with the current goals.
- `getDb()` adds the `meal` column to older databases (old rows become snacks). The cached connection's global key carries a schema version (`calorieDbV4`); bump it when the schema changes so a running dev server re-runs setup.

## Design system

- **Look:** the summary is modelled on a nutrition-facts label: a heavy 6 px rule under "Calories today" and "Protein today", a lighter 3 px rule under "Macros". This is the one bold element; keep everything else quiet.
- **Colours** are tokens in `app/globals.css`: paper background, white surfaces, basil green for actions. The goal bar uses `ok`/`warn`/`over` (green under 90% of goal, amber to 100%, red above). Macros use their own food colours (protein beet, carbs blueberry, fat walnut) so they never read as a goal status. Protein is a target to reach, not a limit: its bar always fills in the protein colour and shows "X g to go", then "Goal reached" in `ok-ink`. Use the `*-ink` text tokens for status text on white.
- **Dark mode:** `:root[data-theme="dark"]` in `app/globals.css` redefines every colour token, so components only use tokens (no `bg-white`/`text-white` on surfaces; text on ink or macro fills uses `text-paper`). An inline script in `app/layout.tsx` sets `data-theme` before paint from `localStorage.theme` or the device setting; `ThemeToggle` in the header flips and saves it. Text and icons in basil use `text-basil-ink`; `bg-basil` stays dark enough for white button text. The theme is a browser preference only and never touches the database.
- **Type:** `font-display` (Bricolage Grotesque) for headings and big numbers, the default sans (Figtree) elsewhere. Use `tabular-nums` for figures. No all-caps labels.
- **Numbers** go through `formatCalories`/`formatGrams` in `lib/nutrition.ts`, which use a fixed `en-US` locale so server and browser renders match.
- **Motion:** only in answer to an action (toast, new entry, bar width). `prefers-reduced-motion` turns it off.
- **Layout:** one column on phones (summary, add, log); from `lg` the add panel and log sit side by side, and the add panel is sticky.
- **Charts (Trends):** columns at most 24 px wide with 4 px rounded tops, hairline solid gridlines, and the goal as a 2 px ink line that steps where the goal changed. Calorie columns are `ok` within goal, `over` above it; position against the goal line is the second cue, so colour is never the only one. Protein columns use the protein colour. Days with nothing logged stay as empty slots. Every column has a hover/focus tooltip and the numbers table repeats all values. Big stat figures use proportional digits; table columns use `tabular-nums`. The macro colours passed the dataviz palette validator (which is why fat is `#9a5b22`).

## Conventions

- **Server-only modules.** `lib/db.ts` and `lib/gemini.ts` must never be imported from a client component. Client code uses `lib/ai-client.ts`, `lib/nutrition.ts`, `lib/dates.ts`, `lib/summary.ts` and `lib/types.ts`.
- **Log entries are snapshots.** Each row copies the name, serving and nutrition values, so editing `lib/foods.ts` doesn't change past entries.
- **AI entries are marked by `food_id`.** They store `ai-text` or `ai-photo` there instead of a food ID, and `FoodLog` shows the "AI estimate" badge for any `food_id` starting with `ai-`.
- **The client sends the date and meal.** "Today" is the browser's local date, so `localToday()` in `lib/dates.ts` decides when a new day starts, on Today and on Trends. The meal is re-guessed with `mealForNow()` on first load and when the day changes.
- **The server is the source of truth.** After each add or remove, the client refetches the day's entries instead of updating its list optimistically.
- **`addItems` returns false only if nothing was saved.** If the save worked but the refresh failed, it still returns true, so the review closes and the user can't add the same items twice.
- **Every action gets feedback.** Successes show a toast; failures show an inline error near the action. Empty meals show "Nothing yet" with an Add button that picks that meal and scrolls to the add panel.
- **Adding a food twice creates two rows.** Each row is one serving; there's no quantity field yet.
- **Don't trust model output directly.** `lib/gemini.ts` checks every item and calculates the totals itself. `POST /api/log` checks the items again, because the client could send anything.
- **AI estimates need user confirmation.** They vary between runs, so they always go through `AiReview` before being saved.
- **Take photo depends on the device.** On touch devices it opens the native camera through a file input with `capture="environment"`. Elsewhere it opens `CameraCapture`, whose `getUserMedia` needs a secure origin (`localhost` or HTTPS); without it, it falls back to the capture input. Upload has no `capture`, so phones offer the library too.
- **Photos are resized in the browser.** `prepareImage()` shrinks photos larger than 1,600 px on the longest side to JPEG at 85% quality. Small JPEG, PNG and WebP files are sent unchanged; files the browser can't decode are sent as they are and checked by the server.
- **Gemini is slow.** Calls usually take 10 to 30 seconds and sometimes up to a minute, so lookups show a spinner with a Cancel button.
- **Messages use curly apostrophes.** UI text uses ’ (as `&rsquo;` in JSX or ’ in strings), so tests should match it with a pattern like `Couldn.t`.

## Environment

`.env` holds `GEMINI_API_KEY`, which is read only by `lib/gemini.ts`. The file is ignored by git, so keep the real key there and don't commit it. Restart `npm run dev` after changing the key.

`TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`, read only by `lib/db.ts`, point at a hosted Turso database. They're optional locally and required on Vercel, whose filesystem is read-only; without them the log and goal routes fail there with 500. On Vercel, set all three in Project Settings → Environment Variables and redeploy.

## Next Steps

- **Vercel deployment.** Storage is ready for Vercel through Turso. Still to do: add a preview database so preview deploys don't write to production data.
- **Past days.** Trends shows totals; next, let users open a past day's full log from a chart column and edit it.
- **User preferences.** Macro targets, units (kcal/kJ, metric/imperial), default meal times, and accounts once it's multi-user.
- **Barcode scanning.** Scan packaged food with the camera and look it up in an open food database.
- Also pending: edit AI items before adding, serving amounts on logged entries, custom foods, moving an entry to another meal, and automated tests.
