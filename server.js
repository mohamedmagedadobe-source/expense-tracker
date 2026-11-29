// Expense tracker — standalone Express app (written fresh for this project).
// Multi-user, per-user isolated data. Money in piasters (integer minor units).
// Run: npm install && npm start   (Node >= 22)
// Data: DATA_DIR/expense.db locally, Turso when TURSO_DATABASE_URL is set.
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { dbGet, dbAll, dbRun, ready } = require('./db');
require('express-async-errors');

const app = express();
app.use(express.json({ limit: '6mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use((req, res, next) => { ready.then(() => next()).catch(next); });
// Part C — per-user daily AI usage (created on startup if missing).
ready.then(() => dbRun('CREATE TABLE IF NOT EXISTS ai_usage (user_id INTEGER, day TEXT, count INTEGER, PRIMARY KEY(user_id, day))')).catch((e) => console.error('ai_usage table failed', e.message));

const WALLETS = ['cash', 'visa', 'vodafone'];
const GOAL_NAME = 'vndl';
require('./phase2')(app, { dbGet, dbAll, dbRun, requireUser, normDate, cairoDate, addDays, GOAL_NAME });
require('./phase4')(app, { dbGet, dbAll, dbRun, requireUser, normDate, cairoDate, addDays, GOAL_NAME });

function err(res, status, message) { return res.status(status).json({ ok: false, error: message }); }
function token() { return crypto.randomBytes(32).toString('hex'); }
function expiry(days) { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString(); }
function code6() { return String(Math.floor(100000 + Math.random() * 900000)); }
function normEmail(e) { return String(e || '').trim().toLowerCase(); }
function normDate(s) {
  if (!s) return null;
  const m = String(s).match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
}
// Parse a human-typed amount: Arabic-Indic digits, commas, "20 ألف", "20k", "20,000".
function parseMoney(v) {
  if (v == null) return null;
  let str = String(v).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬,\s]/g, '');
  let mult = 1;
  if (/k$/i.test(str)) { mult = 1000; str = str.slice(0, -1); }
  const n = Number(str);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * mult * 100); // EGP -> piasters
}
const fmtCairo = (tz, o) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', ...o }).format(new Date());
function cairoDate(d) {
  if (d) { const p = String(d).split('-'); return `${p[0]}-${p[1]}-${p[2]}`; }
  return fmtCairo(null, { year: 'numeric', month: '2-digit', day: '2-digit' });
}
function cairoYM(d) { const s = cairoDate(d); return { y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)) }; }
function addDays(dateStr, n) { const d = new Date(dateStr + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function monthRange(y, m) {
  const first = `${y}-${String(m).padStart(2, '0')}-01`;
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { first, last };
}
function splitOf(amountMinor, split) {
  // Integer split; any rounding remainder goes to savings.
  const e = Math.floor(amountMinor * split.essentials / 100);
  const s = Math.floor(amountMinor * split.savings / 100);
  const p = Math.floor(amountMinor * split.personal / 100);
  const d = Math.floor(amountMinor * split.development / 100);
  const rem = amountMinor - (e + s + p + d);
  return { essentials: e, savings: s + rem, personal: p, development: d };
}
const DEFAULT_CATEGORIES = [
  ['income', 'مرتب', 'essentials'], ['income', 'فريلانس', 'essentials'],
  ['income', 'دخل آخر', 'essentials'],
  ['expense', 'أكل', 'essentials'], ['expense', 'مواصلات', 'essentials'],
  ['expense', 'إيجار وفواتير', 'essentials'], ['expense', 'اشتراكات', 'essentials'],
  ['expense', 'جيم', 'personal'], ['expense', 'كورة', 'personal'],
  ['expense', 'لبس', 'personal'], ['expense', 'خروجات', 'personal'],
  ['expense', 'ترفيه', 'personal'],
  ['expense', 'تطوير وشغل', 'development'], ['expense', 'أخرى', 'personal'],
];

async function seedUserDefaults(userId) {
  for (const [kind, name, bucket] of DEFAULT_CATEGORIES) {
    await dbRun('INSERT INTO categories (user_id, kind, name, bucket, is_default) VALUES (?,?,?,?,1)', userId, kind, name, bucket);
  }
  await dbRun(`INSERT INTO settings (user_id, report_email) VALUES (?,?)`, userId, '');
}
async function getUser(req) {
  const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || req.query.token || '';
  if (!t) return null;
  const s = await dbGet("SELECT * FROM sessions WHERE token=? AND expires_at>datetime('now')", t);
  if (!s) return null;
  return await dbGet('SELECT id, name, email, is_admin, is_owner, verified, avatar_key FROM users WHERE id=?', s.user_id);
}
async function requireUser(req, res, next) {
  const u = await getUser(req);
  if (!u) return err(res, 401, 'ERR:NOT_LOGGED_IN');
  if (!u.verified && !u.pending_claim) return err(res, 403, 'ERR:NOT_VERIFIED');
  req.user = u; next();
}
function requireAdmin(req, res, next) {
  if (!req.user.is_admin) return err(res, 403, 'ERR:NOT_ADMIN');
  next();
}
function publicUser(u) { return u ? { id: u.id, name: u.name, email: u.email, isAdmin: !!u.is_admin, isOwner: !!u.is_owner, verified: !!u.verified, avatarKey: u.avatar_key || null, birthdate: u.birthdate || null } : null; }

// Email delivery: no SMTP provider is configured in this build.
// Codes are issued and, until an SMTP provider is configured (see README),
// returned in the API response as devCode and logged server-side so the
// owner can complete verification during setup. Never enable devCode in a
// public production deployment without SMTP.
async function issueCode(userId, kind) {
  const code = code6();
  const exp = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  await dbRun('DELETE FROM auth_codes WHERE user_id=? AND kind=?', userId, kind);
  await dbRun('INSERT INTO auth_codes (user_id, kind, code, expires_at) VALUES (?,?,?,?)', userId, kind, code, exp);
  let delivered = false;
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const nodemailer = require('nodemailer');
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT || 587),
        secure: false,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
      const user = await dbGet('SELECT email FROM users WHERE id=?', userId);
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: user.email,
        subject: kind === 'reset' ? 'Reset your password — Expense Tracker' : 'Your verification code — Expense Tracker',
        text: `Your verification code is: ${code}\nIt expires in 15 minutes.`,
      });
      delivered = true;
    } catch (e) { console.error('mail failed', e); }
  }
  if (!delivered) console.log(`[auth-code] user=${userId} kind=${kind} code=${code}`);
  return { code, delivered };
}
async function checkCode(userId, kind, code) {
  const row = await dbGet('SELECT * FROM auth_codes WHERE user_id=? AND kind=? AND code=? AND expires_at>datetime(\'now\')', userId, kind, String(code || '').trim());
  if (!row) return false;
  await dbRun('DELETE FROM auth_codes WHERE id=?', row.id);
  return true;
}
async function newSession(userId) {
  const tok = token();
  await dbRun('INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?,?)', tok, userId, expiry(30));
  return tok;
}
async function userState(uid) {
  const u = await dbGet('SELECT * FROM users WHERE id=?', uid);
  const s = await dbGet('SELECT * FROM settings WHERE user_id=?', uid);
  const cats = await dbAll('SELECT id, kind, name, bucket, is_default FROM categories WHERE user_id=? ORDER BY kind, name', uid);
  const txs = await dbAll('SELECT * FROM transactions WHERE user_id=? ORDER BY date DESC, id DESC', uid);
  const goals = await dbAll('SELECT * FROM goals WHERE user_id=? ORDER BY is_primary DESC, id', uid);
  const entries = await dbAll('SELECT * FROM goal_entries WHERE user_id=? ORDER BY date DESC', uid);
  const split = { essentials: s.split_essentials, savings: s.split_savings, personal: s.split_personal, development: s.split_development };
  const wallets = { cash: s.cash_start, visa: s.visa_start, vodafone: s.vodafone_start };
  for (const t of txs) wallets[t.wallet] += t.kind === 'income' ? t.amount : -t.amount;
  // Primary goal fund = savings share of all income (auto, no manual deposits).
  let incomeAll = 0; for (const t of txs) if (t.kind === 'income') incomeAll += t.amount;
  const primaryFund = splitOf(incomeAll, split).savings;
  const goalList = goals.map((g) => {
    if (g.is_primary) return { ...g, saved: primaryFund };
    let saved = 0; for (const e of entries) if (e.goal_id === g.id) saved += e.amount;
    return { ...g, saved };
  });
  return { user: publicUser(u), settings: s, categories: cats, transactions: txs, goals: goalList, wallets, split, primaryFund, incomeAll };
}
function monthAgg(txs, y, m, split) {
  const { first, last } = monthRange(y, m);
  const rows = txs.filter((t) => t.date >= first && t.date <= last);
  let income = 0, expense = 0;
  const byCategory = {}, byMerchant = {};
  for (const t of rows) {
    if (t.kind === 'income') income += t.amount; else expense += t.amount;
    const k = t.category_name || 'أخرى';
    byCategory[k] = byCategory[k] || { count: 0, total: 0 };
    byCategory[k].count++; byCategory[k].total += t.kind === 'income' ? t.amount : -t.amount;
    if (t.merchant) {
      byMerchant[t.merchant] = byMerchant[t.merchant] || { count: 0, total: 0 };
      byMerchant[t.merchant].count++; byMerchant[t.merchant].total += t.kind === 'income' ? t.amount : -t.amount;
    }
  }
  const alloc = splitOf(income, split);
  // Spent per bucket from expense categories.
  const spent = { essentials: 0, personal: 0, development: 0, savings: 0 };
  return { year: y, month: m, first, last, income, expense, net: income - expense, rows, byCategory, byMerchant, allocations: alloc, spent };
}
async function monthAggFor(uid, y, m) {
  const st = await userState(uid);
  const cats = await dbAll('SELECT * FROM categories WHERE user_id=?', uid);
  const bucketOf = {}; for (const c of cats) bucketOf[c.name] = c.bucket;
  const agg = monthAgg(st.transactions, y, m, st.split);
  for (const t of agg.rows) {
    if (t.kind !== 'expense') continue;
    const b = bucketOf[t.category_name] || 'essentials';
    if (agg.spent[b] !== undefined) agg.spent[b] += t.amount;
  }
  agg.wallets = st.wallets; agg.goals = st.goals; agg.primaryFund = st.primaryFund;
  return agg;
}
app.get('/api/health', async (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

// ---- Auth ----
app.post('/api/signup', async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  const email = normEmail(b.email);
  const pw = String(b.password || '');
  const birthdate = normDate(b.birthdate);
  if (!name || !birthdate || !/^\S+@\S+\.\S+$/.test(email) || pw.length < 6 || (b.confirmPassword != null && String(b.confirmPassword) !== pw)) return err(res, 400, 'ERR:BAD_DATA');
  const existing = await dbGet('SELECT * FROM users WHERE email=?', email);
  if (existing) {
    // Resume an unfinished signup: same password -> fresh code, not a refusal.
    if (!existing.verified && existing.password_hash && bcrypt.compareSync(pw, existing.password_hash)) {
      const { code, delivered } = await issueCode(existing.id, 'verify');
      return res.json({ ok: true, resumed: true, userId: existing.id, ...(delivered ? {} : { devCode: code }) });
    }
    return err(res, 400, 'ERR:EMAIL_TAKEN');
  }
  const first = !(await dbGet('SELECT id FROM users LIMIT 1'));
  const info = await dbRun('INSERT INTO users (name, email, password_hash, birthdate, is_admin, is_owner, verified, pending_claim) VALUES (?,?,?,?,?,?,0,0)', name, email, bcrypt.hashSync(pw, 10), birthdate, first ? 1 : 0, first ? 1 : 0);
  await seedUserDefaults(info.lastInsertRowid);
  const { code, delivered } = await issueCode(info.lastInsertRowid, 'verify');
  res.json({ ok: true, userId: info.lastInsertRowid, ...(delivered ? {} : { devCode: code }) });
});
app.post('/api/verify-email', async (req, res) => {
  const b = req.body || {};
  const u = await dbGet('SELECT * FROM users WHERE email=?', normEmail(b.email));
  if (!u) return err(res, 400, 'ERR:BAD_CODE');
  if (!(await checkCode(u.id, 'verify', b.code))) return err(res, 400, 'ERR:BAD_CODE');
  await dbRun('UPDATE users SET verified=1 WHERE id=?', u.id);
  const tok = await newSession(u.id);
  res.json({ ok: true, token: tok, user: publicUser(await dbGet('SELECT * FROM users WHERE id=?', u.id)) });
});
app.post('/api/resend-verification', async (req, res) => {
  const u = await dbGet('SELECT * FROM users WHERE email=?', normEmail((req.body || {}).email));
  if (!u) return res.json({ ok: true });
  if (u.verified) return res.json({ ok: true });
  const { code, delivered } = await issueCode(u.id, 'verify');
  res.json({ ok: true, ...(delivered ? {} : { devCode: code }) });
});
app.post('/api/login', async (req, res) => {
  const b = req.body || {};
  const email = normEmail(b.email);
  const pw = String(b.password || '');
  const u = await dbGet('SELECT * FROM users WHERE email=?', email);
  if (!u) return err(res, 401, 'ERR:WRONG_LOGIN');
  // Owner claim: first login with the pre-seeded owner email sets its password.
  if (u.pending_claim && !u.password_hash) {
    if (pw.length < 6) return err(res, 400, 'ERR:BAD_DATA');
    await dbRun('UPDATE users SET password_hash=?, verified=1, pending_claim=0 WHERE id=?', bcrypt.hashSync(pw, 10), u.id);
    const tok = await newSession(u.id);
    return res.json({ ok: true, token: tok, user: publicUser(await dbGet('SELECT * FROM users WHERE id=?', u.id)), claimed: true });
  }
  if (!u.password_hash || !bcrypt.compareSync(pw, u.password_hash)) return err(res, 401, 'ERR:WRONG_LOGIN');
  if (!u.verified) return err(res, 403, 'ERR:NOT_VERIFIED');
  const tok = await newSession(u.id);
  res.json({ ok: true, token: tok, user: publicUser(u) });
});
app.post('/api/logout', requireUser, async (req, res) => {
  const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  await dbRun('DELETE FROM sessions WHERE token=?', t);
  res.json({ ok: true });
});
app.post('/api/forgot-password', async (req, res) => {
  const u = await dbGet('SELECT * FROM users WHERE email=?', normEmail((req.body || {}).email));
  if (!u) return res.json({ ok: true });
  const { code, delivered } = await issueCode(u.id, 'reset');
  res.json({ ok: true, ...(delivered ? {} : { devCode: code }) });
});
app.post('/api/reset-password', async (req, res) => {
  const b = req.body || {};
  const u = await dbGet('SELECT * FROM users WHERE email=?', normEmail(b.email));
  if (!u) return err(res, 400, 'ERR:BAD_CODE');
  if (!(await checkCode(u.id, 'reset', b.code))) return err(res, 400, 'ERR:BAD_CODE');
  if (String(b.password || '').length < 6) return err(res, 400, 'ERR:BAD_DATA');
  await dbRun('UPDATE users SET password_hash=? WHERE id=?', bcrypt.hashSync(String(b.password), 10), u.id);
  await dbRun('DELETE FROM sessions WHERE user_id=?', u.id);
  res.json({ ok: true });
});
app.get('/api/me', requireUser, async (req, res) => res.json({ ok: true, user: publicUser(req.user) }));
app.delete('/api/account', requireUser, async (req, res) => {
    const uid = req.user.id;
    await dbRun('DELETE FROM goal_entries WHERE user_id=?', uid);
    await dbRun('DELETE FROM goals WHERE user_id=?', uid);
    await dbRun('DELETE FROM transactions WHERE user_id=?', uid);
    await dbRun('DELETE FROM categories WHERE user_id=?', uid);
    await dbRun('DELETE FROM settings WHERE user_id=?', uid);
    await dbRun('DELETE FROM auth_codes WHERE user_id=?', uid);
    await dbRun('DELETE FROM sessions WHERE user_id=?', uid);
    await dbRun('DELETE FROM avatars WHERE user_id=?', uid);
    await dbRun('DELETE FROM tasks WHERE user_id=?', uid);
    await dbRun('DELETE FROM goal_milestones WHERE user_id=?', uid);
    await dbRun('DELETE FROM habits WHERE user_id=?', uid);
    await dbRun('DELETE FROM habit_logs WHERE user_id=?', uid);
    await dbRun('DELETE FROM ai_usage WHERE user_id=?', uid);
    await dbRun('DELETE FROM users WHERE id=?', uid);
    res.json({ ok: true });
});

// ---- Admin ----
app.get('/api/admin/users', requireUser, requireAdmin, async (req, res) => {
  const rows = await dbAll('SELECT u.id, u.name, u.email, u.verified, u.is_admin, u.created_at, (SELECT COUNT(*) FROM transactions t WHERE t.user_id=u.id) AS txCount FROM users u ORDER BY u.id');
  res.json({ ok: true, users: rows.map((r) => ({ id: r.id, name: r.name, email: r.email, verified: !!r.verified, isAdmin: !!r.is_admin, txCount: r.txCount, createdAt: r.created_at })) });
});
app.post('/api/admin/reset-password', requireUser, requireAdmin, async (req, res) => {
  const b = req.body || {};
  const u = await dbGet('SELECT * FROM users WHERE id=?', b.userId);
  if (!u || String(b.password || '').length < 6) return err(res, 400, 'ERR:BAD_DATA');
  await dbRun('UPDATE users SET password_hash=? WHERE id=?', bcrypt.hashSync(String(b.password), 10), u.id);
  await dbRun('DELETE FROM sessions WHERE user_id=?', u.id);
  res.json({ ok: true });
});
app.post('/api/admin/set-verified', requireUser, requireAdmin, async (req, res) => {
  const u = await dbGet('SELECT * FROM users WHERE id=?', (req.body || {}).userId);
  if (!u) return err(res, 404, 'ERR:NOT_FOUND');
  await dbRun('UPDATE users SET verified=1 WHERE id=?', u.id);
  res.json({ ok: true });
});
// ---- User state / month ----
app.get('/api/state', requireUser, async (req, res) => {
  const st = await userState(req.user.id);
  res.json({ ok: true, ...st, activityMonths: [...new Set(st.transactions.map((t) => t.date.slice(0, 7)))].sort() });
});
app.get('/api/month', requireUser, async (req, res) => {
  const cym = cairoYM();
  const y = Number(req.query.year) || cym.y;
  const m = Number(req.query.month) || cym.m;
  res.json({ ok: true, ...(await monthAggFor(req.user.id, y, m)) });
});
function txInput(b, uid) {
  const date = normDate(b.date) || cairoDate();
  const kind = b.kind === 'income' ? 'income' : 'expense';
  const wallet = WALLETS.includes(b.wallet) ? b.wallet : 'cash';
  const amount = typeof b.amount === 'number' ? Math.round(b.amount) : parseMoney(b.amount);
  if (!amount) return { error: 'ERR:BAD_AMOUNT' };
  return { date, kind, wallet, amount, categoryName: String(b.categoryName || b.category || '').trim(), merchant: String(b.merchant || '').trim().slice(0, 120), note: String(b.note || '').trim().slice(0, 500) };
}
app.post('/api/transactions', requireUser, async (req, res) => {
  const inp = txInput(req.body || {}, req.user.id);
  if (inp.error) return err(res, 400, inp.error);
  let catId = null;
  if (inp.categoryName) {
    const c = await dbGet('SELECT id FROM categories WHERE user_id=? AND kind=? AND name=?', req.user.id, inp.kind, inp.categoryName);
    catId = c ? c.id : null;
  }
  const info = await dbRun('INSERT INTO transactions (user_id, date, kind, category_id, category_name, merchant, wallet, amount, note) VALUES (?,?,?,?,?,?,?,?,?)',
    req.user.id, inp.date, inp.kind, catId, inp.categoryName, inp.merchant, inp.wallet, inp.amount, inp.note);
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.put('/api/transactions/:id', requireUser, async (req, res) => {
  const t = await dbGet('SELECT * FROM transactions WHERE id=? AND user_id=?', req.params.id, req.user.id);
  if (!t) return err(res, 404, 'ERR:NOT_FOUND');
  const inp = txInput(req.body || {}, req.user.id);
  if (inp.error) return err(res, 400, inp.error);
  let catId = t.category_id;
  if (inp.categoryName) { const c = await dbGet('SELECT id FROM categories WHERE user_id=? AND kind=? AND name=?', req.user.id, inp.kind, inp.categoryName); catId = c ? c.id : null; }
  await dbRun('UPDATE transactions SET date=?, kind=?, category_id=?, category_name=?, merchant=?, wallet=?, amount=?, note=? WHERE id=?',
    inp.date, inp.kind, catId, inp.categoryName, inp.merchant, inp.wallet, inp.amount, inp.note, t.id);
  res.json({ ok: true });
});
app.delete('/api/transactions/:id', requireUser, async (req, res) => {
  await dbRun('DELETE FROM transactions WHERE id=? AND user_id=?', req.params.id, req.user.id);
  res.json({ ok: true });
});

// ---- Categories (flexible, basics seeded) ----
app.post('/api/categories', requireUser, async (req, res) => {
  const b = req.body || {};
  const kind = b.kind === 'income' ? 'income' : 'expense';
  const name = String(b.name || '').trim();
  const bucket = ['essentials', 'personal', 'development', 'savings'].includes(b.bucket) ? b.bucket : (kind === 'expense' ? 'essentials' : 'essentials');
  if (!name) return err(res, 400, 'ERR:BAD_DATA');
  const info = await dbRun('INSERT INTO categories (user_id, kind, name, bucket, is_default) VALUES (?,?,?,?,0)', req.user.id, kind, name, bucket);
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.put('/api/categories/:id', requireUser, async (req, res) => {
  const c = await dbGet('SELECT * FROM categories WHERE id=? AND user_id=?', req.params.id, req.user.id);
  if (!c) return err(res, 404, 'ERR:NOT_FOUND');
  const b = req.body || {};
  if (b.name) {
    const nm = String(b.name).trim();
    await dbRun('UPDATE categories SET name=? WHERE id=?', nm, c.id);
    await dbRun('UPDATE transactions SET category_name=? WHERE user_id=? AND category_id=?', nm, req.user.id, c.id);
  }
  if (b.bucket && ['essentials', 'personal', 'development', 'savings'].includes(b.bucket)) {
    await dbRun('UPDATE categories SET bucket=? WHERE id=?', b.bucket, c.id);
  }
  res.json({ ok: true });
});
app.delete('/api/categories/:id', requireUser, async (req, res) => {
  const c = await dbGet('SELECT * FROM categories WHERE id=? AND user_id=?', req.params.id, req.user.id);
  if (!c) return err(res, 404, 'ERR:NOT_FOUND');
  const inUse = await dbGet('SELECT COUNT(*) AS n FROM transactions WHERE user_id=? AND category_id=?', req.user.id, c.id);
  const reassign = req.query.reassignToId || (req.body || {}).reassignToId;
  if (inUse.n > 0 && !reassign) return res.json({ ok: false, error: 'ERR:IN_USE', inUseCount: inUse.n });
  if (reassign) {
    const target = await dbGet('SELECT * FROM categories WHERE id=? AND user_id=? AND kind=?', reassign, req.user.id, c.kind);
    if (!target) return err(res, 400, 'ERR:BAD_DATA');
    await dbRun('UPDATE transactions SET category_id=?, category_name=? WHERE user_id=? AND category_id=?', target.id, target.name, req.user.id, c.id);
  }
  await dbRun('DELETE FROM categories WHERE id=?', c.id);
  res.json({ ok: true });
});
// ---- Goals ----
app.post('/api/goals', requireUser, async (req, res) => {
  const b = req.body || {};
  const target = typeof b.target === 'number' ? Math.round(b.target) : parseMoney(b.target);
  const name = String(b.name || '').trim();
  if (!name || !target) return err(res, 400, 'ERR:BAD_DATA');
  const info = await dbRun('INSERT INTO goals (user_id, name, target, deadline, is_primary) VALUES (?,?,?,?,0)', req.user.id, name, target, normDate(b.deadline) || '');
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.put('/api/goals/:id', requireUser, async (req, res) => {
  const g = await dbGet('SELECT * FROM goals WHERE id=? AND user_id=?', req.params.id, req.user.id);
  if (!g || g.is_primary) return err(res, 404, 'ERR:NOT_FOUND');
  const b = req.body || {};
  if (b.name) await dbRun('UPDATE goals SET name=? WHERE id=?', String(b.name).trim(), g.id);
  if (b.target) { const t = typeof b.target === 'number' ? Math.round(b.target) : parseMoney(b.target); if (t) await dbRun('UPDATE goals SET target=? WHERE id=?', t, g.id); }
  if (b.deadline !== undefined) await dbRun('UPDATE goals SET deadline=? WHERE id=?', normDate(b.deadline) || '', g.id);
  res.json({ ok: true });
});
app.delete('/api/goals/:id', requireUser, async (req, res) => {
  const g = await dbGet('SELECT * FROM goals WHERE id=? AND user_id=?', req.params.id, req.user.id);
  if (!g || g.is_primary) return err(res, 404, 'ERR:NOT_FOUND');
  await dbRun('DELETE FROM goal_entries WHERE goal_id=?', g.id);
  await dbRun('DELETE FROM goals WHERE id=?', g.id);
  res.json({ ok: true });
});
app.post('/api/goals/:id/deposit', requireUser, async (req, res) => {
  const g = await dbGet('SELECT * FROM goals WHERE id=? AND user_id=?', req.params.id, req.user.id);
  if (!g || g.is_primary) return err(res, 404, 'ERR:NOT_FOUND');
  const b = req.body || {};
  const amount = typeof b.amount === 'number' ? Math.round(b.amount) : parseMoney(b.amount);
  const wallet = WALLETS.includes(b.wallet) ? b.wallet : 'cash';
  if (!amount) return err(res, 400, 'ERR:BAD_AMOUNT');
  const info = await dbRun('INSERT INTO goal_entries (user_id, goal_id, wallet, amount, date) VALUES (?,?,?,?,?)', req.user.id, g.id, wallet, amount, normDate(b.date) || cairoDate());
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.delete('/api/goals/:goalId/deposit/:id', requireUser, async (req, res) => {
  await dbRun('DELETE FROM goal_entries WHERE id=? AND user_id=? AND goal_id=?', req.params.id, req.user.id, req.params.goalId);
  res.json({ ok: true });
});

// ---- Settings / avatar ----
app.put('/api/settings', requireUser, async (req, res) => {
  const b = req.body || {};
  const s = await dbGet('SELECT * FROM settings WHERE user_id=?', req.user.id);
  const set = async (col, val) => { await dbRun(`UPDATE settings SET ${col}=? WHERE user_id=?`, val, req.user.id); };
  if (b.cashStart !== undefined) await set('cash_start', Math.round(Number(b.cashStart) || 0));
  if (b.visaStart !== undefined) await set('visa_start', Math.round(Number(b.visaStart) || 0));
  if (b.vodafoneStart !== undefined) await set('vodafone_start', Math.round(Number(b.vodafoneStart) || 0));
  if (b.reportEmail !== undefined) await set('report_email', String(b.reportEmail || '').trim());
  if (b.goalTarget !== undefined) { const t = Math.round(Number(b.goalTarget) || 0); if (t > 0) { await set('goal_target', t); await dbRun('UPDATE goals SET target=? WHERE user_id=? AND is_primary=1', t, req.user.id); } }
  if (b.goalDeadline) await set('goal_deadline', normDate(b.goalDeadline));
  if (b.split) {
    const sp = { essentials: Number(b.split.essentials) || 0, savings: Number(b.split.savings) || 0, personal: Number(b.split.personal) || 0, development: Number(b.split.development) || 0 };
    if (sp.essentials + sp.savings + sp.personal + sp.development !== 100) return err(res, 400, 'ERR:SPLIT_SUM');
    await set('split_essentials', sp.essentials); await set('split_savings', sp.savings);
    await set('split_personal', sp.personal); await set('split_development', sp.development);
  }
  if (b.lang === 'ar' || b.lang === 'en') await set('lang', b.lang);
  if (b.theme === 'dark' || b.theme === 'light') await set('theme', b.theme);
  if (b.notifyTasks !== undefined) await set('notify_tasks', b.notifyTasks ? 1 : 0);
  if (b.notifyPrayer !== undefined) await set('notify_prayer', b.notifyPrayer ? 1 : 0);
  if (b.notifyDhikr !== undefined) await set('notify_dhikr', b.notifyDhikr ? 1 : 0);
  if (['hourly', '3h', '6h', 'daily'].includes(b.dhikrFreq)) await set('dhikr_freq', b.dhikrFreq);
  res.json({ ok: true, settings: await dbGet('SELECT * FROM settings WHERE user_id=?', req.user.id) });
});
app.post('/api/avatar', requireUser, async (req, res) => {
  const m = String((req.body || {}).dataUrl || '').match(/^data:image\/(png|jpeg|webp);base64,(.+)$/);
  if (!m) return err(res, 400, 'ERR:BAD_IMAGE');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 5 * 1024 * 1024) return err(res, 400, 'ERR:AVATAR_TOO_BIG');
  const key = `av_${req.user.id}_${Date.now()}`;
  await dbRun('INSERT INTO avatars (key, user_id, mime, data) VALUES (?,?,?,?)', key, req.user.id, 'image/' + m[1], buf);
  await dbRun('UPDATE users SET avatar_key=? WHERE id=?', key, req.user.id);
  res.json({ ok: true, key });
});
app.get('/api/avatar/:key', async (req, res) => {
  const a = await dbGet('SELECT * FROM avatars WHERE key=?', req.params.key);
  if (!a) return res.status(404).send('not found');
  // libsql returns BLOB columns as ArrayBuffer/Uint8Array, and Express would
  // JSON-stringify those to '{}' — convert to a Buffer so the real bytes serve.
  const data = typeof a.data === 'string' ? Buffer.from(a.data, 'base64') : Buffer.from(a.data);
  res.set('Content-Type', a.mime); res.send(data);
});
app.delete('/api/avatar', requireUser, async (req, res) => {
  await dbRun('DELETE FROM avatars WHERE user_id=?', req.user.id);
  await dbRun('UPDATE users SET avatar_key=NULL WHERE id=?', req.user.id);
  res.json({ ok: true });
});
// ---- Chatbot parse (Egyptian Arabic / English) ----
const MERCHANT_WORDS = { 'أوبر': 'أوبر', 'اوبر': 'أوبر', 'uber': 'أوبر', 'ديدي': 'ديدي', 'didi': 'ديدي', 'كريم': 'كريم', 'careem': 'كريم' };
function parseMessage(text, cats) {
  const t = String(text || '').trim();
  const low = t.toLowerCase();
  let kind = 'expense';
  if (/دخل|قبض|مرتب|راتب|فريلانس|freelance|income|salary|paid me|received/.test(low)) kind = 'income';
  if (/صرفت|دفعت|اشتريت|spent|paid|bought/.test(low)) kind = 'expense';
  const amtMatch = t.match(/([\d٠-٩]+(?:[.,][\d٠-٩]+)?)\s*(?:ألف|k)?/);
  let amount = null;
  if (amtMatch) {
    let n = Number(amtMatch[1].replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/,/g, ''));
    if (/ألف/.test(t) || /\bk\b/i.test(t)) n *= 1000;
    if (Number.isFinite(n) && n > 0) amount = Math.round(n * 100);
  }
  let wallet = 'cash';
  if (/فيزا|visa|card|كارت/.test(low)) wallet = 'visa';
  else if (/فودافون|vodafone|محفظة|wallet/.test(low)) wallet = 'vodafone';
  let merchant = '';
  for (const [k, v] of Object.entries(MERCHANT_WORDS)) if (low.includes(k)) merchant = v;
  if (!merchant) {
    const m = t.match(/(?:من|عند|في|at|from)\s+([^\d]+?)(?:\s+(?:كاش|فيزا|فودافون|cash|visa|$))/);
    if (m) merchant = m[1].trim();
  }
  let date = cairoDate();
  if (/امبارح|أمس|yesterday/.test(low)) date = addDays(date, -1);
  else if (/أول امبارح|day before/.test(low)) date = addDays(date, -2);
  const catList = cats.filter((c) => c.kind === kind);
  let category = catList[0] ? catList[0].name : '';
  const guess = [
    [/أوبر|ديدي|كريم|uber|didi|مواصلات|تاكسي|transport|بنزين|مترو|أوتوبيس|أتوبيس|ميكروباص/, 'مواصلات'],
    [/إيجار|ايجار|شقة|فواتير|كهربا|كهرباء|ميه|مياه|غاز|فاتورة/, 'إيجار وفواتير'],
    [/اشتراك|نتفليكس|سبوتيفاي|شاهد|أنغامي|نتفلكس/, 'اشتراكات'],
    [/سوبر ماركت|خضار|عيش|بقالة|ماركت|أكل|مطعم|اكل|food|قهوة/, 'أكل'],
    [/لبس|ملابس|هدوم|حذاء|جزمة|شنطة|clothes|zara/, 'لبس'],
    [/جيم|gym/, 'جيم'], [/كورة|football/, 'كورة'],
    [/سينما|خروجة|كافيه|خروجات/, 'خروجات'],
    [/بلايستيشن|لعبة|ألعاب|games/, 'ترفيه'],
    [/كورس|كتاب|تعلم|دورة|كورسات/, 'تطوير وشغل'],
    [/صيدلية|دواء|علاج|دكتور|كشف/, 'أخرى'],
    [/ماكنتوش|macintosh/, 'مرتب ماكنتوش'],
    [/مرتب|salary/, 'مرتب'],
    [/فريلانس|freelance/, 'فريلانس'],
  ];
  for (const [re, name] of guess) if (re.test(low) && catList.some((c) => c.name === name)) { category = name; break; }
  if (!merchant) {
    let rest = t
      .replace(/صرفت|دفعت|اشتريت|قبضت|دخل|حولت|spent|paid|bought|income|received|جنيه|ج\.م|egp/gi, '')
      .replace(/[\d٠-٩]+(?:[.,][\d٠-٩]+)?\s*(?:ألف|k)?/g, '')
      .replace(/كاش|فيزا|فودافون|محفظة|cash|visa|vodafone|wallet|card|كارت/gi, '')
      .replace(/امبارح|أمس|أول امبارح|النهارده|اليوم|yesterday|today/gi, '')
      .replace(/\s+(في|من|عند|على|لـ|ل|at|from|for|on)\s+/g, ' ')
      .trim().replace(/^(في|من|عند|على|لـ)\s+/, '');
    const keep = rest.split(/\s+/).filter((w) => w && w !== category).slice(0, 4);
    if (keep.length) merchant = keep.join(' ');
  }
  const categoryIsNew = category === '' || !catList.some((c) => c.name === category);
  return { kind, amount, category, categoryIsNew, merchant, wallet, date, note: '' };
}
app.post('/api/parse-message', requireUser, async (req, res) => {
  const cats = await dbAll('SELECT * FROM categories WHERE user_id=?', req.user.id);
  res.json({ ok: true, draft: parseMessage((req.body || {}).text, cats) });
});

// ---- Smart assistant (/api/chat) — Gemini Flash when GEMINI_API_KEY is set,
// otherwise the local rule-based assistant (NO external AI, NO key, NO cost).
// Talks like a friend (Egyptian Arabic) AND executes commands: answers
// questions from the user's OWN data (this account only) and parses
// transactions via parseMessage. A per-user daily limit (15/day, Part C)
// is enforced before any AI call.
async function askGemini(prompt) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + process.env.GEMINI_API_KEY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      signal: ctrl.signal,
    });
    if (!r.ok) { console.error('Gemini HTTP', r.status); return null; }
    const data = await r.json();
    const reply = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
    return reply || null;
  } catch (e) { console.error('Gemini error', e.message); return null; } finally { clearTimeout(timer); }
}
// Phase 3 — assistant context + approval drafts.
// The assistant only ever reads the signed-in user's own rows (user_id = req.user.id).
// Drafts are proposals only: nothing is created, completed or deleted until the
// user confirms the draft preview in the app. Financial records are never deleted.
const CHAT_NL = String.fromCharCode(10);
function chatNorm(s) {
  let t = String(s || '').toLowerCase();
  const marks = ['؟', '?', '!', '.', '،', ',', ':'];
  for (const m of marks) t = t.split(m).join(' ');
  return t.split(' ').filter(function (x) { return x; }).join(' ');
}
function chatMonthsLeft(deadline, today) {
  if (!deadline) return 0;
  const days = Math.ceil((new Date(deadline) - new Date(today)) / 86400000);
  if (days <= 0) return 0;
  return Math.max(1, Math.ceil(days / 30));
}
function chatMonthLabel(today, i) {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7)) + i;
  const yy = y + Math.floor((m - 1) / 12);
  const mm = ((m - 1) % 12) + 1;
  return yy + '-' + String(mm).padStart(2, '0');
}
function chatHas(norm, words) {
  for (const w of words) { if (norm.indexOf(w) !== -1) return true; }
  return false;
}
function chatStripWords(s, words) {
  let t = ' ' + s + ' ';
  for (const w of words) t = t.split(w).join(' ');
  return t.split(' ').filter(function (x) { return x; }).join(' ');
}
function chatAmount(text) {
  const toks = String(text || '').split(' ').filter(function (x) { return x; });
  for (let i = 0; i < toks.length; i++) {
    const v = parseMoney(toks[i]);
    if (v) {
      if (toks[i + 1] === 'ألف' || toks[i + 1] === 'الف') return v * 1000;
      return v;
    }
  }
  return null;
}
function chatTaskDue(text, today) {
  const t = chatNorm(text);
  if (t.indexOf('بعد بكره') !== -1) return addDays(today, 2);
  if (t.indexOf('بكره') !== -1 || t.indexOf('بكرا') !== -1) return addDays(today, 1);
  if (t.indexOf('النهارده') !== -1 || t.indexOf('اليوم') !== -1) return today;
  if (t.indexOf('الاسبوع الجاي') !== -1 || t.indexOf('الأسبوع الجاي') !== -1) return addDays(today, 7);
  return '';
}
async function chatContext(userId, st, today) {
  const tasks = await dbAll('SELECT id, title, due_date, priority FROM tasks WHERE user_id=? AND completed=0 ORDER BY CASE WHEN due_date IS NULL THEN 1 ELSE 0 END, due_date ASC LIMIT 20', userId);
  const habits = await dbAll('SELECT id, name FROM habits WHERE user_id=? ORDER BY name ASC', userId);
  const doneToday = await dbAll('SELECT habit_id FROM habit_logs WHERE user_id=? AND date=?', userId, today);
  const doneSet = {};
  for (const r of doneToday) doneSet[r.habit_id] = true;
  const todayTasks = tasks.filter(function (t) { return t.due_date === today; });
  const overdue = tasks.filter(function (t) { return t.due_date && t.due_date < today; });
  const upcoming = tasks.filter(function (t) { return t.due_date && t.due_date > today; }).slice(0, 5);
  const egpShort = function (n) { return (n / 100).toLocaleString('en-US'); };
  const goalLines = st.goals.map(function (g) {
    const pct = g.target ? Math.round((g.saved / g.target) * 100) : 0;
    return g.name + ': ' + egpShort(g.saved) + ' من ' + egpShort(g.target) + ' (' + pct + '%)' + (g.deadline ? '، الهدف ' + g.deadline : '') + (g.is_primary ? ' [أساسي]' : '');
  });
  const habitLines = habits.map(function (h) { return h.name + (doneSet[h.id] ? ' (اتعملت النهارده)' : ' (لسه النهارده)'); });
  const summary = 'مهام اليوم (' + todayTasks.length + '): ' + (todayTasks.map(function (t) { return t.title; }).join('، ') || 'مفيش')
    + CHAT_NL + 'مهام متأخرة (' + overdue.length + '): ' + (overdue.map(function (t) { return t.title + ' (' + t.due_date + ')'; }).join('، ') || 'مفيش')
    + CHAT_NL + 'مهام جاية: ' + (upcoming.map(function (t) { return t.title + ' (' + t.due_date + ')'; }).join('، ') || 'مفيش')
    + CHAT_NL + 'أهداف: ' + (goalLines.join('؛ ') || 'مفيش أهداف')
    + CHAT_NL + 'عادات: ' + (habitLines.join('، ') || 'مفيش عادات');
  return { tasks: tasks, todayTasks: todayTasks, overdue: overdue, upcoming: upcoming, habits: habits, doneSet: doneSet, summary: summary };
}
function chatDrafts(norm, text, ctx, st, today) {
  const none = { kind: 'none', reply: '', taskDraft: null, taskDoneDraft: null, goalDraft: null, savingsPlanDraft: null, dayPlanDraft: null };
  const egp = function (n) { return (n / 100).toLocaleString('en-US') + ' ج.م'; };
  const ask = function (reply) { return { kind: 'ask', reply: reply, taskDraft: null, taskDoneDraft: null, goalDraft: null, savingsPlanDraft: null, dayPlanDraft: null }; };
  if (chatHas(norm, ['خلصت', 'عملت', 'أنهيت', 'انهيت', 'خلص', 'أنجزت', 'انجزت'])) {
    const mention = chatStripWords(norm, ['خلصت', 'عملت', 'أنهيت', 'انهيت', 'خلص', 'أنجزت', 'انجزت', 'مهمة', 'مهمه']);
    const matches = mention ? ctx.tasks.filter(function (tk) { const tn = chatNorm(tk.title); return tn.indexOf(mention) !== -1 || mention.indexOf(tn) !== -1; }) : [];
    if (matches.length === 1) return { kind: 'taskDone', reply: 'تمام — أجهزلك مهمة "' + matches[0].title + '" كمنتهية؟ أكد من المعاينة وأنا أخلصها.', taskDraft: null, taskDoneDraft: { taskId: matches[0].id, title: matches[0].title }, goalDraft: null, savingsPlanDraft: null, dayPlanDraft: null };
    if (matches.length > 1) return ask('أنهي مهمة فيهم؟ ' + matches.map(function (tk) { return tk.title; }).join('، '));
    return ask('أنهي مهمة بالظبط؟ اكتب اسمها زي ما هي متسجلة، أو شوف مهام اليوم من تبويب المهام.');
  }
  if (chatHas(norm, ['ضيف مهمة', 'اضف مهمة', 'أضف مهمة', 'اعمل مهمة', 'مهمة جديدة', 'سجل مهمة', 'ضيفي مهمة', 'انشئ مهمة', 'أنشئ مهمة'])) {
    let t = chatStripWords(text, ['ضيف مهمة', 'اضف مهمة', 'أضف مهمة', 'اعمل مهمة', 'مهمة جديدة', 'سجل مهمة', 'ضيفي مهمة', 'انشئ مهمة', 'أنشئ مهمة']);
    const toks = t.split(' ').filter(function (x) { return x; });
    const verbs = ['ضيف', 'اضف', 'أضف', 'اعمل', 'سجل', 'انشئ', 'أنشئ'];
    if (toks.length && verbs.indexOf(toks[0]) !== -1) toks.shift();
    const due = chatTaskDue(text, today);
    let title = toks.join(' ');
    const dueWords = ['بعد بكره', 'بكره', 'بكرا', 'النهارده', 'اليوم', 'الاسبوع الجاي', 'الأسبوع الجاي'];
    for (const dw of dueWords) title = title.split(dw).join(' ');
    title = title.split(' ').filter(function (x) { return x; }).join(' ');
    if (!title) return ask('اكتب اسم المهمة اللي عايز تضيفها، مثلا: ضيف مهمة شراء هدية بكره.');
    return { kind: 'taskCreate', reply: 'أجهزلك المهمة دي للمراجعة: "' + title + '"' + (due ? ' — المعاد ' + due : ' — من غير معاد') + '. أكد من المعاينة عشان تتضاف.', taskDraft: { title: title, due_date: due, priority: 'medium', notes: '' }, taskDoneDraft: null, goalDraft: null, savingsPlanDraft: null, dayPlanDraft: null };
  }
  if (chatHas(norm, ['هدف جديد', 'اعمل هدف', 'أنشئ هدف', 'انشئ هدف', 'ضيف هدف', 'أضف هدف', 'اضف هدف'])) {
    const amount = chatAmount(text);
    const nameParts = chatStripWords(text, ['هدف جديد', 'اعمل هدف', 'أنشئ هدف', 'انشئ هدف', 'ضيف هدف', 'أضف هدف', 'اضف هدف', 'هدف', 'جديد', 'جديدة', 'جنيه', 'ج.م', 'جنيهات', 'الف', 'ألف']).split(' ').filter(function (x) { return x; });
    const name = nameParts.filter(function (tk) { return chatAmount(tk) === null && !(tk.length === 10 && tk.charAt(4) === '-' && tk.charAt(7) === '-'); }).join(' ');
    let deadline = '';
    for (const tk of nameParts) { if (tk.length === 10 && tk.charAt(4) === '-' && tk.charAt(7) === '-') deadline = normDate(tk) || ''; }
    if (!amount || !name) return ask('عشان أعمل الهدف محتاج الاسم والمبلغ، مثلا: اعمل هدف جديد لابتوب 20000 جنيه.');
    return { kind: 'goalCreate', reply: 'أجهزلك الهدف ده للمراجعة: "' + name + '" — ' + egp(amount) + (deadline ? '، الهدف ' + deadline : '، من غير معاد نهائي') + '. أكد من المعاينة عشان يتضاف.', taskDraft: null, taskDoneDraft: null, goalDraft: { name: name, target: amount, deadline: deadline }, savingsPlanDraft: null, dayPlanDraft: null };
  }
  if (chatHas(norm, ['خطة توفير', 'خطة ادخار', 'خطة للتوفير', 'خطة التوفير', 'خطة الادخار']) || (norm.indexOf('خطة') !== -1 && (norm.indexOf('vndl') !== -1 || norm.indexOf('هدف') !== -1))) {
    let goal = st.goals.find(function (g) { return g.is_primary; }) || null;
    for (const g of st.goals) { if (norm.indexOf(String(g.name).toLowerCase()) !== -1) goal = g; }
    if (!goal) return ask('مفيش هدف لسه — اعمل هدف الأول (مثلا: اعمل هدف جديد لابتوب 20000 جنيه) وبعدين أعملك خطة التوفير.');
    const remaining = goal.target - goal.saved;
    if (remaining <= 0) return ask('هدف "' + goal.name + '" خلصان بالفعل — ' + egp(goal.saved) + ' من ' + egp(goal.target) + '. مبروك!');
    const monthsLeft = chatMonthsLeft(goal.deadline, today);
    if (!monthsLeft) return ask('هدف "' + goal.name + '" مالوش معاد نهائي — قولي المعاد (مثلا 2027-03-01) عشان أحسبلك الخطة الشهرية.');
    const monthly = Math.ceil(remaining / monthsLeft);
    const n = Math.min(monthsLeft, 12);
    const milestones = [];
    for (let i = 0; i < n; i++) {
      const amt = (i === n - 1 && monthsLeft <= 12) ? remaining - monthly * (n - 1) : monthly;
      milestones.push({ month: chatMonthLabel(today, i), amount: amt });
    }
    return { kind: 'savingsPlan', reply: 'خطة توفير لهدف "' + goal.name + '": فاضل ' + egp(remaining) + ' على ' + monthsLeft + ' شهر — يعني ' + egp(monthly) + ' كل شهر لحد ' + goal.deadline + '. أكد من المعاينة عشان أضيفها كخطوات شهرية للهدف.', taskDraft: null, taskDoneDraft: null, goalDraft: null, savingsPlanDraft: { goalId: goal.id, goalName: goal.name, remaining: remaining, monthsLeft: monthsLeft, monthlyNeeded: monthly, deadline: goal.deadline, milestones: milestones }, dayPlanDraft: null };
  }
  if (chatHas(norm, ['خطة اليوم', 'خطط لي اليوم', 'خطط يومي', 'نظم يومي', 'نظم لي اليوم', 'خطة يومي', 'خططلي اليوم', 'خططلى اليوم', 'خطط اليوم'])) {
    const items = [];
    for (const t of ctx.overdue) items.push({ title: t.title + ' (متأخرة من ' + t.due_date + ')', kind: 'task', taskId: t.id });
    for (const t of ctx.todayTasks) items.push({ title: t.title, kind: 'task', taskId: t.id });
    for (const h of ctx.habits) { if (!ctx.doneSet[h.id]) items.push({ title: h.name, kind: 'habit', taskId: null }); }
    const primary = st.goals.find(function (g) { return g.is_primary; });
    const planText = items.length ? items.map(function (it, i) { return (i + 1) + '- ' + it.title; }).join(CHAT_NL) : 'مفيش مهام ولا عادات متسجلة للنهارده.';
    return { kind: 'dayPlan', reply: 'خطة اليوم (' + today + '):' + CHAT_NL + planText + (primary ? CHAT_NL + 'الهدف الأساسي ' + primary.name + ': فاضل ' + egp(primary.target - primary.saved) + ' لحد ' + primary.deadline : '') + CHAT_NL + 'أكد الخطة من المعاينة.', taskDraft: null, taskDoneDraft: null, goalDraft: null, savingsPlanDraft: null, dayPlanDraft: { date: today, items: items } };
  }
  return none;
}
app.post('/api/chat', requireUser, async (req, res) => {
  const text = String((req.body || {}).text || '').trim();
  if (!text) return err(res, 400, 'ERR:BAD_DATA');
  // Part C — per-user daily AI limit: 15 assistant messages/day (Cairo day).
  // Owner (is_owner=1) is exempt. Runs before any AI call or local handling.
  const day = cairoDate();
  if (!req.user.is_owner) {
    const used = await dbGet('SELECT count FROM ai_usage WHERE user_id=? AND day=?', req.user.id, day);
    if (used && used.count >= 15) {
      return res.json({ ok: true, source: 'limit', reply: 'وصلت للحد الأقصى لرسايل المساعد النهاردة — 15 رسالة في اليوم. جرّب تاني بكرة، ولو محتاج حاجة ضروري بص على صفحة التقارير أو التحليل.', draft: null });
    }
    if (used) await dbRun('UPDATE ai_usage SET count=count+1 WHERE user_id=? AND day=?', req.user.id, day);
    else await dbRun('INSERT INTO ai_usage (user_id, day, count) VALUES (?,?,1)', req.user.id, day);
  }
  const usedNow = await dbGet('SELECT count FROM ai_usage WHERE user_id=? AND day=?', req.user.id, day);
  const remaining = req.user.is_owner ? null : Math.max(0, 15 - ((usedNow && usedNow.count) || 0));
  let geminiFailed = false;
  const history = Array.isArray((req.body || {}).history) ? (req.body || {}).history.filter(function (m) { return m && typeof m.content === 'string'; }).slice(-8) : [];
  const historyText = history.map(function (m) { return (m.role === 'assistant' ? 'المساعد: ' : 'المستخدم: ') + String(m.content).slice(0, 500); }).join(CHAT_NL);
  const low = text.toLowerCase();
  const cats = await dbAll('SELECT * FROM categories WHERE user_id=?', req.user.id);
  const draft = parseMessage(text, cats);
  const cym = cairoYM();
  const today = cairoDate();
  const egp = (n) => `${(n / 100).toLocaleString('en-US')} ج.م`;
  const has = (...res) => res.some((re) => re.test(low));
  const st = await userState(req.user.id);
  const agg = await monthAggFor(req.user.id, cym.y, cym.m);
    const ctx = await chatContext(req.user.id, st, today);
  const norm = chatNorm(text);
  const chatDraft = chatDrafts(norm, text, ctx, st, today);
  const draftNote = chatDraft.kind === 'none' || chatDraft.kind === 'ask' ? '' : 'في مسودة جاهزة للمراجعة (لسه متنفذتش): ' + chatDraft.reply;
  // Part D — Gemini Flash (if configured). Falls back to the local assistant
  // below when no key is set or the call fails/times out.
  if (process.env.GEMINI_API_KEY) {
    const egpNum = (n) => (n / 100).toLocaleString('en-US');
    const primary = st.goals.find((g) => g.is_primary);
    const recent = st.transactions.slice(0, 5).map((t) => `${t.date} ${t.kind === 'income' ? 'دخل' : 'مصروف'} ${egpNum(t.amount)} ج.م ${t.category_name || ''} ${t.merchant || ''}`.trim()).join('\n');
    const summary = [
      `الشهر الحالي (${cym.y}-${String(cym.m).padStart(2, '0')}): دخل ${egpNum(agg.income)} ج.م، مصاريف ${egpNum(agg.expense)} ج.م، الصافي ${egpNum(agg.net)} ج.م.`,
      `المحافظ: كاش ${egpNum(st.wallets.cash)} ج.م، فيزا ${egpNum(st.wallets.visa)} ج.م، فودافون كاش ${egpNum(st.wallets.vodafone)} ج.م.`,
      primary ? `هدف ${primary.name}: جمعت ${egpNum(primary.saved)} من ${egpNum(primary.target)} ج.م، فاضل ${egpNum(primary.target - primary.saved)} ج.م، المعاد ${primary.deadline}.` : 'مفيش هدف أساسي.',
      `تقسيمة الدخل: أساسيات ${st.split.essentials}%، تحويش ${st.split.savings}%، شخصي ${st.split.personal}%، تطوير ${st.split.development}%.`,
      recent ? `آخر عمليات:\n${recent}` : 'مفيش عمليات مسجلة.',
    ].join('\n');
      const fullSummary = summary + CHAT_NL + ctx.summary;
  const prompt = 'أنت مساعد شخصي عربي مصري ودود، بتساعد محمد في فلوسه ومهامه وأهدافه وعاداته.' + CHAT_NL + 'بيانات المستخدم (استخدم الأرقام دي بس، ومتخترعش أي أرقام، ومتقولش إنك نفذت حاجة — انت بتقترح بس، والتنفيذ بيحصل بعد ما المستخدم يأكد من المعاينة):' + CHAT_NL + fullSummary + CHAT_NL + 'محادثة سابقة (الأحدث آخر حاجة):' + CHAT_NL + (historyText || 'مفيش') + CHAT_NL + draftNote + CHAT_NL + 'رسالة المستخدم: ' + text + CHAT_NL + 'رد بالعربي المصري باختصار. لو الرسالة فيها مبلغ أو عملية اقترحها كمسودة للمراجعة ومتسجلهاش بنفسك. لو المستخدم طلب حذف سجل مالي ارفض بأدب وقوله إن الحذف من التطبيق بس.';
        const geminiReply = await askGemini(prompt);
    if (geminiReply) return res.json({ ok: true, source: 'gemini', reply: geminiReply, draft: draft.amount ? draft : null, taskDraft: chatDraft.taskDraft || null, taskDoneDraft: chatDraft.taskDoneDraft || null, goalDraft: chatDraft.goalDraft || null, savingsPlanDraft: chatDraft.savingsPlanDraft || null, dayPlanDraft: chatDraft.dayPlanDraft || null, remaining: remaining, aiError: false });
    if (process.env.GEMINI_API_KEY) geminiFailed = true;
  }
    if (chatDraft.kind !== 'none') { return res.json({ ok: true, source: 'local', reply: chatDraft.reply, draft: draft.amount ? draft : null, taskDraft: chatDraft.taskDraft || null, taskDoneDraft: chatDraft.taskDoneDraft || null, goalDraft: chatDraft.goalDraft || null, savingsPlanDraft: chatDraft.savingsPlanDraft || null, dayPlanDraft: chatDraft.dayPlanDraft || null, remaining: remaining, aiError: geminiFailed }); }
  if (norm.indexOf('مهامي') !== -1 || norm.indexOf('مهام النهارده') !== -1 || norm.indexOf('مهام اليوم') !== -1 || norm.indexOf('ايه المهام') !== -1) { const list = ctx.todayTasks.length ? ctx.todayTasks.map(function (t) { return t.title; }).join('، ') : 'مفيش مهام للنهارده'; const over = ctx.overdue.length ? ' ومتأخرة: ' + ctx.overdue.map(function (t) { return t.title + ' (' + t.due_date + ')'; }).join('، ') : ''; return res.json({ ok: true, source: 'local', reply: 'مهام النهارده: ' + list + over + ' — لو عايز تضيف مهمة قولي: ضيف مهمة ...', draft: null, remaining: remaining, aiError: geminiFailed }); }
  if (norm.indexOf('اهدافي') !== -1 || norm.indexOf('ايه اهدافي') !== -1 || norm.indexOf('أهدافي') !== -1) { const gl = st.goals.length ? st.goals.map(function (g) { const pc = g.target ? Math.round((g.saved / g.target) * 100) : 0; return g.name + ': ' + egp(g.saved) + ' من ' + egp(g.target) + ' (' + pc + '%)'; }).join('، ') : 'مفيش أهداف لسه'; return res.json({ ok: true, source: 'local', reply: 'أهدافك: ' + gl, draft: null, remaining: remaining, aiError: geminiFailed }); }
  if (norm.indexOf('عاداتي') !== -1 || norm.indexOf('ايه عاداتي') !== -1) { const hl = ctx.habits.length ? ctx.habits.map(function (h) { return h.name + (ctx.doneSet[h.id] ? ' (اتعملت)' : ' (لسه)'); }).join('، ') : 'مفيش عادات لسه'; return res.json({ ok: true, source: 'local', reply: 'عاداتك النهارده: ' + hl, draft: null, remaining: remaining, aiError: geminiFailed }); }
  if (norm.indexOf('اخبارك') !== -1 || norm.indexOf('عامل ايه النهارده') !== -1 || norm.indexOf('ازيك النهارده') !== -1) { return res.json({ ok: true, source: 'local', reply: 'أهلاً يا محمد 👋 تمام الحمد لله — أنا مساعدك في المصاريف والمهام والأهداف. اسألني عن أي حاجة في فلوسك أو مهامك.', draft: null, remaining: remaining, aiError: geminiFailed }); }
  const topExp = (obj, n) => Object.entries(obj).filter(([, v]) => v.total < 0).sort((a, b) => Math.abs(b[1].total) - Math.abs(a[1].total)).slice(0, n);
  const topInc = (obj, n) => Object.entries(obj).filter(([, v]) => v.total > 0).sort((a, b) => b[1].total - a[1].total).slice(0, n);
  const sumKind = (rows, kind) => rows.reduce((s, t) => s + (t.kind === kind ? t.amount : 0), 0);
  const isQuestion = /كام|قد ايه|قد إيه|ليه|ازاي|إزاي|فين|امتى|مين|ايه|إيه|هل|how|what|why|when|which/.test(low);
  if (has(/^(سلام|هاي|هلا|اهلا|أهلا|ازيك|إزيك|صباح|مساء|هاى)/, /بتعمل ايه/, /ساعدني/, /ممكن تساعد/, /ايه اللي تقدر/, /إيه اللي تقدر/, /قدراتك/, /help|hello|hi\b/)) {
    return res.json({ ok: true, source: 'local', reply: 'أهلاً يا محمد 👋 عامل إيه؟ أنا مساعدك في المصاريف — اسألني عن أي حاجة في فلوسك وهجاوبك من بياناتك انت بس، أو قولّي عملية وأنا أسجلها. جرّب: "صرفت كام الشهر ده؟" — "باقي كام؟" — "صرفت كام على أوبر؟" — "هدف vndl وصل كام؟"', draft: null });
  }
  if (draft.amount && !isQuestion && has(/صرفت|دفعت|اشتريت|قبضت|دخل|مرتب|حولت|spent|paid|income|bought|received/)) {
    const kindWord = draft.kind === 'income' ? 'دخل' : 'مصروف';
    return res.json({ ok: true, source: 'local', reply: `تمام يا محمد، ${kindWord} ${egp(draft.amount)}${draft.merchant ? ' — ' + draft.merchant : ''} — راجعها تحت ودوس حفظ.`, draft });
  }
  if (!draft.amount && !isQuestion && has(/صرفت|دفعت|اشتريت|قبضت|دخل|مرتب|حولت|spent|paid|income|bought|received/)) {
    return res.json({ ok: true, source: 'local', reply: `تمام، ${draft.merchant || draft.category} — بس المبلغ كام؟ قولي الرقم وأنا أضيفها على طول.`, draft: null });
  }
  if (has(/هدف|vndl|فندل|التحويش|الهدف/)) {
    const primary = st.goals.find((g) => g.is_primary);
    if (!primary) return res.json({ ok: true, source: 'local', reply: 'مفيش هدف أساسي متسجل عندك دلوقتي — ضيف هدف من صفحة الأهداف.', draft: null });
    const left = primary.target - primary.saved;
    const needMonthly = Math.ceil(left / 3 / 100);
    return res.json({ ok: true, source: 'local', reply: `هدف ${primary.name} ماشي تمام: جمعت ${egp(primary.saved)} من ${egp(primary.target)} — فاضل ${egp(left)}، يعني حوالي ${needMonthly.toLocaleString('en-US')} ج.م في الشهر وتوصل في معادك (${primary.deadline}).`, draft: null });
  }
  if (has(/محفظ|محافظ|رصيد/)) {
    if (has(/فودافون|vodafone/)) return res.json({ ok: true, source: 'local', reply: `رصيد فودافون كاش: ${egp(st.wallets.vodafone)}.`, draft: null });
    if (has(/فيزا|visa|كارت/)) return res.json({ ok: true, source: 'local', reply: `رصيد الفيزا: ${egp(st.wallets.visa)}.`, draft: null });
    if (has(/كاش|cash/)) return res.json({ ok: true, source: 'local', reply: `رصيد الكاش: ${egp(st.wallets.cash)}.`, draft: null });
    return res.json({ ok: true, source: 'local', reply: `معاك دلوقتي: كاش ${egp(st.wallets.cash)} — فيزا ${egp(st.wallets.visa)} — فودافون كاش ${egp(st.wallets.vodafone)} — الإجمالي ${egp(st.wallets.cash + st.wallets.visa + st.wallets.vodafone)}.`, draft: null });
  }
  if (has(/امبارح|أمس|yesterday/)) {
    const d = addDays(today, -1);
    const rows = st.transactions.filter((t) => t.date === d);
    if (!rows.length) return res.json({ ok: true, source: 'local', reply: `امبارح (${d}) مفيش عمليات متسجلة.`, draft: null });
    const top = rows.slice(0, 3).map((t) => `${t.kind === 'income' ? 'دخل' : 'مصروف'} ${egp(t.amount)} ${t.category_name || ''} ${t.merchant || ''}`).join('، ');
    return res.json({ ok: true, source: 'local', reply: `امبارح (${d}) صرفت ${egp(sumKind(rows, 'expense'))} ودخل ${egp(sumKind(rows, 'income'))} — ${top}.`, draft: null });
  }
  if (has(/النهارده|اليوم|today/)) {
    const rows = st.transactions.filter((t) => t.date === today);
    if (!rows.length) return res.json({ ok: true, source: 'local', reply: `النهارده (${today}) لسه مفيش عمليات متسجلة.`, draft: null });
    return res.json({ ok: true, source: 'local', reply: `النهارده (${today}) صرفت ${egp(sumKind(rows, 'expense'))} ودخل ${egp(sumKind(rows, 'income'))} في ${rows.length} عملية.`, draft: null });
  }
  if (has(/الأسبوع|الاسبوع|آخر 7|اخر 7|last 7|week/)) {
    const from = addDays(today, -6);
    const rows = st.transactions.filter((t) => t.date >= from && t.date <= today);
    return res.json({ ok: true, source: 'local', reply: `آخر 7 أيام (${from} → ${today}) صرفت ${egp(sumKind(rows, 'expense'))} ودخل ${egp(sumKind(rows, 'income'))} — الصافي ${egp(sumKind(rows, 'income') - sumKind(rows, 'expense'))}.`, draft: null });
  }
  if (has(/الشهر اللي فات|الشهر الماضي|last month/)) {
    let py = cym.y, pm = cym.m - 1;
    if (pm === 0) { pm = 12; py -= 1; }
    const pa = await monthAggFor(req.user.id, py, pm);
    return res.json({ ok: true, source: 'local', reply: `الشهر اللي فات (${py}-${String(pm).padStart(2, '0')}): دخل ${egp(pa.income)} — مصاريف ${egp(pa.expense)} — الصافي ${egp(pa.net)}.`, draft: null });
  }
  const onM = low.match(/على\s+([^\s؟?]+)/);
  if (has(/كام/) && onM) {
    const rawWord = onM[1];
    const word = MERCHANT_WORDS[rawWord] || MERCHANT_WORDS[rawWord.toLowerCase()] || rawWord;
    const catHit = Object.entries(agg.byCategory).find(([k]) => k.includes(word) || word.includes(k));
    if (catHit) return res.json({ ok: true, source: 'local', reply: `صرفت على ${catHit[0]} الشهر ده ${egp(Math.abs(catHit[1].total))} في ${catHit[1].count} عملية.`, draft: null });
    const merHit = Object.entries(agg.byMerchant).find(([k]) => k.toLowerCase().includes(word.toLowerCase()) || k.toLowerCase().includes(rawWord.toLowerCase()) || word.toLowerCase().includes(k.toLowerCase()));
    if (merHit) return res.json({ ok: true, source: 'local', reply: `صرفت على ${merHit[0]} الشهر ده ${egp(Math.abs(merHit[1].total))} في ${merHit[1].count} عملية.`, draft: null });
    const tops = topExp(agg.byMerchant, 3).map(([k, v]) => `${k} ${egp(Math.abs(v.total))}`).join('، ');
    return res.json({ ok: true, source: 'local', reply: `مصرفتش على ${rawWord} الشهر ده — أكتر جهات صرفت عليها: ${tops || 'لسه مفيش مصاريف الشهر ده'}.`, draft: null });
  }
  if (has(/أكبر|اكبر|أكتر حاجة|اكتر حاجة|أعلى مصروف|أعلى بند|biggest|largest|top/)) {
    const tc = topExp(agg.byCategory, 1)[0];
    const bigTx = st.transactions.filter((t) => t.kind === 'expense' && t.date.startsWith(`${cym.y}-${String(cym.m).padStart(2, '0')}`)).sort((a, b) => b.amount - a.amount)[0];
    if (!tc && !bigTx) return res.json({ ok: true, source: 'local', reply: 'لسه مفيش مصاريف الشهر ده.', draft: null });
    return res.json({ ok: true, source: 'local', reply: `أكبر حاجة صرفت عليها الشهر ده كانت ${tc ? `${tc[0]} (${egp(Math.abs(tc[1].total))})` : '—'}${bigTx ? ` — وأكبر عملية لوحدها: ${egp(bigTx.amount)} ${bigTx.category_name || ''} ${bigTx.merchant || ''} يوم ${bigTx.date}.` : ''}`, draft: null });
  }
  if (has(/دخل|قبضت|الداخل|income/)) {
    const ti = topInc(agg.byCategory, 1)[0];
    return res.json({ ok: true, source: 'local', reply: `دخل الشهر ده ${egp(agg.income)}${ti ? ` — أكبر مصدر دخل: ${ti[0]} (${egp(ti[1].total)}).` : ''}`, draft: null });
  }
  if (has(/تقسيم|التقسيمة|متقسمة|split/)) {
    return res.json({ ok: true, source: 'local', reply: `بص، دخل الشهر (${egp(agg.income)}) متقسم كده: أساسيات ${egp(agg.allocations.essentials)} — تحويش ${egp(agg.allocations.savings)} — شخصي ${egp(agg.allocations.personal)} — تطوير ${egp(agg.allocations.development)}.`, draft: null });
  }
  if (has(/كام عملية|عدد العمليات/)) {
    return res.json({ ok: true, source: 'local', reply: `عملت ${agg.rows.length} عملية الشهر ده.`, draft: null });
  }
  if (has(/نصيح|أوفر|اوفر|اقلل|قلل|وفّر|وفر|نصيحة/)) {
    const tc = topExp(agg.byCategory, 1)[0];
    const over = agg.spent.essentials > agg.allocations.essentials;
    return res.json({ ok: true, source: 'local', reply: `بص يا صاحبي: ${tc ? `أكبر تسريب عندك هو ${tc[0]} (${egp(Math.abs(tc[1].total))}) — لو قللت منه 20% توفر حوالي ${egp(Math.abs(tc[1].total) * 0.2)}.` : 'لسه مفيش مصاريف الشهر ده.'}${over ? ' والأساسيات عدت ميزانيتها، راجع الأكل والمواصلات.' : ''}`, draft: null });
  }
  if (has(/صرفت|مصاريف|المصاريف|الخارج|expense|spent/)) {
    const tc = topExp(agg.byCategory, 1)[0];
    return res.json({ ok: true, source: 'local', reply: `بص يا محمد، الشهر ده صرفت ${egp(agg.expense)}${tc ? `، وأكبر بند كان ${tc[0]} (${egp(Math.abs(tc[1].total))}).` : '.'} دخلك ${egp(agg.income)} والصافي ${egp(agg.net)}.`, draft: null });
  }
  if (has(/باقي|الباقي|الصافي|المتبقي|معايا كام|remaining|net|balance/)) {
    return res.json({ ok: true, source: 'local', reply: `الصافي بتاع الشهر ده ${egp(agg.net)} — ومعاك في المحافظ: كاش ${egp(st.wallets.cash)}، فيزا ${egp(st.wallets.visa)}، فودافون كاش ${egp(st.wallets.vodafone)}.`, draft: null });
  }
  return res.json({ ok: true, source: 'local', reply: 'مش فاهم قصدك بالظبط يا محمد — بس أقدر أساعدك في فلوسك ومهامك وأهدافك وعاداتك يا محمد — جرّب تسألني: "صرفت كام الشهر ده؟" أو "باقي كام؟" أو "صرفت كام على أوبر؟" أو "هدف vndl وصل كام؟"، أو قول عملية: "صرفت 200 أوبر كاش".', draft: draft.amount ? draft : null });
});
// ---- Reports ----
function reportText(lang, data) {
  const ar = lang !== 'en';
  const money = (n) => `${(n / 100).toLocaleString('en-US')} ${ar ? 'ج.م' : 'EGP'}`;
  const goalLabel = data.goalName || (ar ? 'التحويش' : 'savings');
const lines = [];
  if (ar) {
    lines.push(`تقريرك الأسبوعي — من ${data.from} إلى ${data.to}`);
    lines.push(`الداخل: ${money(data.income)}  الخارج: ${money(data.expense)}  المتبقي: ${money(data.net)}`);
    lines.push(`داخل الأسبوع اتقسم أوتوماتيك (${data.split.essentials}% أساسيات / ${data.split.savings}% تحويش ${goalLabel} / ${data.split.personal}% شخصي / ${data.split.development}% تطوير):`);
    for (const [k, v] of Object.entries(data.allocations)) lines.push(`- ${k}: ${money(v)}`);
    if (data.goalName) lines.push(`هدف ${data.goalName}: جمعت ${money(data.goalSaved)} من ${money(data.goalTarget)} — فاضل ${money(data.goalTarget - data.goalSaved)}.`);
  } else {
    lines.push(`Your weekly report — ${data.from} to ${data.to}`);
    lines.push(`Income: ${money(data.income)}  Expenses: ${money(data.expense)}  Remaining: ${money(data.net)}`);
    lines.push(`This week's income auto-split (${data.split.essentials}% essentials / ${data.split.savings}% savings ${goalLabel} / ${data.split.personal}% personal / ${data.split.development}% development):`);
    for (const [k, v] of Object.entries(data.allocations)) lines.push(`- ${k}: ${money(v)}`);
    if (data.goalName) lines.push(`Goal ${data.goalName}: saved ${money(data.goalSaved)} of ${money(data.goalTarget)} — ${money(data.goalTarget - data.goalSaved)} left.`);
  }
  return lines.join('\n');
}
app.get('/api/weekly-report', requireUser, async (req, res) => {
  const st = await userState(req.user.id);
  const lang = (req.query.lang === 'en' ? 'en' : (st.settings.lang || 'ar'));
  const to = cairoDate(); const from = addDays(to, -6);
  const rows = st.transactions.filter((t) => t.date >= from && t.date <= to);
  let income = 0, expense = 0;
  const byCat = {}, byMer = {};
  for (const t of rows) {
    if (t.kind === 'income') income += t.amount; else expense += t.amount;
    const k = t.category_name || 'أخرى'; byCat[k] = (byCat[k] || 0) + t.amount;
    if (t.merchant) byMer[t.merchant] = (byMer[t.merchant] || 0) + t.amount;
  }
  const alloc = splitOf(income, st.split);
  const primary = st.goals.find((g) => g.is_primary);
  const data = { from, to, income, expense, net: income - expense, byCategory: byCat, byMerchant: byMer, wallets: st.wallets, split: st.split, allocations: alloc, goalName: primary ? primary.name : '', goalSaved: primary ? primary.saved : 0, goalTarget: primary ? primary.target : 0 };
  res.json({ ok: true, ...data, text: reportText(lang, data) });
});
app.get('/api/monthly-report', requireUser, async (req, res) => {
  const cym = cairoYM();
  const y = Number(req.query.year) || cym.y; const m = Number(req.query.month) || cym.m;
  const agg = await monthAggFor(req.user.id, y, m);
  const st = await userState(req.user.id);
  const primary = st.goals.find((g) => g.is_primary);
  const suggestions = [];
  const exp = agg.expense || 1;
  const topCat = Object.entries(agg.byCategory).filter(([, v]) => v.total < 0).sort((a, b) => a[1].total - b[1].total)[0];
  if (topCat) suggestions.push(`أكبر بند صرف هو ${topCat[0]} (${Math.round(-topCat[1].total / exp * 100)}% من مصاريف الشهر).`);
  const needMonthly = primary ? Math.ceil((primary.target - primary.saved) / 3 / 100) : 0;
  if (primary) suggestions.push(`هدف ${primary.name}: فاضل ${((primary.target - primary.saved) / 100).toLocaleString('en-US')} ج.م، والمطلوب حوالي ${needMonthly.toLocaleString('en-US')} ج.م في الشهر عشان توصل في معاده.`);
  if (agg.spent.essentials > agg.allocations.essentials) suggestions.push('الأساسيات عدت ميزانيتها الشهر ده — راجع الأكل والمواصلات.');
  else suggestions.push('الأساسيات ماشية جوه ميزانيتها الشهر ده — كمل كده.');
  if (agg.income === 0) suggestions.push('مفيش دخل متسجل الشهر ده — سجل أي دخل عشان التقسيمة تشتغل.');
  res.json({ ok: true, ...agg, goalSaved: primary ? primary.saved : 0, goalTarget: primary ? primary.target : 0, suggestions });
});
// ---- Excel export (7 tabs, live formulas, Mohamed's sheet style) ----
app.get('/api/export.xlsx', requireUser, async (req, res) => {
  const ExcelJS = require('exceljs');
  const cym = cairoYM();
  const y = Number(req.query.year) || cym.y; const m = Number(req.query.month) || cym.m;
  const st = await userState(req.user.id);
  const agg = await monthAggFor(req.user.id, y, m);
const primary = st.goals.find((g) => g.is_primary);
const wb = new ExcelJS.Workbook();
  wb.creator = 'Expense Tracker';
  const TITLE = { font: { name: 'Arial', size: 16, bold: true, color: { argb: 'FF000000' } } };
  const HEAD = { font: { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF222222' } } };
  const MONEY = '#,##0.00;[Red](#,##0.00)';
  function sheet(name, rtl) {
    const ws = wb.addWorksheet(name);
    ws.views = [{ rightToLeft: !!rtl, showGridLines: false }];
    return ws;
  }
  function title(ws, text, cols) {
    ws.mergeCells(1, 1, 1, cols);
    const c = ws.getCell(1, 1); c.value = text; Object.assign(c, TITLE);
    ws.getRow(1).height = 28;
  }
  function headerRow(ws, row, values) {
    values.forEach((v, i) => { const c = ws.getCell(row, i + 1); c.value = v; Object.assign(c, HEAD); });
    ws.getRow(row).height = 22;
  }
  function zebra(ws, row) {
    if (row % 2 === 0) for (let i = 1; i <= ws.columnCount; i++) ws.getCell(row, i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } };
  }
  const lang = st.settings.lang || 'ar';
  const rtl = lang !== 'en';
  const money = (n) => n / 100;
  // 1) Month summary
  const ws1 = sheet('ملخص الشهر', rtl);
  ws1.columns = [{ width: 34 }, { width: 22 }, { width: 22 }, { width: 22 }, { width: 22 }];
  title(ws1, `ملخص ${y}-${String(m).padStart(2, '0')}`, 5);
  headerRow(ws1, 3, ['البيان', 'القيمة (ج.م)', '', '', '']);
  const sumRows = [['إجمالي الدخل', `=SUM(العمليات!G:G)`], ['إجمالي المصاريف', `=SUM(العمليات!H:H)`], ['الصافي (المتبقي)', '=B4-B5'], ['عدد العمليات', `=COUNTA(العمليات!A:A)-3`]];
  sumRows.forEach((r, i) => { const row = 4 + i; ws1.getCell(row, 1).value = r[0]; const c = ws1.getCell(row, 2); c.value = { formula: r[1] }; c.numFmt = MONEY; zebra(ws1, row); });
  ws1.getCell(8, 1).value = 'أرصدة المحافظ الحالية'; ws1.getCell(8, 1).font = { bold: true };
  [['كاش', 'cash'], ['فيزا', 'visa'], ['فودافون كاش', 'vodafone']].forEach(([label, w], i) => {
    const row = 9 + i; ws1.getCell(row, 1).value = label; const c = ws1.getCell(row, 2); c.value = money(st.wallets[w]); c.numFmt = MONEY; zebra(ws1, row);
  });
  ws1.getCell(12, 1).value = 'تقسيمة دخل الشهر';
  headerRow(ws1, 13, ['الجزء', 'النسبة', 'المخصص (ج.م)', 'المصروف (ج.م)', 'المتبقي (ج.م)']);
  [['أساسيات', st.split.essentials, '=B4*' + st.split.essentials + '/100', agg.spent.essentials], [(primary ? 'تحويش ' + primary.name : 'تحويش'), st.split.savings, '=B4*' + st.split.savings + '/100', 0], ['شخصي ومتعة', st.split.personal, '=B4*' + st.split.personal + '/100', agg.spent.personal], ['تطوير وشغل', st.split.development, '=B4*' + st.split.development + '/100', agg.spent.development]].forEach((r, i) => {
    const row = 14 + i;
    ws1.getCell(row, 1).value = r[0]; ws1.getCell(row, 2).value = r[1] / 100; ws1.getCell(row, 2).numFmt = '0%';
    const c3 = ws1.getCell(row, 3); c3.value = { formula: r[2] }; c3.numFmt = MONEY;
    const c4 = ws1.getCell(row, 4); c4.value = money(r[3]); c4.numFmt = MONEY;
    const c5 = ws1.getCell(row, 5); c5.value = { formula: `C${row}-D${row}` }; c5.numFmt = MONEY;
    zebra(ws1, row);
  });
  ws1.views[0].state = 'frozen'; ws1.views[0].ySplit = 3;
  // 2) Operations
  const ws2 = sheet('العمليات', rtl);
  ws2.columns = [{ width: 14 }, { width: 10 }, { width: 18 }, { width: 22 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 20 }];
  title(ws2, `عمليات ${y}-${String(m).padStart(2, '0')}`, 9);
  headerRow(ws2, 3, ['التاريخ', 'النوع', 'التصنيف', 'دفعت لمين / جاي منين', 'المحفظة', 'المبلغ (ج.م)', 'داخل (ج.م)', 'خارج (ج.م)', 'ملاحظة']);
  agg.rows.forEach((t, i) => {
    const row = 4 + i;
    ws2.getCell(row, 1).value = t.date; ws2.getCell(row, 2).value = t.kind === 'income' ? 'دخل' : 'مصروف';
    ws2.getCell(row, 3).value = t.category_name; ws2.getCell(row, 4).value = t.merchant;
    ws2.getCell(row, 5).value = t.wallet;
    const c6 = ws2.getCell(row, 6); c6.value = money(t.amount); c6.numFmt = MONEY;
    const c7 = ws2.getCell(row, 7); c7.value = { formula: `=IF(B${row}="دخل",F${row},0)` }; c7.numFmt = MONEY;
    const c8 = ws2.getCell(row, 8); c8.value = { formula: `=IF(B${row}="مصروف",F${row},0)` }; c8.numFmt = MONEY;
    ws2.getCell(row, 9).value = t.note || ''; zebra(ws2, row);
  });
  const totRow = 4 + agg.rows.length;
  ws2.getCell(totRow, 1).value = 'الإجمالي';
  for (const col of [6, 7, 8]) { const c = ws2.getCell(totRow, col); c.value = { formula: `=SUM(${String.fromCharCode(64 + col)}4:${String.fromCharCode(64 + col)}${totRow - 1})` }; c.numFmt = MONEY; c.font = { bold: true }; }
  ws2.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: 9 } };
  // 3) Analysis
  const ws3 = sheet('التحليل', rtl);
  ws3.columns = [{ width: 26 }, { width: 16 }, { width: 18 }, { width: 16 }];
  title(ws3, `تحليل ${y}-${String(m).padStart(2, '0')}`, 4);
  ws3.getCell(3, 1).value = 'الصرف حسب التصنيف'; ws3.getCell(3, 1).font = { bold: true };
  headerRow(ws3, 4, ['التصنيف', 'عدد العمليات', 'الإجمالي (ج.م)', '% من المصاريف']);
  let r3 = 5;
  for (const [k, v] of Object.entries(agg.byCategory)) {
    ws3.getCell(r3, 1).value = k; ws3.getCell(r3, 2).value = v.count;
    const c = ws3.getCell(r3, 3); c.value = money(Math.abs(v.total)); c.numFmt = MONEY;
    const p = ws3.getCell(r3, 4); p.value = { formula: `=IF($B$5=0,0,C${r3}/$B$5)` }; p.numFmt = '0%';
    zebra(ws3, r3); r3++;
  }
  ws3.getCell(r3, 1).value = 'الإجمالي'; const ct = ws3.getCell(r3, 3); ct.value = { formula: `=SUM(C5:C${r3 - 1})` }; ct.numFmt = MONEY; ct.font = { bold: true };
  ws3.getCell(r3 + 2, 1).value = 'الصرف حسب الجهة (دفعت لمين؟)'; ws3.getCell(r3 + 2, 1).font = { bold: true };
  headerRow(ws3, r3 + 3, ['الجهة', 'عدد المرات', 'الإجمالي (ج.م)', '% من المصاريف']);
  let r4 = r3 + 4;
  for (const [k, v] of Object.entries(agg.byMerchant)) {
    ws3.getCell(r4, 1).value = k; ws3.getCell(r4, 2).value = v.count;
    const c = ws3.getCell(r4, 3); c.value = money(Math.abs(v.total)); c.numFmt = MONEY; zebra(ws3, r4); r4++;
  }
  // 4) Wallets
  const ws4 = sheet('المحافظ', rtl);
  ws4.columns = [{ width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 20 }];
  title(ws4, `المحافظ — ${y}-${String(m).padStart(2, '0')}`, 5);
  headerRow(ws4, 3, ['المحفظة', 'رصيد البداية (ج.م)', 'داخل الشهر (ج.م)', 'خارج الشهر (ج.م)', 'الرصيد الحالي (ج.م)']);
  [['كاش', st.settings.cash_start, 'cash'], ['فيزا', st.settings.visa_start, 'visa'], ['فودافون كاش', st.settings.vodafone_start, 'vodafone']].forEach(([label, start, w], i) => {
    const row = 4 + i;
    ws4.getCell(row, 1).value = label;
    const c2 = ws4.getCell(row, 2); c2.value = money(start); c2.numFmt = MONEY;
    const c3 = ws4.getCell(row, 3); c3.value = { formula: `=SUMIFS(العمليات!G:G,العمليات!E:E,"${w}")` }; c3.numFmt = MONEY;
    const c4 = ws4.getCell(row, 4); c4.value = { formula: `=SUMIFS(العمليات!H:H,العمليات!E:E,"${w}")` }; c4.numFmt = MONEY;
    const c5 = ws4.getCell(row, 5); c5.value = { formula: `=B${row}+C${row}-D${row}` }; c5.numFmt = MONEY;
    zebra(ws4, row);
  });
  // 5) Weekly report (last 7 days, values as formulas where possible)
  const ws5 = sheet('التقرير الأسبوعي', rtl);
  ws5.columns = [{ width: 34 }, { width: 22 }];
  title(ws5, 'التقرير الأسبوعي', 2);
  const to = cairoDate(); const from = addDays(to, -6);
  ws5.getCell(3, 1).value = `من ${from} إلى ${to}`;
  const wkRows = st.transactions.filter((t) => t.date >= from && t.date <= to);
  let wkIn = 0, wkOut = 0; for (const t of wkRows) t.kind === 'income' ? wkIn += t.amount : wkOut += t.amount;
  [['الداخل', wkIn], ['الخارج', wkOut], ['المتبقي', wkIn - wkOut]].forEach(([l, v], i) => { const row = 5 + i; ws5.getCell(row, 1).value = l; const c = ws5.getCell(row, 2); c.value = money(v); c.numFmt = MONEY; zebra(ws5, row); });
  // 6) Monthly report
  const ws6 = sheet('التقرير الشهري', rtl);
  ws6.columns = [{ width: 40 }, { width: 22 }];
  title(ws6, `التقرير الشهري — ${y}-${String(m).padStart(2, '0')}`, 2);
  const mr = [['إجمالي الدخل', `='ملخص الشهر'!B4`], ['إجمالي المصاريف', `='ملخص الشهر'!B5`], ['الصافي', `='ملخص الشهر'!B6`], [(primary ? 'اللي راح لـ ' + primary.name + ' الشهر ده' : 'اللي اتحوش الشهر ده'), money(agg.allocations.savings)], [(primary ? 'إجمالي صندوق ' + primary.name + ' لحد دلوقتي' : 'إجمالي التحويش لحد دلوقتي'), money(primary ? primary.saved : 0)], ['فاضل على الهدف', money(primary ? primary.target - primary.saved : 0)]];
  mr.forEach(([l, v], i) => {
    const row = 3 + i; ws6.getCell(row, 1).value = l;
    const c = ws6.getCell(row, 2);
    if (typeof v === 'string' && v.startsWith('=')) c.value = { formula: v.slice(1) }; else c.value = v;
    c.numFmt = MONEY; zebra(ws6, row);
  });
  ws6.getCell(10, 1).value = 'اقتراحات بناءً على أرقام الشهر'; ws6.getCell(10, 1).font = { bold: true };
  const sug = [];
  if (agg.spent.essentials > agg.allocations.essentials) sug.push('الأساسيات عدت ميزانيتها الشهر ده — راجع الأكل والمواصلات.');
  else sug.push('الأساسيات ماشية جوه ميزانيتها الشهر ده — كمل كده.');
  if (primary) sug.push(`هدف ${primary.name}: فاضل ${((primary.target - primary.saved) / 100).toLocaleString('en-US')} ج.م.`);
  sug.forEach((s, i) => { ws6.getCell(11 + i, 1).value = `${i + 1}. ${s}`; });
  // 7) Settings
  const ws7 = sheet('الإعدادات', rtl);
  ws7.columns = [{ width: 30 }, { width: 30 }];
  title(ws7, 'الإعدادات', 2);
  [['نسبة الأساسيات', st.split.essentials + '%'], ['نسبة ' + (primary ? 'تحويش ' + primary.name : 'تحويش'), st.split.savings + '%'], ['نسبة الشخصي والمتعة', st.split.personal + '%'], ['نسبة التطوير والشغل', st.split.development + '%'], ['الهدف (ج.م)', money(primary ? primary.target : 0)], ['تاريخ الهدف', primary ? primary.deadline : ''], ['إيميل التقرير الأسبوعي', st.settings.report_email || '']].forEach(([l, v], i) => {
    const row = 3 + i; ws7.getCell(row, 1).value = l; ws7.getCell(row, 2).value = v; zebra(ws7, row);
  });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="expense-${y}-${String(m).padStart(2, '0')}.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
});

// ---- Email the monthly sheet now (one-off send, same Gmail SMTP) ----
app.post('/api/send-report', requireUser, async (req, res) => {
  try {
    const st = await userState(req.user.id);
    const to = (st.settings.report_email || '').trim() || req.user.email;
    const cym = cairoYM();
    const y = Number((req.body || {}).year) || cym.y;
    const m = Number((req.body || {}).month) || cym.m;
    const agg = await monthAggFor(req.user.id, y, m);
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return err(res, 500, 'ERR:NO_SMTP');
    const host = req.get('host');
    const proto = (req.get('x-forwarded-proto') || 'https').split(',')[0];
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || req.query.token || '';
    const xr = await fetch(`${proto}://${host}/api/export.xlsx?year=${y}&month=${m}&token=${token}`);
    if (!xr.ok) return err(res, 500, 'ERR:EXPORT_FAILED');
    const buf = Buffer.from(await xr.arrayBuffer());
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({ host: process.env.SMTP_HOST || 'smtp.gmail.com', port: Number(process.env.SMTP_PORT || 587), secure: false, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
    const money = (n) => `${(n / 100).toLocaleString('en-US')} ج.م`;
    const primary = st.goals.find((g) => g.is_primary);
    const ym = `${y}-${String(m).padStart(2, '0')}`;
    const text = `أهلاً يا محمد 👋\nتقرير مصاريفك بتاع شهر ${ym} جاهز، والشيت الكامل مرفق في الإيميل.\nالداخل: ${money(agg.income)}\nالخارج: ${money(agg.expense)}\nالمتبقي: ${money(agg.net)}\n${primary ? `هدف ${primary.name}: جمعت ${money(primary.saved)} من ${money(primary.target)} — فاضل ${money(primary.target - primary.saved)}، وكل جنيه بتحوشه بيقربك من البراند بتاعك 💪\n` : ''}كمل كده، انت قدها.`;
    await transporter.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, subject: `تقرير المصاريف ${ym} — شيت إكسيل`, text, attachments: [{ filename: `expense-${ym}.xlsx`, content: buf }] });
    res.json({ ok: true, to });
  } catch (e) { console.error('send-report failed', e.message); return err(res, 500, 'ERR:SEND_FAILED'); }
});

// SPA fallback
app.get('*', async (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, () => console.log(`Expense tracker listening on http://localhost:${PORT}`));
}
app.use((e, req, res, next) => { console.error(e); if (!res.headersSent) res.status(500).json({ ok: false, error: 'Server error' }); });
module.exports = app;
