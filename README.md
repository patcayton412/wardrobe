# Wardrobe

A digital wardrobe for you and your friends. Each person has a separate, private account.

- **Clothes:** Photograph each item. The app makes a flat, evenly lit picture of it and keeps your own photo. If a picture is not right, you can make another version and pick the one you prefer.
- **Wardrobes:** Group clothes by feeling, season or anything else. One item can be in several wardrobes.
- **Outfits:** Flip through your clothes piece by piece, or shuffle them, and save the outfits you like.

## Setup

You need three accounts, and all setup happens in a web browser. You do not need to install anything.

| Service | What it does | Cost |
| --- | --- | --- |
| [Supabase](https://supabase.com) | Stores logins, clothes and photos | Free plan: 1 GB of files. It pauses after about a week without use, and you restart it from its website. |
| [Google AI Studio](https://aistudio.google.com) | Makes the flat pictures | About $0.034 per picture (checked December 2026). It has no free allowance, so it needs a payment method. |
| [Vercel](https://vercel.com) | Runs the website | Free Hobby plan, for personal use |

While you set up, keep a private note with the values marked **copy** below.

### 1. Supabase

1. Create an account and a new project. Any name works. Save the database password it gives you.
2. Open **SQL Editor**. Paste in everything from [`supabase/schema.sql`](supabase/schema.sql) and press **Run**. Do this once. It should report success.
3. Open **Authentication**, then **Sign In / Providers**, and turn off **Allow new users to sign up**. The app creates accounts itself after it checks your invite code.
4. Press **Connect** at the top and **copy** the project URL. It looks like `https://something.supabase.co`.
5. Open **Settings**, then **API Keys**. **Copy** the publishable key (`sb_publishable_…`) and the secret key (`sb_secret_…`).

### 2. Google AI Studio

1. Sign in, open **API keys** and create a key. **Copy** it.
2. Set up billing for that key when the site asks. Set a monthly spending limit there if it offers one.

You can skip this step at first. The app then shows your own photos, and you can make flat pictures later.

### 3. Vercel

1. Sign in with GitHub, choose **Add New**, then **Project**, and import this repository.
2. Under **Environment Variables**, add these names and paste in your values:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key |
   | `SUPABASE_SECRET_KEY` | Supabase secret key |
   | `INVITE_CODE` | A phrase you make up, at least 12 characters |
   | `GEMINI_API_KEY` | Google key |

3. Press **Deploy**. Vercel gives you the web address of your app.
4. Open the address on your phone, choose **I have an invite code**, and create your account. To invite a friend, send them the address and the code.

If you change a value in Vercel later, redeploy the app so that it takes effect.

The secret key, the Google key and the invite code must never go into this repository, a chat or an email to a group. The two keys give access to everyone's data and to your Google billing.

## Spending limit

By default the app makes at most 60 flat pictures per person and 300 in total each calendar month, which is about $10 at the price above. To change this, set `MONTHLY_EDITS_PER_PERSON` and `MONTHLY_EDITS_TOTAL` in Vercel.

## Who can see what

People using the app can only reach their own clothes, photos, wardrobes and outfits. Whoever owns the Supabase project can see everything stored in it. To make a flat picture, the app sends that one photo to Google.

## If a friend forgets their password

The app does not send email. Run this in the Supabase **SQL Editor** with their email address and a temporary password, then ask them to change it on the app's Account page:

```sql
update auth.users
set encrypted_password = extensions.crypt('temporary-password', extensions.gen_salt('bf'))
where email = 'friend@example.com';
```

## For developers

The app uses Next.js, Supabase and Google's Gemini image model. Copy `.env.example` to `.env.local`, fill it in, then run `npm install` and `npm run dev`.

- `npm test` checks the mix-and-match rules.
- `npm run typecheck` checks types.
- `node --env-file=.env.local tests/privacy.mjs` checks that accounts cannot reach each other's data. Use a test Supabase project, because it creates and deletes accounts.
