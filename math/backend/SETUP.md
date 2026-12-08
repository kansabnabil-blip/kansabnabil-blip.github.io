# Setup guide: Supabase + Cloudflare R2

The site works in **demo mode** until you finish these steps.
Total time: about 20 minutes. Everything is free.

```
Student's browser ──► GitHub Pages (the site: math/)
        │
        ├──► Supabase  : admin login + list of files (title, level, branch…)
        └──► Cloudflare Worker ──► R2 bucket : the PDF files themselves
```

- **Students** read the list from Supabase and open/download PDFs through the Worker. No account needed.
- **You (admin)** log in with Supabase. The Worker accepts an upload or a delete only after Supabase confirms you are an admin.

---

## Part A: Supabase (login + database)

1. Open your Supabase project (organization → project you created).
2. **Create the tables:** left menu → **SQL Editor** → **New query** → paste the whole file
   `math/backend/supabase/schema.sql` → **Run**. You should see "Success".
3. **Close public sign-ups** (only you may have an account):
   **Authentication → Sign In / Providers → Email** → turn **off** "Allow new users to sign up" → Save.
4. **Create your admin account:**
   **Authentication → Users → Add user → Create new user** → your email + a **strong password** →
   tick **Auto Confirm User** → Create.
5. **Make that account an admin:** SQL Editor → new query → run (with your email):
   ```sql
   insert into public.admins (user_id)
     select id from auth.users where email = 'YOUR_EMAIL_HERE'
     on conflict do nothing;
   ```
6. **Copy 2 values** from **Project Settings → API Keys** (or **Data API**):
   - **Project URL**: `https://xxxxxxxx.supabase.co`
   - **anon / publishable key**: starts with `eyJ…` or `sb_publishable_…`

   ⚠️ Never use the **service_role / secret** key anywhere in this project.

---

## Part B: Cloudflare (R2 storage + Worker)

1. Create a free account at **dash.cloudflare.com**.
2. **Payment method** (needed to turn on R2, you pay $0 under 10 GB):
   **Manage Account → Billing → Payment methods → Add** → PayPal.
3. **Turn on R2:** left menu **R2 Object Storage** → follow the steps to activate R2 (free plan).
4. **Create the bucket:** R2 → **Create bucket** → name: `nabil-math-files` → location: Automatic → Create.
   Keep it **private** (do not enable public access: the Worker serves the files).
5. **Create the Worker:** left menu **Workers & Pages → Create → Create Worker** →
   name: `nabil-math-files` → **Deploy**.
6. **Paste the code:** open the Worker → **Edit code** → delete everything → paste the whole file
   `math/backend/worker/worker.js` → **Deploy**.
7. **Connect the bucket:** Worker → **Settings → Bindings → Add → R2 bucket** →
   Variable name: `BUCKET` → bucket: `nabil-math-files` → Save.
8. **Add the variables:** Worker → **Settings → Variables and Secrets → Add** (type: Text):

   | Name | Value |
   |---|---|
   | `SUPABASE_URL` | your Project URL from A.6 |
   | `SUPABASE_ANON_KEY` | your anon / publishable key from A.6 |
   | `ALLOWED_ORIGINS` | `https://kansabnabil-blip.github.io` |
   | `MAX_UPLOAD_MB` | `50` |

   Then **Deploy** again if Cloudflare asks.
9. **Copy the Worker URL**, e.g. `https://nabil-math-files.yourname.workers.dev`.
   Open it in your browser: you should see `{"ok":true,"service":"math-library-files"}`.

---

## Part C: Connect the site

Edit `math/config.js` and fill the 3 values:

```js
supabaseUrl: "https://xxxxxxxx.supabase.co",
supabaseAnonKey: "eyJ… or sb_publishable_…",
workerUrl: "https://nabil-math-files.yourname.workers.dev",
```

These 3 values are **safe to be public**: the security comes from the database rules
(RLS) and the Worker's admin check, not from hiding them.

Commit and push to the branch that GitHub Pages publishes. The site is at:
**https://kansabnabil-blip.github.io/math/**

The orange "demo mode" bar disappears once the 3 values are filled.

---

## Part D: Test it

1. Open the site → **⚿ دخول المشرف** → your email + password → the admin panel appears.
2. Drag a PDF in, fill the title, level, branch and type → **رفع الملف**.
3. Click **قراءة** (opens the PDF) and **تحميل** (downloads it).
4. Open the site in a private window: no admin panel, no delete buttons. That's the student view.
5. Delete the test file with **✕**.

---

## Problems?

| Symptom | Fix |
|---|---|
| "البريد أو كلمة المرور غير صحيحة" | Check the user exists in Authentication → Users and is confirmed. |
| "هذا الحساب ليس حساب مشرف" | Run the `insert into public.admins …` line from A.5 with the right email. |
| Upload fails with a CORS / network error | `ALLOWED_ORIGINS` must be exactly `https://kansabnabil-blip.github.io` (no `/` at the end). To test from your computer, add `,http://localhost:8000`. |
| Upload fails "auth check failed" | `SUPABASE_URL` / `SUPABASE_ANON_KEY` in the Worker are wrong. |
| Upload fails "admins only" | Your account is not in `public.admins` (step A.5). |
| List of files does not load | `supabaseUrl` / `supabaseAnonKey` in `config.js` are wrong, or schema.sql was not run. |
| Supabase project "paused" | Free projects pause after 7 days without visits: Supabase dashboard → **Restore project**. Files in R2 are not affected. |

## Limits (free)

- **Cloudflare R2:** 10 GB of PDFs, downloads are free and unlimited, 100,000 Worker requests per day.
- **Supabase:** 500 MB database (only titles and dates, so plenty).
