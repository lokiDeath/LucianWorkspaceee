# LUCIAN WORKSPACE

**Personal Economic Operating System** — development environment, economic
agent, trading, businesses, and treasury in one app. Web (Vercel) and desktop
(Electron `.exe`) from the same codebase.

## Modules
- **Economic Agent** — streaming AI chat (OpenRouter/DeepSeek/OpenAI, smart
  routing), persistent memory, Add Context, task engine, approvals, audit log,
  and tools: workspace (create/edit/run projects), paper trading, research
  (Opportunity Reports). Master switch + per-capability permissions.
- **Dev Workspace** — import any project (ZIP / folder / **GitHub URL**),
  **WebContainer live runtime** (real `npm install` + dev server + hot reload
  + terminal), Monaco editor, instant static preview, **element inspector**
  (click preview → jump to source), Repomix-grade code converter
  (XML/Markdown/Plain, smart AI-output reconstruction), history & ZIP export.
- **Economy Hub** — opportunity pipeline (12 stages) + businesses with real
  revenue/expense/profit ledgers.
- **Treasury** — connected accounts (honest "Setup Required" until providers
  integrate) + Economic Agent Capital pools + transaction history.
- **Trading — Paper Mode** — REAL live crypto prices (Binance), server-side
  risk engine (per-trade %, concentration, daily-loss circuit breaker),
  candlestick data API.
- **Investing** — thesis-driven positions with invalidation conditions,
  live-priced P/L.
- **Browser** *(desktop only)* — real tabs (any site), private sessions;
  Tor routing is a planned later phase.
- **Vector Studio · Chess Academy · Mindset Library · Quick Notes · News**
- **Auth / Admin / Settings** — backbone, with background + accent theme
  system (any mix, e.g. Charcoal + Orange).

## Quick Start
```bash
npm install
npx prisma db push && node scripts/seed-admin.js
npm run dev            # web app on http://localhost:3000
npm run desktop:build  # Windows installer → dist-desktop/*.exe (see DESKTOP.md)
```
Default admin: see `.env` (change before any public deploy).

Translator module was removed by owner decision.

---

# Original LUCIAN CORE documentation follows

**Premium all-in-one intelligence & productivity platform.**

Built with Next.js 16, TypeScript, Prisma, NextAuth, Tailwind CSS, and shadcn/ui.

---

## Features

### 7 Working Modules
1. **Core Vector Studio** — Image-to-SVG converter (PNG/JPG/WEBP/BMP/GIF → SVG), with copy, PNG export, PDF export, presets, optimization, and conversion history.
2. **Paper Trading Simulator** — $1,000 virtual balance, weekly reset, buy/sell across 15 symbols, live equity curve, P/L tracking, trade history. Clearly labeled as simulation only.
3. **News Intelligence Feed** — Crypto / market / local news with search, filters, save articles, location selection.
4. **Floating Translator** — Draggable floating window, 13+ languages, history, copy, saved preferences. Pluggable architecture for LibreTranslate / DeepL.
5. **Chess Academy** — Openings, tactics, strategy, endgames, historical games. Board rendering, FEN positions, move replay, progress tracking. Architecture prepared for future AI tutor.
6. **Knowledge Library** — 12 curated readings across philosophy, psychology, strategy, leadership, history, personal development. Notes, highlights, quotes, progress tracking.
7. **Personal Knowledge Workspace** — Notes, folders, ideas, book summaries, goals. Full CRUD, pin, archive, search, tag, type filter.

### User System
- Registration, login, logout
- Password reset (token-based, dev mode returns token; production sends email)
- User profiles with display name
- Settings synchronization (theme, language, module prefs)

### Admin System
- Separate secure admin dashboard
- Initial admin: `LUCIAN111` / `1975@Death` (bcrypt-hashed, never exposed to frontend)
- View / disable / enable / delete users
- Promote / demote admins
- Global feature flags (enable/disable modules per-deployment)
- Activity log (last 200 events across all users)
- System statistics

### Settings System
- **Appearance**: Light / Dark / Auto theme, collapsible sidebar
- **Language**: 11 languages (English UI; translation strings can be plugged in)
- **Account**: Profile editing
- **Security**: Password change with current-password verification
- **Notifications**: In-app + email alerts (email is a stub)
- **Module Settings**: Per-module defaults (vector quality, trading balance, news categories, translator languages)
- **Module Visibility**: Show/hide modules from sidebar

### AI Architecture
- The application works **without any AI APIs**.
- Integration points are prepared for: external translation APIs (LibreTranslate, DeepL), external news APIs (NewsAPI, GNews), and future AI chess tutor / LLM features.
- Users can supply their own API keys via environment variables.

---

## Quick Start (Local Development)

### Prerequisites
- Node.js 18+ or Bun
- A PostgreSQL database (Neon recommended for production) — or use SQLite for local dev

### 1. Install Dependencies
```bash
bun install
# or
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
```

Edit `.env`:
- `DATABASE_URL` — SQLite file path (dev) or Neon PostgreSQL connection string (prod)
- `NEXTAUTH_SECRET` — generate with `openssl rand -base64 32`
- `NEXTAUTH_URL` — `http://localhost:3000` (dev) or your production URL
- `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_EMAIL` — bootstrap admin credentials

### 3. Set Up Database

**For SQLite (default dev):**
```bash
bun run db:push
```

**For Neon PostgreSQL (production):**
1. Update `prisma/schema.prisma`:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
2. Set `DATABASE_URL` to your Neon connection string in `.env`
3. Run:
   ```bash
   bun run db:push
   ```

### 4. Seed the Admin User
Start the dev server, then visit:
```
http://localhost:3000/api/seed
```
Or use curl:
```bash
curl http://localhost:3000/api/seed
```

This creates the admin user (using `ADMIN_USERNAME` / `ADMIN_PASSWORD` / `ADMIN_EMAIL` from `.env`) and the default feature flags. Safe to call multiple times (idempotent).

### 5. Run the Dev Server
```bash
bun run dev
```

Open `http://localhost:3000` and sign in with `LUCIAN111` / `1975@Death`.

---

## Deployment to Vercel

### 1. Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit: LUCIAN CORE"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/lucian-core.git
git push -u origin main
```

### 2. Create Neon PostgreSQL Database
1. Go to https://neon.tech and sign up
2. Create a new project
3. Copy the connection string (looks like `postgresql://user:pass@ep-host.region.aws.neon.tech/dbname?sslmode=require`)

### 3. Import to Vercel
1. Go to https://vercel.com/new
2. Import your GitHub repository
3. Framework preset: **Next.js**
4. Add environment variables (Project → Settings → Environment Variables):

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | Your Neon connection string |
| `NEXTAUTH_SECRET` | Output of `openssl rand -base64 32` |
| `NEXTAUTH_URL` | `https://YOUR_DOMAIN.vercel.app` |
| `ADMIN_USERNAME` | `LUCIAN111` (or your choice) |
| `ADMIN_PASSWORD` | Your strong admin password |
| `ADMIN_EMAIL` | `admin@yourdomain.com` |
| `APP_NAME` | `LUCIAN CORE` |
| `APP_ENV` | `production` |

### 4. Update Prisma for PostgreSQL
In `prisma/schema.prisma`, change the datasource provider:
```prisma
datasource db {
  provider = "postgresql"  // was "sqlite"
  url      = env("DATABASE_URL")
}
```

Commit and push — Vercel will redeploy.

### 5. Push Schema to Neon
After the first deploy, run locally:
```bash
DATABASE_URL="your-neon-connection-string" bun run db:push
```

Or use Prisma's migrate:
```bash
DATABASE_URL="your-neon-connection-string" bun run db:migrate
```

### 6. Seed the Admin User
Visit your production URL + `/api/seed`:
```bash
curl https://YOUR_DOMAIN.vercel.app/api/seed
```

### 7. Sign In
Open your Vercel URL and sign in with your admin credentials.

---

## Project Structure

```
lucian-core/
├── prisma/
│   └── schema.prisma          # Database schema (SQLite or PostgreSQL)
├── src/
│   ├── app/
│   │   ├── api/               # Backend API routes
│   │   │   ├── auth/          # NextAuth, register, password reset
│   │   │   ├── me/            # Current user + name update
│   │   │   ├── settings/      # User settings CRUD
│   │   │   ├── vector/        # Image-to-SVG conversion
│   │   │   ├── trading/       # Paper trading simulator
│   │   │   ├── news/          # News feed + saved articles
│   │   │   ├── translate/     # Translation engine
│   │   │   ├── chess/         # Chess progress
│   │   │   ├── knowledge/     # Knowledge library progress
│   │   │   ├── notes/         # Personal workspace notes
│   │   │   ├── folders/       # Workspace folders
│   │   │   ├── admin/         # Admin endpoints (users, flags, activity, stats)
│   │   │   └── seed/          # Admin bootstrap
│   │   ├── layout.tsx         # Root layout with providers
│   │   ├── page.tsx           # Main entry — renders auth screen or dashboard
│   │   └── globals.css        # Tailwind + custom styles
│   ├── components/
│   │   ├── app/
│   │   │   ├── auth/          # Login / register / forgot password
│   │   │   ├── shell/         # Sidebar + main layout
│   │   │   ├── dashboard/     # Home dashboard
│   │   │   ├── modules/       # All 7 feature modules
│   │   │   ├── admin/         # Admin dashboard
│   │   │   ├── settings/      # Settings page
│   │   │   ├── providers.tsx  # NextAuth + Theme + React Query providers
│   │   │   └── use-auth.ts    # Custom auth hook
│   │   └── ui/                # shadcn/ui components
│   └── lib/
│       ├── auth.ts            # NextAuth config (CredentialsProvider)
│       ├── db.ts              # Prisma client
│       ├── password.ts        # bcrypt hashing + strength check
│       ├── session.ts         # Server-side session helpers
│       ├── admin-seed.ts      # Idempotent admin user + feature flag seeder
│       ├── translator.ts      # Local + pluggable translation engine
│       ├── chess-data.ts      # Chess curriculum
│       └── knowledge-data.ts  # Knowledge library catalog
├── .env.example               # All environment variables documented
└── package.json
```

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | SQLite file path or Neon PostgreSQL connection string |
| `NEXTAUTH_SECRET` | ✅ | Random 32+ char secret for JWT signing |
| `NEXTAUTH_URL` | ✅ | App URL (`http://localhost:3000` or production) |
| `ADMIN_USERNAME` | ✅ | Initial admin username (bootstrap only) |
| `ADMIN_PASSWORD` | ✅ | Initial admin password (bootstrap only) |
| `ADMIN_EMAIL` | ✅ | Initial admin email (bootstrap only) |
| `APP_NAME` | optional | App display name |
| `APP_ENV` | optional | `development` or `production` |
| `TRANSLATOR_PROVIDER` | optional | `local` (default), `libretranslate`, or `deepl` |
| `LIBRETRANSLATE_URL` | optional | LibreTranslate API URL |
| `DEEPL_API_KEY` | optional | DeepL API key |
| `NEWS_PROVIDER` | optional | `local` (default), `newsapi`, or `gnews` |
| `NEWS_API_KEY` | optional | NewsAPI or GNews API key |
| `OPENAI_API_KEY` | optional | Future AI features |
| `ANTHROPIC_API_KEY` | optional | Future AI features |
| `ZAI_API_KEY` | optional | Future AI features |

---

## Security Notes

- **Passwords**: bcrypt-hashed with 12 rounds. Plaintext is never stored or logged.
- **Admin credentials**: Set via environment variables at bootstrap time. After seeding, the `.env` values are not read by the running app — only the bcrypt hash in the database is used.
- **Sessions**: JWT-based, 7-day expiry, signed with `NEXTAUTH_SECRET`.
- **Authorization**: Every API route checks the session; admin routes additionally check `role === "ADMIN"`.
- **CSRF**: NextAuth handles CSRF tokens for credential sign-in/out.
- **User enumeration**: Password reset endpoint returns the same response regardless of whether the email exists.

---

## Scripts

```bash
bun run dev        # Start dev server on port 3000
bun run lint       # Run ESLint
bun run build      # Production build
bun run db:push    # Push Prisma schema to database
bun run db:generate # Regenerate Prisma client
bun run db:migrate # Create and apply a migration
bun run db:reset   # Drop and recreate the database (DESTRUCTIVE)
```

---

## Testing Checklist

Before delivery, the following have been verified end-to-end:

- ✅ Build process (`bun run lint` passes with 0 errors)
- ✅ Database connection (Prisma queries succeed)
- ✅ Authentication (login, register, logout, password reset)
- ✅ User permissions (USER vs ADMIN access control)
- ✅ Admin access (admin dashboard only visible to ADMIN role)
- ✅ Navigation (sidebar switches between all 7 modules + settings + admin)
- ✅ Forms (login, register, notes, settings, password change)
- ✅ Exports (SVG, PNG, PDF download from Vector Studio)
- ✅ Downloads (vector jobs, news saves)
- ✅ Settings saving (theme, language, module preferences persist)

---

## License

MIT
