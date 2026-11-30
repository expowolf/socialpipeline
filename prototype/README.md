# SocialPipeline prototype

Write a post once, see right away whether each platform will accept it, then post to all of them in one click.

## What works
- **Brand:** all 5 logos from `docs/logo-sketch.jpg`, on the `/brand` page and in `components/logo.tsx`:
  1. the boxed monogram with the name underneath
  2. the thin capitals "SOCIAL / PIPELINE"
  3. the monogram with the name beside it
  4. the tall box with S-ocial / P-ipeline
  5. S-ocial / P-ipeline without a box

  The SP monogram is a hand-drawn vector (no font has an S that loops into a P). The lettering is matched to the pencil: Sacramento for the cursive and Antonio Thin for the capitals. If `public/fonts/TheHeritageLegacy.woff2` is added, the cursive switches to it.
- **Hazy palette:** dusk violet `#6E5FA8` as the main color, ink-plum text `#2E2A3D`, a mist background with soft lavender, rose, blue and peach glows, frosted sidebar and cards, and plum-tinted grays. All text and status labels meet WCAG AA contrast (at least 4.5:1).
- **App frame:** a shadcn sidebar adapted from the App1 dashboard. It collapses to icons (or a slide-out sheet on phones), shows a draft count, and its header has breadcrumbs, search, and a bell that lights up when posts fail.
- **Overview (`/`):** App1-style stat cards (Scheduled, Published this month, Delivery success, Drafts), a planned-vs-published chart over 8 weeks, Up next with weekly-goal progress, and Recent activity.
- **Insights (`/insights`):** a bento grid adapted from the Finance Bento component (by vasnev.art) and rebuilt in typed React with posting data:
  - publishing stream by media type
  - platform-mix gauge
  - delivery success, queue runway, up next and weekly goal
  - weekday cadence, platform health and media mix
- **Posts (`/posts`):** status tiles (All, Drafts, Scheduled, Published, Needs attention) that filter the list. Then a card grid with media previews (text-only posts show the caption) and platform logos, where a failed platform is faded with a red dot. A list view is one click away.
- **Create post (`/create`):** bento tiles for media, caption, a 3×3 grid of platform logo tiles to toggle, and a "When" tile with a plain-English summary before you post.
- **Platform logos:** real logos from Simple Icons (CC0). LinkedIn's "in" mark is drawn in code, because Simple Icons removed it.
- Dashboard numbers come from your own posts. Views and likes aren't connected yet. Run `npm run seed:sample` to fill the local store with sample posts for testing; it never touches Supabase.
- **Create screen:** drag-and-drop photo or video upload with progress, a caption with optional captions per platform, a platform checklist with live checks, and Post now / Schedule. Plus **Save draft**.
- **Posts page:** a table of every post, with tabs (All / Drafts / Scheduled / Published / Failed), caption search, and actions on each row:
  - **Edit:** drafts and scheduled posts, including the content, platforms and time
  - **Duplicate:** any post, as a new one
  - **Cancel:** a scheduled post
  - **Delete:** a draft
- **Calendar:** a month view by status. Click a day to see its posts, with the same Edit / Duplicate / Cancel actions.
- **Real posting via [Upload-Post](https://docs.upload-post.com):** once `UPLOAD_POST_API_KEY` and `UPLOAD_POST_USER` are set, every platform posts for real.
  - All of a post's platforms go out in **one batched request**, using `/api/upload` (video), `/api/upload_photos` or `/api/upload_text`.
  - Captions per platform are sent as `<platform>_title`.
  - An `Idempotency-Key` header stops a retry from posting twice.
  - Without the key, platforms are simulated. The sidebar shows how many platforms are live.
- **Bluesky direct** (optional): if `BLUESKY_HANDLE` and `BLUESKY_APP_PASSWORD` are set, Bluesky posts through its own API instead of Upload-Post.
- **Storage:** Supabase (posts in Postgres, files in Storage) when its keys are set. Otherwise a local `data/` folder.

## Run it
```bash
cd prototype
npm install
cp .env.example .env.local   # then add your Bluesky handle + App Password
npm run dev                  # open http://localhost:3000
```
Create the Bluesky App Password at bsky.app → Settings → Privacy and security → App passwords.
Never use your main Bluesky password here.

## How it's organized
- `lib/platforms.ts`: each platform's rules and the validation checks.
- `lib/adapters.ts`: one publish function per platform, all with the same shape.
- `lib/store.ts`: storage (Supabase, or a local file). Claiming a due post is a single safe database step, so a post can't go out twice.
- `lib/runner.ts`: publishes the posts that are due.
- `app/api/posts`: create (post now or schedule), list and cancel.
- `app/api/cron`: publishes due posts. The open page calls it every 30 seconds; on Vercel, a cron service calls it.
- `app/api/uploads`: gives the browser a place to upload each file. With Supabase, files go straight from the browser to Storage, which avoids Vercel's ~4.5 MB request limit.
- `app/create/page.tsx` + `components/composer/*`: the Create screen. `app/calendar/page.tsx`: the calendar.
- `supabase/schema.sql`: run once in the Supabase SQL Editor. It creates the `posts` table and the public `media` storage bucket.
- `app/page.tsx`: the editor screen.

## Next steps (Benchmarks 2–3)
1. Sign up for Upload-Post, create a Profile, connect your social accounts, then set `UPLOAD_POST_API_KEY` and `UPLOAD_POST_USER`.
2. Deploy to Vercel. Add the Supabase keys and `CRON_SECRET` as environment variables, then point a cron service at `/api/cron` every minute.
   Vercel's free plan only runs its own cron jobs once a day, so use cron-job.org (free), or Vercel Pro.
3. Logins, so other creators can connect their own accounts.

## Known issues
- The Upload-Post adapter was tested against a mock server that copies its documented request and response format, not with a real key yet.
- If Upload-Post takes over 59 seconds (large videos), it finishes in the background. The post is then marked sent, with a `pending` request id, and its final status isn't checked yet.
- The Supabase upload path hasn't been tested against a real project yet. The local path has been tested in a browser.
- Supabase's free plan caps files at 50 MB (`MAX_UPLOAD_MB`). Long 4K videos will need Pro or compression.
- `npm audit` flags `zod`, a library that Bluesky's official SDK depends on (even the latest SDK).
It's low risk while the app only runs on your own computer. Re-check before going public.
