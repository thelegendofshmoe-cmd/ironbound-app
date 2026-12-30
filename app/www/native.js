/* Ironbound Android bridge: step counting (Health Connect), the back button and the status bar.
   Loaded only in the Android app. The game itself is the same index.html as the Claude version. */
(function () {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  const plugin = n => (C.Plugins && C.Plugins[n]) || (C.registerPlugin ? C.registerPlugin(n) : null);
  const Health = plugin('Health'), App = plugin('App'), StatusBar = plugin('StatusBar');

  // Step sources that count: the phone's own step counter, plus fitness trackers and their apps.
  // Steps typed in by other apps don't count, so the reward can't be farmed with a "fake steps" app.
  const TRUSTED = /^android$|^com\.android\.healthconnect\.phone|^com\.google\.android\.apps\.fitness|^com\.sec\.android\.app\.shealth|^com\.samsung\.|^com\.fitbit\.|^com\.garmin\.|^com\.huawei\.health|^com\.mi\.health|^com\.xiaomi\.|^com\.oneplus\.health|^com\.ouraring\.|^com\.withings\.|^com\.google\.android\.apps\.wearable|^com\.motorola\./;
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  async function connect() {
    if (!Health) throw new Error('no plugin');
    const a = await Health.isAvailable();
    if (a && a.available === false) {
      try { if (Health.installHealthConnect) await Health.installHealthConnect(); } catch (e) {}
      throw new Error('unavailable');
    }
    const r = await Health.requestAuthorization({ read: ['steps'] });
    const granted = r && (r.readAuthorized || r.granted || r.authorized);
    if (Array.isArray(granted)) return granted.includes('steps');
    if (granted === true) return true;
    // Some versions return nothing useful: check by trying a read.
    try { await Health.queryAggregated({ dataType: 'steps', startDate: new Date(Date.now() - 36e5).toISOString(), endDate: new Date().toISOString(), bucket: 'hour' }); return true; } catch (e) { return false; }
  }

  // Steps per day for the last n days. Per day, take the biggest total among trusted sources
  // (the phone and a watch often record the same walk, so adding them would double count).
  // Each day is read on its own, so a busy day can't use up a single read's sample limit and
  // leave the other days short. If a day's read fails, that day falls back to Health Connect's
  // own de-duplicated daily total.
  async function steps(n) {
    const days = {}, skipped = new Set();
    const now = new Date();
    let failed = 0;
    for (let i = n - 1; i >= 0; i--) {
      const from = new Date(now); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - i);
      const to = new Date(from); to.setDate(to.getDate() + 1);
      const end = to > now ? now : to;
      const d = ymd(from);
      let samples = null;
      try {
        const r = await Health.readSamples({ dataType: 'steps', startDate: from.toISOString(), endDate: end.toISOString(), limit: 10000 });
        samples = (r && r.samples) || [];
      } catch (e) { samples = null; }
      if (samples) {
        const per = {}, seen = new Set();
        for (const s of samples) {
          const src = String(s.sourceId || s.sourceName || '');
          if (!TRUSTED.test(src)) { skipped.add(s.sourceName || src || 'another app'); continue; }
          // Only count samples that start on this day, once each.
          if (ymd(new Date(s.startDate)) !== d) continue;
          const key = src + '|' + s.startDate + '|' + s.endDate + '|' + s.value;
          if (seen.has(key)) continue; seen.add(key);
          per[src] = (per[src] || 0) + (Number(s.value) || 0);
        }
        const vals = Object.values(per);
        if (vals.length) days[d] = Math.max(...vals);
      } else {
        try {
          const r = await Health.queryAggregated({ dataType: 'steps', startDate: from.toISOString(), endDate: end.toISOString(), bucket: 'day', aggregation: 'sum' });
          const tot = ((r && r.samples) || []).reduce((t, s) => t + (Number(s.value) || 0), 0);
          if (tot) days[d] = tot;
        } catch (e) { failed++; }
      }
    }
    // Nothing could be read at all: report it, so the game can say to check permissions.
    if (failed === n) throw new Error('steps unreadable');
    return { days, skipped: skipped.size ? [...skipped].slice(0, 2).join(', ') : '' };
  }

  // ---- Automatic updates ----
  // update.json (shipped in every bundle) says which version this is and where newer ones are listed.
  // The listing (version.json on GitHub Pages) looks like {"version":"0.1.3","zip":"bundles/0.1.3.zip","notes":"..."}.
  // A newer bundle downloads in the background and installs the next time the app is left or closed.
  const Updater = plugin('CapacitorUpdater');
  let cfg = null, staged = null, lastCheck = 0;
  const status = { version: '', last: 'Not checked yet' };
  const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  async function loadCfg() { if (!cfg) { try { cfg = await (await fetch('update.json', { cache: 'no-store' })).json(); } catch (e) { cfg = {}; } status.version = cfg.version || '?'; } return cfg; }
  async function checkUpdate(force) {
    await loadCfg();
    if (!Updater) { status.last = 'Updater not available in this build'; return status; }
    if (staged) { status.last = 'Version ' + staged.version + ' is ready. It installs when you leave the app.'; return status; }
    if (!force && Date.now() - lastCheck < 20 * 60e3) return status;
    lastCheck = Date.now();
    try {
      if (!cfg.url || !/^https:\/\//.test(cfg.url)) { status.last = 'No update address set'; return status; }
      const r = await fetch(cfg.url + (cfg.url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) { status.last = 'Update site answered ' + r.status; return status; }
      const v = await r.json();
      if (!v || !v.version || !v.zip) { status.last = 'Update site has no version listed'; return status; }
      if (!newer(v.version, cfg.version || '0')) { status.last = 'Up to date (latest is ' + v.version + ')'; return status; }
      status.last = 'Downloading ' + v.version + '…';
      const zip = new URL(v.zip, cfg.url).href;
      // The updater only accepts a bundle whose SHA-256 matches the one listed in version.json.
      if (!/^[0-9a-f]{64}$/.test(String(v.checksum || ''))) { status.last = 'Update ' + v.version + ' has no checksum'; return status; }
      const b = await Updater.download({ url: zip, version: String(v.version), checksum: String(v.checksum) });
      await Updater.next({ id: b.id });
      staged = b;
      status.last = 'Version ' + v.version + ' downloaded. It installs when you leave the app.';
      dispatchEvent(new CustomEvent('ib-update', { detail: { version: String(v.version), notes: String(v.notes || '').slice(0, 140) } }));
    } catch (e) { status.last = 'Update check failed: ' + String((e && (e.message || e.code)) || e).slice(0, 120); }
    return status;
  }
  loadCfg();
  if (Updater) {
    // Tell the updater this version started fine (otherwise it rolls back to the last good one).
    // The game sends 'ib-ready' once its first screen has drawn. This doesn't wait for the page's
    // 'load' event, which can take longer than the updater's 10-second limit on a slow connection
    // (fonts and the 3D library come from the internet), and a version whose game script crashes
    // before drawing never sends it, so it rolls back as it should.
    let readyDone = false;
    const ready = () => {
      if (readyDone) return; readyDone = true;
      try { Updater.notifyAppReady(); } catch (e) {}
      setTimeout(() => checkUpdate(), 1500);
    };
    if (window.__ibReady) ready(); else addEventListener('ib-ready', ready, { once: true });
    if (App) App.addListener('resume', () => checkUpdate());
  }

  // ---- Reminders (phone notifications) ----
  // Uses @capacitor/local-notifications, which is only in apps built after it was added to package.json.
  // Older installs still get this file through automatic updates, so everything here checks for the plugin first.
  let LN = null, remBusy = Promise.resolve();
  const ln = () => LN || (LN = C.isPluginAvailable && C.isPluginAvailable('LocalNotifications') ? plugin('LocalNotifications') : null);
  const REM_CH = [
    { id: 'workout', name: 'Workout reminders', description: 'A nudge on the days you train', importance: 3, vibration: true },
    { id: 'water', name: 'Water reminders', description: 'A nudge to drink some water', importance: 3, vibration: true }
  ];
  async function remCheck() {
    const st = { ok: false, exact: false };
    try { st.ok = (await ln().checkPermissions()).display === 'granted'; } catch (e) {}
    try { st.exact = (await ln().checkExactNotificationSetting()).exact_alarm === 'granted'; } catch (e) {}
    return st;
  }
  async function remChannels() { for (const c of REM_CH) { try { await ln().createChannel(c); } catch (e) {} } }
  // Replaces every scheduled reminder with this list. Runs one at a time, so two quick changes can't mix.
  // Never asks for permission: schedule() would, so it's only called once notifications are allowed.
  function remSet(list) {
    const run = async () => {
      const p = await ln().getPending(), old = ((p && p.notifications) || []).map(n => ({ id: n.id }));
      if (old.length) await ln().cancel({ notifications: old });
      if (!list.length) return 0;
      const st = await remCheck();
      if (!st.ok) return 0;
      await remChannels();
      await ln().schedule({ notifications: list.map(n => ({
        id: n.id, title: n.title, body: n.body, channelId: n.ch, extra: { k: n.ch }, isExactNotification: st.exact,
        schedule: n.at ? { at: new Date(n.at), allowWhileIdle: true } : { on: { hour: n.h, minute: n.m, second: 0 }, allowWhileIdle: true }
      })) });
      return list.length;
    };
    const r = remBusy.then(run, run);
    remBusy = r.catch(() => {});
    return r;
  }
  const remind = {
    available: () => !!ln(),
    check: remCheck,
    async request() { try { await ln().requestPermissions(); } catch (e) {} return remCheck(); },
    async allowExact() { try { await ln().changeExactNotificationSetting(); } catch (e) {} return remCheck(); },
    set: remSet,
    async test() { await remChannels(); await ln().schedule({ notifications: [{ id: 6999, title: 'Ironbound reminders work', body: 'This is what a reminder looks like.', channelId: 'workout', isExactNotification: false }] }); },
    onTap(fn) { try { ln().addListener('localNotificationActionPerformed', e => fn(((e && e.notification && e.notification.extra) || {}).k)); } catch (e) {} }
  };

  window.IBNative = {
    connect, steps, remind,
    exit() { try { App && App.exitApp(); } catch (e) {} },
    openHealthSettings() { try { Health && Health.openHealthConnectSettings(); } catch (e) {} },
    async applyUpdate() { if (staged && Updater) { try { await Updater.set({ id: staged.id }); } catch (e) {} } },
    checkUpdate: () => checkUpdate(true),
    updateStatus: () => status
  };

  // Android back button: walk back through the app's own screens; the app's history guard
  // shows "Press back again to leave" on the Quest screen before exiting.
  if (App) App.addListener('backButton', ev => { if (ev && ev.canGoBack) history.back(); else App.exitApp(); });

  // Status bar matches the banner.
  if (StatusBar) {
    const paint = () => {
      try {
        const c = getComputedStyle(document.documentElement).getPropertyValue('--pine').trim() || '#7a2028';
        StatusBar.setBackgroundColor({ color: c.length === 4 ? '#' + [...c.slice(1)].map(x => x + x).join('') : c });
        StatusBar.setStyle({ style: 'DARK' });
      } catch (e) {}
    };
    addEventListener('load', paint);
    new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-theme'] });
  }
})();
