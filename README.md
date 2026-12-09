# my week

A small installable app with three channels: **I classes**, **II mess** and **III due**.
It reads the weekly timetable and mess menu emails from your GLIM Gmail, and keeps your assignment deadlines.

```
phone / laptop  ──►  Vercel (your copy of this repo)
                      ├─ the app (React + Vite, installable, works offline)
                      └─ /api   sync: Gmail API ──► parse .xlsx / .pdf ──► Supabase
                                data, assignments: Supabase only (fast)
```

- Opening the app shows the copy saved on the device straight away, then quietly fetches the latest from Supabase.
- Gmail is only read when you press **sync**. Emails that were already read are skipped, so a sync with nothing new is quick.
- The app keeps the last 3 timetable and menu emails and shows the one whose dates cover the day you pick. Next week's shows up under **next wk** until its Monday.

Everyone runs their own copy: your own database, your own Google sign-in, your own Vercel link. Nothing is shared with whoever made the repo. Setup takes about 30 minutes and everything used here is free.

## What you need

- Your GLIM Google account (the one that gets the timetable and mess emails)
- A GitHub account
- A free [Supabase](https://supabase.com) account
- A free [Vercel](https://vercel.com) account (sign in with GitHub)

## 1. Get your own copy of the code

On GitHub, open this repo and press **Fork** (or **Use this template** if you see it). Keep your copy **private**.

If the emails you get come from a different mailing list than `pgdm28c@greatlakes.edu.in`, open `lib/config.js` in your copy and change the two search strings to match. You can test a search by pasting it into the Gmail search bar first.

## 2. Supabase (the database)

1. Create a new project at supabase.com. Any name and region.
2. Open **SQL Editor**, paste everything in `supabase/schema.sql`, and press **Run**.
3. Open **Project Settings > API** and copy two things:
   - **Project URL**, which becomes `SUPABASE_URL`
   - the **service_role** key (under "Project API keys", press reveal), which becomes `SUPABASE_SERVICE_ROLE_KEY`

The service_role key can read and change everything in your database, so keep it private. It only goes into Vercel.

## 3. Google (lets the app read your mail)

### 3a. Make a Google Cloud project

1. Go to [console.cloud.google.com](https://console.cloud.google.com), signed in with your GLIM account.
2. Create a new project, for example `my-week`.
3. **APIs & Services > Library**: search **Gmail API** and press **Enable**.
4. **APIs & Services > OAuth consent screen**: user type **Internal**, app name `my week`, your email for the contact fields. Save.
5. **APIs & Services > Credentials > Create credentials > OAuth client ID**:
   - Application type: **Web application**
   - Authorised redirect URIs: add `https://developers.google.com/oauthplayground`
   - Create, then copy the **Client ID** (`GOOGLE_CLIENT_ID`) and **Client secret** (`GOOGLE_CLIENT_SECRET`).

### 3b. Get a refresh token

1. Open [developers.google.com/oauthplayground](https://developers.google.com/oauthplayground).
2. Gear icon (top right): tick **Use your own OAuth credentials** and paste your client ID and secret.
3. In the left panel, under "Input your own scopes", type `https://www.googleapis.com/auth/gmail.readonly` and press **Authorize APIs**.
4. Sign in with your GLIM account and allow it.
5. Press **Exchange authorization code for tokens** and copy the **Refresh token** (`GOOGLE_REFRESH_TOKEN`).

The app can only read mail, never send or delete. Still, the client secret and refresh token together can read your inbox, so keep them private. They only go into Vercel, never into the code or a message.

## 4. Vercel (puts it online)

1. vercel.com > **Add New > Project** > import your copy of `my-week`. Framework: Vite (detected on its own).
2. Under **Environment Variables**, add these five:

   | Name | Value from |
   |---|---|
   | `GOOGLE_CLIENT_ID` | step 3a |
   | `GOOGLE_CLIENT_SECRET` | step 3a |
   | `GOOGLE_REFRESH_TOKEN` | step 3b |
   | `SUPABASE_URL` | step 2 |
   | `SUPABASE_SERVICE_ROLE_KEY` | step 2 |

3. Press **Deploy**. From now on, every push to your copy deploys again.

## 5. On your phone

1. Open your Vercel link and press **sync**. The first sync takes a few seconds.
2. Install it:
   - Android, Chrome: menu ⋮ > **Install app**
   - iPhone, Safari: Share > **Add to Home Screen**
3. If you're not in section 1, tap **change** at the bottom of the classes list to pick yours.

Keep your Vercel link to yourself. Anyone who has it can see your timetable, menu and assignments, and press sync (they still can't see your emails).

## Changing things

| What | Where |
|---|---|
| Your section | tap **change** at the bottom of the classes list |
| Which emails are read | `lib/config.js` (Gmail search strings) |
| Mess timings (not in the PDF) | `src/config.js` |
| Colours, keys, sizes | `src/styles.css` |

## Running it on a computer (optional)

```
npm install
npm run test:parse                       # parses the samples in test/fixtures
npm run test:parse -- "C:\path\to\a real timetable.xlsx"
```

To run the whole thing locally with the API: `npx vercel link`, `npx vercel env pull .env.local`, then `npx vercel dev`. `.env.local` holds your keys and is never committed.

## If something goes wrong

- **"Google sign-in failed"** when syncing: the refresh token expired or was revoked. Do step 3b again and replace `GOOGLE_REFRESH_TOKEN` in Vercel, then redeploy.
- **Sync finds nothing**: paste the search strings from `lib/config.js` into Gmail. If Gmail finds nothing either, change them to match your emails.
- **A menu or timetable looks off**: download the attachment and run `npm run test:parse -- <file>` to see what the parser reads.
- **Something else**: in Vercel, open the project > **Logs** and press sync again to see the error.
