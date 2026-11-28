// MadarLife Phase 2 frontend: tasks, goals v2, habits, home dashboard, end-of-day review.
// Loads after app.js. Overrides renderTasks / renderGoals / renderHome and wraps load()
// so planner data from /api/planner stays fresh. All labels Arabic-first with EN toggle.
Object.assign(I18N.ar, {
  p2_today: 'اليوم', p2_upcoming: 'القادمة', p2_week: 'هذا الأسبوع', p2_completed: 'المكتملة', p2_all: 'الكل',
  p2_addTask: 'أضف مهمة', p2_taskTitle: 'عنوان المهمة', p2_due: 'تاريخ الاستحقاق', p2_remind: 'التذكير', p2_priority: 'الأولوية',
  p2_high: 'عالية', p2_medium: 'متوسطة', p2_low: 'منخفضة', p2_recurring: 'التكرار', p2_none: 'بدون تكرار', p2_daily: 'يوميًا', p2_weekly: 'أسبوعيًا',
  p2_goal: 'الهدف المرتبط', p2_noGoal: 'بدون هدف', p2_nl: 'اكتب مهمة بجملة عادية… مثال: اشتري لبن بكرة الصبح', p2_nlAdd: 'إضافة من الجملة',
  p2_noTasksToday: 'مفيش مهام النهاردة.', p2_noTasks: 'مفيش مهام هنا.', p2_noDone: 'لسه مخلصتش مهام.', p2_noAll: 'مفيش مهام خالص — أضف أول مهمة.',
  p2_saveEdit: 'حفظ التعديلات', p2_cancelEdit: 'إلغاء التعديل', p2_edit: 'تعديل', p2_del: 'حذف', p2_markDone: 'تم', p2_markUndone: 'تراجع'
});
Object.assign(I18N.en, {
  p2_today: 'Today', p2_upcoming: 'Upcoming', p2_week: 'This Week', p2_completed: 'Completed', p2_all: 'All',
  p2_addTask: 'Add a task', p2_taskTitle: 'Task title', p2_due: 'Due date', p2_remind: 'Reminder', p2_priority: 'Priority',
  p2_high: 'High', p2_medium: 'Medium', p2_low: 'Low', p2_recurring: 'Repeats', p2_none: 'No repeat', p2_daily: 'Daily', p2_weekly: 'Weekly',
  p2_goal: 'Linked goal', p2_noGoal: 'No goal', p2_nl: 'Write a task in plain words… e.g. buy milk tomorrow morning', p2_nlAdd: 'Add from sentence',
  p2_noTasksToday: 'No tasks today.', p2_noTasks: 'No tasks here.', p2_noDone: 'No completed tasks yet.', p2_noAll: 'No tasks at all — add your first one.',
  p2_saveEdit: 'Save changes', p2_cancelEdit: 'Cancel edit', p2_edit: 'Edit', p2_del: 'Delete', p2_markDone: 'Done', p2_markUndone: 'Undo'
});
let planner = null;
let plannerP = null;
let p2View = 'today';
let p2EditId = null;
function loadPlanner() {
  plannerP = api('/api/planner').then(function (d) { planner = d; checkReminders(); return d; }).catch(function () { planner = null; return null; });
  return plannerP;
}
loadPlanner();
const _p2Load = load;
load = async function () {
  await _p2Load();
  await loadPlanner();
  render();
};
function p2LocalISO() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function p2Today() { return (planner && planner.today) || p2LocalISO(); }
function p2AddDays(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function p2PrioLabel(p) { return p === 'high' ? t('p2_high') : (p === 'low' ? t('p2_low') : t('p2_medium')); }
function p2GoalName(id) { if (!id || !planner) return ''; const g = planner.goals.find(function (x) { return x.id === id; }); return g ? g.name : ''; }
Object.assign(I18N.ar, {
  p2_habits: 'العادات', p2_addHabit: 'أضف عادة', p2_habitName: 'اسم العادة', p2_streakDays: 'يوم متتالي', p2_doneToday: 'تم اليوم ✓', p2_notDone: 'لم تتم اليوم',
  p2_noHabits: 'مفيش عادات بعد — أضف أول عادة.', p2_eod: 'مراجعة نهاية اليوم', p2_doneCount: 'مهام منجزة اليوم', p2_leftCount: 'مهام متبقية اليوم',
  p2_tomorrow: 'أول مهمة بكرة', p2_tomorrowNone: 'مفيش مهام بكرة.', p2_allDone: 'خلصت كل مهام النهاردة 🎉',
  p2_type: 'النوع', p2_timeframe: 'الإطار الزمني', p2_milestones: 'المعالم', p2_addMs: 'أضف معلمًا', p2_msTitle: 'عنوان المعلم',
  p2_linked: 'مهام مرتبطة', p2_noLinked: 'مفيش مهام مرتبطة بالهدف ده.', p2_remaining: 'المتبقي', p2_perMonth: 'المطلوب شهريًا', p2_perWeek: 'المطلوب أسبوعيًا',
  p2_onTrack: 'على المسار ✓', p2_behind: 'متأخر عن المسار', p2_noGoals: 'مفيش أهداف بعد.', p2_reminder: 'تذكير: ', p2_loading: 'جاري التحميل…',
  p2_tFinancial: 'مالي', p2_tPersonal: 'شخصي', p2_tCareer: 'مهني', p2_tBusiness: 'أعمال', p2_tFitness: 'لياقة', p2_tLearning: 'تعلم',
  p2_tfDaily: 'يومي', p2_tfWeekly: 'أسبوعي', p2_tfMonthly: 'شهري', p2_tfYearly: 'سنوي'
});
Object.assign(I18N.en, {
  p2_habits: 'Habits', p2_addHabit: 'Add a habit', p2_habitName: 'Habit name', p2_streakDays: 'day streak', p2_doneToday: 'Done today ✓', p2_notDone: 'Not done today',
  p2_noHabits: 'No habits yet — add your first one.', p2_eod: 'End-of-day review', p2_doneCount: 'Tasks done today', p2_leftCount: 'Tasks left today',
  p2_tomorrow: 'First task tomorrow', p2_tomorrowNone: 'No tasks tomorrow.', p2_allDone: 'All tasks for today are done 🎉',
  p2_type: 'Type', p2_timeframe: 'Timeframe', p2_milestones: 'Milestones', p2_addMs: 'Add milestone', p2_msTitle: 'Milestone title',
  p2_linked: 'Linked tasks', p2_noLinked: 'No tasks linked to this goal.', p2_remaining: 'Remaining', p2_perMonth: 'Required monthly', p2_perWeek: 'Required weekly',
  p2_onTrack: 'On track ✓', p2_behind: 'Behind schedule', p2_noGoals: 'No goals yet.', p2_reminder: 'Reminder: ', p2_loading: 'Loading…',
  p2_tFinancial: 'Financial', p2_tPersonal: 'Personal', p2_tCareer: 'Career', p2_tBusiness: 'Business', p2_tFitness: 'Fitness', p2_tLearning: 'Learning',
  p2_tfDaily: 'Daily', p2_tfWeekly: 'Weekly', p2_tfMonthly: 'Monthly', p2_tfYearly: 'Yearly'
});
function p2ShowBanner(text) {
  let b = document.getElementById('p2Banner');
  if (!b) { b = document.createElement('div'); b.id = 'p2Banner'; document.body.appendChild(b); }
  b.innerHTML = '<span>' + esc(text) + '</span><button id="p2BannerX" type="button">✕</button>';
  b.style.display = 'flex';
  document.getElementById('p2BannerX').onclick = function () { b.style.display = 'none'; };
}
function checkReminders() {
  if (!planner || !planner.tasks) return;
  if (state && state.settings && state.settings.notify_tasks === 0) return;
  const now = new Date();
  const cur = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  const today = p2Today();
  planner.tasks.forEach(function (tk) {
    if (tk.completed || tk.due_date !== today || !tk.remind_time || tk.remind_time > cur) return;
    const key = 'p2_rem_' + tk.id + '_' + today;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
    p2ShowBanner(t('p2_reminder') + tk.title);
  });
}
setInterval(checkReminders, 30000);
function p2TaskRow(tk, compact) {
  const done = !!tk.completed;
  const goal = p2GoalName(tk.goal_id);
  let meta = '';
  if (tk.due_date) meta += tk.due_date;
  if (tk.remind_time) meta += ' • ' + tk.remind_time;
  if (goal) meta += ' • ' + goal;
  if (tk.recurring && tk.recurring !== 'none') meta += ' • ' + (tk.recurring === 'daily' ? t('p2_daily') : t('p2_weekly'));
  let html = '<div class="p2-task' + (done ? ' p2-done' : '') + '"><button class="p2-check" data-complete="' + tk.id + '" data-done="' + (done ? '0' : '1') + '" type="button">' + (done ? '✓' : '○') + '</button><div class="p2-task-body"><div class="p2-task-title">' + esc(tk.title) + '</div>';
  if (meta) html += '<div class="muted">' + esc(meta) + '</div>';
  html += '</div><span class="p2-prio p2-prio-' + tk.priority + '">' + p2PrioLabel(tk.priority) + '</span>';
  if (!compact) html += '<button class="ghost" data-edit="' + tk.id + '" type="button">' + t('p2_edit') + '</button><button class="ghost" data-del="' + tk.id + '" type="button">' + t('p2_del') + '</button>';
  html += '</div>';
  return html;
}
function p2TasksFor(view) {
  if (!planner) return [];
  const today = p2Today();
  const weekEnd = p2AddDays(today, 7);
  const all = planner.tasks.slice().sort(function (a, b) { return (a.due_date || '9999').localeCompare(b.due_date || '9999') || (a.remind_time || '').localeCompare(b.remind_time || ''); });
  if (view === 'today') return all.filter(function (x) { return !x.completed && x.due_date === today; });
  if (view === 'upcoming') return all.filter(function (x) { return !x.completed && x.due_date && x.due_date > today; });
  if (view === 'week') return all.filter(function (x) { return !x.completed && x.due_date && x.due_date >= today && x.due_date <= weekEnd; });
  if (view === 'completed') return all.filter(function (x) { return x.completed; });
  return all;
}
function p2WireTaskButtons(main) {
  main.querySelectorAll('[data-complete]').forEach(function (b) { b.onclick = async function () { await api('/api/tasks/' + b.dataset.complete + '/complete', { method: 'POST', body: JSON.stringify({ completed: Number(b.dataset.done) }) }); await loadPlanner(); render(); }; });
  main.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = async function () { await api('/api/tasks/' + b.dataset.del, { method: 'DELETE' }); await loadPlanner(); render(); }; });
  main.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () {
    if (!planner) return;
    const tk = planner.tasks.find(function (x) { return String(x.id) === b.dataset.edit; });
    if (!tk) return;
    p2EditId = tk.id;
    document.getElementById('p2Title').value = tk.title;
    document.getElementById('p2Due').value = tk.due_date || '';
    document.getElementById('p2Time').value = tk.remind_time || '';
    document.getElementById('p2Prio').value = tk.priority;
    document.getElementById('p2Recur').value = tk.recurring || 'none';
    document.getElementById('p2Goal').value = tk.goal_id || '';
    document.getElementById('p2Save').textContent = t('p2_saveEdit');
    document.getElementById('p2CancelEdit').style.display = '';
    document.getElementById('p2Title').focus();
  }; });
}
renderTasks = function (main) {
  const views = [['today', 'p2_today'], ['upcoming', 'p2_upcoming'], ['week', 'p2_week'], ['completed', 'p2_completed'], ['all', 'p2_all']];
  const list = p2TasksFor(p2View);
  let emptyKey = 'p2_noTasks';
  if (p2View === 'today') emptyKey = 'p2_noTasksToday';
  if (p2View === 'completed') emptyKey = 'p2_noDone';
  if (p2View === 'all') emptyKey = 'p2_noAll';
  const goals = (planner && planner.goals) || (state && state.goals) || [];
  let html = '<div class="card"><h2>' + t('tasks') + '</h2>';
  html += '<div class="tabs">' + views.map(function (v) { return '<button class="' + (p2View === v[0] ? 'active' : '') + '" data-p2view="' + v[0] + '" type="button">' + t(v[1]) + '</button>'; }).join('') + '</div>';
  html += planner ? (list.length ? list.map(function (tk) { return p2TaskRow(tk, false); }).join('') : '<p class="muted">' + t(emptyKey) + '</p>') : '<p class="muted">' + t('p2_loading') + '</p>';
  html += '<h3>' + t('p2_addTask') + '</h3>';
  html += '<label>' + t('p2_taskTitle') + '</label><input id="p2Title">';
  html += '<label>' + t('p2_due') + '</label><input id="p2Due" type="date">';
  html += '<label>' + t('p2_remind') + '</label><input id="p2Time" type="time">';
  html += '<label>' + t('p2_priority') + '</label><select id="p2Prio"><option value="high">' + t('p2_high') + '</option><option value="medium" selected>' + t('p2_medium') + '</option><option value="low">' + t('p2_low') + '</option></select>';
  html += '<label>' + t('p2_recurring') + '</label><select id="p2Recur"><option value="none">' + t('p2_none') + '</option><option value="daily">' + t('p2_daily') + '</option><option value="weekly">' + t('p2_weekly') + '</option></select>';
  html += '<label>' + t('p2_goal') + '</label><select id="p2Goal"><option value="">' + t('p2_noGoal') + '</option>' + goals.map(function (g) { return '<option value="' + g.id + '">' + esc(g.name) + '</option>'; }).join('') + '</select>';
  html += '<div style="height:10px"></div><button class="primary" id="p2Save" type="button">' + t('save') + '</button> <button class="ghost" id="p2CancelEdit" type="button" style="display:none">' + t('p2_cancelEdit') + '</button>';
  html += '<div style="height:10px"></div><input id="p2NL" placeholder="' + t('p2_nl') + '">';
  html += '<button class="primary" id="p2NLSave" type="button">' + t('p2_nlAdd') + '</button></div>';
  html += p2HabitsHtml();
  html += p2ReviewHtml();
  main.innerHTML += html;
  main.querySelectorAll('[data-p2view]').forEach(function (b) { b.onclick = function () { p2View = b.dataset.p2view; render(); }; });
  p2WireTaskButtons(main);
  p2WireHabits(main);
  document.getElementById('p2CancelEdit').onclick = function () { p2EditId = null; render(); };
  document.getElementById('p2Save').onclick = async function () {
    const body = { title: document.getElementById('p2Title').value, due_date: document.getElementById('p2Due').value, remind_time: document.getElementById('p2Time').value, priority: document.getElementById('p2Prio').value, recurring: document.getElementById('p2Recur').value, goal_id: document.getElementById('p2Goal').value || null };
    if (!body.title.trim()) return;
    const wasEdit = !!p2EditId;
    if (p2EditId) await api('/api/tasks/' + p2EditId, { method: 'PUT', body: JSON.stringify(body) });
    else await api('/api/tasks', { method: 'POST', body: JSON.stringify(body) });
    p2EditId = null;
    if (!wasEdit) { if (body.due_date === p2Today()) p2View = 'today'; else if (body.due_date && body.due_date > p2Today()) p2View = 'upcoming'; else p2View = 'all'; }
    await loadPlanner(); render();
  };
  document.getElementById('p2NLSave').onclick = async function () {
    const text = document.getElementById('p2NL').value.trim();
    if (!text) return;
    const d = await api('/api/tasks/parse', { method: 'POST', body: JSON.stringify({ text: text }) });
    const p = d.parsed || {};
    await api('/api/tasks', { method: 'POST', body: JSON.stringify({ title: p.title || text, due_date: p.due_date || '', remind_time: p.remind_time || '', priority: p.priority || 'medium', recurring: p.recurring || 'none', goal_id: null }) });
    if (p.due_date === p2Today()) p2View = 'today'; else if (p.due_date && p.due_date > p2Today()) p2View = 'upcoming'; else p2View = 'all';
    await loadPlanner(); render();
  };
  if (!planner && plannerP) plannerP.then(function () { if (tab === 'tasks') render(); });
};
function p2HabitsHtml() {
  const habits = (planner && planner.habits) || [];
  let html = '<div class="card"><h3>' + t('p2_habits') + '</h3>';
  if (!planner) html += '<p class="muted">' + t('p2_loading') + '</p>';
  else if (!habits.length) html += '<p class="muted">' + t('p2_noHabits') + '</p>';
  else html += habits.map(function (h) { return '<div class="row"><div><b>' + esc(h.name) + '</b><div class="muted">' + h.streak + ' ' + t('p2_streakDays') + '</div></div><div><button class="primary" data-habit="' + h.id + '" type="button">' + (h.doneToday ? t('p2_doneToday') : t('p2_notDone')) + '</button> <button class="ghost" data-habitdel="' + h.id + '" type="button">' + t('p2_del') + '</button></div></div>'; }).join('');
  html += '<label>' + t('p2_habitName') + '</label><input id="p2HabitName"><div style="height:10px"></div><button class="primary" id="p2HabitAdd" type="button">' + t('p2_addHabit') + '</button></div>';
  return html;
}
function p2WireHabits(main) {
  main.querySelectorAll('[data-habit]').forEach(function (b) { b.onclick = async function () { await api('/api/habits/' + b.dataset.habit + '/toggle', { method: 'POST', body: JSON.stringify({}) }); await loadPlanner(); render(); }; });
  main.querySelectorAll('[data-habitdel]').forEach(function (b) { b.onclick = async function () { await api('/api/habits/' + b.dataset.habitdel, { method: 'DELETE' }); await loadPlanner(); render(); }; });
  const add = document.getElementById('p2HabitAdd');
  if (add) add.onclick = async function () { const name = document.getElementById('p2HabitName').value.trim(); if (!name) return; await api('/api/habits', { method: 'POST', body: JSON.stringify({ name: name }) }); await loadPlanner(); render(); };
}
function p2ReviewHtml() {
  const r = planner && planner.review;
  let html = '<div class="card"><h3>' + t('p2_eod') + '</h3>';
  if (!r) { html += '<p class="muted">' + t('p2_loading') + '</p></div>'; return html; }
  html += '<p>' + t('p2_doneCount') + ': <b>' + r.doneToday + '</b> • ' + t('p2_leftCount') + ': <b>' + r.leftToday + '</b></p>';
  if (r.leftToday === 0 && r.doneToday > 0) html += '<p>' + t('p2_allDone') + '</p>';
  if (r.tomorrowFirst) html += '<p>' + t('p2_tomorrow') + ': <b>' + esc(r.tomorrowFirst.title) + '</b>' + (r.tomorrowFirst.remind_time ? ' • ' + r.tomorrowFirst.remind_time : '') + '</p>';
  else html += '<p class="muted">' + t('p2_tomorrowNone') + '</p>';
  html += '</div>';
  return html;
}
function p2TodayTasksHtml() {
  if (!planner) return '<p class="muted">' + t('p2_loading') + '</p>';
  const list = p2TasksFor('today');
  if (!list.length) return '<p class="muted">' + t('p2_noTasksToday') + '</p>';
  return list.map(function (tk) { return p2TaskRow(tk, true); }).join('');
}
renderGoals = function (main) {
  const goals = (planner && planner.goals) || (state && state.goals) || [];
  let html = '<div class="card"><h2>' + t('goals') + '</h2>';
  if (!planner) html += '<p class="muted">' + t('p2_loading') + '</p>';
  else if (!goals.length) html += '<p class="muted">' + t('p2_noGoals') + '</p>';
  goals.forEach(function (g) {
    const pct = g.target ? Math.min(100, Math.round(g.saved / g.target * 100)) : 0;
    html += '<div class="p2-goal"><div class="row"><div><b>' + esc(g.name) + '</b>' + (g.is_primary ? ' • vndl' : '') + '<div class="muted">' + money(g.saved) + ' / ' + money(g.target) + (g.deadline ? ' — ' + g.deadline : '') + '</div></div><div class="progress" style="width:160px"><i style="width:' + pct + '%"></i></div></div>';
    if (planner && g.target > 0) html += '<p class="muted">' + t('p2_remaining') + ': <b>' + money(g.remaining || 0) + '</b> • ' + t('p2_perMonth') + ': <b>' + money(g.requiredMonthly || 0) + '</b> • ' + t('p2_perWeek') + ': <b>' + money(g.requiredWeekly || 0) + '</b> • ' + (g.onTrack ? t('p2_onTrack') : t('p2_behind')) + '</p>';
    html += '<div class="row"><div><label>' + t('p2_type') + '</label><select data-goaltype="' + g.id + '">' + ['Financial', 'Personal', 'Career', 'Business', 'Fitness', 'Learning'].map(function (v) { return '<option value="' + v + '"' + (g.goal_type === v ? ' selected' : '') + '>' + t('p2_t' + v) + '</option>'; }).join('') + '</select></div><div><label>' + t('p2_timeframe') + '</label><select data-goaltimeframe="' + g.id + '">' + ['Daily', 'Weekly', 'Monthly', 'Yearly'].map(function (v) { return '<option value="' + v + '"' + (g.timeframe === v ? ' selected' : '') + '>' + t('p2_tf' + v) + '</option>'; }).join('') + '</select></div></div>';
    html += '<h3>' + t('p2_milestones') + '</h3>';
    const ms = g.milestones || [];
    html += ms.length ? ms.map(function (m) { return '<div class="row"><div><label><input type="checkbox" data-ms="' + m.id + '"' + (m.completed ? ' checked' : '') + '> ' + esc(m.title) + '</label></div><button class="ghost" data-msdel="' + m.id + '" type="button">' + t('p2_del') + '</button></div>'; }).join('') : '<p class="muted">—</p>';
    html += '<input id="p2Ms_' + g.id + '" placeholder="' + t('p2_msTitle') + '"> <button class="primary" data-msadd="' + g.id + '" type="button">' + t('p2_addMs') + '</button>';
    html += '<h3>' + t('p2_linked') + '</h3>';
    const lt = g.linkedTasks || [];
    html += lt.length ? lt.map(function (tk) { return p2TaskRow(tk, true); }).join('') : '<p class="muted">' + t('p2_noLinked') + '</p>';
    if (!g.is_primary) html += '<div style="height:10px"></div><button class="ghost" data-delgoal="' + g.id + '" type="button">' + t('p2_del') + '</button>';
    html += '</div>';
  });
  html += '<h3>' + (lang === 'ar' ? 'أضف هدف جديد' : 'Add a new goal') + '</h3>';
  html += '<label>' + (lang === 'ar' ? 'الاسم' : 'Name') + '</label><input id="gName"><label>' + (lang === 'ar' ? 'المبلغ المستهدف (ج.م)' : 'Target (EGP)') + '</label><input id="gTarget" type="number"><label>' + (lang === 'ar' ? 'تاريخ الاستحقاق' : 'Deadline') + '</label><input id="gDate" type="date">';
  html += '<label>' + t('p2_type') + '</label><select id="gType">' + ['Financial', 'Personal', 'Career', 'Business', 'Fitness', 'Learning'].map(function (v) { return '<option value="' + v + '">' + t('p2_t' + v) + '</option>'; }).join('') + '</select>';
  html += '<label>' + t('p2_timeframe') + '</label><select id="gTf">' + ['Daily', 'Weekly', 'Monthly', 'Yearly'].map(function (v) { return '<option value="' + v + '"' + (v === 'Yearly' ? ' selected' : '') + '>' + t('p2_tf' + v) + '</option>'; }).join('') + '</select>';
  html += '<button class="primary" id="gAdd">' + t('save') + '</button></div>';
  main.innerHTML += html;
  main.querySelectorAll('[data-goaltype]').forEach(function (s) { s.onchange = async function () { const id = s.dataset.goaltype; const tf = document.querySelector('[data-goaltimeframe="' + id + '"]'); await api('/api/goals/' + id + '/meta', { method: 'PUT', body: JSON.stringify({ goal_type: s.value, timeframe: tf ? tf.value : 'Monthly' }) }); await load(); }; });
  main.querySelectorAll('[data-goaltimeframe]').forEach(function (s) { s.onchange = async function () { const id = s.dataset.goaltimeframe; const ty = document.querySelector('[data-goaltype="' + id + '"]'); await api('/api/goals/' + id + '/meta', { method: 'PUT', body: JSON.stringify({ goal_type: ty ? ty.value : 'Financial', timeframe: s.value }) }); await load(); }; });
  main.querySelectorAll('[data-ms]').forEach(function (c) { c.onchange = async function () { await api('/api/goals/milestones/' + c.dataset.ms, { method: 'PUT', body: JSON.stringify({ completed: c.checked ? 1 : 0 }) }); await loadPlanner(); render(); }; });
  main.querySelectorAll('[data-msdel]').forEach(function (b) { b.onclick = async function () { await api('/api/goals/milestones/' + b.dataset.msdel, { method: 'DELETE' }); await loadPlanner(); render(); }; });
  main.querySelectorAll('[data-msadd]').forEach(function (b) { b.onclick = async function () { const inp = document.getElementById('p2Ms_' + b.dataset.msadd); const title = inp.value.trim(); if (!title) return; await api('/api/goals/' + b.dataset.msadd + '/milestones', { method: 'POST', body: JSON.stringify({ title: title }) }); await loadPlanner(); render(); }; });
  main.querySelectorAll('[data-delgoal]').forEach(function (b) { b.onclick = async function () { await api('/api/goals/' + b.dataset.delgoal, { method: 'DELETE' }); await load(); }; });
  document.getElementById('gAdd').onclick = async function () {
    const name = document.getElementById('gName').value.trim();
    const target = Number(document.getElementById('gTarget').value) * 100;
    const deadline = document.getElementById('gDate').value;
    const gType = document.getElementById('gType').value;
    const gTf = document.getElementById('gTf').value;
    if (!name) return;
    await api('/api/goals', { method: 'POST', body: JSON.stringify({ name: name, target: target, deadline: deadline }) });
    await load();
    let g = null;
    state.goals.forEach(function (x) { if (x.name === name) g = x; });
    if (g) await api('/api/goals/' + g.id + '/meta', { method: 'PUT', body: JSON.stringify({ goal_type: gType, timeframe: gTf }) });
    await load();
  };
  p2WireTaskButtons(main);
  if (!planner && plannerP) plannerP.then(function () { if (tab === 'goals') render(); });
};
const _p2RenderHome = renderHome;
renderHome = function (main) {
  _p2RenderHome(main);
  const cards = main.querySelectorAll('.card');
  cards.forEach(function (c) {
    const h = c.querySelector('h3');
    if (h && h.textContent === t('todayTasks')) c.innerHTML = '<h3>' + t('todayTasks') + '</h3>' + p2TodayTasksHtml();
  });
  main.insertAdjacentHTML('beforeend', p2HabitsHtml() + p2ReviewHtml());
  p2WireTaskButtons(main);
  p2WireHabits(main);
  if (!planner && plannerP) plannerP.then(function () { if (tab === 'home') render(); });
};
