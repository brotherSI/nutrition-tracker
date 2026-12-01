# Nutrition Tracker

Log what you eat today and see your calories and protein against daily goals, with a protein, carbs and fat breakdown. Food is grouped by meal: Breakfast, Lunch, Dinner and Snack.

There are three ways to add food:

- **Quick add:** search a list of 24 common foods and add one with a click.
- **Describe:** type what you ate, like "two scrambled eggs on toast", and Google Gemini estimates each food.
- **Photo:** take a picture of your meal or upload one, and Gemini identifies each food on the plate.

A streak counter shows how many days in a row you've logged your food, with confetti for your first day and for 3, 7, 30 and 365 days in a row.

AI estimates are always shown for review first, so you can untick anything you didn't eat before it's saved.

The **Trends** page looks back over a week, month or year: average calories and protein, how many days you stayed within your calorie goal or reached your protein goal, charts of each day against your goal, and your macro split.

## Getting started

You need [Node.js](https://nodejs.org) 22.13 or newer and a free [Gemini API key](https://aistudio.google.com/apikey).

```bash
git clone <this repository's URL>
cd nutrition-tracker
npm install
cp .env.example .env     # then paste your key into .env
npm run dev
```

Open http://localhost:3000.

Your log is saved in a local SQLite file, `data/calories.db`, created on first use. Delete it to start fresh. Quick add works without a Gemini key; Describe and Photo need one.

## Deploying to Vercel

Vercel can't keep a local database file, so the deployed app stores its log in [Turso](https://turso.tech) (hosted SQLite, with a free plan).

1. Create a Turso database, then copy its URL (`libsql://…`) and create an auth token.
2. In your Vercel project, open **Settings → Environment Variables** and add `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and `GEMINI_API_KEY`.
3. Redeploy. The tables are created on the first request.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app in development mode |
| `npm run build` | Build for production |
| `npm start` | Run the production build |
| `npm run lint` | Check the code with ESLint |

## Built with

Next.js 16, React 19, TypeScript, Tailwind CSS 4, SQLite (libSQL locally, Turso when deployed) and the Google Gemini API.

## More

- [PLAN.md](PLAN.md): what's been built and the roadmap
- [CLAUDE.md](CLAUDE.md): architecture, API reference and conventions
- [docs/](docs/): decision logs for each stage of development
