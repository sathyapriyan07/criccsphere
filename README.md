<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/fba8f08a-9761-4b1e-8752-e24668b4451e

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
# criccsphere

## Admin data imports

Imports run as authenticated, bounded backend API batches. The admin page sends the next batch while a job is active; each batch writes its actual item results and checkpoint to Supabase. No Redis service or separate worker process is needed.

Apply Supabase migrations in order. `IMPORT_BATCH_SIZE` controls records per request (1 by default, maximum 5). For scorecards and complete competition imports, keep it at 1 to limit each request duration.
