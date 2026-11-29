# Gemini lookups in the UI: 2026-11-04

## What changed

The app now has three ways to add food, shown as tabs in an **Add food** panel:

1. **Quick add:** unchanged; the built-in list of 24 foods.
2. **Describe:** the user types what they ate, Gemini estimates each food, and the user reviews the list before adding.
3. **Photo:** the user takes or uploads a photo, sees a preview, and can add an optional note. Gemini identifies each food, and the user reviews the list before adding.

**Review step.** It lists every food Gemini found, all ticked by default, with a live calorie total and **Add selected (N)** and **Discard** buttons.

**Loading.** Lookups show a spinner with "This can take up to a minute" and a **Cancel** button.

**Errors.** Friendly messages appear for:
- busy, slow or failed Gemini calls
- a network failure
- a file that isn't a photo
- no food found
- a failed save, which keeps the review so the user can retry

**Log.** AI entries are saved to SQLite and show an "AI estimate" badge.

### Files

**New:**
- `components/AddFoodPanel.tsx`
- `components/DescribeMeal.tsx`
- `components/PhotoMeal.tsx`
- `components/AiReview.tsx`
- `components/Spinner.tsx`
- `components/useAiLookup.ts`
- `lib/ai-client.ts`

**Changed:**
- `app/api/log/route.ts`: accepts confirmed AI items.
- `lib/db.ts`: adds `addEntries()`.
- `lib/types.ts`: shared AI types.
- `lib/gemini.ts`: imports those types instead of defining its own.
- `components/CalorieTracker.tsx`: adds `addItems()`.
- `components/FoodSearch.tsx`: now sits inside the panel.
- `components/FoodLog.tsx`: adds the badge.

## Decisions

| Decision | Why |
| --- | --- |
| Review step for text lookups too, not only photos | Estimates vary between runs: the same test photo returned 2,722 to 9,488 calories. Users should confirm before anything is saved, and one shared `AiReview` keeps both flows the same |
| Untick to remove, but no editing yet | Covers "Gemini found something I didn't eat" simply. Editing portions is listed as next |
| Save all chosen items in one `POST /api/log` with `items`, in a transaction | One request and a single result: a photo's items are either all saved or none are, never half |
| Items checked again on the server | The browser can send anything. Limits are 1 to 20 items, names up to 100 characters, calories 0 to 10,000 and macros 0 to 1,000 g. These allow Gemini's large estimates (a whole turkey at 7,800 calories) while rejecting nonsense |
| AI source stored in the existing `food_id` column (`ai-text` or `ai-photo`) | Tracks where an entry came from without a schema change or migration |
| Resize photos in the browser to 1,600 px JPEG at 85% quality | Phone photos are often over the server's 5 MB limit, and smaller uploads are faster. In testing, a 13.9 MB photo was sent as 0.7 MB. Files the browser can't decode, such as HEIC in Chrome, are sent as they are |
| File input without `capture` | On phones, `capture` forces the camera. Without it, phones offer both camera and library |
| Real buttons open a hidden file input | The browser's file input is hard to style. Real buttons stay keyboard-focusable with visible focus |
| Tabs stay mounted while hidden | Switching tabs mid-lookup or mid-review doesn't lose the photo, text or results |
| Cancel through `AbortController`; a cancelled or replaced lookup never shows a result or error | Gemini can take a minute, so users need a way out, and a slow old response mustn't replace a newer one |
| Lookup errors shown inside the tab, using the server's message | The server already writes friendly, specific messages ("Gemini is busy right now"). Showing them next to the action makes them easy to see |
| `addItems` returns false only if the save failed | If the save worked but refreshing the log failed, the review still closes, so a retry can't create duplicates |
| Arrow-key tab navigation and roles on tabs, spinner and alerts | Follows the standard accessible tabs pattern, so screen readers announce loading and errors |

## Verification

**Code checks:** `npm run lint`, `tsc --noEmit` and `npm run build` pass.

**API:** 14 checks on `POST /api/log`, run against a far-past test date that was cleaned up afterwards:
- A valid batch of items is saved, and quick-add still works.
- These are rejected with 400:
  - an empty `items` list or more than 20 items
  - a bad or missing `source`
  - a blank or over-long name
  - negative or too-large numbers, or numbers sent as text
  - a bad date
- One bad item rejects the whole batch.

**Browser:** a scripted Microsoft Edge session against the dev server passed all 31 checks, using real Gemini calls for describe and photo:
- **Quick add** works.
- **Describe** found 3 foods. Unticking one updated the button and total, and only the ticked foods were saved.
- **Photo** showed a preview and spinner and found 9 to 10 foods. The review survived a tab switch, and all foods were saved.
- **Reload:** the total and the AI badges were still there.
- **Mocked failures:**
  - A busy-Gemini response, a network failure and a no-food result each showed the right message.
  - Cancel stopped a lookup with no result or error afterwards.
  - A failed save kept the review, and the retry then succeeded.
- **Bad and large files:** a non-image file was rejected, and a 13.9 MB photo was sent as 0.7 MB.
- **Phone width:** no sideways scrolling on any tab.
- **Keyboard:** arrow keys move between tabs.
- **No page errors** occurred.

The test deleted only the entries it created. The test scripts were temporary and aren't in the repo.

## Known issues

- Gemini lookups take 10 to 60 seconds; the cause is on Google's side (see `2026-11-04-gemini-api-routes.md`).
- Portion estimates from photos vary a lot between runs. The review step reduces the risk but can't fix accuracy.
- HEIC photos work in Safari. In other browsers they're sent unresized and may be rejected if the browser doesn't report an image type.
- No automated tests are in the repo yet.
