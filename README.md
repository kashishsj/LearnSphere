# LearnSphere

LearnSphere is a responsive course landing page with Supabase email/password authentication, confirmed email signup, password reset, a course catalog, user enrollments and a private learning dashboard. Supabase handles identity and data; a small Express server serves the built app on Render.

## Set up Supabase

1. Create a Supabase project.
2. Open **SQL Editor**, paste and run [`supabase/schema.sql`](supabase/schema.sql). It creates profiles, courses, lessons, enrollments, lesson progress and quiz attempts, plus the signup profile trigger, sample courses, indexes and row-level security policies.
3. In **Authentication > URL Configuration**, add `http://localhost:3000` to the Redirect URLs list for local work. After Render deploys, set the Site URL to the Render URL and add it to Redirect URLs too.
4. In **Authentication > Providers > Email**, keep email confirmations enabled. Configure SMTP for reliable production confirmation emails; Supabase's built-in email sender is intended for testing and has low sending limits.
5. Copy the project URL and the publishable/anon key from **Project Settings > API**. These are the only Supabase values needed in the frontend. **Never use the service-role/secret key in this app or Render's public frontend configuration.**

## Deploy on Render

1. Push this project to a GitHub repository and create a Render **Blueprint** from it, or create a Node web service manually.
2. Use build command `npm install && npm run build`, start command `npm start`, and health check path `/health` (also described in `render.yaml`).
3. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` as Render environment variables. Render provides `PORT` automatically.
4. Once deployed, add the exact Render URL to Supabase **Authentication > URL Configuration** as both the Site URL and an allowed Redirect URL. Also set `PUBLIC_SITE_URL` in Render to that URL (for example, `https://learnsphere.onrender.com`) so the sitemap and robots file use the canonical address.

The browser fetches the Supabase URL and publishable/anon key from `/api/config`. This key is designed to be public; row-level security in the SQL schema restricts private records to their owner. Never disable RLS or expose a service-role key.

The site serves a crawler-readable course catalog in its initial HTML, plus `/robots.txt` and `/sitemap.xml` endpoints for search engines. After deployment, submit the sitemap in Google Search Console and request indexing for the homepage. Crawling and ranking still take time and are not guaranteed.

## Run locally

```sh
npm install
cp .env.example .env # PowerShell: Copy-Item .env.example .env
# Fill in SUPABASE_URL and SUPABASE_ANON_KEY in .env
npm run dev # or: npm run build && npm start
```

Open the Vite URL shown in the terminal for development, or `http://localhost:3000` when running the production-style command. Add the local URL you use to Supabase's allowed redirect URLs.

## Email confirmation behavior

Signup stores the requested full name in auth metadata. A database trigger creates the matching profile row. Supabase sends a confirmation link; only after confirmation can the user establish a session and create an enrollment. The sign-in view handles the unconfirmed-email response from Supabase. Password reset emails return users to the deployed app.

The client currently includes working course enrollment and account views. The additional lessons, lesson progress and quiz attempt tables are ready for those product features to be connected. Add lesson content in the Supabase dashboard; public clients can read lessons for published courses but cannot create or edit course content.
