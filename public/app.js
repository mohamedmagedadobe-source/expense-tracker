// Expense tracker frontend — Arabic-first, EN toggle, dark/light, per-device prefs.
const $ = (s) => document.querySelector(s);
const I18N = {
  ar: { app: 'MadarLife', login: 'تسجيل الدخول', signup: 'إنشاء أكونت جديد', name: 'الاسم', email: 'الإيميل', password: 'الباسورد', confirmPassword: 'أكد الباسورد', birthdate: 'تاريخ الميلاد', forgot: 'نسيت الباسورد؟', verify: 'تأكيد الإيميل', code: 'كود التأكيد (6 أرقام)', send: 'إرسال', home: 'الرئيسية', tx: 'العمليات', analysis: 'التحليل', goals: 'الأهداف', assistant: 'المساعد', reports: 'التقارير', settings: 'الإعدادات', admin: 'إدارة الأكونتات', finance: 'الفلوس', tasks: 'المهام', addTask: 'إضافة مهمة', addGoal: 'إضافة هدف', askAI: 'اسأل المساعد', clearChat: 'مسح المحادثة', totalBalance: 'الرصيد الكلي', todayTasks: 'مهام النهاردة', noTasks: 'مفيش مهام النهاردة — المهام جاية في المرحلة التانية.', insight: 'ملخص اليوم', noDataInsight: 'لسه مفيش عمليات الشهر ده — سجل أول عملية عشان تشوف ملخص ذكي هنا.', quickActions: 'إجراءات سريعة', loadingReports: 'جاري تحميل التقارير…', income: 'الداخل', expense: 'الخارج', remaining: 'المتبقي', addTx: 'إضافة عملية', addIncome: 'إضافة دخل', addExpense: 'إضافة مصروف', amount: 'المبلغ (ج.م)', category: 'التصنيف', merchant: 'دفعت لمين؟ / اسم الشركة أو الشخص', wallet: 'المحفظة', date: 'التاريخ', note: 'ملاحظة', cash: 'كاش', visa: 'فيزا', vodafone: 'فودافون كاش', save: 'حفظ', cancel: 'إلغاء', exportXlsx: 'تصدير شيت إكسيل', weekly: 'التقرير الأسبوعي', monthly: 'التقرير الشهري', logout: 'خروج' },
  en: { app: 'MadarLife', login: 'Login', signup: 'Create account', name: 'Name', email: 'Email', password: 'Password', confirmPassword: 'Confirm password', birthdate: 'Date of birth', forgot: 'Forgot password?', verify: 'Verify email', code: 'Verification code (6 digits)', send: 'Send', home: 'Home', tx: 'Transactions', analysis: 'Analysis', goals: 'Goals', assistant: 'Assistant', reports: 'Reports', settings: 'Settings', admin: 'Manage accounts', finance: 'Finance', tasks: 'Tasks', addTask: 'Add task', addGoal: 'Add goal', askAI: 'Ask AI', clearChat: 'Clear chat', totalBalance: 'Total balance', todayTasks: "Today's tasks", noTasks: 'No tasks today — Tasks are coming in Phase 2.', insight: 'Daily insight', noDataInsight: 'No transactions this month yet — add your first one to see a smart summary here.', quickActions: 'Quick actions', loadingReports: 'Loading reports…', income: 'Income', expense: 'Expenses', remaining: 'Remaining', addTx: 'Add transaction', addIncome: 'Add income', addExpense: 'Add expense', amount: 'Amount (EGP)', category: 'Category', merchant: 'Paid to / company or person', wallet: 'Wallet', date: 'Date', note: 'Note', cash: 'Cash', visa: 'Visa', vodafone: 'Vodafone Cash', save: 'Save', cancel: 'Cancel', exportXlsx: 'Export Excel sheet', weekly: 'Weekly report', monthly: 'Monthly report', logout: 'Logout' },
};
let lang = localStorage.getItem('exp_lang') || 'ar';
let theme = localStorage.getItem('exp_theme') || 'dark';
let token = localStorage.getItem('exp_token') || '';
let state = null, monthData = null, tab = 'home', voiceRec = null;
let viewYM = null;
let privacy = localStorage.getItem('exp_privacy') === '1';
let chatHist = [];
const money = (minor) => privacy ? '••••••' : fmt(minor) + (lang === 'ar' ? ' ج.م' : ' EGP');
const chatKey = () => (state && state.user && state.user.id) ? 'exp_chat_' + state.user.id : null;
function saveChat() { const k = chatKey(); if (k) { try { localStorage.setItem(k, JSON.stringify(chatHist.slice(-20))); } catch (e) {} } }
function restoreChat() { const k = chatKey(); if (!k) { chatHist = []; return; } try { const raw = localStorage.getItem(k); chatHist = raw ? JSON.parse(raw).slice(-20) : []; } catch (e) { chatHist = []; } }
function warnIfNegative(kind, wallet, amountMinor) {
  if (kind !== 'expense' || !amountMinor || amountMinor <= 0) return true;
  const after = (state.wallets[wallet] || 0) - amountMinor;
  if (after >= 0) return true;
  return confirm((lang === 'ar' ? 'تحذير: العملية دي هتخلي رصيد محفظة ' : 'Warning: this will take your ') + walletLabel(wallet) + (lang === 'ar' ? ' سالب (' : ' balance negative (') + fmt(after) + (lang === 'ar' ? ' ج.م). متأكد إنك عايز تكمل؟' : ' EGP). Continue anyway?'));
}
function dailyInsight(m) {
  if (!m.rows || !m.rows.length) return t('noDataInsight');
  let topCat = null, topAmt = 0;
  Object.entries(m.byCategory || {}).forEach(([k, v]) => { if (v.total < 0 && Math.abs(v.total) > topAmt) { topAmt = Math.abs(v.total); topCat = k; } });
  if (topCat) return (lang === 'ar' ? 'أكتر تصنيف صرفت عليه الشهر ده: ' : 'Your top spending category this month: ') + topCat + ' — ' + fmt(topAmt) + (lang === 'ar' ? ' ج.م' : ' EGP') + (lang === 'ar' ? '، من إجمالي مصاريف ' : ', out of total expenses of ') + fmt(m.expense) + (lang === 'ar' ? ' ج.م.' : ' EGP.');
  return lang === 'ar' ? 'مفيش مصاريف مسجلة الشهر ده.' : 'No expenses recorded this month.';
}
const t = (k) => (I18N[lang] || I18N.ar)[k] || k;
const fmt = (minor) => (minor / 100).toLocaleString('en-US');
const fmtDate = (d) => d;
function applyChrome() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.setAttribute('data-theme', theme);
  document.body.setAttribute('data-theme', theme);
  $('#brandName').textContent = t('app');
  $('#langBtn').textContent = lang === 'ar' ? 'EN' : 'عربي';
  $('#themeBtn').textContent = theme === 'dark' ? '☀️' : '🌙';
  $('#logoutBtn').textContent = t('logout'); $('#logoutBtn').style.display = token ? '' : 'none';
  const fm = document.getElementById('fabMenu');
  if (fm) { const labels = { expense: t('addExpense'), income: t('addIncome'), task: t('addTask'), goal: t('addGoal'), assistant: t('assistant') }; fm.querySelectorAll('[data-fab]').forEach((b) => { b.textContent = labels[b.dataset.fab] || b.textContent; }); const fabBtn = document.getElementById('assistantFab'); if (fabBtn) fabBtn.title = lang === 'ar' ? 'إضافة سريعة' : 'Quick add'; }
}
async function api(path, opts = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, ...opts });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'ERR');
  return data;
}
async function load() {
  state = await api('/api/state');  restoreChat();
  const now = new Date();
  const months = state.activityMonths || [];
  if (!viewYM) viewYM = months.length ? months[months.length - 1] : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [y, m] = viewYM.split('-').map(Number);
  monthData = await api(`/api/month?year=${y}&month=${m}`);
  if (state.user && state.user.avatarKey) { const im = $('#avatarImg'); im.src = '/api/avatar/' + state.user.avatarKey; im.style.display = ''; }
  render();
}
function walletLabel(w) { return w === 'cash' ? t('cash') : w === 'visa' ? t('visa') : t('vodafone'); }
function esc(s) { return String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function render() {
  applyChrome();
  document.body.classList.toggle('has-nav', !!(token && state));  const main = $('#main');
  if (!token || !state) return renderAuth(main);
  const tabs = [['home', t('home')], ['finance', t('finance')], ['tasks', t('tasks')], ['goals', t('goals')], ['assistant', t('assistant')], ['settings', t('settings')]];
  let html = `<div class="tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? 'active' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>`;
  main.innerHTML = html;
  if (tab === 'home') renderHome(main);
  else if (tab === 'finance') renderFinance(main);
  else if (tab === 'tasks') renderTasks(main);
  else if (tab === 'goals') renderGoals(main);
  else if (tab === 'assistant') renderAssistant(main);
  else if (tab === 'settings') { renderSettings(main); if (state.user.isAdmin) renderAdmin(main); }
    // Tab clicks are handled by a delegated listener on #main (see bottom of
  // this file) — NOT wired here, because some view renderers are async and
  // rebuild #main with innerHTML += after render() returns, which destroys
  // any per-button handlers attached here. (That is why Settings never opened.)
}
let authMode = 'login'; // first page is login (email + password only); signup is a second step
function renderAuth(main) {
  const signup = authMode === 'signup';
  main.innerHTML = `<div class="card"><h1>${t('app')}</h1><p class="muted">${signup ? (lang === 'ar' ? 'اعمل أكونت جديد — كل واحد بياناته لوحده.' : 'Create a new account — everyone sees only their own data.') : (lang === 'ar' ? 'سجل دخول بحسابك.' : 'Login with your account.')}</p>
  <div id="authErr"></div>
  ${signup ? `<label>${t('name')}</label><input id="aName" placeholder="Mohamed Maged">
  <label>${t('birthdate')}</label><input id="aBirth" type="date">` : ''}
  <label>${t('email')}</label><input id="aEmail" type="email" placeholder="name@gmail.com">
  <label>${t('password')}</label><input id="aPass" type="password" placeholder="••••••">
  ${signup ? `<label>${t('confirmPassword')}</label><input id="aPass2" type="password" placeholder="••••••">
  <p class="muted">${lang === 'ar' ? '6 حروف على الأقل' : 'At least 6 characters'}</p>
  <button class="primary" id="doSignup">${t('signup')}</button>
  <p><a href="#" id="toLogin">${lang === 'ar' ? 'عندك أكونت؟ سجل دخول' : 'Already have an account? Login'}</a></p>` : `<button class="primary" id="doLogin">${t('login')}</button>
  <div style="height:8px"></div><button class="primary" id="toSignup" style="background:#222">${t('signup')}</button>
  <p><a href="#" id="doForgot">${t('forgot')}</a></p>`}
  <div id="verifyBox" style="display:none"><label>${t('code')}</label><input id="vCode" maxlength="6"><button class="primary" id="doVerify">${t('verify')}</button> <button class="ghost" id="doResend">${lang === 'ar' ? 'إعادة إرسال الكود' : 'Resend code'}</button></div>
  <div id="resetBox" style="display:none"><label>${t('code')}</label><input id="rCode" maxlength="6"><label>${t('password')}</label><input id="rPass" type="password"><button class="primary" id="doReset">${lang === 'ar' ? 'تعيين باسورد جديد' : 'Set new password'}</button></div>
  <p class="muted" id="devCode"></p></div>`;
  const showErr = (e) => { $('#authErr').innerHTML = `<div class="err">${esc(e.message || e)}</div>`; };
  if (!signup) {
    $('#toSignup').onclick = () => { authMode = 'signup'; renderAuth(main); };
    $('#doLogin').onclick = async () => {
      try { const r = await api('/api/login', { method: 'POST', body: JSON.stringify({ email: $('#aEmail').value, password: $('#aPass').value }) }); token = r.token; localStorage.setItem('exp_token', token); await load(); }
      catch (e) { showErr(e); }
    };
    $('#doForgot').onclick = async (e) => {
      e.preventDefault();
      try { await api('/api/forgot-password', { method: 'POST', body: JSON.stringify({ email: $('#aEmail').value }) }); $('#resetBox').style.display = ''; $('#devCode').textContent = lang === 'ar' ? 'الكود اتبعت على الإيميل' : 'The code was sent to your email'; }
      catch (err) { showErr(err); }
    };
  } else {
    $('#toLogin').onclick = (e) => { e.preventDefault(); authMode = 'login'; renderAuth(main); };
    $('#doSignup').onclick = async () => {
      try {
        if ($('#aPass').value !== $('#aPass2').value) { showErr(new Error(lang === 'ar' ? 'الباسورد مش متطابق' : 'Passwords do not match')); return; }
        const r = await api('/api/signup', { method: 'POST', body: JSON.stringify({ name: $('#aName').value, birthdate: $('#aBirth').value, email: $('#aEmail').value, password: $('#aPass').value, confirmPassword: $('#aPass2').value }) });
        $('#verifyBox').style.display = '';
        $('#devCode').textContent = lang === 'ar' ? 'الكود اتبعت على الإيميل اللي سجلت بيه' : 'The code was sent to your email';
      } catch (e) { showErr(e); }
    };
  }
  $('#doVerify').onclick = async () => {
    try { const r = await api('/api/verify-email', { method: 'POST', body: JSON.stringify({ email: $('#aEmail').value, code: $('#vCode').value }) }); token = r.token; localStorage.setItem('exp_token', token); authMode = 'login'; await load(); }
    catch (e) { showErr(e); }
  };
  $('#doResend').onclick = async () => { await api('/api/resend-verification', { method: 'POST', body: JSON.stringify({ email: $('#aEmail').value }) }); $('#devCode').textContent = lang === 'ar' ? 'الكود اتبعت على الإيميل اللي سجلت بيه' : 'The code was sent to your email'; };
  $('#doReset').onclick = async () => {
    try { await api('/api/reset-password', { method: 'POST', body: JSON.stringify({ email: $('#aEmail').value, code: $('#rCode').value, password: $('#rPass').value }) }); $('#authErr').innerHTML = `<div class="okmsg">${lang === 'ar' ? 'تم تغيير الباسورد، سجل دخول دلوقتي' : 'Password changed, login now'}</div>`; authMode = 'login'; }
    catch (e) { showErr(e); }
  };
}
function renderHome(main) {
  const m = monthData, s = state;
  const primary = s.goals.find((g) => g.is_primary);
  const totalBalance = Object.values(s.wallets).reduce((a, b) => a + b, 0);
  const goal = primary || (s.settings.goal_target ? { name: 'vndl', saved: 0, target: s.settings.goal_target, deadline: s.settings.goal_deadline } : null);
  const hour = new Date().getHours();
  const firstName = (s.user.name || '').split(' ')[0] || '';
  const greet = (lang === 'ar' ? (hour < 12 ? 'صباح الخير' : 'مساء الخير') : (hour < 12 ? 'Good morning' : 'Good evening')) + (firstName ? (lang === 'ar' ? '، ' : ', ') + firstName : '');
  const dateStr = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Cairo' }).format(new Date());
  main.innerHTML += `<div class="card"><div class="greet-row"><div><h2 class="greet">${esc(greet)}</h2><p class="muted">${esc(dateStr)} — ${m.year}-${String(m.month).padStart(2, '0')}</p></div><button class="privacy-btn" id="privacyBtn" title="${lang === 'ar' ? 'إخفاء / إظهار المبالغ' : 'Hide / show amounts'}">${privacy ? '🙈' : '👁️'}</button></div>
  <div class="grid3">
    <div class="stat"><div class="muted">${t('totalBalance')}</div><div class="v">${money(totalBalance)}</div></div>
    <div class="stat"><div class="muted">${t('income')}</div><div class="v pos">${money(m.income)}</div></div>
    <div class="stat"><div class="muted">${t('expense')}</div><div class="v neg">${money(m.expense)}</div></div>
    <div class="stat"><div class="muted">${t('remaining')}</div><div class="v">${money(m.net)}</div></div>
  </div>
  <h3>${lang === 'ar' ? 'أرصدة المحافظ' : 'Wallet balances'}</h3>
  <div class="grid3">${Object.entries(s.wallets).map(([w, v]) => `<div class="stat"><div class="muted">${walletLabel(w)}</div><div class="v">${money(v)}</div></div>`).join('')}</div>
  ${goal ? `<h3>${esc(goal.name)} — ${money(goal.saved)} / ${money(goal.target)}</h3><div class="progress"><i style="width:${Math.min(100, goal.saved / goal.target * 100)}%"></i></div><p class="muted">${lang === 'ar' ? 'فاضل' : 'Remaining'} ${money(goal.target - goal.saved)} — ${goal.deadline}</p>` : ''}
  <h3>${lang === 'ar' ? 'تقسيمة دخل الشهر (أوتوماتيك)' : 'This month income split (automatic)'}</h3>
  ${[['essentials', lang === 'ar' ? 'أساسيات' : 'Essentials', m.allocations.essentials, m.spent.essentials], ['savings', lang === 'ar' ? 'تحويش' : 'Savings', m.allocations.savings, 0], ['personal', lang === 'ar' ? 'شخصي ومتعة' : 'Personal', m.allocations.personal, m.spent.personal], ['development', lang === 'ar' ? 'تطوير وشغل' : 'Development', m.allocations.development, m.spent.development]].map(([k, l, alloc, spent]) => `<div class="row"><div>${l} (${s.split[k]}%)<div class="muted">${lang === 'ar' ? 'صرفت' : 'Spent'} ${money(spent)} — ${lang === 'ar' ? 'فاضل' : 'Left'} ${money(alloc - spent)}</div></div><b>${money(alloc)}</b></div>`).join('')}
  <div style="height:10px"></div>
  <button class="primary" id="expBtn">${t('exportXlsx')}</button>
  <div style="height:10px"></div>
  <h3>${t('quickActions')}</h3>
  <div class="quick-actions">
  <button class="big-red" id="addExp">${t('addExpense')}</button>
  <button class="big-green" id="addInc">${t('addIncome')}</button>
  </div>
  <div style="height:8px"></div>
  <div class="quick-row">
  <button class="ghost" id="addTask">${t('addTask')}</button>
  <button class="ghost" id="addGoal">${t('addGoal')}</button>
  <button class="ghost" id="askAI">${t('askAI')}</button>
  </div>
  </div>
  <div class="card"><h3>${t('todayTasks')}</h3><p class="muted">${t('noTasks')}</p></div>
  <div class="card"><h3>${t('goals')}</h3>
  ${s.goals.map((g) => `<div class="row"><div><b>${esc(g.name)}</b><div class="muted">${money(g.saved)} / ${money(g.target)} — ${g.deadline || ''}</div></div><div class="progress" style="width:120px"><i style="width:${Math.min(100, g.saved / g.target * 100)}%"></i></div></div>`).join('') || `<p class="muted">—</p>`}
  </div>
  <div class="card"><h3>${t('insight')}</h3><p>${esc(dailyInsight(m))}</p></div>`;
  $('#expBtn').onclick = () => { window.open(`/api/export.xlsx?year=${m.year}&month=${m.month}&token=${token}`, '_blank'); };
  $('#privacyBtn').onclick = () => { privacy = !privacy; localStorage.setItem('exp_privacy', privacy ? '1' : '0'); render(); };
  $('#addInc').onclick = () => { tab = 'finance'; render(); setTimeout(() => { const k = document.querySelector('#txKind'); if (k) k.value = 'income'; }, 0); };
  $('#addExp').onclick = () => { tab = 'finance'; render(); };
  $('#addTask').onclick = () => { tab = 'tasks'; render(); };
  $('#addGoal').onclick = () => { tab = 'goals'; render(); };
  $('#askAI').onclick = () => { tab = 'assistant'; render(); };
}
function renderFinance(main) {
  renderTx(main);
  renderAnalysis(main);
  renderReports(main);
}
function renderTasks(main) {
  main.innerHTML += `<div class="card"><h2>${t('tasks')}</h2><p class="muted">${t('noTasks')}</p></div>`;
}
function txFormHTML() {
  const cats = state.categories;
  const inc = cats.filter((c) => c.kind === 'income').map((c) => `<option>${esc(c.name)}</option>`).join('');
  const exp = cats.filter((c) => c.kind === 'expense').map((c) => `<option>${esc(c.name)}</option>`).join('');
  return `<div class="card"><h2>${t('addTx')}</h2>
  <label>${lang === 'ar' ? 'النوع' : 'Type'}</label><select id="txKind"><option value="expense">${t('expense')}</option><option value="income">${t('income')}</option></select>
  <label>${t('amount')}</label><input id="txAmount" type="number" min="0" step="any">
  <label>${t('category')}</label><select id="txCat">${exp}</select>
  <label>${t('merchant')}</label><input id="txMerchant" placeholder="Uber / DiDi / Zara">
  <label>${t('wallet')}</label><select id="txWallet"><option value="cash">${t('cash')}</option><option value="visa">${t('visa')}</option><option value="vodafone">${t('vodafone')}</option></select>
  <label>${t('date')}</label><input id="txDate" type="date" value="${viewYM}-01">
  <label>${t('note')}</label><input id="txNote">
  <div id="txMsg"></div><button class="primary" id="txSave">${t('save')}</button></div>`;
}
function renderTx(main) {
  const m = monthData;
  main.innerHTML += txFormHTML();
  main.innerHTML += `<div class="card"><h2>${lang === 'ar' ? 'عمليات الشهر' : 'Month operations'} — ${m.year}-${String(m.month).padStart(2, '0')}</h2>
  <label>${lang === 'ar' ? 'الشهر' : 'Month'}</label><input id="monthPick" type="month" value="${viewYM}">
  ${m.rows.length ? m.rows.map((r) => `<div class="row"><div><b>${esc(r.category_name)}</b> ${r.merchant ? '· ' + esc(r.merchant) : ''}<div class="muted">${r.date} · ${walletLabel(r.wallet)}${r.note ? ' · ' + esc(r.note) : ''}</div></div><div class="${r.kind === 'income' ? 'pos' : 'neg'}">${r.kind === 'income' ? '+' : '−'} ${fmt(r.amount)}</div><button class="danger" data-del="${r.id}">✕</button></div>`).join('') : `<p class="muted">${lang === 'ar' ? 'مفيش عمليات الشهر ده لسه' : 'No operations this month yet'}</p>`}</div>`;
  const kindSel = $('#txKind'), catSel = $('#txCat');
  const refreshCats = () => { const list = state.categories.filter((c) => c.kind === kindSel.value); catSel.innerHTML = list.map((c) => `<option>${esc(c.name)}</option>`).join(''); };
  kindSel.onchange = refreshCats;
  $('#monthPick').onchange = (e) => { viewYM = e.target.value; load(); };
  main.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { await api('/api/transactions/' + b.dataset.del, { method: 'DELETE' }); await load(); });
  $('#txSave').onclick = async () => {
    try {
      const amountMinor = Number($('#txAmount').value) * 100;
      if (!warnIfNegative(kindSel.value, $('#txWallet').value, amountMinor)) return;
      const r = await api('/api/transactions', { method: 'POST', body: JSON.stringify({ kind: kindSel.value, amount: amountMinor, categoryName: catSel.value, merchant: $('#txMerchant').value, wallet: $('#txWallet').value, date: $('#txDate').value, note: $('#txNote').value }) });
      viewYM = $('#txDate').value.slice(0, 7); await load(); tab = 'home'; render();
    } catch (e) { $('#txMsg').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
  };
}
function renderAnalysis(main) {
  const m = monthData;
  main.innerHTML += `<div class="card"><h2>${t('analysis')} — ${m.year}-${String(m.month).padStart(2, '0')}</h2>
  <h3>${lang === 'ar' ? 'فلوسك راحت في إيه؟' : 'Where did your money go?'}</h3>
  ${Object.entries(m.byCategory).map(([k, v]) => `<div class="row"><div>${esc(k)} <span class="muted">(${v.count})</span></div><b>${fmt(Math.abs(v.total))}</b></div>`).join('') || `<p class="muted">—</p>`}
  <h3>${lang === 'ar' ? 'دفعت لمين؟' : 'Paid to whom?'}</h3>
  ${Object.entries(m.byMerchant).map(([k, v]) => `<div class="row"><div>${esc(k)} <span class="muted">(${v.count})</span></div><b>${fmt(Math.abs(v.total))}</b></div>`).join('') || `<p class="muted">${lang === 'ar' ? 'لسه مفيش جهات مسجلة' : 'No merchants yet'}</p>`}
  <div style="height:10px"></div><button class="primary" id="expBtn2">${t('exportXlsx')}</button></div>`;
  $('#expBtn2').onclick = () => { window.open(`/api/export.xlsx?year=${m.year}&month=${m.month}&token=${token}`, '_blank'); };
}
function renderGoals(main) {
  main.innerHTML += `<div class="card"><h2>${t('goals')}</h2>
  ${state.goals.map((g) => `<div class="row"><div><b>${esc(g.name)}</b><div class="muted">${fmt(g.saved)} / ${fmt(g.target)} — ${g.deadline || ''}</div><div class="progress" style="width:200px"><i style="width:${Math.min(100, g.saved / g.target * 100)}%"></i></div></div>${g.is_primary ? '' : `<button class="danger" data-delgoal="${g.id}">✕</button>`}</div>`).join('')}
  <h3>${lang === 'ar' ? 'أضف هدف جديد' : 'Add a new goal'}</h3>
  <label>${lang === 'ar' ? 'الاسم' : 'Name'}</label><input id="gName"><label>${lang === 'ar' ? 'المبلغ المستهدف (ج.م)' : 'Target (EGP)'}</label><input id="gTarget" type="number"><label>${lang === 'ar' ? 'التاريخ' : 'Deadline'}</label><input id="gDate" type="date">
  <button class="primary" id="gAdd">${t('save')}</button></div>`;
  main.querySelectorAll('[data-delgoal]').forEach((b) => b.onclick = async () => { await api('/api/goals/' + b.dataset.delgoal, { method: 'DELETE' }); await load(); });
  $('#gAdd').onclick = async () => { await api('/api/goals', { method: 'POST', body: JSON.stringify({ name: $('#gName').value, target: Number($('#gTarget').value) * 100, deadline: $('#gDate').value }) }); await load(); };
}
// Chat history is loaded per user from localStorage (restoreChat) and saved
// on every message (saveChat), so it survives refresh.
function renderAssistant(main) {
  main.innerHTML += `<div class="card"><h2>${t('assistant')}</h2><p class="muted">${lang === 'ar' ? 'اسأل عن مصاريفك أو قول العملية، مثلاً: صرفت كام على أوبر الشهر ده؟ — أو: صرفت 200 أوبر كاش' : 'Ask about your spending or state a transaction, e.g. how much did I spend on Uber this month? — or: spent 200 Uber cash'}</p>
  <div id="chatLog">${chatHist.map((m) => `<p style="white-space:pre-wrap"><b>${m.role === 'user' ? (lang === 'ar' ? 'أنت' : 'You') : '🤖'}</b> ${esc(m.content)}</p>`).join('')}</div>
  <textarea id="chatText" rows="3" placeholder="${lang === 'ar' ? 'اكتب هنا...' : 'Type here...'}"></textarea>
  <button class="ghost" id="voiceBtn">🎤 ${lang === 'ar' ? 'تسجيل صوت' : 'Voice'}</button> <button class="primary" id="sendBtn" style="width:auto">${lang === 'ar' ? 'ابعت' : 'Send'}</button>
  <p class="muted" id="voiceNote"></p><p class="muted" id="chatLeft"></p><div id="draftBox"></div></div>`;
  const showDraft = (d) => {
    $('#draftBox').innerHTML = `<div class="card"><h3>${lang === 'ar' ? 'راجع العملية قبل الحفظ' : 'Review before saving'}</h3>
    <p>${d.kind === 'income' ? t('income') : t('expense')} — <b>${d.amount ? fmt(d.amount) : '؟'}</b> — ${esc(d.category)} ${d.merchant ? '· ' + esc(d.merchant) : ''} — ${walletLabel(d.wallet)} — ${d.date}</p>
    <label>${t('amount')}</label><input id="dAmount" type="number" value="${d.amount ? d.amount / 100 : ''}">
    <label>${t('category')}</label><input id="dCat" value="${esc(d.category)}">
    <label>${t('merchant')}</label><input id="dMer" value="${esc(d.merchant)}">
    <button class="primary" id="dSave">${t('save')}</button></div>`;
    $('#dSave').onclick = async () => {
      const amt = Number($('#dAmount').value) * 100;
      if (!amt || amt <= 0) { return; }
      if (!warnIfNegative(d.kind, d.wallet, amt)) return;
      await api('/api/transactions', { method: 'POST', body: JSON.stringify({ kind: d.kind, amount: amt, categoryName: $('#dCat').value, merchant: $('#dMer').value, wallet: d.wallet, date: d.date }) });
      viewYM = d.date.slice(0, 7); await load(); tab = 'home'; render();
    };
  };
  // Phase 3 — approval drafts: the assistant only proposes; nothing is created or
// completed until the user confirms here. Same preview pattern as showDraft.
const showChatDraft = (title, bodyHtml, onConfirm, confirmLabel) => {
  const box = $('#draftBox');
  if (!box) return;
  box.innerHTML = '<div class="card"><h3>' + esc(title) + '</h3>' + bodyHtml + '<div class="row"><button class="primary" id="cdOk" style="width:auto">' + esc(confirmLabel || (lang === 'ar' ? 'تأكيد' : 'Confirm')) + '</button> <button class="ghost" id="cdNo" style="width:auto">' + (lang === 'ar' ? 'إلغاء' : 'Cancel') + '</button></div><div id="cdMsg"></div></div>';
  $('#cdNo').onclick = () => { box.innerHTML = ''; addMsg('assistant', lang === 'ar' ? 'تمام، لغيت المسودة ومفيش حاجة اتنفذت.' : 'OK, draft cancelled — nothing was done.'); };
  $('#cdOk').onclick = async () => {
    const btn = $('#cdOk');
    btn.disabled = true;
    btn.textContent = lang === 'ar' ? 'بينفذ...' : 'Working...';
    try { await onConfirm(); box.innerHTML = ''; } catch (e) { const m = $('#cdMsg'); if (m) m.innerHTML = '<div class="err">' + esc(e.message || e) + '</div>'; btn.disabled = false; btn.textContent = confirmLabel || (lang === 'ar' ? 'تأكيد' : 'Confirm'); }
  };
};
const showChatDrafts = (r) => {
  if (r.taskDraft) {
    const d = r.taskDraft;
    showChatDraft(lang === 'ar' ? 'راجع المهمة قبل إضافتها' : 'Review the task before adding', '<p><b>' + esc(d.title) + '</b>' + (d.due_date ? ' • ' + esc(d.due_date) : '') + ' • ' + (lang === 'ar' ? 'أولوية' : 'Priority') + ': ' + esc(d.priority || 'medium') + '</p>', async () => { await api('/api/tasks', { method: 'POST', body: JSON.stringify({ title: d.title, due_date: d.due_date || '', priority: d.priority || 'medium', notes: d.notes || '' }) }); addMsg('assistant', lang === 'ar' ? 'تمام، المهمة اتضافت.' : 'Done, task added.'); await load(); });
  } else if (r.taskDoneDraft) {
    const d = r.taskDoneDraft;
    showChatDraft(lang === 'ar' ? 'راجع قبل ما تخلص المهمة' : 'Review before completing the task', '<p><b>' + esc(d.title) + '</b></p><p class="muted">' + (lang === 'ar' ? 'هتتعلم كمنتهية.' : 'It will be marked done.') + '</p>', async () => { await api('/api/tasks/' + d.taskId + '/complete', { method: 'POST', body: JSON.stringify({ completed: true }) }); addMsg('assistant', lang === 'ar' ? 'تمام، المهمة خلصت.' : 'Done, task completed.'); await load(); });
  } else if (r.goalDraft) {
    const d = r.goalDraft;
    showChatDraft(lang === 'ar' ? 'راجع الهدف قبل إضافته' : 'Review the goal before adding', '<p><b>' + esc(d.name) + '</b> • ' + fmt(d.target) + (lang === 'ar' ? ' ج.م' : ' EGP') + (d.deadline ? ' • ' + esc(d.deadline) : '') + '</p>', async () => { await api('/api/goals', { method: 'POST', body: JSON.stringify({ name: d.name, target: d.target, deadline: d.deadline || '' }) }); addMsg('assistant', lang === 'ar' ? 'تمام، الهدف اتضاف.' : 'Done, goal added.'); await load(); });
  } else if (r.savingsPlanDraft) {
    const d = r.savingsPlanDraft;
    const rows = d.milestones.map(function (ms) { return '<p>• ' + esc(ms.month) + ': ' + fmt(ms.amount) + (lang === 'ar' ? ' ج.م' : ' EGP') + '</p>'; }).join('');
    showChatDraft(lang === 'ar' ? 'راجع خطة التوفير قبل إضافتها' : 'Review the savings plan before adding', '<p><b>' + esc(d.goalName) + '</b> • ' + (lang === 'ar' ? 'فاضل' : 'Remaining') + ' ' + fmt(d.remaining) + (lang === 'ar' ? ' ج.م' : ' EGP') + ' • ' + d.monthsLeft + ' ' + (lang === 'ar' ? 'شهر' : 'months') + ' • ' + fmt(d.monthlyNeeded) + (lang === 'ar' ? ' ج.م كل شهر' : ' EGP / month') + '</p>' + rows, async () => { for (const ms of d.milestones) { await api('/api/goals/' + d.goalId + '/milestones', { method: 'POST', body: JSON.stringify({ title: (lang === 'ar' ? 'وفّر ' : 'Save ') + fmt(ms.amount) + (lang === 'ar' ? ' ج.م — ' : ' EGP — ') + ms.month }) }); } addMsg('assistant', lang === 'ar' ? 'تمام، الخطة اتضافت كخطوات شهرية للهدف.' : 'Done, the plan was added as monthly milestones.'); await load(); });
  } else if (r.dayPlanDraft) {
    const d = r.dayPlanDraft;
    const rows = d.items.map(function (it, i) { return '<p>' + (i + 1) + '- ' + esc(it.title) + '</p>'; }).join('');
    showChatDraft(lang === 'ar' ? 'خطة اليوم — راجع قبل التأكيد' : 'Today plan — review before confirming', rows || ('<p>' + (lang === 'ar' ? 'مفيش حاجة لليوم.' : 'Nothing for today.') + '</p>'), async () => { addMsg('assistant', lang === 'ar' ? 'تمام، الخطة متأكدة لليوم — بالتوفيق!' : 'Done, the plan is confirmed for today — good luck!'); });
  }
};
const addMsg = (role, content) => {
    chatHist.push({ role, content });
    if (chatHist.length > 20) chatHist = chatHist.slice(-20);
    saveChat();
    const log = $('#chatLog');
    if (log) log.innerHTML += `<p style="white-space:pre-wrap"><b>${role === 'user' ? (lang === 'ar' ? 'أنت' : 'You') : '🤖'}</b> ${esc(content)}</p>`;
  };
  $('#sendBtn').onclick = async () => {
    const text = $('#chatText').value.trim();
    if (!text) return;
    $('#chatText').value = '';
    addMsg('user', text);
    $('#sendBtn').disabled = true; $('#sendBtn').textContent = lang === 'ar' ? 'بيفكر...' : 'Thinking...';
    try {
      const r = await api('/api/chat', { method: 'POST', body: JSON.stringify({ text, history: chatHist.slice(0, -1) }) });
      const reply = r.reply || (r.draft && r.draft.amount ? '' : (lang === 'ar' ? 'مقدرتش أفهم المبلغ من الجملة دي — دي سؤال مش عملية. اكتب العملية بالمبلغ، مثال: صرفت 200 أوبر كاش' : 'I could not find an amount in that sentence — that looks like a question, not a transaction. Type it with an amount, e.g. spent 200 Uber cash'));
      if (reply) addMsg('assistant', reply);
      if (r.aiError) { const n = $('#voiceNote'); if (n) n.textContent = lang === 'ar' ? 'الذكاء الاصطناعي مش متاح دلوقتي — دي النسخة البسيطة' : 'AI is unavailable right now — showing the simple version'; }
        else { const n2 = $('#voiceNote'); if (n2) n2.textContent = ''; }
  const leftEl = $('#chatLeft'); if (leftEl) leftEl.textContent = (typeof r.remaining === 'number') ? (lang === 'ar' ? 'متبقي ' + r.remaining + ' رسالة للمساعد النهارده' : r.remaining + ' assistant messages left today') : '';
  if (r.draft && r.draft.amount) showDraft(r.draft); showChatDrafts(r);
    } catch (e) {
      addMsg('assistant', lang === 'ar' ? 'حصلت مشكلة في الاتصال، جرب تاني' : 'Connection problem, try again');
    }
    $('#sendBtn').disabled = false; $('#sendBtn').textContent = lang === 'ar' ? 'ابعت' : 'Send';
  };
  $('#chatText').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#sendBtn').click(); } };
$('#voiceBtn').onclick = () => {    if (voiceRec) { try { voiceRec.stop(); } catch (e) {} voiceRec = null; return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { $('#voiceNote').textContent = lang === 'ar' ? 'المتصفح ده مش بيدعم التسجيل الصوتي، اكتب العملية' : 'This browser does not support voice input, please type instead'; return; }
    const rec = new SR(); rec.lang = 'ar-EG'; rec.interimResults = false;
    rec.onstart = () => { $('#voiceNote').textContent = lang === 'ar' ? 'بيسمع... قول العملية دلوقتي' : 'Listening... speak now'; $('#voiceBtn').textContent = lang === 'ar' ? 'ايقاف التسجيل' : 'Stop'; };
    rec.onresult = (e) => { $('#chatText').value = e.results[0][0].transcript; $('#voiceNote').textContent = lang === 'ar' ? 'تمام، دوس "ابعت" للمراجعة قبل الحفظ' : 'Got it, tap Send to review before saving'; };
    rec.onerror = (e) => { $('#voiceNote').textContent = lang === 'ar' ? 'التسجيل مشتغلش — اسمح للمايك من إعدادات المتصفح أو اكتب العملية' : 'Voice recording failed — allow the mic in browser settings or type instead'; };
    rec.onend = () => { voiceRec = null; $('#voiceBtn').textContent = '🎤 ' + (lang === 'ar' ? 'تسجيل صوت' : 'Voice'); };
    voiceRec = rec;
    try { rec.start(); } catch (e) { voiceRec = null; $('#voiceNote').textContent = lang === 'ar' ? 'التسجيل مشتغلش، جرب الكتابة' : 'Voice recording failed, try typing'; }
  };
}
async function renderReports(main) {
  const host = document.createElement('div');
  host.innerHTML = `<div class="card"><h2>${t('reports')}</h2><p class="muted"><span class="spinner"></span> ${t('loadingReports')}</p></div>`;
  main.appendChild(host);
  let wr, mr;
  try {
    [wr, mr] = await Promise.all([api('/api/weekly-report'), api('/api/monthly-report')]);
  } catch (e) {
    host.innerHTML = `<div class="card"><h2>${t('reports')}</h2><div class="err">${esc(e.message || e)}</div></div>`;
    return;
  }
  // (weekly + monthly reports are fetched in parallel above)
  host.innerHTML = `<div class="card"><h2>${t('weekly')}</h2><p class="muted">${wr.from} → ${wr.to}</p>
  <div class="grid3"><div class="stat"><div class="muted">${t('income')}</div><div class="v pos">${fmt(wr.income)}</div></div><div class="stat"><div class="muted">${t('expense')}</div><div class="v neg">${fmt(wr.expense)}</div></div><div class="stat"><div class="muted">${t('remaining')}</div><div class="v">${fmt(wr.net)}</div></div></div>
  <pre style="white-space:pre-wrap;background:var(--surface2);padding:12px;border-radius:10px">${esc(wr.text)}</pre>
  <button class="primary" id="expBtn3">${t('exportXlsx')}</button> <button class="ghost" id="sendMailBtn">${lang === 'ar' ? 'ابعت التقرير بالإيميل دلوقتي' : 'Email me this report now'}</button> <span id="sendMailMsg" class="muted"></span></div>
  <div class="card"><h2>${t('monthly')}</h2>
  <p>${lang === 'ar' ? 'الدخل' : 'Income'} ${fmt(mr.income)} — ${lang === 'ar' ? 'المصاريف' : 'Expenses'} ${fmt(mr.expense)} — ${lang === 'ar' ? 'الصافي' : 'Net'} ${fmt(mr.net)}</p>
  <h3>${lang === 'ar' ? 'اقتراحات' : 'Suggestions'}</h3>
  ${mr.suggestions.map((s) => `<p>• ${esc(s)}</p>`).join('')}</div>`;
  $('#expBtn3').onclick = () => { window.open(`/api/export.xlsx?year=${mr.year}&month=${mr.month}&token=${token}`, '_blank'); };
  $('#sendMailBtn').onclick = async () => {
    $('#sendMailMsg').textContent = lang === 'ar' ? 'بيبعت...' : 'Sending...';
    try { const r = await api('/api/send-report', { method: 'POST', body: JSON.stringify({}) }); $('#sendMailMsg').textContent = (lang === 'ar' ? 'اتبعت على ' : 'Sent to ') + r.to; }
    catch (e) { $('#sendMailMsg').textContent = (lang === 'ar' ? 'فشل الإرسال: ' : 'Send failed: ') + (e.message || e); }
  };
}
function renderSettings(main) {
  const s = state.settings, sp = state.split;
  main.innerHTML += `<div class="card"><h2>${t('settings')}</h2>
   <h3>${lang === 'ar' ? 'البيانات الشخصية' : 'Personal data'}</h3>
  <p><b>${esc(state.user.name || '')}</b> <span class="muted">${esc(state.user.email || '')}</span></p>
  <p class="muted">${lang === 'ar' ? 'تاريخ الميلاد' : 'Date of birth'}: ${state.user.birthdate || '—'}</p>
  <h3>${lang === 'ar' ? 'صورة الملف الشخصي (حد أقصى 5 ميجا)' : 'Profile picture (max 5 MB)'}</h3>
  <input id="avFile" type="file" accept="image/*"><div id="avMsg"></div>
  <button class="ghost" id="avDel">${lang === 'ar' ? 'حذف الصورة' : 'Delete picture'}</button>
</div>
<div class="card">
  <h3>${lang === 'ar' ? 'الخصوصية' : 'Privacy'}</h3>
  <p class="muted">${lang === 'ar' ? 'بيانات كل حساب معزولة تمامًا ولا تُشارك مع أي مستخدم آخر.' : 'Each account’s data is fully isolated and never shared with other users.'}</p>
  <h3>${lang === 'ar' ? 'المحادثة' : 'Chat'}</h3>
  <p class="muted">${lang === 'ar' ? 'المحادثة مع المساعد محفوظة على الجهاز ده بس.' : 'Your assistant chat is saved on this device only.'}</p>
  <p class="muted" id="chatMemInfo">${lang === 'ar' ? 'المساعد فاكر ' + chatHist.length + ' رسالة من المحادثة دي.' : 'The assistant remembers ' + chatHist.length + ' messages from this chat.'}</p>
<p class="muted">${lang === 'ar' ? 'المساعد بيستخدم بيانات حسابك ده بس، ومبيشوفش بيانات أي حساب تاني.' : "The assistant only uses this account's own data and never sees any other account's data."}</p>
<button class="ghost" id="clearChat">${t('clearChat')}</button>
  <h3>${lang === 'ar' ? 'حذف الحساب' : 'Delete account'}</h3>
  <p class="muted">${lang === 'ar' ? 'بيتمسح الحساب وكل بياناته نهائيًا، ومش هترجع.' : 'Permanently deletes the account and all its data. This cannot be undone.'}</p>
  <button class="danger" id="delAcc">${lang === 'ar' ? 'حذف الحساب نهائيًا' : 'Delete account permanently'}</button>
</div>
 <div class="card">
  <h3>${lang === 'ar' ? 'تفضيلات التطبيق' : 'App preferences'}</h3>
  <p class="muted">${lang === 'ar' ? 'اللغة' : 'Language'}</p>
  <div class="row"><button class="ghost" id="prefLangAr">العربية</button><button class="ghost" id="prefLangEn">English</button></div>
  <p class="muted">${lang === 'ar' ? 'المظهر' : 'Theme'}</p>
  <div class="row"><button class="ghost" id="prefThemeDark">${lang === 'ar' ? 'داكن' : 'Dark'}</button><button class="ghost" id="prefThemeLight">${lang === 'ar' ? 'فاتح' : 'Light'}</button></div>
  <p class="muted">${lang === 'ar' ? 'تذكير بالمهام' : 'Task reminders'}</p>
  <label><input type="checkbox" id="prefNotifyTasks"${s.notify_tasks ? ' checked' : ''}> ${lang === 'ar' ? 'تذكير بالمهام في وقتها' : 'Remind me about tasks at their time'}</label>
  <p class="muted">${lang === 'ar' ? 'تذكير بمواقيت الصلاة' : 'Prayer-time reminders'}</p>
  <label><input type="checkbox" id="prefNotifyPrayer"${s.notify_prayer ? ' checked' : ''}> ${lang === 'ar' ? 'تذكير بمواقيت الصلاة' : 'Remind me at prayer times'}</label>
  <p class="muted">${lang === 'ar' ? 'تذكير «صلي على النبي»' : '“Send blessings” reminder'}</p>
  <label><input type="checkbox" id="prefNotifyDhikr"${s.notify_dhikr ? ' checked' : ''}> ${lang === 'ar' ? 'تذكير دوري بالصلاة على النبي' : 'Periodic reminder to send blessings'}</label>
  <p class="muted">${lang === 'ar' ? 'تكرار التذكير' : 'Reminder frequency'}</p>
  <select id="prefDhikrFreq"><option value="hourly"${s.dhikr_freq === 'hourly' ? ' selected' : ''}>${lang === 'ar' ? 'كل ساعة' : 'Every hour'}</option><option value="3h"${s.dhikr_freq === '3h' ? ' selected' : ''}>${lang === 'ar' ? 'كل 3 ساعات' : 'Every 3 hours'}</option><option value="6h"${s.dhikr_freq === '6h' ? ' selected' : ''}>${lang === 'ar' ? 'كل 6 ساعات' : 'Every 6 hours'}</option><option value="daily"${s.dhikr_freq === 'daily' ? ' selected' : ''}>${lang === 'ar' ? 'يوميًا' : 'Daily'}</option></select>
  <p class="muted">${lang === 'ar' ? 'تُحفظ هذه التفضيلات في حسابك وتعمل مع محرك الإشعارات في المرحلة الرابعة.' : 'These preferences are saved to your account and will take effect with the Phase 4 notification engine.'}</p>
</div>
<div class="card">
  <h3>${lang === 'ar' ? 'الفلوس' : 'Money'}</h3>
  <h3>${lang === 'ar' ? 'الأرصدة الافتتاحية (ج.م)' : 'Starting balances (EGP)'}</h3>
  <label>${t('cash')}</label><input id="sCash" type="number" value="${s.cash_start / 100}">
  <label>${t('visa')}</label><input id="sVisa" type="number" value="${s.visa_start / 100}">
  <label>${t('vodafone')}</label><input id="sVod" type="number" value="${s.vodafone_start / 100}">
  <h3>${lang === 'ar' ? 'نسب تقسيمة الدخل (المجموع لازم 100%)' : 'Income split % (must total 100%)'}</h3>
  <label>${lang === 'ar' ? 'أساسيات %' : 'Essentials %'}</label><input id="spE" type="number" value="${sp.essentials}">
  <label>${lang === 'ar' ? 'تحويش %' : 'Savings %'}</label><input id="spS" type="number" value="${sp.savings}">
  <label>${lang === 'ar' ? 'شخصي %' : 'Personal %'}</label><input id="spP" type="number" value="${sp.personal}">
  <label>${lang === 'ar' ? 'تطوير %' : 'Development %'}</label><input id="spD" type="number" value="${sp.development}">
  <label>${lang === 'ar' ? 'إيميل التقرير الأسبوعي' : 'Weekly report email'}</label><input id="sEmail" value="${esc(s.report_email || '')}">
  <label>${lang === 'ar' ? 'هدف vndl (ج.م)' : 'vndl goal (EGP)'}</label><input id="sGoal" type="number" value="${s.goal_target / 100}">
  <label>${lang === 'ar' ? 'تاريخ الهدف' : 'Goal deadline'}</label><input id="sGoalDate" type="date" value="${s.goal_deadline}">
  <div id="sMsg"></div><button class="primary" id="sSave">${t('save')}</button>
    <h3>${lang === 'ar' ? 'التصنيفات' : 'Categories'}</h3>
  <div id="catList">${state.categories.map((c) => `<div class="row"><div>${esc(c.name)} <span class="muted">(${c.kind === 'income' ? t('income') : t('expense')} · ${c.bucket})</span></div><button class="danger" data-delcat="${c.id}">✕</button></div>`).join('')}</div>
  <label>${lang === 'ar' ? 'اسم تصنيف جديد' : 'New category name'}</label><input id="newCatName">
  <label>${lang === 'ar' ? 'النوع' : 'Type'}</label><select id="newCatKind"><option value="expense">${t('expense')}</option><option value="income">${t('income')}</option></select>
  <button class="ghost" id="newCatAdd">${lang === 'ar' ? 'إضافة تصنيف' : 'Add category'}</button>
                  </div>`;
  $('#sSave').onclick = async () => {
    try {
      await api('/api/settings', { method: 'PUT', body: JSON.stringify({ cashStart: Number($('#sCash').value) * 100, visaStart: Number($('#sVisa').value) * 100, vodafoneStart: Number($('#sVod').value) * 100, reportEmail: $('#sEmail').value, goalTarget: Number($('#sGoal').value) * 100, goalDeadline: $('#sGoalDate').value, split: { essentials: Number($('#spE').value), savings: Number($('#spS').value), personal: Number($('#spP').value), development: Number($('#spD').value) } }) });
      await load();
    } catch (e) { $('#sMsg').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
  };
  $('#avFile').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 5 * 1024 * 1024) { $('#avMsg').innerHTML = `<div class="err">${lang === 'ar' ? 'الحد الأقصى 5 ميجا' : 'Max 5 MB'}</div>`; return; }
    const rd = new FileReader();
    rd.onload = async () => { await api('/api/avatar', { method: 'POST', body: JSON.stringify({ dataUrl: rd.result }) }); await load(); };
    rd.readAsDataURL(f);
  };
  $('#avDel').onclick = async () => { await api('/api/avatar', { method: 'DELETE' }); await load(); };
const prefSave = async (patch) => { try { await api('/api/settings', { method: 'PUT', body: JSON.stringify(patch) }); await load(); } catch (e) {} };
$('#prefLangAr').onclick = async () => { lang = 'ar'; localStorage.setItem('exp_lang', lang); await prefSave({ lang: 'ar' }); };
$('#prefLangEn').onclick = async () => { lang = 'en'; localStorage.setItem('exp_lang', lang); await prefSave({ lang: 'en' }); };
$('#prefThemeDark').onclick = async () => { theme = 'dark'; localStorage.setItem('exp_theme', theme); applyChrome(); await prefSave({ theme: 'dark' }); };
$('#prefThemeLight').onclick = async () => { theme = 'light'; localStorage.setItem('exp_theme', theme); applyChrome(); await prefSave({ theme: 'light' }); };
$('#prefNotifyTasks').onchange = (e) => prefSave({ notifyTasks: e.target.checked });
$('#prefNotifyPrayer').onchange = (e) => prefSave({ notifyPrayer: e.target.checked });
$('#prefNotifyDhikr').onchange = (e) => prefSave({ notifyDhikr: e.target.checked });
$('#prefDhikrFreq').onchange = (e) => prefSave({ dhikrFreq: e.target.value });  main.querySelectorAll('[data-delcat]').forEach((b) => b.onclick = async () => {
    const r = await api('/api/categories/' + b.dataset.delcat, { method: 'DELETE' }).catch((e) => e);
    if (r && r.inUseCount) alert((lang === 'ar' ? 'التصنيف ده مستخدم في ' : 'Category used in ') + r.inUseCount + (lang === 'ar' ? ' عملية — لازم تنقلها لتصنيف تاني الأول' : ' transactions — reassign them first'));
    await load();
  });
  $('#newCatAdd').onclick = async () => { await api('/api/categories', { method: 'POST', body: JSON.stringify({ name: $('#newCatName').value, kind: $('#newCatKind').value }) }); await load(); };
  $('#clearChat').onclick = () => {
    const ok = confirm(lang === 'ar' ? 'متأكد إنك عايز تمسح المحادثة كلها؟' : 'Clear the whole chat history?');
    if (!ok) return;
    chatHist = [];
    const k = chatKey();
      if (k) localStorage.removeItem(k);
  const log = $('#chatLog'); if (log) log.innerHTML = '';
  const info = $('#chatMemInfo'); if (info) info.textContent = lang === 'ar' ? 'المساعد فاكر 0 رسالة من المحادثة دي.' : 'The assistant remembers 0 messages from this chat.';
  };
    $('#delAcc').onclick = async () => {
          const ok = confirm(lang === 'ar' ? 'متأكد إنك عايز تمسح الأكونت وكل بياناته نهائياً؟' : 'Are you sure you want to permanently delete your account and all its data?');
          if (!ok) return;
          await api('/api/account', { method: 'DELETE' });
          token = ''; localStorage.removeItem('exp_token'); state = null; tab = 'home'; render();
    };
}
async function renderAdmin(main) {
  const r = await api('/api/admin/users');
  main.innerHTML += `<div class="card"><h2>${t('admin')}</h2><p class="muted">${lang === 'ar' ? 'الأدمن بيشوف الأعداد بس، مش مصاريف ولا مبالغ حد.' : 'Admin sees counts only, never anyone else’s transactions or amounts.'}</p>
  ${r.users.map((u) => `<div class="row"><div><b>${esc(u.name)}</b><div class="muted">${esc(u.email)} · ${u.verified ? '✓' : '✗ verified'} · ${u.txCount} tx</div></div><div><button class="ghost" data-verify="${u.id}">${lang === 'ar' ? 'تفعيل' : 'Verify'}</button> <button class="ghost" data-reset="${u.id}">${lang === 'ar' ? 'ريست باسورد' : 'Reset password'}</button></div></div>`).join('')}</div>`;
  main.querySelectorAll('[data-verify]').forEach((b) => b.onclick = async () => { await api('/api/admin/set-verified', { method: 'POST', body: JSON.stringify({ userId: Number(b.dataset.verify) }) }); render(); });
  main.querySelectorAll('[data-reset]').forEach((b) => b.onclick = async () => { const pw = prompt(lang === 'ar' ? 'الباسورد الجديد (6 حروف على الأقل)' : 'New password (min 6 chars)'); if (pw) await api('/api/admin/reset-password', { method: 'POST', body: JSON.stringify({ userId: Number(b.dataset.reset), password: pw }) }); });
}
$('#langBtn').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; localStorage.setItem('exp_lang', lang); if (state) render(); else applyChrome(); };
$('#themeBtn').onclick = () => { theme = theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('exp_theme', theme); applyChrome(); };
$('#logoutBtn').onclick = async () => { try { await api('/api/logout', { method: 'POST' }); } catch (e) {} token = ''; localStorage.removeItem('exp_token'); state = null; chatHist = []; render(); };
  // Floating (+) quick-action button — visible on every screen.
  if (!document.getElementById('assistantFab')) {
        const fab = document.createElement('button');
        fab.id = 'assistantFab'; fab.className = 'fab'; fab.textContent = '+'; fab.title = lang === 'ar' ? 'إضافة سريعة' : 'Quick add';
        fab.onclick = () => { const menu = document.getElementById('fabMenu'); if (menu) menu.classList.toggle('open'); };
          document.body.appendChild(fab);
        const menu = document.createElement('div');
        menu.id = 'fabMenu'; menu.className = 'fab-menu';
        menu.innerHTML = `<button class="ghost" data-fab="expense">${t('addExpense')}</button><button class="ghost" data-fab="income">${t('addIncome')}</button><button class="ghost" data-fab="task">${t('addTask')}</button><button class="ghost" data-fab="goal">${t('addGoal')}</button><button class="ghost" data-fab="assistant">${t('assistant')}</button>`;
        document.body.appendChild(menu);
        menu.addEventListener('click', (e) => {
          const b = e.target.closest('[data-fab]');
          if (!b) return;
          menu.classList.remove('open');
          if (!token || !state) return;
          const k = b.dataset.fab;
          if (k === 'expense' || k === 'income') { tab = 'finance'; render(); setTimeout(() => { const ks = document.querySelector('#txKind'); if (ks) ks.value = k; }, 0); }
          else if (k === 'task') { tab = 'tasks'; render(); }
          else if (k === 'goal') { tab = 'goals'; render(); }
          else { tab = 'assistant'; render(); }
        });
}
// One delegated tab-click listener on #main, attached once at startup: it
// survives every innerHTML rebuild by the view renderers, so nav buttons
// keep working on all pages (including Settings, which never opened before).
document.getElementById('main').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; render(); } });
applyChrome();
if ('serviceWorker' in navigator) { window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); }); }
(async () => { if (token) { try { await load(); } catch (e) { token = ''; localStorage.removeItem('exp_token'); render(); } } else render(); })();
