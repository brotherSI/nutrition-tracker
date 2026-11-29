# Design polish loop: 2026-11-07

Three rounds of review → improve → design check, aimed at making the app look and feel like a real product.

## How the loop ran

- **Ralph Loop:** the plugin is listed in the `claude-code-plugins` marketplace but wasn't installed in the session, so the same loop was run by hand. Each round reviewed the running app, listed problems, fixed them, and checked again.
- **frontend-design skill:** installed at `.agents/skills/frontend-design/SKILL.md`, where Claude Code doesn't load it automatically, so it was read directly and used as the review checklist.
- **Visual checks:** each round was checked against real screenshots. A small script drove headless Microsoft Edge over the DevTools protocol at 1280×900 (desktop) and 390×844 (phone), clicked through flows and read back on-page text.

## Round 1: baseline review

**What the review found:**
- No app name or branding; the page opened on a bare date and "0 calories".
- No goal or progress, and macros were three plain numbers.
- A flat log with no meals.
- No feedback after Quick add on a phone, because the log sat below 24 foods, so tapping Add seemed to do nothing.
- 24 solid green Add buttons competing for attention.
- Dense "P 31 g · C 0 g · F 3.6 g" strings.
- Browser-default type, and "Loading..." as plain text.

**Design plan (frontend-design skill):**
- **Subject:** a personal daily food log, used on a phone at mealtime.
- **Signature element:** the summary modelled on a **nutrition-facts label**, with a heavy rule under Calories. Everything else stays quiet.
- **Palette:** sage-paper background, basil-green actions, and food colours for macros (beet, blueberry, walnut), kept apart from the green/amber/red goal colours.
- **Type:** Bricolage Grotesque for display, Figtree for body.
- **Avoided the skill's flagged defaults:** the cream-and-terracotta palette, all-caps eyebrow labels, and "·"-joined meta strings.

**Built:**
- **Header:** sticky app header with a logo mark, the date and a thin goal-progress strip.
- **Goal:** a daily calorie goal (new `settings` table and `GET/PUT /api/goal`) with inline editing and a green/amber/red bar.
- **Macros:** breakdown with a stacked bar of each macro's share of calories, plus grams and percentages.
- **Meals:** categories (new `meal` column, a migration for old databases, `meal` on `POST /api/log`), with a picker that defaults by time of day.
- **Log:** grouped by meal with subtotals and card-style entries.
- **Feedback and polish:**
  - Toast confirmations, and an add-button state that ticks after saving
  - Skeleton loading
  - Icon tabs, a search icon, and a no-match state that hands the search to Describe

**Design check:** the screenshots surfaced three problems:
- The goal control floated out of line under the bar.
- The empty macro bar didn't say what it would show.
- Four large dashed "Add" boxes made the empty log heavy.

All three were fixed: the goal row now pairs "Goal 2,000" with "737 cal left", the macro bar has a caption, and empty meals are compact rows ("Dinner · Nothing yet · + Add").

## Round 2: interaction review

**Found:**
- Entry cards ran to three lines (about 100 px each).
- The "AI estimate" badge used the carbs blue, so it read as macro data.
- On desktop, the add panel ended early and left dead space.
- On phones, the summary filled the whole first screen, so Add food started below the fold.

**Improved:**
- Serving and macros now share one line.
- The badge is a neutral grey chip beside the name.
- The add panel is sticky from `lg`.
- On phones, macros are a three-column row.
- Macros got a lighter 3 px rule and a smaller heading, matching a real label's hierarchy where calories lead.

**Design check:**
- Scripted quick add showed the toast "Added Salmon, cooked to Dinner."
- Setting the goal to 1,200 turned the bar and header strip red with "269 cal over".

## Round 3: final check

**Phone:** the first screen now reaches the meal picker, tabs, search and the first food.

**End to end:** a real Gemini Describe lookup ("a cappuccino and a blueberry muffin"):
- Showed the spinner with Cancel.
- Returned a review of 2 foods.
- Unticking one changed the button to "Add 1 to Snack".
- Saved to Snack, with the toast "Added 1 food to Snack."

**Other flows:**
- A Quick add search for "bobotie" offered "Describe instead" and carried the text across.
- `POST /api/log` rejects an unknown meal with 400 and defaults a missing one to Snack.
- `PUT /api/goal` rejects 12 with a readable message.
- Old entries come back with `meal: "snack"`.

Test entries and the test goal were removed afterwards, leaving today's log empty and the goal at 2,000.

**Code checks:** `npm run lint`, `tsc --noEmit` and `npm run build` pass.

## Decisions

| Decision | Why |
| --- | --- |
| Goal stored in SQLite, not `localStorage` | Keeps the server as the source of truth, like the log |
| Meal chosen once in the add panel, not per food | One choice covers all three add methods, and "Add 3 to Lunch" makes it explicit |
| Default meal from time of day, re-guessed on a new day | Most adds need no extra tap |
| Macro bar shows share of calories, not grams | Fat has 9 cal/g against 4 for protein and carbs, so grams understate it |
| Fixed `en-US` number formatting | Server and browser renders must match; the browser's `en-ZA` locale writes 3,6 for 3.6 |
| Toasts for success, inline boxes for errors | Successes shouldn't linger; errors should sit next to what failed |
| Versioned DB cache key (`calorieDbV2`) | A running dev server would otherwise keep a connection that skipped the migration |

## Not done

- No undo after removing an entry.
- No way to move an entry to another meal.
- No dark mode.
- Photo lookups weren't re-run with a real image this round; only the Photo tab layout was checked.
