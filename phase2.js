// Phase 2 - tasks, goals v2, habits.
module.exports = function (app, d) {
  const { dbGet, dbAll, dbRun, requireUser, normDate, cairoDate, addDays, GOAL_NAME } = d;
  const err = (res, status, message) => res.status(status).json({ ok: false, error: message });
  const PRIOS = ['high', 'medium', 'low'];
  const RECUR = ['none', 'daily', 'weekly'];
  const GOAL_TYPES = ['Financial', 'Personal', 'Career', 'Business', 'Fitness', 'Learning'];
  const TIMEFRAMES = ['Daily', 'Weekly', 'Monthly', 'Yearly'];
  const validTime = (s) => { const p = String(s || '').split(':'); return p.length === 2 && p[0].length === 2 && p[1].length === 2 && +p[0] >= 0 && +p[0] < 24 && +p[1] >= 0 && +p[1] < 60; };
  const WEEKDAYS = { 'الأحد': 0, 'الاحد': 0, 'الاثنين': 1, 'الثلاثاء': 2, 'الأربعاء': 3, 'الاربعاء': 3, 'الخميس': 4, 'الجمعة': 5, 'الجمعه': 5, 'السبت': 6 };
  const NL_WORDS = ['بعد بكرة', 'بعد بكرا', 'بكرة', 'بكرا', 'غدا', 'غداً', 'النهاردة', 'النهارده', 'اليوم', 'الأسبوع الجاي', 'الاسبوع الجاي', 'الصبح', 'صباحا', 'صباحاً', 'الضهر', 'الظهر', 'العصر', 'المغرب', 'بالليل', 'بليل', 'مساء', 'الفجر', 'كل يوم', 'يوميا', 'يومياً', 'كل أسبوع', 'اسبوعيا', 'أسبوعيا', 'مهم', 'ضروري', 'عاجل'];
  function parseTaskNL(text) {
    const raw = String(text || '').trim();
    const low = raw.toLowerCase();
    let due = '', remind = '', priority = 'medium', recurring = 'none';
    if (low.includes('بعد بكرة') || low.includes('بعد بكرا')) due = addDays(cairoDate(), 2);
    else if (low.includes('بكرة') || low.includes('بكرا') || low.includes('غدا') || low.includes('غداً')) due = addDays(cairoDate(), 1);
    else if (low.includes('النهاردة') || low.includes('النهارده') || low.includes('اليوم')) due = cairoDate();
    else if (low.includes('الأسبوع الجاي') || low.includes('الاسبوع الجاي')) due = addDays(cairoDate(), 7);
    else {
      for (const [name, wd] of Object.entries(WEEKDAYS)) {
        if (low.includes(name)) {
          const diff = (wd - new Date(cairoDate() + 'T12:00:00Z').getUTCDay() + 7) % 7;
          due = addDays(cairoDate(), diff);
          break;
        }
      }
    }
    if (low.includes('الصبح') || low.includes('صباحا') || low.includes('صباحاً')) remind = '09:00';
    else if (low.includes('الضهر') || low.includes('الظهر')) remind = '12:00';
    else if (low.includes('العصر')) remind = '15:00';
    else if (low.includes('المغرب')) remind = '18:00';
    else if (low.includes('بالليل') || low.includes('بليل') || low.includes('مساء')) remind = '20:00';
    else if (low.includes('الفجر')) remind = '05:00';
    if (low.includes('مهم') || low.includes('ضروري') || low.includes('عاجل')) priority = 'high';
    if (low.includes('كل يوم') || low.includes('يوميا') || low.includes('يومياً')) recurring = 'daily';
    else if (low.includes('كل أسبوع') || low.includes('اسبوعيا') || low.includes('أسبوعيا')) recurring = 'weekly';
    let title = raw;
    for (const w of NL_WORDS) title = title.split(w).join('');
    for (const name of Object.keys(WEEKDAYS)) title = title.split(name).join('');
    title = title.split(' ').filter((x) => x).join(' ').trim();
    if (!title) title = raw;
    return { title, due_date: due, remind_time: remind, priority, recurring };
  }
  // ---- Tasks ----
  app.get('/api/tasks', requireUser, async (req, res) => {
    const rows = await dbAll("SELECT * FROM tasks WHERE user_id=? ORDER BY CASE WHEN due_date='' THEN 1 ELSE 0 END, due_date, created_at", req.user.id);
    res.json({ ok: true, tasks: rows });
  });
  app.post('/api/tasks/parse', requireUser, async (req, res) => {
    const text = String((req.body || {}).text || '').trim();
    if (!text) return err(res, 400, 'ERR:BAD_DATA');
    res.json({ ok: true, parsed: parseTaskNL(text) });
  });
  app.post('/api/tasks', requireUser, async (req, res) => {
    const b = req.body || {};
    const title = String(b.title || '').trim().slice(0, 200);
    if (!title) return err(res, 400, 'ERR:BAD_DATA');
    const goalId = b.goal_id ? Number(b.goal_id) : null;
    if (goalId) {
      const g = await dbGet('SELECT id FROM goals WHERE id=? AND user_id=?', goalId, req.user.id);
      if (!g) return err(res, 400, 'ERR:BAD_DATA');
    }
    const info = await dbRun('INSERT INTO tasks (user_id, title, notes, priority, due_date, remind_time, recurring, goal_id) VALUES (?,?,?,?,?,?,?,?)', req.user.id, title, String(b.notes || '').slice(0, 500), PRIOS.includes(b.priority) ? b.priority : 'medium', normDate(b.due_date) || '', validTime(b.remind_time) ? b.remind_time : '', RECUR.includes(b.recurring) ? b.recurring : 'none', goalId);
    res.json({ ok: true, id: info.lastInsertRowid });
  });
  app.put('/api/tasks/:id', requireUser, async (req, res) => {
    const t = await dbGet('SELECT * FROM tasks WHERE id=? AND user_id=?', req.params.id, req.user.id);
    if (!t) return err(res, 404, 'ERR:NOT_FOUND');
    const b = req.body || {};
    const goalId = b.goal_id === undefined ? t.goal_id : (b.goal_id === null || b.goal_id === '' ? null : Number(b.goal_id));
    if (goalId) {
      const g = await dbGet('SELECT id FROM goals WHERE id=? AND user_id=?', goalId, req.user.id);
      if (!g) return err(res, 400, 'ERR:BAD_DATA');
    }
    await dbRun('UPDATE tasks SET title=?, notes=?, priority=?, due_date=?, remind_time=?, recurring=?, goal_id=? WHERE id=?',
      (String(b.title !== undefined ? b.title : t.title).trim().slice(0, 200) || t.title),
      b.notes !== undefined ? String(b.notes).slice(0, 500) : t.notes,
      PRIOS.includes(b.priority) ? b.priority : t.priority,
      b.due_date !== undefined ? (normDate(b.due_date) || '') : t.due_date,
      b.remind_time !== undefined ? (validTime(b.remind_time) ? b.remind_time : '') : t.remind_time,
      RECUR.includes(b.recurring) ? b.recurring : t.recurring, goalId, t.id);
    res.json({ ok: true });
  });
  app.delete('/api/tasks/:id', requireUser, async (req, res) => {
    await dbRun('DELETE FROM tasks WHERE id=? AND user_id=?', req.params.id, req.user.id);
    res.json({ ok: true });
  });
  app.post('/api/tasks/:id/complete', requireUser, async (req, res) => {
    const t = await dbGet('SELECT * FROM tasks WHERE id=? AND user_id=?', req.params.id, req.user.id);
    if (!t) return err(res, 404, 'ERR:NOT_FOUND');
    const done = (req.body || {}).completed ? 1 : 0;
    await dbRun('UPDATE tasks SET completed=?, completed_at=? WHERE id=?', done, done ? cairoDate() : null, t.id);
    if (done && t.recurring !== 'none' && t.due_date) {
      const next = addDays(t.due_date, t.recurring === 'daily' ? 1 : 7);
      await dbRun('INSERT INTO tasks (user_id, title, notes, priority, due_date, remind_time, recurring, goal_id) VALUES (?,?,?,?,?,?,?,?)', t.user_id, t.title, t.notes, t.priority, next, t.remind_time, t.recurring, t.goal_id);
    }
    res.json({ ok: true });
  });
  // ---- Goals v2: type/timeframe + milestones ----
  app.put('/api/goals/:id/meta', requireUser, async (req, res) => {
    const g = await dbGet('SELECT * FROM goals WHERE id=? AND user_id=?', req.params.id, req.user.id);
    if (!g) return err(res, 404, 'ERR:NOT_FOUND');
    const b = req.body || {};
    if (GOAL_TYPES.includes(b.goal_type)) await dbRun('UPDATE goals SET goal_type=? WHERE id=?', b.goal_type, g.id);
    if (TIMEFRAMES.includes(b.timeframe)) await dbRun('UPDATE goals SET timeframe=? WHERE id=?', b.timeframe, g.id);
    res.json({ ok: true });
  });
  app.post('/api/goals/:id/milestones', requireUser, async (req, res) => {
    const g = await dbGet('SELECT * FROM goals WHERE id=? AND user_id=?', req.params.id, req.user.id);
    if (!g) return err(res, 404, 'ERR:NOT_FOUND');
    const title = String((req.body || {}).title || '').trim().slice(0, 200);
    if (!title) return err(res, 400, 'ERR:BAD_DATA');
    const info = await dbRun('INSERT INTO goal_milestones (user_id, goal_id, title) VALUES (?,?,?)', req.user.id, g.id, title);
    res.json({ ok: true, id: info.lastInsertRowid });
  });
  app.put('/api/goals/milestones/:id', requireUser, async (req, res) => {
    const m = await dbGet('SELECT * FROM goal_milestones WHERE id=? AND user_id=?', req.params.id, req.user.id);
    if (!m) return err(res, 404, 'ERR:NOT_FOUND');
    await dbRun('UPDATE goal_milestones SET completed=? WHERE id=?', (req.body || {}).completed ? 1 : 0, m.id);
    res.json({ ok: true });
  });
  app.delete('/api/goals/milestones/:id', requireUser, async (req, res) => {
    await dbRun('DELETE FROM goal_milestones WHERE id=? AND user_id=?', req.params.id, req.user.id);
    res.json({ ok: true });
  });
  // ---- Habits + streaks ----
  function habitStreak(dates) {
    const set = new Set(dates);
    let streak = 0;
    let d = cairoDate();
    if (!set.has(d)) d = addDays(d, -1);
    while (set.has(d)) { streak += 1; d = addDays(d, -1); }
    return streak;
  }
  async function listHabits(uid) {
    const habits = await dbAll('SELECT * FROM habits WHERE user_id=? ORDER BY id', uid);
    const today = cairoDate();
    const out = [];
    for (const h of habits) {
      const logs = await dbAll('SELECT date FROM habit_logs WHERE user_id=? AND habit_id=? ORDER BY date DESC LIMIT 400', uid, h.id);
      const dates = logs.map((l) => l.date);
      out.push({ ...h, doneToday: dates.includes(today), streak: habitStreak(dates) });
    }
    return out;
  }
  app.get('/api/habits', requireUser, async (req, res) => {
    res.json({ ok: true, habits: await listHabits(req.user.id) });
  });
  app.post('/api/habits', requireUser, async (req, res) => {
    const name = String((req.body || {}).name || '').trim().slice(0, 120);
    if (!name) return err(res, 400, 'ERR:BAD_DATA');
    const info = await dbRun('INSERT INTO habits (user_id, name) VALUES (?,?)', req.user.id, name);
    res.json({ ok: true, id: info.lastInsertRowid });
  });
  app.delete('/api/habits/:id', requireUser, async (req, res) => {
    await dbRun('DELETE FROM habit_logs WHERE habit_id=? AND user_id=?', req.params.id, req.user.id);
    await dbRun('DELETE FROM habits WHERE id=? AND user_id=?', req.params.id, req.user.id);
    res.json({ ok: true });
  });
  app.post('/api/habits/:id/toggle', requireUser, async (req, res) => {
    const h = await dbGet('SELECT * FROM habits WHERE id=? AND user_id=?', req.params.id, req.user.id);
    if (!h) return err(res, 404, 'ERR:NOT_FOUND');
    const date = normDate((req.body || {}).date) || cairoDate();
    const existing = await dbGet('SELECT id FROM habit_logs WHERE user_id=? AND habit_id=? AND date=?', req.user.id, h.id, date);
    if (existing) await dbRun('DELETE FROM habit_logs WHERE id=?', existing.id);
    else await dbRun('INSERT INTO habit_logs (user_id, habit_id, date) VALUES (?,?,?)', req.user.id, h.id, date);
    const logs = await dbAll('SELECT date FROM habit_logs WHERE user_id=? AND habit_id=? ORDER BY date DESC LIMIT 400', req.user.id, h.id);
    const dates = logs.map((l) => l.date);
    res.json({ ok: true, done: !existing, doneToday: dates.includes(cairoDate()), streak: habitStreak(dates) });
  });
  // ---- Planner summary (home + tasks + goals + habits + end-of-day review) ----
  async function ensurePrimaryGoal(uid) {
    const g = await dbGet('SELECT * FROM goals WHERE user_id=? AND is_primary=1', uid);
    if (g) return g;
    const s = await dbGet('SELECT * FROM settings WHERE user_id=?', uid);
    const info = await dbRun('INSERT INTO goals (user_id, name, target, deadline, is_primary, goal_type, timeframe) VALUES (?,?,?,?,1,?,?)', uid, GOAL_NAME, (s && s.goal_target) || 15000000, (s && s.goal_deadline) || '2027-03-01', 'Financial', 'Yearly');
    return dbGet('SELECT * FROM goals WHERE id=?', info.lastInsertRowid);
  }
  function goalProgress(g, saved) {
    const target = g.target || 0;
    const remaining = Math.max(0, target - saved);
    const today = cairoDate();
    let monthsLeft = 0;
    let weeksLeft = 0;
    let onTrack = null;
    if (g.deadline) {
      const d0 = new Date(today + 'T12:00:00Z');
      const d1 = new Date(g.deadline + 'T12:00:00Z');
      const daysLeft = Math.max(0, Math.round((d1 - d0) / 86400000));
      monthsLeft = daysLeft > 0 ? Math.ceil(daysLeft / 30) : 0;
      weeksLeft = daysLeft > 0 ? Math.ceil(daysLeft / 7) : 0;
      const created = (g.created_at || today).slice(0, 10);
      const total = Math.max(1, Math.round((d1 - new Date(created + 'T12:00:00Z')) / 86400000));
      const elapsed = Math.max(0, Math.round((d0 - new Date(created + 'T12:00:00Z')) / 86400000));
      onTrack = target > 0 ? saved >= (target * elapsed) / total : true;
      if (daysLeft === 0) onTrack = saved >= target;
    }
    return { saved, remaining, requiredMonthly: monthsLeft ? Math.ceil(remaining / monthsLeft) : remaining, requiredWeekly: weeksLeft ? Math.ceil(remaining / weeksLeft) : remaining, monthsLeft, weeksLeft, onTrack };
  }
  app.get('/api/planner', requireUser, async (req, res) => {
    const uid = req.user.id;
    await ensurePrimaryGoal(uid);
    const tasks = await dbAll("SELECT * FROM tasks WHERE user_id=? ORDER BY CASE WHEN due_date='' THEN 1 ELSE 0 END, due_date, created_at", uid);
    const goals = await dbAll('SELECT * FROM goals WHERE user_id=? ORDER BY is_primary DESC, id', uid);
    const entries = await dbAll('SELECT * FROM goal_entries WHERE user_id=?', uid);
    const txs = await dbAll('SELECT kind, amount FROM transactions WHERE user_id=?', uid);
    const st = await dbGet('SELECT * FROM settings WHERE user_id=?', uid);
    let incomeAll = 0;
    for (const t of txs) if (t.kind === 'income') incomeAll += t.amount;
    const sp = { essentials: st.split_essentials, savings: st.split_savings, personal: st.split_personal, development: st.split_development };
    const e = Math.floor(incomeAll * sp.essentials / 100);
    const sv = Math.floor(incomeAll * sp.savings / 100);
    const p = Math.floor(incomeAll * sp.personal / 100);
    const dv = Math.floor(incomeAll * sp.development / 100);
    const primaryFund = sv + (incomeAll - (e + sv + p + dv));
    const goalsOut = [];
    for (const g of goals) {
      const saved = g.is_primary ? primaryFund : entries.filter((en) => en.goal_id === g.id).reduce((a, en) => a + en.amount, 0);
      const milestones = await dbAll('SELECT * FROM goal_milestones WHERE user_id=? AND goal_id=? ORDER BY id', uid, g.id);
      goalsOut.push({ ...g, milestones, linkedTasks: tasks.filter((t) => t.goal_id === g.id), ...goalProgress(g, saved) });
    }
    const habits = await listHabits(uid);
    const today = cairoDate();
    const tomorrow = addDays(today, 1);
    const doneToday = tasks.filter((t) => t.completed && t.completed_at === today);
    const leftToday = tasks.filter((t) => !t.completed && t.due_date === today);
    const upcoming = tasks.filter((t) => !t.completed && t.due_date && t.due_date > today).sort((a, b) => (a.due_date + (a.remind_time || '')).localeCompare(b.due_date + (b.remind_time || '')));
    const tomorrowTasks = tasks.filter((t) => !t.completed && t.due_date === tomorrow).sort((a, b) => (a.remind_time || '99').localeCompare(b.remind_time || '99'));
    res.json({ ok: true, today, tasks, goals: goalsOut, habits, review: { doneToday: doneToday.length, leftToday: leftToday.length, tomorrowFirst: tomorrowTasks[0] || upcoming[0] || null, tomorrowCount: tomorrowTasks.length } });
  });
};