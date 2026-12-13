# Nutrition Tracker plan

## What We Built

A nutrition tracker (email and password accounts since 2026-12-10), built on Next.js 16, React 19, Tailwind CSS 4 and SQLite (Node's built-in `node:sqlite`).

- **Three ways to add food:**
  - Quick add from 24 common foods
  - Describe a meal in plain English
  - Snap or upload a photo

  The last two use Google Gemini to estimate each food.
- **A review step for AI results.** Everything is ticked by default; untick what you didn't eat, then add the rest.
- **A local log** of snapshot entries, so editing the food list never changes history. AI entries carry an "AI estimate" badge.
- **A defensive API.** The server validates every item, saves batches in one transaction, and returns error messages written for users.
- **Considerate AI handling:**
  - Photos are resized in the browser before upload.
  - A spinner with Cancel covers slow Gemini calls.
  - A newer lookup always replaces an older one.

## What We Improved

From the design polish loop on 2026-11-07 (details in `docs/2026-11-07-design-polish-loop.md`):

- **A real product look.**
  - A sticky header with a logo, the app name, today's date and a goal-progress strip.
  - A distinct visual identity: the summary is modelled on a nutrition-facts label, with a sage-and-basil palette and Bricolage Grotesque with Figtree.
- **Daily calorie goal.** Edit it inline. A progress bar turns green, amber, then red, with "cal left" or "cal over".
- **Protein goal.** A daily protein target (default 100 g), edited inline, with its own bar and "X g to go". Passing the target reads as success, not a warning.
- **History for analytics.** Every day's goals are recorded alongside its food, and `GET /api/summary` returns week, month and year totals, averages, and how many days stayed within the calorie goal or reached the protein goal.
- **Trends page.** Week, month and year views with previous/next stepping: average calories and protein, days within goal, calorie and protein column charts against a stepped goal line, the macro split, and a table of the numbers. Reached from a Today / Trends switch in the header.
- **Logging streak.** A flame badge in the "Today's meals" header counts consecutive days with food logged, with your best run. It lights up once today is logged, and confetti celebrates the first day and 3, 7, 30 (a month) and 365 days in a row.
- **Light and dark mode.** A sun/moon switch in the header; it follows the device setting until you pick one, and remembers your choice in the browser.
- **Macro breakdown.** A stacked bar shows each macro's share of calories, with grams and percentages.
- **Meal categories.** Pick Breakfast, Lunch, Dinner or Snack (guessed from the time of day). The log is grouped by meal with subtotals.
- **Card-style entries.** Each card has a colour-coded macro line and a remove icon.
- **The small details:**
  - Toast confirmations
  - An add button that ticks after saving
  - Skeleton loading
  - Helpful empty states, with "Nothing yet" and an Add button for each meal
  - A no-match search that hands off to Describe
  - Visible keyboard focus, and reduced-motion support
- **Mobile layout.** The phone's first screen now reaches the add controls, macros collapse to one row, and the add panel is sticky on desktop.

## Future Roadmap

1. **Deploy to Vercel.** Move storage from local SQLite to a hosted database behind the same `lib/db.ts` functions, and configure `GEMINI_API_KEY`.
2. **Past days.** Open any day from a Trends chart to see and edit its full log.
3. **User preferences.** Macro targets, kcal/kJ and metric/imperial units, meal times. (Accounts: done 2026-12-10; password reset still to do.)
4. **Barcode scanning.** Look up packaged foods with the phone camera.
5. **Smaller items:**
   - Edit AI estimates before adding
   - Serving amounts on logged entries
   - Custom foods
   - Move entries between meals
   - Undo after removing an entry
   - Automated tests
