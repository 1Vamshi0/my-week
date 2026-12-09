# my week

A small installable app with three channels: **I classes**, **II mess** and **III due**.
It reads the weekly timetable and mess menu emails from your GLIM Gmail, and keeps your assignment deadlines.

```
phone / laptop  ──►  Vercel (this repo)
                      ├─ the app (React + Vite, installable, works offline)
                      └─ /api   sync: Gmail API ──► parse .xlsx / .pdf ──► Supabase
                                data, assignments: Supabase only (fast)
```

- Opening the app shows the copy saved on the device straight away, then quietly fetches the latest from Supabase.
- Gmail is only read when you press **sync**. Emails that were already read are skipped, so a sync with nothing new is quick.
- The app keeps the last 3 timetable and menu emails and shows the one whose dates cover the day you pick. Next week's shows up under **next wk** until its Monday.

## 1. Run it locally

```
npm install
npm run test:parse                       # parses the samples in test/fixtures
npm run test:parse -- "C:\path\to\real timetable.xlsx"
```

The mess sample is a real menu PDF. The timetable sample is made-up data in the real layout, so try a real timetable file once.

## 2. Supabase (database)

1. Create a free project at supabase.com.
2. SQL editor: paste `supabase/schema.sql` and run it.
3. Project Settings > API: copy the **Project URL** and the **service_role** key.

## 3. Google (one-time sign-in)

You already made the `my-week` Cloud project (Internal, Gmail API on, a Web client with
`https://developers.google.com/oauthplayground` as a redirect URI). Now get a refresh token:

1. Open https://developers.google.com/oauthxplayground
2. Gear icon (top right): tick **Use your own OAuth credentials**, paste the client ID and secret.
3. Left panel, "Input your own scopes": `https://www.googleapis.com/auth/gmail.readonly`, then **Authorize APIs**.
4. Sign in with your GLIM account and allow it.
5. **Exchange authorization code for tokens**. Copy the **Refresh token**.

Keep the client secret and refresh token private: together they can read your mail. They only ever go into Vercel's environment variables, never into the code.

## 4. GitHub

Create an empty **private** repo called `my-week` on github.com (no README), then in this folder:

```
git init
git add .
git commit -m "my week: first version"
git branch -M main
git remote add origin https://github.com/<your-username>/my-week.git
git push -u origin main
```

## 5. Vercel

1. vercel.com > Add New > Project > import `my-week`. Framework: Vite (detected).
2. Environment Variables: add everything in `.env.example`.
3. Deploy. Every `git push` deploys again.

## 6. On your phone

1. Open your Vercel link, paste your `APP_KEY`, press **connect**, then **sync**.
2. Install it: Android Chrome > menu > **Install app**. iPhone Safari > Share > **Add to Home Screen**.

## Changing things

| What | Where |
|---|---|
| Mess timings (not in the PDF) | `src/config.js` |
| Which emails are read | `lib/config.js` (Gmail search strings) |
| Your section | tap **change** at the bottom of the classes list |
| Colours, keys, sizes | `src/styles.css` |

Local development with the API: `npx vercel link`, `npx vercel env pull .env.local`, then `npx vercel dev`.

## If something goes wrong

- **"The app key is wrong"**: the key on the phone doesn't match `APP_KEY` in Vercel.
- **"Google sign-in failed"**: the refresh token was revoked. Do step 3 again and update `GOOGLE_REFRESH_TOKEN`.
- **A menu or timetable looks off**: download the attachment and run `npm run test:parse -- <file>` to see what the parser reads.
