/* Phase 5 (FINAL): PWA install, safe offline, browser notifications via SW.
   Loads after app.js, phase2.js and phase4.js. No server changes, no
   financial logic, no API calls and no data is cached by this file.
   The service worker caches the app shell ONLY (see sw.js); /api/*
   responses are never cached, so financial data is never stored
   on the device and can never be shown stale from a cache.
   Install: captures beforeinstallprompt and offers a user-initiated
   install button in Settings. iOS Safari has no install prompt, so
   the card shows the manual Share > Add to Home Screen steps.
   Offline: shows a clear offline banner and marks the page with
   body.is-offline so numbers on screen are never presented as
   fresh. When the connection returns the user can reload for
   fresh data; nothing reloads automatically while a form is open.
   Notifications: Phase 4 keeps its scheduler and in-app banners.
   At load time this file replaces p4ShowNotif (phase4.js) with a
   version that prefers ServiceWorkerRegistration.showNotification(),
   so a reminder also shows when the tab is in the background or the
   app is installed. It falls back to new Notification() while the
   page is open, and always keeps the in-app banner. */

let p5InstallEvt = null;

function p5IsIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function p5IsStandalone() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
}

/* Which notification path will Phase 4 use? 'sw' = service worker
   (works in the background / installed app, incl. iOS 16.4+),
   'page' = new Notification() while the page is open,
   'inapp' = in-app banner only, 'unsupported' = no Notification API. */
function p5NotifPath() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission !== 'granted') return 'needs-permission';
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) return 'sw';
  return 'page';
}

function p5NotifPathText() {
  const p = p5NotifPath();
  if (p === 'sw') return 'إشعارات المتصفح: مفعّلة عبر خدمة التطبيق (تظهر حتى في الخلفية).';
  if (p === 'page') return 'إشعارات المتصفح: مفعّلة أثناء فتح الصفحة فقط.';
  if (p === 'needs-permission') return 'إشعارات المتصفح: غير مفعّلة بعد — فعّلها من بطاقة «الإشعارات الذكية» في الإعدادات.';
  return 'إشعارات المتصفح: غير مدعومة على هذا المتصفح — ستصلك التنبيهات داخل التطبيق.';
}

window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  p5InstallEvt = e;
  p5RefreshInstallUI();
});

window.addEventListener('appinstalled', function () {
  p5InstallEvt = null;
  p5RefreshInstallUI();
});

async function p5InstallApp() {
  const st = document.getElementById('p5InstallStatus');
  if (p5IsStandalone()) { if (st) st.textContent = 'التطبيق مثبّت بالفعل على هذا الجهاز.'; return; }
  if (p5InstallEvt) {
    try {
      p5InstallEvt.prompt();
      const choice = await p5InstallEvt.userChoice;
      if (choice && choice.outcome === 'accepted') { p5InstallEvt = null; }
      else if (st) { st.textContent = 'تم إلغاء التثبيت — يمكنك المحاولة مجدداً من هنا في أي وقت.'; }
    } catch (e) { if (st) st.textContent = 'تعذّر فتح نافذة التثبيت — جرّب من قائمة المتصفح: تثبيت التطبيق.'; }
    p5RefreshInstallUI();
    return;
  }
  if (st) st.textContent = p5IsIOS() ? 'على iPhone: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».' : 'من قائمة المتصفح اختر «تثبيت MadarLife» أو «إضافة إلى الشاشة الرئيسية».';
}

function p5RefreshInstallUI() {
  const btn = document.getElementById('p5InstallBtn');
  const st = document.getElementById('p5InstallStatus');
  const path = document.getElementById('p5NotifPath');
  if (path) path.textContent = p5NotifPathText();
  if (!btn) return;
  if (p5IsStandalone()) { btn.textContent = 'التطبيق مثبّت'; btn.disabled = true; if (st) st.textContent = 'يعمل التطبيق الآن كتطبيق مثبّت على هذا الجهاز.'; return; }
  btn.disabled = false;
  btn.textContent = p5InstallEvt ? 'تثبيت التطبيق الآن' : 'تثبيت التطبيق';
  if (st && !p5InstallEvt && !p5IsIOS()) st.textContent = 'إذا لم تظهر نافذة التثبيت، استخدم قائمة المتصفح: «تثبيت MadarLife».';
}

function p5InjectInstallSettings(main) {
  if (!main || document.getElementById('p5InstallCard')) return;
  const card = document.createElement('div');
  card.className = 'card';
  card.id = 'p5InstallCard';
  card.innerHTML = '<h3>تثبيت التطبيق</h3>' +
    '<p class="muted">ثبّت MadarLife على هاتفك أو حاسوبك ليفتح كتطبيق مستقل، ويعمل دون اتصال لعرض الواجهة. بياناتك المالية تبقى على حسابك ولا تُحفَظ على الجهاز.</p>' +
    '<div class="row"><button class="btn" id="p5InstallBtn" onclick="p5InstallApp()">تثبيت التطبيق</button></div>' +
    '<p class="muted" id="p5InstallStatus"></p>' +
    '<p class="muted" id="p5NotifPath"></p>' +
    '<details><summary>طريقة التثبيت على كل جهاز</summary><ul>' +
    '<li>Android (Chrome): قائمة المتصفح ثم «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</li>' +
    '<li>iPhone / iPad (Safari): زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».</li>' +
    '<li>Mac / Windows (Chrome أو Edge): قائمة المتصفح ثم «تثبيت MadarLife».</li>' +
    '</ul><p class="muted">ملاحظة: أيقونة التثبيت الحالية SVG فقط؛ لا توجد أيقونة PNG بعد، فإذا لم يقترح المتصفح التثبيت تلقائياً فاستخدم الخطوات اليدوية أعلاه.</p></details>';
  main.appendChild(card);
  p5RefreshInstallUI();
}

/* Wrap renderSettings the same way Phase 4 does, so the install card
   is added after the Phase 4 notifications card. */
if (typeof renderSettings === 'function') {
  const _p5rs = renderSettings;
  renderSettings = function (main) {
    _p5rs(main);
    try { p5InjectInstallSettings(main); } catch (e) {}
  };
}

/* ---- Safe offline: banner + body.is-offline, never stale numbers ---- */
function p5EnsureOfflineBanner() {
  let b = document.getElementById('p5OfflineBanner');
  if (b) return b;
  b = document.createElement('div');
  b.id = 'p5OfflineBanner';
  b.className = 'p5-offline';
  b.setAttribute('role', 'status');
  b.innerHTML = '<span>أنت غير متصل بالإنترنت — الأرقام الظاهرة قد تكون قديمة ولن تُحدَّث الآن، والبيانات المالية لا تُحفَظ على الجهاز.</span> <button type="button" class="btn" id="p5RetryBtn">إعادة المحاولة</button>';
  document.body.appendChild(b);
  const retry = document.getElementById('p5RetryBtn');
  if (retry) retry.addEventListener('click', function () { if (navigator.onLine) location.reload(); else p5UpdateOffline(); });
  return b;
}

/* Only announce "back online" after the page was actually offline;
   the first load while online must stay silent. */
let p5WasOffline = false;

function p5UpdateOffline() {
  const offline = !navigator.onLine;
  document.body.classList.toggle('is-offline', offline);
  const b = p5EnsureOfflineBanner();
  b.style.display = offline ? '' : 'none';
  if (offline) { p5WasOffline = true; return; }
  if (p5WasOffline && typeof p4ShowBanner === 'function') {
    p5WasOffline = false;
    try { p4ShowBanner('عاد الاتصال بالإنترنت — حدِّث الصفحة لعرض أحدث الأرقام.'); } catch (e) {}
  }
}

window.addEventListener('online', p5UpdateOffline);
window.addEventListener('offline', p5UpdateOffline);
p5UpdateOffline();

/* ---- Browser notifications via the service worker ---- */
/* Phase 4's p4ShowNotif used new Notification() only, which needs the
   page open in the foreground. This replacement prefers the service
   worker (works in the background / installed app, incl. iOS 16.4+),
   falls back to new Notification(), and always keeps the in-app
   banner. Permission is still only requested from the Settings
   button in Phase 4, never automatically. */
if (typeof p4ShowNotif === 'function') {
  p4ShowNotif = function (title, body, tag) {
    try { p4ShowBanner(title + ': ' + body); } catch (e) {}
    if (('Notification' in window) && Notification.permission === 'granted') {
      try {
        if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
          navigator.serviceWorker.ready.then(function (reg) {
            return reg.showNotification(title, { body: body, tag: tag || 'madarlife', icon: '/icon.svg' });
          }).catch(function () {
            try { new Notification(title, { body: body, tag: tag || 'madarlife' }); } catch (e2) {}
          });
          return;
        }
        new Notification(title, { body: body, tag: tag || 'madarlife' });
      } catch (e) {}
    }
  };
}
