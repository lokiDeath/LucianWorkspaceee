# LUCIAN WORKSPACE — Desktop App

The desktop version wraps the exact same app in Electron: one codebase, two
targets (web on Vercel, desktop `.exe` on Windows).

## Build the installer

```bash
npm run desktop:build
```

This runs `next build` (standalone server bundle) and then `electron-builder`,
producing:

```
dist-desktop/LUCIAN WORKSPACE Setup 1.0.0.exe
```

Copy that installer to ANY Windows PC — double-click, install, desktop icon.
No Node, no terminal, no browser required on the target machine.

## What the desktop build does

- Boots the bundled Next.js server on `127.0.0.1:3777` inside Electron
- Stores the SQLite database in the user's AppData folder (survives updates)
- Opens external links in the system browser
- Dev mode: `npm run dev` in one terminal, `npm run desktop:dev` in another

## Cross-machine sync

For the "everything follows me to another computer" experience, switch the
database to Neon PostgreSQL (see prisma/schema.prisma header):
1. Change `provider = "sqlite"` → `"postgresql"`
2. Set `DATABASE_URL` to your Neon connection string
3. Rebuild — every install now shares accounts, chats, memory, businesses,
   trades, and settings. Projects stay local-first; move them via GitHub
   import or ZIP export.

## Honest notes

- The installer is unsigned: Windows SmartScreen shows "More info → Run
  anyway" on first launch. Signing certificates (~$100+/yr) only matter for
  public distribution.
- The Browser module (normal/private/Tor tabs) is the next desktop-only
  feature to be built on this shell.
