// Phase 4 - bank SMS parsing (paste-only), per-user merchant mappings, smart-notification settings.
// Paste-only: the user copies a bank SMS and pastes it; nothing is read from SMS automatically.
// All endpoints filter by req.user.id. Confirming a parsed SMS reuses the existing
// POST /api/transactions endpoint, so all financial logic (splits, wallets, vndl auto-fill)
// stays exactly as it is.
module.exports = function (app, d) {
  const { dbGet, dbAll, dbRun, requireUser, cairoDate } = d;
  const err = (res, status, message) => res.status(status).json({ ok: false, error: message });
  const WALLETS = ['cash', 'visa', 'vodafone'];
  const MIG = [
    "CREATE TABLE IF NOT EXISTS sms_mappings (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, merchant_key TEXT NOT NULL, merchant_name TEXT NOT NULL DEFAULT '', category_id INTEGER, category_name TEXT NOT NULL DEFAULT '', wallet TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'expense', updated_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(user_id, merchant_key))",
    'ALTER TABLE settings ADD COLUMN notify_morning INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE settings ADD COLUMN notify_budget INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE settings ADD COLUMN notify_goal INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE settings ADD COLUMN notify_evening INTEGER NOT NULL DEFAULT 1',
  ];
  async function ensureCols() {
    for (const m of MIG) { try { await dbRun(m); } catch (e) {} }
  }
  ensureCols();

  // ---- SMS text parsing ----
  function normDigits(s) {
    return String(s || '').replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[٬,]/g, '').replace(/٫/g, '.');
  }
  function merchantKey(name) {
    return String(name || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, ' ').trim().replace(/\s+/g, ' ');
  }
  const KNOWN_MERCHANTS = ['carrefour', 'amazon', 'jumia', 'noon', 'uber', 'careem', 'vodafone', 'spinneys', 'hyper one', 'lulu', 'mcdonald', 'kfc', 'pizza hut', 'costa', 'starbucks', 'shell', 'mobil', 'total', 'netflix', 'spotify', 'كارفور', 'أمازون', 'جوميا', 'نون', 'أوبر', 'كريم', 'فودافون', 'سبينس', 'هايبر', 'ماكدونالدز', 'كنتاكي', 'صيدلية', 'العزبي'];
  const CAT_RULES = [
    { re: /كارفور|سبينس|هايبر|سوبر|بقالة|خضار|carrefour|spinneys|hyper|grocery|supermarket|market/i, names: ['بقالة', 'طعام', 'سوبر', 'أكل'] },
    { re: /مطعم|ماكدونالدز|كنتاكي|بيتزا|كافيه|قهوة|restaurant|mcdonald|kfc|pizza|cafe|coffee/i, names: ['مطاعم', 'طعام', 'أكل', 'خروجات'] },
    { re: /أمازون|جوميا|نون|تسوق|ملابس|amazon|jumia|noon|shopping|clothes/i, names: ['تسوق', 'ملابس', 'مشتريات'] },
    { re: /صيدلية|دواء|علاج|pharmacy|medicine|drug/i, names: ['صحة', 'دواء', 'صيدلية'] },
    { re: /بنزين|وقود|موبيل|شل|توتال|gas|fuel|petrol|station/i, names: ['مواصلات', 'بنزين', 'سيارة'] },
    { re: /أوبر|كريم|مواصلات|تاكسي|uber|careem|taxi|transport/i, names: ['مواصلات', 'تنقلات'] },
    { re: /كهرباء|مياه|فاتورة|نت|اتصالات|فودافون|electricity|water|internet|bill|telecom/i, names: ['فواتير', 'مرافق', 'اتصالات'] },
    { re: /سينما|نتفليكس|سبوتيفاي|ترفيه|cinema|netflix|spotify|entertainment/i, names: ['ترفيه', 'خروجات'] },
    { re: /تعليم|كورس|مدرسة|education|course|school/i, names: ['تعليم', 'تطوير'] },
    { re: /اشتراك|subscription/i, names: ['اشتراكات', 'ترفيه'] },
  ];
  function parseSms(raw) {
    const text = String(raw || '').trim();
    const clean = normDigits(text);
    let amount = null;
    let m = clean.match(/(?:EGP|LE|جنيه|جنيهات|ج\.م)\s*[:\-]?\s*([0-9]+(?:\.[0-9]{1,2})?)|([0-9]+(?:\.[0-9]{1,2})?)\s*(?:EGP|LE|جنيه|جنيهات|ج\.م)/i);
    if (m) amount = parseFloat(m[1] || m[2]);
    if (!amount) {
      m = clean.match(/(?:خصم|شراء|سحب|مبلغ|دفع|قيمة|amount|purchase|withdrawn|debited|payment|paid)[^\d]{0,20}([0-9]+(?:\.[0-9]{1,2})?)/i);
      if (m) amount = parseFloat(m[1]);
    }
    if (!amount) {
      const nums = (clean.match(/[0-9]+(?:\.[0-9]{1,2})?/g) || []).map(Number).filter((n) => n > 0 && n < 10000000);
      if (nums.length) amount = Math.max.apply(null, nums);
    }
    let date = '';
    m = clean.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) date = m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
    if (!date) {
      m = clean.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
      if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; date = y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); }
    }
    if (!date) date = cairoDate();
    const isIncome = /إيداع|تم تحويل|استلمت|وصلت|credited|received|deposit|salary|راتب|تحويل وارد/i.test(text);
    const kind = isIncome ? 'income' : 'expense';
    let merchant = '';
    const low = text.toLowerCase();
    for (const k of KNOWN_MERCHANTS) { if (low.indexOf(k) !== -1) { merchant = k; break; } }
    if (!merchant) { m = text.match(/لدى\s+([^\n,،؛]+)/); if (m) merchant = m[1].trim().slice(0, 40); }
    if (!merchant) { m = text.match(/\b(?:at|from)\s+([A-Za-z0-9][A-Za-z0-9&\-\. ]{1,30})/i); if (m) merchant = m[1].trim(); }
    if (!merchant) { m = text.match(/(?:لصالح|إلى|الى|إلي)\s+([^\n,،؛]+)/); if (m) merchant = m[1].trim().slice(0, 40); }
    if (!merchant && /سحب|ATM|ماكينة/i.test(text)) merchant = 'سحب نقدي ATM';
    merchant = merchant.replace(/(بتاريخ|في تمام|الرصيد|رصيد|رقم|on |available|balance).*$/i, '').replace(/[.,؛;]+$/g, '').trim().slice(0, 40);
    let wallet = 'cash';
    if (/فودافون كاش|vodafone cash/i.test(text)) wallet = 'vodafone';
    else if (/فيزا|visa|ماستر|mastercard|بطاقة|card|\*{2,}\s?\d{4}|\d{4}\s?\*{4}/i.test(text)) wallet = 'visa';
    else if (/كاش|نقدا|نقداً|cash/i.test(text)) wallet = 'cash';
    return { amount: amount || null, amountEgp: amount || null, amountMinor: amount ? Math.round(amount * 100) : null, merchant, date, kind, wallet, text: text.slice(0, 500) };
  }
  function suggestCategory(cats, kind, text, merchant) {
    const hay = (text + ' ' + merchant).toLowerCase();
    for (const rule of CAT_RULES) {
      if (!rule.re.test(hay)) continue;
      const pool = cats.filter((c) => c.kind === kind);
      for (const frag of rule.names) {
        const hit = pool.find((c) => c.name.indexOf(frag) !== -1 || frag.indexOf(c.name) !== -1);
        if (hit) return { categoryId: hit.id, categoryName: hit.name, source: 'keyword' };
      }
    }
    return null;
  }

  // ---- Parse a pasted SMS (no data is saved by this endpoint) ----
  app.post('/api/sms/parse', requireUser, async (req, res) => {
    await ensureCols();
    const text = String((req.body || {}).text || '').trim();
    if (!text) return err(res, 400, 'ERR_BAD_DATA');
    const parsed = parseSms(text);
    const cats = await dbAll('SELECT id, kind, name, bucket FROM categories WHERE user_id=? ORDER BY id', req.user.id);
    let suggested = null;
    const key = merchantKey(parsed.merchant);
    if (key) {
      const maps = await dbAll('SELECT * FROM sms_mappings WHERE user_id=?', req.user.id);
      const hit = maps.find((mp) => mp.merchant_key === key) || maps.find((mp) => mp.merchant_key && (key.indexOf(mp.merchant_key) !== -1 || mp.merchant_key.indexOf(key) !== -1));
      if (hit) {
        const cat = cats.find((c) => hit.category_id && c.id === hit.category_id) || cats.find((c) => c.name === hit.category_name);
        suggested = { categoryId: cat ? cat.id : (hit.category_id || null), categoryName: cat ? cat.name : hit.category_name, wallet: hit.wallet || parsed.wallet, kind: hit.kind || parsed.kind, source: 'mapping' };
      }
    }
    if (!suggested) {
      const kw = suggestCategory(cats, parsed.kind, text, parsed.merchant);
      if (kw) suggested = { categoryId: kw.categoryId, categoryName: kw.categoryName, wallet: parsed.wallet, kind: parsed.kind, source: 'keyword' };
    }
    if (!suggested) suggested = { categoryId: null, categoryName: '', wallet: parsed.wallet, kind: parsed.kind, source: 'default' };
    res.json({ ok: true, parsed, suggested });
  });

  // ---- Per-user merchant mappings (learned from corrections) ----
  app.get('/api/sms/mappings', requireUser, async (req, res) => {
    await ensureCols();
    const rows = await dbAll('SELECT id, merchant_key, merchant_name, category_id, category_name, wallet, kind, updated_at FROM sms_mappings WHERE user_id=? ORDER BY updated_at DESC', req.user.id);
    res.json({ ok: true, mappings: rows });
  });
  app.post('/api/sms/mappings', requireUser, async (req, res) => {
    await ensureCols();
    const b = req.body || {};
    const merchant = String(b.merchant || b.merchant_name || '').trim().slice(0, 80);
    if (!merchant) return err(res, 400, 'ERR_BAD_DATA');
    const key = merchantKey(merchant);
    const categoryName = String(b.categoryName || b.category_name || '').trim().slice(0, 80);
    let categoryId = (b.categoryId || b.category_id) ? Number(b.categoryId || b.category_id) : null;
    if (categoryName) {
      const c = await dbGet('SELECT id FROM categories WHERE user_id=? AND name=?', req.user.id, categoryName);
      if (c) categoryId = c.id;
    }
    const wallet = WALLETS.indexOf(b.wallet) !== -1 ? b.wallet : '';
    const kind = b.kind === 'income' ? 'income' : 'expense';
    const ex = await dbGet('SELECT id FROM sms_mappings WHERE user_id=? AND merchant_key=?', req.user.id, key);
    if (ex) {
      await dbRun("UPDATE sms_mappings SET merchant_name=?, category_id=?, category_name=?, wallet=?, kind=?, updated_at=datetime('now') WHERE id=? AND user_id=?", merchant, categoryId, categoryName, wallet, kind, ex.id, req.user.id);
      return res.json({ ok: true, id: ex.id, updated: true });
    }
    const info = await dbRun('INSERT INTO sms_mappings (user_id, merchant_key, merchant_name, category_id, category_name, wallet, kind) VALUES (?,?,?,?,?,?,?)', req.user.id, key, merchant, categoryId, categoryName, wallet, kind);
    res.json({ ok: true, id: info && info.lastInsertRowid });
  });
  app.delete('/api/sms/mappings/:id', requireUser, async (req, res) => {
    await ensureCols();
    await dbRun('DELETE FROM sms_mappings WHERE id=? AND user_id=?', req.params.id, req.user.id);
    res.json({ ok: true });
  });

  // ---- Smart-notification settings (new Phase 4 toggles; prayer/dhikr/tasks stay in /api/settings) ----
  const NOTIF_FIELDS = [['notifyMorning', 'notify_morning'], ['notifyBudget', 'notify_budget'], ['notifyGoal', 'notify_goal'], ['notifyEvening', 'notify_evening']];
  app.get('/api/phase4/settings', requireUser, async (req, res) => {
    await ensureCols();
    const row = await dbGet('SELECT notify_morning, notify_budget, notify_goal, notify_evening FROM settings WHERE user_id=?', req.user.id);
    const out = {};
    for (const pair of NOTIF_FIELDS) { const camel = pair[0]; const col = pair[1]; out[camel] = row && row[col] !== null && row[col] !== undefined ? Number(row[col]) : 1; }
    res.json({ ok: true, settings: out });
  });
  app.put('/api/phase4/settings', requireUser, async (req, res) => {
    await ensureCols();
    const b = req.body || {};
    await dbRun('INSERT OR IGNORE INTO settings (user_id) VALUES (?)', req.user.id);
    const sets = [];
    const vals = [];
    for (const pair of NOTIF_FIELDS) {
      if (b[pair[0]] === undefined) continue;
      sets.push(pair[1] + '=?');
      vals.push(b[pair[0]] ? 1 : 0);
    }
    if (!sets.length) return err(res, 400, 'ERR_BAD_DATA');
    vals.push(req.user.id);
    await dbRun('UPDATE settings SET ' + sets.join(', ') + ' WHERE user_id=?', ...vals);
    res.json({ ok: true });
  });
};
