// MadarLife Phase 4 frontend: bank SMS (paste-only) + smart notifications.
// Loads after app.js and phase2.js. Wraps render() to add an SMS tab, renderSettings()
// to add the smart-notification card, and load() to start the notification scheduler.
// Arabic-first with EN toggle, black & white, same as Phases 1-3.
Object.assign(I18N.ar, {
  p4_sms: 'رسائل البنك',
  p4_smsTitle: 'رسائل البنك — لصق فقط',
  p4_smsHint: 'انسخ رسالة البنك من هاتفك والصقها هنا. التطبيق لا يقرأ رسائلك تلقائياً — أنت تلصقها بنفسك.',
  p4_smsPlaceholder: 'الصق رسالة البنك هنا…',
  p4_smsExample: 'جرّب مثالاً',
  p4_parse: 'تحليل الرسالة',
  p4_parsing: 'جارٍ التحليل…',
  p4_pending: 'معاملة بانتظار التأكيد',
  p4_pendingHint: 'راجع البيانات وصحّحها قبل الحفظ — لم تُحفظ بعد.',
  p4_confirm: 'تأكيد وحفظ',
  p4_cancel: 'إلغاء',
  p4_saved: 'تم حفظ المعاملة.',
  p4_mappingSaved: 'تم تذكّر هذا التاجر: سيُقترح نفس التصنيف والمحفظة المرة القادمة.',
  p4_noAmount: 'لم أجد مبلغاً في الرسالة — اكتبه يدوياً.',
  p4_needCategory: 'اختر تصنيفاً قبل الحفظ.',
  p4_parseError: 'تعذّر تحليل الرسالة — تحقق من النص وحاول مجدداً.',
  p4_mappings: 'تجّار محفوظون (من تصحيحاتك)',
  p4_noMappings: 'لا تجّار محفوظين بعد — صحّح اقتراحاً مرة واحدة وسيُتذكّر هنا.',
  p4_delete: 'حذف',
  p4_suggested: 'مقترح',
  p4_fromMapping: 'من تاجر محفوظ',
  p4_fromKeyword: 'اقتراح تلقائي',
  p4_chooseCat: '— اختر التصنيف —',
  p4_amount: 'المبلغ (ج.م)',
  p4_merchant: 'التاجر / الجهة',
  p4_date: 'التاريخ',
  p4_kind: 'النوع',
  p4_wallet: 'المحفظة',
  p4_category: 'التصنيف',
  p4_notif: 'الإشعارات الذكية',
  p4_notifHint: 'تحكّم في كل تنبيه من هنا. إشعارات المتصفح اختيارية — التنبيهات داخل التطبيق تعمل دائماً.',
  p4_enableNotif: 'تفعيل إشعارات المتصفح',
  p4_notifGranted: 'إشعارات المتصفح مفعّلة — ستصلك التنبيهات حتى لو كان التطبيق في الخلفية.',
  p4_notifDenied: 'تم رفض إشعارات المتصفح — لا مشكلة، ستصلك التنبيهات داخل التطبيق فقط. يمكنك تغيير ذلك من إعدادات المتصفح.',
  p4_notifDefault: 'لم تفعّل إشعارات المتصفح بعد. فعّلها ليصلك التنبيه (صلاة، ذكر، ميزانية) حتى لو كان التطبيق في الخلفية.',
  p4_notifUnsupported: 'متصفحك لا يدعم إشعارات النظام — التنبيهات داخل التطبيق تعمل.',
  p4_morning: 'ملخص الصباح (08:00)',
  p4_morningHint: 'مهام اليوم ورصيدك.',
  p4_budget: 'تنبيه تجاوز 80% من دخل الشهر',
  p4_budgetHint: 'عندما تصل مصروفات الشهر إلى 80% من دخل الشهر.',
  p4_goal: 'إنجاز هدف (25% / 50% / 75% / 100%)',
  p4_goalHint: 'عند وصول هدفك الأساسي إلى كل مرحلة.',
  p4_evening: 'مراجعة المساء (21:00)',
  p4_eveningHint: 'تذكير بمراجعة مهام ومصروفات اليوم.',
  p4_prayerNext: 'الصلاة القادمة',
  p4_dhikrNext: 'الذكر القادم',
  p4_testNotif: 'تجربة تنبيه الآن',
  p4_testTitle: 'تنبيه تجريبي',
  p4_testBody: 'هذا تنبيه تجريبي من MadarLife — الإشعارات تعمل.',
  p4_prayerOn: 'تذكير الصلاة مفعّل (من إعدادات التذكير أعلاه)',
  p4_prayerOff: 'تذكير الصلاة متوقف (من إعدادات التذكير أعلاه)',
  p4_dhikrOn: 'تذكير الذكر مفعّل',
  p4_dhikrOff: 'تذكير الذكر متوقف',
  p4_freq_hourly: 'كل ساعة',
  p4_freq_3h: 'كل 3 ساعات',
  p4_freq_6h: 'كل 6 ساعات',
  p4_freq_daily: 'يومياً'
});
Object.assign(I18N.en, {
  p4_sms: 'Bank SMS',
  p4_smsTitle: 'Bank SMS — paste only',
  p4_smsHint: 'Copy a bank message from your phone and paste it here. The app never reads your messages on its own — you paste them yourself.',
  p4_smsPlaceholder: 'Paste the bank message here…',
  p4_smsExample: 'Try an example',
  p4_parse: 'Parse message',
  p4_parsing: 'Parsing…',
  p4_pending: 'Transaction awaiting confirmation',
  p4_pendingHint: 'Review and correct the details before saving — nothing is saved yet.',
  p4_confirm: 'Confirm & save',
  p4_cancel: 'Cancel',
  p4_saved: 'Transaction saved.',
  p4_mappingSaved: 'Merchant remembered: the same category and wallet will be suggested next time.',
  p4_noAmount: 'No amount found in the message — enter it manually.',
  p4_needCategory: 'Choose a category before saving.',
  p4_parseError: 'Could not parse the message — check the text and try again.',
  p4_mappings: 'Remembered merchants (from your corrections)',
  p4_noMappings: 'No remembered merchants yet — correct a suggestion once and it will be remembered here.',
  p4_delete: 'Delete',
  p4_suggested: 'Suggested',
  p4_fromMapping: 'From a remembered merchant',
  p4_fromKeyword: 'Automatic suggestion',
  p4_chooseCat: '— Choose a category —',
  p4_amount: 'Amount (EGP)',
  p4_merchant: 'Merchant',
  p4_date: 'Date',
  p4_kind: 'Type',
  p4_wallet: 'Wallet',
  p4_category: 'Category',
  p4_notif: 'Smart notifications',
  p4_notifHint: 'Control every reminder here. Browser notifications are optional — in-app reminders always work.',
  p4_enableNotif: 'Enable browser notifications',
  p4_notifGranted: 'Browser notifications are on — reminders will reach you even when the app is in the background.',
  p4_notifDenied: 'Browser notifications were declined — no problem, you will still get in-app reminders. You can change this in your browser settings.',
  p4_notifDefault: 'Browser notifications are not enabled yet. Enable them to get reminders (prayer, dhikr, budget) even when the app is in the background.',
  p4_notifUnsupported: 'Your browser does not support system notifications — in-app reminders work.',
  p4_morning: 'Morning summary (08:00)',
  p4_morningHint: "Today's tasks and your balance.",
  p4_budget: 'Alert at 80% of monthly income',
  p4_budgetHint: 'When this month spending reaches 80% of this month income.',
  p4_goal: 'Goal milestone (25% / 50% / 75% / 100%)',
  p4_goalHint: 'When your primary goal reaches each stage.',
  p4_evening: 'Evening review (21:00)',
  p4_eveningHint: 'A reminder to review today\'s tasks and spending.',
  p4_prayerNext: 'Next prayer',
  p4_dhikrNext: 'Next dhikr',
  p4_testNotif: 'Send a test notification now',
  p4_testTitle: 'Test notification',
  p4_testBody: 'This is a test notification from MadarLife — notifications are working.',
  p4_prayerOn: 'Prayer reminders are on (from the reminder settings above)',
  p4_prayerOff: 'Prayer reminders are off (from the reminder settings above)',
  p4_dhikrOn: 'Dhikr reminders are on',
  p4_dhikrOff: 'Dhikr reminders are off',
  p4_freq_hourly: 'Every hour',
  p4_freq_3h: 'Every 3 hours',
  p4_freq_6h: 'Every 6 hours',
  p4_freq_daily: 'Daily'
});

let p4Pending = null;
let p4NotifSettings = null;
let p4PrayerTimes = null;
let p4Timer = null;
let p4JustSaved = '';
const P4_EXAMPLE_SMS = 'تم خصم 250.00 جنيه من بطاقتك *1234 لدى CARREFOUR بتاريخ 29/11/2026. الرصيد المتاح 12345.67 جنيه.';
const PRAYER_AR = { Fajr: 'الفجر', Dhuhr: 'الظهر', Asr: 'العصر', Maghrib: 'المغرب', Isha: 'العشاء' };
const PRAYER_EN = { Fajr: 'Fajr', Dhuhr: 'Dhuhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Isha' };
const DHIKR_MIN = { hourly: 60, '3h': 180, '6h': 360, daily: 1440 };

// ---------- shared helpers ----------
function p4CairoNow() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    const o = {};
    parts.forEach((p) => { o[p.type] = p.value; });
    let h = Number(o.hour);
    if (h === 24) h = 0;
    const hh = String(h).padStart(2, '0');
    return { date: o.year + '-' + o.month + '-' + o.day, hm: hh + ':' + o.minute, hour: h, minute: Number(o.minute) };
  } catch (e) {
    const d = new Date();
    return { date: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), hm: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), hour: d.getHours(), minute: d.getMinutes() };
  }
}
function p4MinutesBetween(a, b) {
  const pa = String(a).split(':').map(Number);
  const pb = String(b).split(':').map(Number);
  return (pb[0] * 60 + pb[1]) - (pa[0] * 60 + pa[1]);
}
function p4Once(name, scope) {
  if (typeof state === 'undefined' || !state || !state.user) return false;
  const k = 'p4n_' + state.user.id + '_' + name + '_' + scope;
  if (localStorage.getItem(k)) return false;
  try { localStorage.setItem(k, '1'); } catch (e) {}
  return true;
}
function p4ShowBanner(text) {
  if (typeof p2ShowBanner === 'function') { p2ShowBanner(text); return; }
  let b = document.getElementById('p4Banner');
  if (!b) { b = document.createElement('div'); b.id = 'p4Banner'; document.body.appendChild(b); }
  b.innerHTML = '<span>' + esc(text) + '</span><button id="p4BannerX" type="button">×</button>';
  b.style.display = 'flex';
  document.getElementById('p4BannerX').onclick = function () { b.style.display = 'none'; };
}
function p4Notify(title, body, tag) {
  p4ShowBanner(title + ' — ' + body);
  if (('Notification' in window) && Notification.permission === 'granted') {
    try { new Notification(title, { body: body, tag: tag || 'madarlife' }); } catch (e) {}
  }
}
function p4NotifOn(name) {
  const map = { morning: 'notify_morning', budget: 'notify_budget', goal: 'notify_goal', evening: 'notify_evening' };
  const camel = 'notify' + name.charAt(0).toUpperCase() + name.slice(1);
  if (typeof state !== 'undefined' && state && state.settings && state.settings[map[name]] !== undefined && state.settings[map[name]] !== null) return Number(state.settings[map[name]]) !== 0;
  if (p4NotifSettings && p4NotifSettings[camel] !== undefined && p4NotifSettings[camel] !== null) return Number(p4NotifSettings[camel]) !== 0;
  return true;
}
async function p4LoadNotifSettings() {
  try { const d = await api('/api/phase4/settings'); p4NotifSettings = d.settings; } catch (e) { p4NotifSettings = null; }
}
async function p4SaveNotif(patch) {
  try {
    await api('/api/phase4/settings', { method: 'PUT', body: JSON.stringify(patch) });
    if (!p4NotifSettings) p4NotifSettings = {};
    Object.keys(patch).forEach((k) => { p4NotifSettings[k] = patch[k] ? 1 : 0; });
    const map = { notifyMorning: 'notify_morning', notifyBudget: 'notify_budget', notifyGoal: 'notify_goal', notifyEvening: 'notify_evening' };
    if (typeof state !== 'undefined' && state && state.settings) {
      Object.keys(patch).forEach((k) => { if (map[k]) state.settings[map[k]] = patch[k] ? 1 : 0; });
    }
  } catch (e) {}
}
function p4NotifStatus() {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}
async function p4RequestNotifPermission() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'granted' || Notification.permission === 'denied') { p4RefreshPermBox(); return; }
  try { await Notification.requestPermission(); } catch (e) {}
  p4RefreshPermBox();
}
function p4RefreshPermBox() {
  const st = document.getElementById('p4PermStatus');
  const btn = document.getElementById('p4PermBtn');
  if (!st) return;
  const s = p4NotifStatus();
  st.textContent = s === 'granted' ? t('p4_notifGranted') : (s === 'denied' ? t('p4_notifDenied') : (s === 'unsupported' ? t('p4_notifUnsupported') : t('p4_notifDefault')));
  if (btn) btn.style.display = (s === 'default') ? '' : 'none';
}
function p4TestNotif() {
  p4Notify(t('p4_testTitle'), t('p4_testBody'), 'p4test');
}

// ---------- SMS tab ----------
function p4AfterRender() {
  const tabsEl = document.querySelector('.tabs');
  if (tabsEl && !tabsEl.querySelector('[data-tab="sms"]')) {
    const b = document.createElement('button');
    b.className = 'tab';
    b.setAttribute('data-tab', 'sms');
    b.textContent = t('p4_sms');
    tabsEl.appendChild(b);
  }
  const smsBtn = tabsEl && tabsEl.querySelector('[data-tab="sms"]');
  if (smsBtn) smsBtn.classList.toggle('active', (typeof tab !== 'undefined' && tab === 'sms'));
  if (typeof tab !== 'undefined' && tab === 'sms') {
    const main = document.getElementById('main');
    if (main) {
      Array.from(main.children).forEach((ch) => {
        if (ch.classList.contains('tabs')) return;
        if (ch.id === 'fabMenu') return;
        if (ch.querySelector && ch.querySelector('#fabMenu')) return;
        ch.remove();
      });
      p4RenderSms(main);
    }
  }
}
try {
  const _p4render = render;
  render = function () { _p4render(); try { p4AfterRender(); } catch (e) {} };
} catch (e) {}
function p4CatOptions(kind, selectedName) {
  const cats = (typeof state !== 'undefined' && state && state.categories) ? state.categories.filter((c) => c.kind === kind) : [];
  let h = '<option value="">' + esc(t('p4_chooseCat')) + '</option>';
  cats.forEach((c) => { h += '<option value="' + esc(c.name) + '"' + (c.name === selectedName ? ' selected' : '') + '>' + esc(c.name) + '</option>'; });
  return h;
}
function p4RenderSms(main) {
  if (document.getElementById('p4Sms')) return;
  const div = document.createElement('div');
  div.id = 'p4Sms';
  div.innerHTML = '<div class="card"><h3>' + esc(t('p4_smsTitle')) + '</h3>'
    + '<p class="muted">' + esc(t('p4_smsHint')) + '</p>'
    + (p4JustSaved ? '<p class="p4-ok">' + esc(p4JustSaved) + '</p>' : '')
    + '<textarea id="p4SmsText" rows="4" placeholder="' + esc(t('p4_smsPlaceholder')) + '"></textarea>'
    + '<div class="row"><button class="btn" id="p4ParseBtn" onclick="p4ParseSms()">' + esc(t('p4_parse')) + '</button>'
    + '<button class="btn" type="button" onclick="p4FillExample()">' + esc(t('p4_smsExample')) + '</button></div>'
    + '<div id="p4SmsMsg"></div><div id="p4PendingBox"></div></div>'
    + '<div class="card"><h3>' + esc(t('p4_mappings')) + '</h3><div id="p4MappingsList">' + esc(t('p4_noMappings')) + '</div></div>';
  main.appendChild(div);
  p4JustSaved = '';
  if (p4Pending) p4ShowPending();
  p4LoadMappings();
}
function p4FillExample() {
  const ta = document.getElementById('p4SmsText');
  if (ta) ta.value = P4_EXAMPLE_SMS;
}
async function p4ParseSms() {
  const ta = document.getElementById('p4SmsText');
  const msg = document.getElementById('p4SmsMsg');
  const btn = document.getElementById('p4ParseBtn');
  if (!ta || !ta.value.trim()) return;
  if (btn) { btn.disabled = true; btn.textContent = t('p4_parsing'); }
  if (msg) msg.textContent = '';
  try {
    const d = await api('/api/sms/parse', { method: 'POST', body: JSON.stringify({ text: ta.value }) });
    p4Pending = { parsed: d.parsed, suggested: d.suggested, text: ta.value };
    p4ShowPending();
  } catch (e) {
    if (msg) msg.innerHTML = '<p class="p4-err">' + esc(t('p4_parseError')) + '</p>';
  }
  if (btn) { btn.disabled = false; btn.textContent = t('p4_parse'); }
}
function p4ShowPending() {
  const box = document.getElementById('p4PendingBox');
  if (!box || !p4Pending) return;
  const p = p4Pending.parsed;
  const s = p4Pending.suggested;
  const src = s.source === 'mapping' ? t('p4_fromMapping') : (s.source === 'keyword' ? t('p4_fromKeyword') : '');
  box.innerHTML = '<div class="card p4-pending"><h3>' + esc(t('p4_pending')) + '</h3>'
    + '<p class="muted">' + esc(t('p4_pendingHint')) + (src ? ' ' + esc(t('p4_suggested')) + ': ' + esc(src) : '') + '</p>'
    + (p.amount === null || p.amount === undefined ? '<p class="p4-err">' + esc(t('p4_noAmount')) + '</p>' : '')
    + '<div class="p4-grid">'
    + '<label>' + esc(t('p4_amount')) + '<input id="p4Amt" type="number" step="0.01" min="0" value="' + (p.amountEgp !== null && p.amountEgp !== undefined ? p.amountEgp : '') + '"></label>'
    + '<label>' + esc(t('p4_merchant')) + '<input id="p4Merchant" type="text" value="' + esc(p.merchant || '') + '"></label>'
    + '<label>' + esc(t('p4_date')) + '<input id="p4Date" type="date" value="' + esc(p.date || '') + '"></label>'
    + '<label>' + esc(t('p4_kind')) + '<select id="p4Kind" onchange="p4PendingKindChanged()"><option value="expense"' + (p.kind !== 'income' ? ' selected' : '') + '>' + esc(t('expense')) + '</option><option value="income"' + (p.kind === 'income' ? ' selected' : '') + '>' + esc(t('income')) + '</option></select></label>'
    + '<label>' + esc(t('p4_wallet')) + '<select id="p4Wallet"><option value="cash"' + (s.wallet === 'cash' ? ' selected' : '') + '>' + esc(t('cash')) + '</option><option value="visa"' + (s.wallet === 'visa' ? ' selected' : '') + '>' + esc(t('visa')) + '</option><option value="vodafone"' + (s.wallet === 'vodafone' ? ' selected' : '') + '>' + esc(t('vodafone')) + '</option></select></label>'
    + '<label>' + esc(t('p4_category')) + '<select id="p4Cat">' + p4CatOptions(s.kind || p.kind, s.categoryName || '') + '</select></label>'
    + '</div>'
    + '<div id="p4ConfirmMsg"></div>'
    + '<div class="row"><button class="btn" onclick="p4ConfirmPending()">' + esc(t('p4_confirm')) + '</button>'
    + '<button class="btn" type="button" onclick="p4CancelPending()">' + esc(t('p4_cancel')) + '</button></div>'
    + '<p class="muted p4-src">' + esc(p4Pending.text.slice(0, 200)) + '</p></div>';
}
function p4PendingKindChanged() {
  const kindSel = document.getElementById('p4Kind');
  const catSel = document.getElementById('p4Cat');
  if (kindSel && catSel) catSel.innerHTML = p4CatOptions(kindSel.value, '');
}
function p4CancelPending() {
  p4Pending = null;
  const box = document.getElementById('p4PendingBox');
  if (box) box.innerHTML = '';
}
async function p4ConfirmPending() {
  if (!p4Pending) return;
  const amtEl = document.getElementById('p4Amt');
  const merEl = document.getElementById('p4Merchant');
  const dateEl = document.getElementById('p4Date');
  const kindEl = document.getElementById('p4Kind');
  const walEl = document.getElementById('p4Wallet');
  const catEl = document.getElementById('p4Cat');
  const msg = document.getElementById('p4ConfirmMsg');
  const amountEgp = amtEl ? parseFloat(amtEl.value) : NaN;
  const merchant = merEl ? merEl.value.trim() : '';
  const date = dateEl ? dateEl.value : '';
  const kind = kindEl ? kindEl.value : 'expense';
  const wallet = walEl ? walEl.value : 'cash';
  const categoryName = catEl ? catEl.value : '';
  if (!amountEgp || amountEgp <= 0) { if (msg) msg.innerHTML = '<p class="p4-err">' + esc(t('p4_noAmount')) + '</p>'; return; }
  if (!categoryName) { if (msg) msg.innerHTML = '<p class="p4-err">' + esc(t('p4_needCategory')) + '</p>'; return; }
  const amountMinor = Math.round(amountEgp * 100);
  try {
    await api('/api/transactions', { method: 'POST', body: JSON.stringify({ kind: kind, amount: amountMinor, categoryName: categoryName, merchant: merchant, wallet: wallet, date: date, note: 'SMS: ' + p4Pending.text.slice(0, 120) }) });
  } catch (e) {
    if (msg) msg.innerHTML = '<p class="p4-err">' + esc(e.message || t('p4_parseError')) + '</p>';
    return;
  }
  const sug = p4Pending.suggested || {};
  const changed = sug.source !== 'mapping' || sug.categoryName !== categoryName || sug.wallet !== wallet || (sug.kind || 'expense') !== kind;
  let learned = false;
  if (changed && merchant) {
    try {
      const cat = (state && state.categories) ? state.categories.find((c) => c.name === categoryName) : null;
      await api('/api/sms/mappings', { method: 'POST', body: JSON.stringify({ merchant: merchant, categoryName: categoryName, categoryId: cat ? cat.id : null, wallet: wallet, kind: kind }) });
      learned = true;
    } catch (e) {}
  }
  p4Pending = null;
  p4JustSaved = t('p4_saved') + (learned ? ' ' + t('p4_mappingSaved') : '');
  const ta = document.getElementById('p4SmsText');
  if (ta) ta.value = '';
  await load();
}
async function p4LoadMappings() {
  const list = document.getElementById('p4MappingsList');
  if (!list) return;
  try {
    const d = await api('/api/sms/mappings');
    if (!d.mappings || !d.mappings.length) { list.textContent = t('p4_noMappings'); return; }
    let h = '';
    d.mappings.forEach((mp) => {
      h += '<div class="p4-map-row"><span><b>' + esc(mp.merchant_name || mp.merchant_key) + '</b> — ' + esc(mp.category_name || '') + ' · ' + esc(walletLabel(mp.wallet)) + ' · ' + esc(mp.kind === 'income' ? t('income') : t('expense')) + '</span><button class="btn" type="button" onclick="p4DeleteMapping(' + mp.id + ')">' + esc(t('p4_delete')) + '</button></div>';
    });
    list.innerHTML = h;
  } catch (e) { list.textContent = t('p4_noMappings'); }
}
async function p4DeleteMapping(id) {
  try { await api('/api/sms/mappings/' + id, { method: 'DELETE' }); } catch (e) {}
  p4LoadMappings();
}

// ---------- Settings: smart-notification card ----------
function p4FreqLabel() {
  const f = (typeof state !== 'undefined' && state && state.settings) ? state.settings.dhikr_freq : 'hourly';
  return t('p4_freq_' + (f || 'hourly').replace('3h', '3h')) || f;
}
function p4NextPrayerText() {
  if (!p4PrayerTimes) return '';
  const now = p4CairoNow();
  const names = (typeof lang !== 'undefined' && lang === 'en') ? PRAYER_EN : PRAYER_AR;
  for (const k of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) {
    const tm = (p4PrayerTimes[k] || '').slice(0, 5);
    if (tm && p4MinutesBetween(now.hm, tm) > 0) return names[k] + ' ' + tm;
  }
  return names.Fajr + ' ' + (p4PrayerTimes.Fajr || '').slice(0, 5);
}
function p4InjectNotifSettings(main) {
  const old = document.getElementById('p4NotifCard');
  if (old) old.remove();
  const s = (typeof state !== 'undefined' && state && state.settings) ? state.settings : {};
  const prayerOn = Number(s.notify_prayer) !== 0;
  const dhikrOn = Number(s.notify_dhikr) !== 0;
  const card = document.createElement('div');
  card.className = 'card';
  card.id = 'p4NotifCard';
  card.innerHTML = '<h3>' + esc(t('p4_notif')) + '</h3>'
    + '<p class="muted">' + esc(t('p4_notifHint')) + '</p>'
    + '<div id="p4PermBox" class="p4-perm"><p id="p4PermStatus"></p><button class="btn" id="p4PermBtn" type="button" onclick="p4RequestNotifPermission()">' + esc(t('p4_enableNotif')) + '</button></div>'
    + '<label class="p4-tog"><input type="checkbox" id="p4TogMorning" ' + (p4NotifOn('morning') ? 'checked' : '') + ' onchange="p4SaveNotif({notifyMorning:this.checked})"> <span><b>' + esc(t('p4_morning')) + '</b><br><span class="muted">' + esc(t('p4_morningHint')) + '</span></span></label>'
    + '<label class="p4-tog"><input type="checkbox" id="p4TogBudget" ' + (p4NotifOn('budget') ? 'checked' : '') + ' onchange="p4SaveNotif({notifyBudget:this.checked})"> <span><b>' + esc(t('p4_budget')) + '</b><br><span class="muted">' + esc(t('p4_budgetHint')) + '</span></span></label>'
    + '<label class="p4-tog"><input type="checkbox" id="p4TogGoal" ' + (p4NotifOn('goal') ? 'checked' : '') + ' onchange="p4SaveNotif({notifyGoal:this.checked})"> <span><b>' + esc(t('p4_goal')) + '</b><br><span class="muted">' + esc(t('p4_goalHint')) + '</span></span></label>'
    + '<label class="p4-tog"><input type="checkbox" id="p4TogEvening" ' + (p4NotifOn('evening') ? 'checked' : '') + ' onchange="p4SaveNotif({notifyEvening:this.checked})"> <span><b>' + esc(t('p4_evening')) + '</b><br><span class="muted">' + esc(t('p4_eveningHint')) + '</span></span></label>'
    + '<p class="muted">' + esc(prayerOn ? t('p4_prayerOn') : t('p4_prayerOff')) + (p4NextPrayerText() ? ' — ' + esc(t('p4_prayerNext')) + ': ' + esc(p4NextPrayerText()) : '') + '</p>'
    + '<p class="muted">' + esc(dhikrOn ? t('p4_dhikrOn') : t('p4_dhikrOff')) + ' — ' + esc(t('p4_dhikrNext')) + ': ' + esc(p4FreqLabel()) + '</p>'
    + '<div class="row"><button class="btn" type="button" onclick="p4TestNotif()">' + esc(t('p4_testNotif')) + '</button></div>';
  main.appendChild(card);
  p4RefreshPermBox();
  p4LoadNotifSettings().then(function () {
    const map = { p4TogMorning: 'morning', p4TogBudget: 'budget', p4TogGoal: 'goal', p4TogEvening: 'evening' };
    Object.keys(map).forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.checked = p4NotifOn(map[id]);
    });
  });
}
try {
  const _p4rs = renderSettings;
  renderSettings = function (main) { _p4rs(main); try { p4InjectNotifSettings(main); } catch (e) {} };
} catch (e) {}

// ---------- Notification scheduler ----------
async function p4LoadPrayerTimes() {
  const now = p4CairoNow();
  try {
    const cached = JSON.parse(localStorage.getItem('p4prayer_' + now.date) || 'null');
    if (cached && cached.date === now.date) { p4PrayerTimes = cached; return; }
  } catch (e) {}
  try {
    const r = await fetch('https://api.aladhan.com/v1/timingsByCity?city=Cairo&country=Egypt&method=5');
    const j = await r.json();
    const tm = j.data.timings;
    p4PrayerTimes = { date: now.date, Fajr: tm.Fajr, Dhuhr: tm.Dhuhr, Asr: tm.Asr, Maghrib: tm.Maghrib, Isha: tm.Isha };
    try { localStorage.setItem('p4prayer_' + now.date, JSON.stringify(p4PrayerTimes)); } catch (e) {}
  } catch (e) { p4PrayerTimes = null; }
}
function p4CheckDhikr() {
  if (typeof state === 'undefined' || !state || !state.settings) return;
  if (Number(state.settings.notify_dhikr) === 0) return;
  const freq = DHIKR_MIN[state.settings.dhikr_freq] || 60;
  const key = 'p4dhikr_last_' + state.user.id;
  const last = Number(localStorage.getItem(key) || 0);
  const nowMs = Date.now();
  if (!last) { try { localStorage.setItem(key, String(nowMs)); } catch (e) {} return; }
  if (nowMs - last < freq * 60000) return;
  try { localStorage.setItem(key, String(nowMs)); } catch (e) {}
  p4Notify('صلي على النبي ﷺ', 'اللهم صل وسلم على نبينا محمد', 'dhikr');
}
function p4CheckPrayer() {
  if (typeof state === 'undefined' || !state || !state.settings) return;
  if (Number(state.settings.notify_prayer) === 0) return;
  if (!p4PrayerTimes) { p4LoadPrayerTimes(); return; }
  const now = p4CairoNow();
  if (p4PrayerTimes.date !== now.date) { p4LoadPrayerTimes(); return; }
  const names = (typeof lang !== 'undefined' && lang === 'en') ? PRAYER_EN : PRAYER_AR;
  for (const k of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) {
    const tm = (p4PrayerTimes[k] || '').slice(0, 5);
    if (!tm) continue;
    const diff = p4MinutesBetween(tm, now.hm);
    if (diff >= 0 && diff < 5) {
      if (p4Once('prayer_' + k, now.date)) p4Notify('صليت ' + names[k] + '؟', 'حان وقت صلاة ' + names[k] + ' — ' + tm, 'prayer-' + k);
    }
  }
}
function p4CheckMorning() {
  if (!p4NotifOn('morning')) return;
  const now = p4CairoNow();
  if (!(now.hour === 8 && now.minute < 5)) return;
  if (!p4Once('morning', now.date)) return;
  let tasksToday = 0;
  try {
    if (typeof planner !== 'undefined' && planner && planner.tasks) tasksToday = planner.tasks.filter((tk) => !tk.completed && tk.due_date === now.date).length;
  } catch (e) {}
  let total = 0;
  try { if (state && state.wallets) total = (state.wallets.cash || 0) + (state.wallets.visa || 0) + (state.wallets.vodafone || 0); } catch (e) {}
  p4Notify('صباح الخير', 'مهام اليوم: ' + tasksToday + ' — رصيدك: ' + fmt(total), 'morning');
}
function p4CheckEvening() {
  if (!p4NotifOn('evening')) return;
  const now = p4CairoNow();
  if (!(now.hour === 21 && now.minute < 5)) return;
  if (!p4Once('evening', now.date)) return;
  let done = 0;
  let left = 0;
  try {
    if (typeof planner !== 'undefined' && planner && planner.tasks) {
      planner.tasks.forEach((tk) => { if (tk.due_date === now.date) { if (tk.completed) done++; else left++; } });
    }
  } catch (e) {}
  p4Notify('مراجعة المساء', 'أنجزت اليوم ' + done + ' من مهامك' + (left ? ' — تبقى ' + left : '') + ' — راجع مصروفات اليوم قبل النوم.', 'evening');
}
function p4CheckBudget() {
  if (!p4NotifOn('budget')) return;
  if (typeof monthData === 'undefined' || !monthData || !monthData.income) return;
  const ratio = monthData.expense / monthData.income;
  if (ratio < 0.8) return;
  const scope = monthData.year + '-' + String(monthData.month).padStart(2, '0');
  if (!p4Once('budget', scope)) return;
  p4Notify('تنبيه الميزانية', 'مصروفات هذا الشهر وصلت إلى ' + Math.round(ratio * 100) + '% من دخلك (' + fmt(monthData.expense) + ' من ' + fmt(monthData.income) + ').', 'budget');
}
function p4CheckGoal() {
  if (!p4NotifOn('goal')) return;
  if (typeof state === 'undefined' || !state || !state.settings) return;
  const target = Number(state.settings.goal_target || 0);
  const saved = Number(state.primaryFund || 0);
  if (!target || target <= 0) return;
  const pct = saved / target * 100;
  const milestones = [100, 75, 50, 25];
  for (let i = 0; i < milestones.length; i++) {
    const mst = milestones[i];
    if (pct >= mst) {
      if (p4Once('goal_' + mst, 'ever')) p4Notify(mst === 100 ? 'هدفك اكتمل!' : 'هدفك وصل إلى ' + mst + '%', 'وصل ادخار هدفك الأساسي إلى ' + Math.round(pct) + '% (' + fmt(saved) + ' من ' + fmt(target) + ').', 'goal-' + mst);
      break;
    }
  }
}
function p4Tick() {
  if (typeof state === 'undefined' || !state || !state.user) return;
  try { p4CheckDhikr(); } catch (e) {}
  try { p4CheckPrayer(); } catch (e) {}
  try { p4CheckMorning(); } catch (e) {}
  try { p4CheckEvening(); } catch (e) {}
  try { p4CheckBudget(); } catch (e) {}
  try { p4CheckGoal(); } catch (e) {}
}
function p4StartScheduler() {
  if (p4Timer) return;
  p4LoadPrayerTimes();
  p4LoadNotifSettings();
  p4Timer = setInterval(p4Tick, 30000);
  p4Tick();
}
function p4AfterLoad() {
  p4StartScheduler();
}
try {
  const _p4load = load;
  load = async function () { await _p4load(); p4AfterLoad(); };
} catch (e) {}
setTimeout(function () { if (typeof state !== 'undefined' && state && state.user) p4AfterLoad(); }, 3000);
