<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/c96f70c4-60de-4304-8d85-8d60d1b8c1d8

## Run Locally

**Prerequisites:** Node.js, PostgreSQL (port `5432`)

1. Install dependencies:
   `npm install`
2. Configure PostgreSQL in [.env.local](.env.local):
   `DATABASE_URL="postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/task_tracker"`
   (Optional: set `GEMINI_API_KEY` if using Gemini API features)
3. Run the app (Express + PostgreSQL + Vite on `http://localhost:3000`):
   `npm run dev`

The server automatically creates the `task_tracker` database (if permitted), applies [db/schema.sql](db/schema.sql), and seeds the Super Admin (`nishanthv041@gmail.com`).
