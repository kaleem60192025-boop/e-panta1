// NEGP-A shared login status. Paste into script.google.com, set ADMIN_KEY, deploy as a Web app.
const ADMIN_KEY = 'CHANGE-THIS-TO-A-SECRET';   // type this in the admin screen. Never put it in the HTML.
const DAY = 24 * 60 * 60 * 1000;

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const q = JSON.parse(e.postData.contents);
    const store = PropertiesService.getScriptProperties();
    const s = JSON.parse(store.getProperty('state') || 'null') || { off: {}, last: {}, grant: {}, start: Date.now() };
    const now = Date.now();
    const valid = m => /^\d{10}$/.test(m);
    const why = m => s.off[m] ? 'admin' : now - Math.max(s.last[m] || 0, s.grant[m] || 0, s.start) > DAY ? '24h' : '';
    const all = (q.all || []).filter(valid);
    let out = { error: 'bad request' };

    if (q.a === 'login' && valid(q.m)) {
      const w = why(q.m);
      if (!w) s.last[q.m] = now;
      out = { ok: !w, why: w };
    } else if (q.a === 'count') {
      const disabled = all.filter(why).length;
      out = { enabled: all.length - disabled, disabled: disabled };
    } else if (q.a === 'list' || q.a === 'set') {
      if (ADMIN_KEY === 'CHANGE-THIS-TO-A-SECRET' || q.key !== ADMIN_KEY) {
        out = { error: 'key' };
      } else {
        if (q.a === 'set') (q.ms || []).filter(valid).forEach(m => {
          if (q.on) { delete s.off[m]; s.grant[m] = now; } else s.off[m] = 1;
        });
        out = { rows: all.map(m => ({ m: m, why: why(m), last: s.last[m] || 0 })) };
      }
    }
    store.setProperty('state', JSON.stringify(s));
    return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
