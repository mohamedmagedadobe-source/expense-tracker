# Expense Tracker — standalone (Vercel)

Multi-user expense tracker for Mohamed Maged. Arabic-first, English toggle, dark/light.
Wallets: cash / Visa / Vodafone Cash. Income auto-splits on entry (default
25% essentials / 50% savings to vndl / 15% personal / 10% development — each
user can change their own split in settings, must total 100%). Primary goal:
vndl clothing brand, 150,000 EGP by 2027-03-01, fills automatically from the
savings share of every income. No manual deposits to the primary goal.

## Run locally

```
npm install
npm start   # http://localhost:3000
```

Data: `data/expense.db` (SQLite). On Vercel set `TURSO_DATABASE_URL` +
`TURSO_AUTH_TOKEN` (a Turso database) — otherwise each Vercel instance keeps
its own /tmp database and users/data will diverge. The owner account
mohamedmagedf00@gmail.com is pre-seeded with no password: the first login
with that email sets its password (claim) and keeps its data (Dec 2026
income 20,000 EGP Macintosh salary, cash).

## Email verification (NOT configured in this build)

Signup / password-reset codes are 6-digit codes. No SMTP provider is
configured, so until one is added the code is returned in the API response
as `devCode` and printed to the server log — only for setup/testing. To send
real emails, add an SMTP provider and wire it into `issueCode()` in
server.js, then remove the devCode return. Do not deploy publicly with
devCode enabled.

## Deploy to Vercel

1. Connect Vercel (the account must be connected in Muse first — the CLI
   reported `not_connected` at build time).
2. Create a Turso database for this project and set `TURSO_DATABASE_URL`
   and `TURSO_AUTH_TOKEN` as production env vars in Vercel.
3. Deploy this directory as a Vercel project (entrypoint `server.js`,
   see `vercel.json`). The site serves the SPA at `/` and the API at `/api/*`.

## Features

- Signup/login/logout, 6-digit email verification at signup (resend),
  forgot-password + reset via emailed code, admin manual reset + manual
  verify. Every user sees only their own data.
- Chatbot assistant tab: typed or voice input (browser SpeechRecognition
  ar-EG, with fallback note), parses Egyptian Arabic/English into a
  transaction draft; nothing saves without confirmation.
- Flexible categories (basics seeded), rename / move bucket / delete with
  in-use count + reassign.
- Custom savings goals with wallet deposits, custom split percentages.
- Weekly report (last 7 days, Africa/Cairo) + monthly report with
  suggestions. Excel export (7 tabs, live formulas, large black title,
  bold headers, zebra rows, negatives red in parentheses, RTL, frozen rows).
- Profile picture (max 5 MB), Arabic/English, dark/light.
