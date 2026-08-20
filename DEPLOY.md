# 🚀 LUCIAN CORE — Deployment Guide (5 minutes)

This file is your quick-start for going from zip → GitHub → Vercel → live site.

For full feature docs, see [`README.md`](./README.md).

---

## Step 1 — Unzip the project

Unzip `lucian-core.zip` somewhere on your computer. You should see:

```
lucian-core/
├── prisma/schema.prisma
├── public/
├── scripts/seed-admin.js
├── src/
├── .env.example
├── .gitignore
├── README.md         ← full feature documentation
├── DEPLOY.md         ← this file
├── package.json
├── next.config.ts
├── tailwind.config.ts
└── tsconfig.json
```

---

## Step 2 — Push to GitHub

1. Go to https://github.com/new
2. Create a new repository named `lucian-core` (or whatever you like)
3. **Do NOT add a README or .gitignore** — the project already has them
4. In your terminal, `cd` into the unzipped folder and run:

```bash
git init
git add .
git commit -m "Initial commit: LUCIAN CORE"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/lucian-core.git
git push -u origin main
```

> 💡 If you don't have git set up: `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"` first.

---

## Step 3 — Get a free PostgreSQL database from Neon

1. Go to https://neon.tech → **Sign up** (free, no credit card)
2. Click **New Project** → name it `lucian-core` → pick a region close to you
3. On the project dashboard, find the **Connection string** — it looks like:
   ```
   postgresql://neondb_owner:AbCdEf123456@ep-quiet-math-123456.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
4. Copy this string. You'll paste it into Vercel in Step 5.

---

## Step 4 — Switch Prisma to PostgreSQL

Open `prisma/schema.prisma` and change **one line**:

```prisma
datasource db {
  provider = "postgresql"     // ← was "sqlite"
  url      = env("DATABASE_URL")
}
```

Commit and push:

```bash
git add prisma/schema.prisma
git commit -m "Switch to PostgreSQL for production"
git push
```

---

## Step 5 — Deploy to Vercel

1. Go to https://vercel.com/new
2. **Import** your `lucian-core` GitHub repository
3. Vercel auto-detects Next.js — leave Framework Preset as **Next.js**
4. **DO NOT click Deploy yet** — first expand **Environment Variables** and add these:

| Name | Value |
|------|-------|
| `DATABASE_URL` | *Paste your Neon connection string from Step 3* |
| `NEXTAUTH_SECRET` | Generate one: open a terminal and run `openssl rand -base64 32`, paste the output |
| `NEXTAUTH_URL` | Leave blank for now — Vercel sets it automatically (or set to your final URL after first deploy) |
| `ADMIN_USERNAME` | `LUCIAN111` (or your choice) |
| `ADMIN_PASSWORD` | `1975@Death` (or a stronger password — your choice) |
| `ADMIN_EMAIL` | `admin@yourdomain.com` (your real email) |
| `APP_NAME` | `LUCIAN CORE` |
| `APP_ENV` | `production` |

> 💡 Make sure to set these for **all environments** (Production, Preview, Development).

5. Click **Deploy**. Wait ~2-3 minutes for the build to finish.

---

## Step 6 — Push the database schema to Neon

After Vercel finishes building, open a terminal on your computer (in the project folder) and run:

```bash
# Install dependencies if you haven't already
npm install

# Push the schema to your Neon database
DATABASE_URL="paste-your-neon-connection-string-here" npx prisma db push
```

You should see: `🚀 Your database is now in sync with your Prisma schema.`

---

## Step 7 — Seed the admin user

In the same terminal:

```bash
DATABASE_URL="paste-your-neon-connection-string-here" \
ADMIN_USERNAME="LUCIAN111" \
ADMIN_PASSWORD="1975@Death" \
ADMIN_EMAIL="admin@yourdomain.com" \
node scripts/seed-admin.js
```

You should see:
```
→ Seeding admin user: LUCIAN111
  ✓ Created admin user. id: ...
  ✓ Created flag: vector_studio
  ✓ Created flag: paper_trading
  ...
✅ Seed complete. You can now sign in at your deployed URL with:
   Username: LUCIAN111
   Password: 1975@Death
```

---

## Step 8 — Sign in to your live site 🎉

1. Open your Vercel URL (something like `https://lucian-core-abc123.vercel.app`)
2. Sign in with:
   - **Username**: `LUCIAN111`
   - **Password**: `1975@Death`
3. You're in! Explore all 7 modules, create users via registration, manage everything from the Admin tab.

---

## Troubleshooting

### "Prisma can't reach database"
- Double-check `DATABASE_URL` is set in Vercel env vars
- Make sure it ends with `?sslmode=require`
- Make sure you ran `prisma db push` against the same Neon database

### "NEXTAUTH_URL error"
- After first deploy, go to Vercel → Project → Settings → Environment Variables
- Set `NEXTAUTH_URL` to your final Vercel URL (e.g. `https://lucian-core.vercel.app`)
- Redeploy

### "Admin login fails"
- Make sure you ran `node scripts/seed-admin.js` against your production database
- The script is idempotent — safe to run multiple times

### "Module not showing in sidebar"
- Sign in as admin → Settings → Module Visibility → toggle on
- Or check Admin → Features → make sure the feature flag is enabled

### Local dev
- Keep `provider = "sqlite"` and `DATABASE_URL="file:./dev.db"` in `.env`
- Run `npm install` then `npm run dev`
- Visit http://localhost:3000
- Run `node scripts/seed-admin.js` once to create the local admin

---

Need more? See the full [`README.md`](./README.md).
