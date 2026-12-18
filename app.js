import { createCloudClient, isConfigured } from './cloud.js';

const H = 3600000, MIN = 60000, DAY = 86400000;
const COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
const MON = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const WD = ['mån', 'tis', 'ons', 'tor', 'fre', 'lör', 'sön'];
const WDL = ['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag'];
const CLIENT = Math.random().toString(36).slice(2, 10);
const LKEY = 'pluggtracker.v1';
const IDRE = /^[A-Za-z0-9_-]{1,48}$/, DRE = /^\d{4}-\d\d-\d\d$/, TRE = /^\d\d:\d\d$/;
const $ = s => document.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clone = o => JSON.parse(JSON.stringify(o));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pad = n => String(n).padStart(2, '0');
const sid = (p = '') => p + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7);
const sumPos = o => Object.values(o || {}).reduce((s, v) => s + Math.max(0, v), 0);
const ic = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const I = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.52.86l10.6-6.4a1 1 0 0 0 0-1.72L9.52 4.74A1 1 0 0 0 8 5.6z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4.6" height="14" rx="1.3" fill="currentColor"/><rect x="13.4" y="5" width="4.6" height="14" rx="1.3" fill="currentColor"/></svg>',
  dots: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.9" fill="currentColor"/><circle cx="12" cy="12" r="1.9" fill="currentColor"/><circle cx="19" cy="12" r="1.9" fill="currentColor"/></svg>',
  plus: ic('<path d="M12 5v14M5 12h14"/>'),
  check: ic('<path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="2.6"/>'),
  down: ic('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  trash: ic('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'),
  edit: ic('<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>'),
  target: ic('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>'),
  pm: ic('<path d="M12 3.5v8M8 7.5h8M8 19h8"/>'),
  box: ic('<path d="M4 5h16v4H4zM5.5 9v10h13V9M10 13h4"/>'),
  back: ic('<path d="M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
  cal: ic('<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>'),
  users: ic('<path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19"/><circle cx="10" cy="8" r="3.2"/><path d="M20 19v-1.5a3 3 0 0 0-2.3-2.9M15.8 5a3 3 0 0 1 0 5.8"/>'),
  share: ic('<path d="M10 14l9-9M15 5h4v4M19 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/>'),
  copy: ic('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
  exit: ic('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>')
};

const dayKey = ms => { const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const keyDate = k => { const p = k.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]).getTime(); };
const sod = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (ms, n) => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };
const wdi = d => (d.getDay() + 6) % 7;
const isoWeek = ms => { const d = new Date(ms); const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - wdi(d)); const j4 = new Date(t.getFullYear(), 0, 4); return { y: t.getFullYear(), w: 1 + Math.round(((t - j4) / DAY - 3 + wdi(j4)) / 7) }; };
const isoKey = iw => iw.y + '-W' + pad(iw.w);
const mondayOf = iw => { const j4 = new Date(iw.y, 0, 4); return new Date(iw.y, 0, 4 - wdi(j4) + (iw.w - 1) * 7).getTime(); };
const hm = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const fmtDay = ms => { const d = new Date(ms); return WD[wdi(d)] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; };
function fmtSpan(a, b) {
  const A = new Date(a), B = new Date(b), y = new Date().getFullYear();
  const one = (D, yr) => D.getDate() + ' ' + MON[D.getMonth()] + (yr ? ' ' + D.getFullYear() : '');
  if (dayKey(a) === dayKey(b)) return one(A, A.getFullYear() !== y);
  if (A.getFullYear() !== B.getFullYear()) return one(A, true) + ' – ' + one(B, true);
  const yr = A.getFullYear() !== y ? ' ' + A.getFullYear() : '';
  if (A.getMonth() !== B.getMonth()) return one(A) + ' – ' + one(B) + yr;
  return A.getDate() + '–' + B.getDate() + ' ' + MON[A.getMonth()] + yr;
}
function dur(ms) {
  const t = Math.round(Math.abs(ms) / MIN), h = Math.floor(t / 60), m = t % 60;
  return (ms < 0 && t ? '−' : '') + (h ? h + ' h' + (m ? ' ' + m + ' min' : '') : m + ' min');
}
const clock = ms => { const t = Math.max(0, Math.round(ms / 1000)); return Math.floor(t / 3600) + ':' + pad(Math.floor(t / 60) % 60) + ':' + pad(t % 60); };
const mins = ms => Math.round(ms / MIN);
const reached = (t, g) => mins(t) >= mins(g);
const pct = (t, g) => Math.floor(Math.max(0, mins(t)) / Math.max(1, mins(g)) * 100);
const pctTxt = (t, g) => 'av ' + dur(g) + ' · ' + pct(t, g) + ' %';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const gapTxt = (t, g) => { const d = mins(t) - mins(g); return (d >= 0 ? '+' : '−') + dur(Math.abs(d) * MIN); };
const parseH = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0.25 && n <= 168 ? Math.round(n * 4) / 4 * H : 0; };
function lum(hex) { const n = parseInt(hex.slice(1), 16); const f = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16 & 255) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255); }
const onInk = hex => 1.05 / (lum(hex) + 0.05) >= 3.2 ? '#ffffff' : '#0a0f1c';
const colorC = c => COLORS[((c | 0) % 8 + 8) % 8];

const cloud = createCloudClient();
const cloudConfigured = isConfigured();

let S = null, WEEKS = [], GROUPS = [], activeGroupId = null, groupSort = 'time';
let store = null, demo = null, view = 'vecka', range = 12, loaded = false, loadNote = '';
let pendingJoin = null, rev = 0, seenRemote = '', groupRefreshTimer = null, autoArchiving = false;
let TIPS = [], sig = '', logOpen = false, allWeeks = false, lastDay = '', menuFor = null, modalOk = null, modalFrom = null;

const act = id => S.acts.find(a => a.id === id);
const color = a => colorC(a.c);

function fresh() { return { v: 1, goal: 40 * H, defGoal: 20 * H, single: true, days: 5, acts: [], cur: { start: Date.now(), ses: [], adj: [] } }; }
const fin = (v, f) => Number.isFinite(v) ? v : f;
const okSes = s => s && IDRE.test(s.a) && Number.isFinite(s.s) && Number.isFinite(s.e) && s.e >= s.s;
const okAdj = j => j && IDRE.test(j.a) && /^\d{4}-\d\d-\d\d$/.test(j.d) && Number.isFinite(j.m);
const nSes = s => ({ i: typeof s.i === 'string' ? s.i : sid('s'), a: s.a, s: s.s, e: s.e });
const nAdj = j => ({ i: typeof j.i === 'string' ? j.i : sid('j'), a: j.a, d: j.d, m: j.m, t: fin(j.t, keyDate(j.d)) });

function normState(x) {
  const d = fresh();
  if (!x || typeof x !== 'object') return d;
  d.goal = clamp(fin(x.goal, d.goal), H / 4, 168 * H);
  d.defGoal = clamp(fin(x.defGoal, d.defGoal), H / 4, 168 * H);
  d.single = x.single !== false;
  d.days = x.days === 7 ? 7 : 5;
  d.acts = (Array.isArray(x.acts) ? x.acts : []).filter(a => a && IDRE.test(a.id)).map(a => ({
    id: a.id, name: String(a.name || 'Aktivitet').slice(0, 60), goal: clamp(fin(a.goal, 20 * H), H / 4, 168 * H),
    c: Number.isInteger(a.c) ? a.c : 0, run: Number.isFinite(a.run) ? a.run : null, arch: Number.isFinite(a.arch) ? a.arch : null,
    created: fin(a.created, 0), exam: DRE.test(a.exam) ? a.exam : null, examT: TRE.test(a.examT) ? a.examT : null
  }));
  const c = x.cur || {};
  d.cur = {
    start: fin(c.start, Date.now()),
    ses: (Array.isArray(c.ses) ? c.ses : []).filter(okSes).map(nSes),
    adj: (Array.isArray(c.adj) ? c.adj : []).filter(okAdj).map(nAdj)
  };
  syncGoal(d);
  return d;
}
function syncGoal(st) { const s = st.acts.filter(a => !a.arch).reduce((t, a) => t + a.goal, 0); if (s > 0) st.goal = s; }
function normWeek(id, x) {
  if (!x || !Number.isFinite(x.start) || !Number.isFinite(x.end)) return null;
  return {
    id, start: x.start, end: x.end, goal: fin(x.goal, 40 * H),
    lab: Number.isInteger(x.iy) && Number.isInteger(x.iw) && x.iw > 0 && x.iw < 54 ? { y: x.iy, w: x.iw } : null,
    acts: (Array.isArray(x.acts) ? x.acts : []).filter(a => a && IDRE.test(a.id)).map(a => ({ id: a.id, name: String(a.name || 'Aktivitet').slice(0, 60), goal: fin(a.goal, 20 * H), c: Number.isInteger(a.c) ? a.c : 0, ms: fin(a.ms, 0) })),
    ses: (Array.isArray(x.ses) ? x.ses : []).filter(okSes).map(nSes),
    adj: (Array.isArray(x.adj) ? x.adj : []).filter(okAdj).map(nAdj)
  };
}
const byEnd = (a, b) => a.end - b.end;
const weekBody = w => { const c = wcalc(w); return { kind: 'week', v: 1, start: w.start, end: w.end, goal: w.goal, iy: c.iw.y, iw: c.iw.w, acts: w.acts, ses: w.ses, adj: w.adj, total: c.total }; };

function addTo(m, k, a, v) { const o = m[k] || (m[k] = {}); o[a] = (o[a] || 0) + v; }
function spanDays(m, a, s, e) { let g = 0; while (s < e && g++ < 400) { let n = sod(s); n = addDays(n, 1); if (n <= s) n = s + H; const x = Math.min(e, n); addTo(m, dayKey(s), a, x - s); s = x; } }
function daysOf(ses, adj, runs, now) {
  const m = {};
  for (const x of ses) spanDays(m, x.a, x.s, x.e);
  for (const r of runs) if (now > r.s) spanDays(m, r.a, r.s, now);
  for (const j of adj) addTo(m, j.d, j.a, j.m);
  return m;
}
function hoursOf(ses) {
  const h = new Array(24).fill(0);
  for (const x of ses) { let s = x.s, g = 0; while (s < x.e && g++ < 2000) { const d = new Date(s); let n = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime(); if (n <= s) n = s + H; const e = Math.min(x.e, n); h[d.getHours()] += e - s; s = e; } }
  return h;
}
function sumActs(days) { const t = {}; for (const k in days) for (const a in days[k]) t[a] = (t[a] || 0) + days[k][a]; return t; }
function labelOf(days, fb) {
  const by = {};
  for (const k in days) { const v = sumPos(days[k]); if (v <= 0) continue; const iw = isoWeek(keyDate(k)); const key = iw.y * 100 + iw.w; by[key] = (by[key] || 0) + v; }
  let best = null;
  for (const key in by) if (best == null || by[key] > by[best]) best = key;
  return best == null ? isoWeek(fb) : { y: Math.floor(best / 100), w: best % 100 };
}
function spanOf(days, a, b) { const ks = Object.keys(days).filter(k => sumPos(days[k]) > 0).sort(); return ks.length ? [keyDate(ks[0]), keyDate(ks[ks.length - 1])] : [a, b]; }

const WC = new WeakMap();
function wcalc(w) {
  let c = WC.get(w);
  if (c) return c;
  const days = daysOf(w.ses, w.adj, [], 0);
  let tot = sumActs(days);
  if (!w.ses.length && !w.adj.length) { tot = {}; for (const a of w.acts) tot[a.id] = a.ms; }
  let total = 0;
  for (const a of w.acts) total += Math.max(0, tot[a.id] || 0);
  c = { days, tot, total, iw: w.lab || labelOf(days, (w.start + w.end) / 2), span: spanOf(days, w.start, w.end), hours: hoursOf(w.ses) };
  WC.set(w, c);
  return c;
}
function curCalc(now) {
  const runs = S.acts.filter(a => a.run != null).map(a => ({ a: a.id, s: a.run }));
  const days = daysOf(S.cur.ses, S.cur.adj, runs, now), tot = sumActs(days), today = days[dayKey(now)] || {};
  let total = 0, td = 0;
  for (const a of S.acts) { total += Math.max(0, tot[a.id] || 0); td += Math.max(0, today[a.id] || 0); }
  return { days, tot, today, total, td };
}
function curLabel(days, now) {
  const ks = Object.keys(days).filter(k => sumPos(days[k]) > 0).sort();
  return isoWeek(ks.length ? keyDate(ks[0]) : now);
}
function bandVals(cc, now) {
  const iw = curLabel(cc.days, now), mon = mondayOf(iw), end = addDays(mon, 7), stale = now >= end, upcoming = now < mon;
  let daysLeft = 0;
  if (!stale) for (let t = upcoming ? mon : sod(now), i = 0; t < end && i < 8; t = addDays(t, 1), i++) if (S.days === 7 || wdi(new Date(t)) < 5) daysLeft++;
  const left = S.goal - cc.total;
  return { iw, mon, end, stale, upcoming, daysLeft, left, pace: !reached(cc.total, S.goal) && !stale && daysLeft > 0 ? left / daysLeft : 0, track: Math.max(S.goal, cc.total) };
}

function buildSummary(now = Date.now()) {
  if (!S) return null;
  const profile = cloud.getProfile();
  const share = !profile || profile.share_courses !== false;
  const daysNoRun = daysOf(S.cur.ses, S.cur.adj, [], now);
  const totNoRun = sumActs(daysNoRun);
  const todayK = dayKey(now);
  const todayNoRun = daysNoRun[todayK] || {};
  const runningActs = S.acts.filter(a => a.run != null);
  const primary = runningActs[0] || null;
  let baseWeekMs = 0, baseTodayMs = 0;
  for (const a of S.acts) {
    baseWeekMs += Math.max(0, totNoRun[a.id] || 0);
    baseTodayMs += Math.max(0, todayNoRun[a.id] || 0);
  }
  // Om flera timers råkar vara igång samtidigt, inkludera övriga i basen
  for (const extra of runningActs.slice(1)) {
    const dt = Math.max(0, now - extra.run);
    baseWeekMs += dt;
    baseTodayMs += Math.max(0, now - Math.max(extra.run, sod(now)));
  }
  const iw = curLabel(daysOf(S.cur.ses, S.cur.adj, runningActs.map(a => ({ a: a.id, s: a.run })), now), now);
  const courses = share
    ? S.acts.filter(a => !a.arch || (totNoRun[a.id] || 0) > 0 || a.run != null).map(a => ({
        name: a.name,
        c: a.c,
        ms: Math.round(Math.max(0, totNoRun[a.id] || 0)),
        run: a.run
      }))
    : [];

  return {
    week_key: isoKey(iw),
    week_label: iw.w,
    goal_ms: Math.round(S.goal),
    base_week_ms: Math.round(baseWeekMs),
    base_today_ms: Math.round(baseTodayMs),
    today_key: todayK,
    running_since: primary ? Math.round(primary.run) : null,
    running_course: primary ? (share ? primary.name : null) : null,
    running_color: primary ? primary.c : null,
    courses
  };
}

const MAX_LIVE_RUN = 12 * H;
function memberMetrics(m, now) {
  const s = m.summary;
  const curIwObj = isoWeek(now), curIw = isoKey(curIwObj), curMon = mondayOf(curIwObj);
  const todayK = dayKey(now);
  if (!s) return { weekMs: 0, todayMs: 0, goalMs: 40 * H, running: false, staleRun: false, runMs: 0, runCourse: null, runColor: 0, courses: [], staleWeek: false, weekLabel: curIwObj.w };
  const rawRunning = Number.isFinite(s.running_since) && s.running_since > 0;
  const rawRunMs = rawRunning ? Math.max(0, now - s.running_since) : 0;
  const staleRun = rawRunning && rawRunMs > MAX_LIVE_RUN;
  const running = rawRunning && !staleRun;
  const runMs = running ? rawRunMs : 0;
  const runThisWeekMs = running ? Math.max(0, now - Math.max(s.running_since, curMon)) : 0;
  const runTodayMs = running ? Math.max(0, now - Math.max(s.running_since, sod(now))) : 0;
  const sameWeek = s.week_key === curIw;
  const weekMs = (sameWeek ? Math.max(0, s.base_week_ms || 0) : 0) + (sameWeek ? runMs : runThisWeekMs);
  const todayMs = (s.today_key === todayK ? Math.max(0, s.base_today_ms || 0) : 0) + runTodayMs;
  const courses = sameWeek && Array.isArray(s.courses)
    ? s.courses.map(c => {
        const cRun = running && Number.isFinite(c.run) ? Math.max(0, now - c.run) : 0;
        return { name: c.name, c: Number.isInteger(c.c) ? c.c : 0, ms: Math.max(0, (c.ms || 0) + cRun) };
      }).filter(c => c.ms > 0)
    : [];
  return {
    weekMs,
    todayMs,
    goalMs: Math.max(H / 4, s.goal_ms || 40 * H),
    running,
    staleRun,
    runMs,
    runCourse: m.shareCourses === false ? null : (s.running_course || null),
    runColor: Number.isInteger(s.running_color) ? s.running_color : 0,
    courses,
    staleWeek: !sameWeek && weekMs === 0,
    weekLabel: s.week_label || curIwObj.w
  };
}

/* ---------- persistence ---------- */
function probeLS() { try { localStorage.setItem(LKEY + '.t', '1'); localStorage.removeItem(LKEY + '.t'); return true; } catch (e) { return false; } }
function readLocalSnapshot() {
  if (!probeLS()) return null;
  try { return JSON.parse(localStorage.getItem(LKEY) || 'null'); } catch (e) { return null; }
}
function writeLocalSnapshot(st, ws) {
  if (!probeLS()) return;
  try { localStorage.setItem(LKEY, JSON.stringify({ state: st, weeks: ws.map(w => Object.assign({ id: w.id }, weekBody(w))) })); } catch (e) { saveErr(e); }
}
function localStore() {
  const ok = probeLS();
  const saved = readLocalSnapshot();
  S = normState(saved && saved.state);
  WEEKS = (saved && Array.isArray(saved.weeks) ? saved.weeks : []).map(w => normWeek(w.id, w)).filter(Boolean).sort(byEnd);
  const save = () => { if (ok) writeLocalSnapshot(S, WEEKS); };
  const later = () => { setTimeout(save, 0); return Promise.resolve(); };
  return { kind: ok ? 'local' : 'mem', saveState: save, saveWeek: later, deleteWeek: later, busy: () => false };
}
function cloudStore() {
  const saveState = () => {
    const body = Object.assign(clone(S), { client: CLIENT, rev: ++rev, at: Date.now() });
    writeLocalSnapshot(S, WEEKS);
    cloud.saveState(body, buildSummary(Date.now()), saveErr);
  };
  return {
    kind: 'cloud',
    saveState,
    saveWeek: async (id, body) => { await cloud.saveWeek(id, body); writeLocalSnapshot(S, WEEKS); },
    deleteWeek: async id => { await cloud.deleteWeek(id); writeLocalSnapshot(S, WEEKS); },
    busy: () => cloud.isBusy()
  };
}
const NOOP = { kind: 'demo', saveState() {}, saveWeek: () => Promise.resolve(), deleteWeek: () => Promise.resolve(), busy: () => false };
const P = () => demo ? NOOP : store;
function commit() {
  if (S) syncGoal(S);
  P().saveState();
  if (store && store.kind === 'cloud' && !demo) updateMyGroupSummaryLocal();
  render();
}
function updateMyGroupSummaryLocal() {
  const me = cloud.getUser();
  if (!me) return;
  const sum = buildSummary(Date.now());
  for (const g of GROUPS) {
    for (const m of g.members) {
      if (m.userId === me.id) {
        m.summary = sum;
        const prof = cloud.getProfile();
        if (prof) { m.name = prof.display_name; m.shareCourses = prof.share_courses !== false; }
      }
    }
  }
}
function saveErr(e) {
  const msg = (e && (e.message || e.code)) || 'okänt fel';
  toast('Kunde inte spara (' + msg + '). Ändringen finns kvar lokalt.', { err: true });
}

async function refreshGroups(silent = true) {
  if (demo || !cloud.getUser()) return;
  try {
    GROUPS = await cloud.loadGroups();
    if (GROUPS.length && !GROUPS.some(g => g.id === activeGroupId)) activeGroupId = GROUPS[0].id;
    if (!GROUPS.length) activeGroupId = null;
    render();
  } catch (e) {
    if (!silent) toast('Kunde inte hämta plugggrupper (' + (e.message || 'okänt fel') + ')', { err: true });
  }
}
function scheduleGroupRefresh() {
  clearTimeout(groupRefreshTimer);
  groupRefreshTimer = setTimeout(() => refreshGroups(true), 250);
}

async function hydrateCloudSession() {
  const localBefore = readLocalSnapshot();
  const hasLocalData = localBefore && localBefore.state && ((localBefore.state.acts && localBefore.state.acts.length > 0) || (localBefore.weeks && localBefore.weeks.length > 0));
  const remote = await cloud.loadUserData();

  if (remote.state || remote.weeks.length) {
    S = normState(remote.state);
    WEEKS = remote.weeks.map(w => normWeek(w.id, w.data)).filter(Boolean).sort(byEnd);
  } else if (hasLocalData) {
    S = normState(localBefore.state);
    WEEKS = (Array.isArray(localBefore.weeks) ? localBefore.weeks : []).map(w => normWeek(w.id, w)).filter(Boolean).sort(byEnd);
    for (const w of WEEKS) await cloud.saveWeek(w.id, weekBody(w));
    cloud.saveState(Object.assign(clone(S), { client: CLIENT, rev: ++rev, at: Date.now() }), buildSummary(Date.now()), saveErr);
    toast('Din lokala data synkades upp till ditt konto');
  } else {
    S = fresh();
    WEEKS = [];
    cloud.saveState(Object.assign(clone(S), { client: CLIENT, rev: ++rev, at: Date.now() }), buildSummary(Date.now()), saveErr);
  }

  store = cloudStore();
  await autoArchiveIfStale();
  GROUPS = await cloud.loadGroups().catch(() => []);
  if (GROUPS.length && !GROUPS.some(g => g.id === activeGroupId)) activeGroupId = GROUPS[0].id;

  cloud.subscribe({
    onRemoteState: st => {
      if (!st || st.client === CLIENT || cloud.isBusy()) return;
      const tag = st.client + ':' + st.rev + ':' + st.at;
      if (tag === seenRemote) return;
      seenRemote = tag;
      const ns = normState(clone(st));
      if (demo) demo.S = ns; else S = ns;
      render();
    },
    onWeeksChange: async () => {
      if (demo || !cloud.getUser()) return;
      try {
        const remote = await cloud.loadUserData();
        WEEKS = remote.weeks.map(w => normWeek(w.id, w.data)).filter(Boolean).sort(byEnd);
        render();
      } catch (e) {}
    },
    onGroupChange: () => scheduleGroupRefresh()
  });

  if (pendingJoin) {
    const code = pendingJoin;
    pendingJoin = null;
    try {
      const joined = await cloud.joinGroup(code);
      await refreshGroups(true);
      if (joined && joined.id) activeGroupId = joined.id;
      view = 'kompisar';
      location.hash = 'kompisar';
      toast('Gick med i ' + joined.name);
    } catch (e) {
      toast(e.message || 'Kunde inte gå med via koden', { err: true });
    }
  }
}

/* ---------- actions ---------- */
function stopRun(a, now) { if (now - a.run >= 1000) S.cur.ses.push({ i: sid('s'), a: a.id, s: a.run, e: now }); a.run = null; }
function toggle(id) {
  const a = act(id), now = Date.now();
  if (!a || (a.arch && a.run == null)) return;
  if (a.run != null) stopRun(a, now);
  else {
    if (S.single) for (const b of S.acts) if (b !== a && b.run != null) stopRun(b, now);
    a.run = now;
  }
  commit();
}
function pickColor() {
  const used = new Set(S.acts.filter(a => !a.arch).map(a => a.c % 8));
  let best = -1, bestT = Infinity;
  for (let i = 0; i < 8; i++) { if (used.has(i)) continue; const t = Math.max(-1, ...S.acts.filter(a => a.c % 8 === i).map(a => a.created || 0)); if (t < bestT) { bestT = t; best = i; } }
  return best < 0 ? S.acts.length % 8 : best;
}
function cutCalc(C) {
  const runs = S.acts.filter(a => a.run != null && a.run < C).map(a => ({ a: a.id, s: a.run }));
  const ses = S.cur.ses.map(s => ({ a: s.a, s: s.s, e: Math.min(s.e, C) })).filter(s => s.e > s.s);
  const days = daysOf(ses, S.cur.adj.filter(j => keyDate(j.d) < C), runs, C), tot = sumActs(days);
  let total = 0;
  for (const a of S.acts) total += Math.max(0, tot[a.id] || 0);
  return { days, tot, total };
}
function cutoff(now) { const b = bandVals(curCalc(now), now); return b.stale ? b.end : now; }
async function archiveWeekAt(C, lab, opts = {}) {
  const old = { start: S.cur.start, ses: [], adj: [] }, next = { start: C, ses: [], adj: [] };
  for (const s of S.cur.ses) {
    if (s.e <= C) old.ses.push(s);
    else if (s.s >= C) next.ses.push(s);
    else { old.ses.push({ i: s.i, a: s.a, s: s.s, e: C }); next.ses.push({ i: sid('s'), a: s.a, s: C, e: s.e }); }
  }
  for (const j of S.cur.adj) (keyDate(j.d) < C ? old : next).adj.push(j);
  for (const a of S.acts) if (a.run != null && a.run < C && C - a.run >= 1000) old.ses.push({ i: sid('s'), a: a.id, s: a.run, e: C });
  const tot = sumActs(daysOf(old.ses, old.adj, [], 0));
  const acts = S.acts.filter(a => !a.arch || tot[a.id]).map(a => ({ id: a.id, name: a.name, goal: a.goal, c: a.c, ms: Math.max(0, tot[a.id] || 0) }));
  const baseId = 'w-' + lab.y + '-W' + pad(lab.w);
  const id = opts.auto ? baseId : (WEEKS.some(x => x.id === baseId) ? 'w-' + Date.now().toString(36) : baseId);
  const w = normWeek(id, { start: old.start, end: C, goal: S.goal, iy: lab.y, iw: lab.w, acts, ses: old.ses, adj: old.adj });
  if (!opts.auto || !WEEKS.some(x => x.id === id)) {
    await P().saveWeek(id, weekBody(w));
    WEEKS = WEEKS.filter(x => x.id !== id).concat(w).sort(byEnd);
  }
  S.cur = next;
  for (const a of S.acts) if (a.run != null && a.run < C) a.run = C;
  return { id, w, old };
}
async function autoArchiveIfStale(now = Date.now()) {
  if (demo || !S || !store || autoArchiving) return false;
  autoArchiving = true;
  const archived = [];
  let changed = false;
  try {
    for (let guard = 0; guard < 16; guard++) {
      const b = bandVals(curCalc(now), now);
      if (!b.stale) break;
      const cut = cutCalc(b.end);
      const hasData = cut.total > 0 || S.cur.ses.some(s => s.s < b.end) || S.cur.adj.some(j => keyDate(j.d) < b.end);
      if (hasData) {
        const res = await archiveWeekAt(b.end, b.iw, { auto: true });
        archived.push(wcalc(res.w).iw.w);
        changed = true;
      } else {
        S.cur.start = Math.min(now, b.end);
        changed = true;
        if (S.cur.start >= now) break;
      }
    }
    if (changed) {
      commit();
      if (archived.length === 1) toast('Vecka ' + archived[0] + ' arkiverades automatiskt');
      else if (archived.length > 1) toast(archived.length + ' avslutade veckor arkiverades automatiskt');
    }
  } catch (e) {
    saveErr(e);
  } finally {
    autoArchiving = false;
  }
  return changed;
}
async function endWeek() {
  const T = Date.now(), lab = bandVals(curCalc(T), T).iw, C = cutoff(T);
  let res;
  try { res = await archiveWeekAt(C, lab, { auto: false }); } catch (e) { saveErr(e); return; }
  const { id, w, old } = res;
  commit();
  toast('Vecka ' + wcalc(w).iw.w + ' arkiverad', { undo: async () => {
    try { await P().deleteWeek(id); } catch (e) { saveErr(e); return; }
    WEEKS = WEEKS.filter(x => x.id !== id);
    S.cur = { start: old.start, ses: old.ses.concat(S.cur.ses), adj: old.adj.concat(S.cur.adj) };
    commit();
  } });
}
async function delWeek(wid) {
  const w = WEEKS.find(x => x.id === wid);
  if (!w) return;
  try { await P().deleteWeek(w.id); } catch (e) { saveErr(e); return; }
  WEEKS = WEEKS.filter(x => x !== w);
  render();
  toast('Vecka ' + wcalc(w).iw.w + ' borttagen', { undo: async () => {
    try { await P().saveWeek(w.id, weekBody(w)); } catch (e) { saveErr(e); return; }
    WEEKS = WEEKS.filter(x => x.id !== w.id).concat(w).sort(byEnd);
    render();
  } });
}
function delEntry(k, i) {
  const list = () => k === 's' ? S.cur.ses : S.cur.adj;
  const idx = list().findIndex(x => x.i === i);
  if (idx < 0) return;
  const x = list().splice(idx, 1)[0];
  commit();
  toast(k === 's' ? 'Passet borttaget' : 'Justeringen borttagen', { undo: () => { list().push(x); commit(); } });
}

/* ---------- small renderers ---------- */
function examLabel(a, withTime = true) { const d = new Date(keyDate(a.exam)); return WD[wdi(d)] + ' ' + d.getDate() + ' ' + MON[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '') + (withTime && a.examT ? ' kl. ' + a.examT : ''); }
const examDays = (a, now) => Math.round((keyDate(a.exam) - sod(now)) / DAY);
function examRow(a, now) {
  if (!a.exam) return '';
  const d = examDays(a, now), lab = examLabel(a, false), full = examLabel(a);
  if (d < 0) return `<div class="exam past">${I.cal}<span>Tentan var ${esc(lab)}</span><button class="btn sm" type="button" data-do="archive" data-id="${a.id}" aria-label="Avsluta ${esc(a.name)}">Avsluta</button></div>`;
  const cd = d === 0 ? 'idag' : d === 1 ? 'imorgon' : 'om ' + d + ' dagar', tm = d <= 1 && a.examT ? ' ' + a.examT : '';
  return `<button class="exam${d <= 7 ? ' soon' : ''}" type="button" data-do="exam" data-id="${a.id}" title="Tenta ${esc(full)}" aria-label="Tenta ${esc(full)}, ${cd}. Ändra tentadatum">${I.cal}<span>Tenta ${esc(lab)}</span><b>${cd}${tm}</b></button>`;
}
const vh = (t, s) => `<header class="vh"><h1>${esc(t)}</h1>${s ? `<p>${esc(s)}</p>` : ''}</header>`;
const emptyBox = (t, p, withDemo) => `<section class="empty">${art()}<div><h2>${esc(t)}</h2><p>${esc(p)}</p><div class="btns">${withDemo ? `<button class="btn pri" type="button" data-do="demo-on">Visa med exempeldata</button>` : ''}<a class="btn ghost" href="#vecka">Till veckan</a></div></div></section>`;
const art = () => `<div class="art" aria-hidden="true">${[['Kurs 1', 0, 14.4], ['Kurs 2', 1, 9.6]].map(([n, c, h]) => `<div class="mini" style="--c:${COLORS[c]}"><div class="mini-h"><i class="dot"></i>${n}</div><div class="clk mono">${clock(h * H)}</div><div class="meta"><span>${pctTxt(h * H, 20 * H)}</span></div></div>`).join('')}</div>`;
function nice(v) {
  const steps = [5, 10, 15, 30].map(x => x * MIN).concat([1, 2, 5, 10, 20, 50, 100].map(x => x * H));
  const top = Math.max(v * 1.08, 5 * MIN);
  for (const s of steps) if (Math.ceil(top / s) <= 5) return { max: Math.ceil(top / s) * s, step: s };
  return { max: Math.ceil(top / (200 * H)) * 200 * H, step: 200 * H };
}
const tick = v => v === 0 ? '0' : v % H === 0 ? v / H + ' h' : Math.round(v / MIN) + ' min';
function colChart(o) {
  const tots = o.cols.map(c => c.segs.reduce((s, x) => s + Math.max(0, x.v), 0));
  const { max, step } = nice(Math.max(1, ...tots, o.goal || 0, ...o.cols.map(c => c.goal || 0)));
  let g = '';
  for (let v = 0; v <= max + 1; v += step) g += `<div class="cc-g" style="bottom:${v / max * 100}%"><span>${tick(v)}</span></div>`;
  const every = o.every || Math.max(1, Math.ceil(o.cols.length * (o.lw || 40) / Math.max(120, o.w || 600)));
  const n = o.cols.length;
  const cols = o.cols.map((c, i) => {
    const h = tots[i] / max * 100, ti = TIPS.push(c.tip) - 1;
    return `<button type="button" class="cc-col${c.gh ? ' gh' : ''}" data-t="${ti}" aria-label="${esc(c.aria)}">${c.goal ? `<i class="cc-cg" style="bottom:${(c.goal / max * 100).toFixed(2)}%"></i>` : ''}<span class="cc-st" style="height:${h.toFixed(2)}%">${c.segs.filter(x => x.v > 0).map(x => `<i style="flex:${Math.round(x.v)} 1 0px;--c:${x.col}"></i>`).join('')}</span>${c.vl ? `<span class="cc-v" style="bottom:calc(${h.toFixed(2)}% + 6px)">${esc(c.vl)}</span>` : ''}</button>`;
  }).join('');
  const labs = o.cols.map((c, i) => `<span>${o.every || (n - 1 - i) % every === 0 ? esc(c.lab) : ''}</span>`).join('');
  return `<div class="cc"><div class="cc-plot" style="height:${o.h}px">${g}${o.goal ? `<div class="cc-goal" style="bottom:${o.goal / max * 100}%"></div>` : ''}<div class="cc-cols">${cols}</div></div><div class="cc-x" aria-hidden="true">${labs}</div></div>`;
}
const tipRow = (col, name, val) => `<div class="tr"><span><i class="tk" style="--c:${col}"></i>${esc(name)}</span><b>${esc(val)}</b></div>`;
const legend = (items, goal) => `<ul class="legend">${items.map(x => `<li><i class="sw" style="--c:${x.col}"></i>${esc(x.name)}</li>`).join('')}${goal ? `<li><i class="lk"></i>${esc(goal)}</li>` : ''}</ul>`;
const mainW = () => Math.max(300, ($('#main').clientWidth || 900) - 2 * Math.max(16, innerWidth * 0.04));

/* ---------- view: Vecka ---------- */
function vVecka(now) {
  const cc = curCalc(now), live = S.acts.filter(a => !a.arch);
  const showLogin = !demo && cloudConfigured && !cloud.getUser();
  if (!live.length) return (cc.total > 0 ? band(cc, now) : '') + `<section class="empty">${art()}<div><h2>Lägg till det du pluggar</h2><p>Varje kurs får en egen timer och ett eget veckomål. ${showLogin ? 'Skapa ett gratis konto för att synka mellan dator och mobil och plugga ihop med kompisar.' : 'Som standard får varje kurs 20 h, och veckans totala mål blir summan av kursernas mål.'}</p><div class="btns"><button class="btn pri" type="button" data-do="add">${I.plus}Lägg till kurs</button>${showLogin ? `<button class="btn" type="button" data-do="account">${I.users}Logga in / Skapa konto</button>` : ''}<button class="btn ghost" type="button" data-do="demo-on">Visa med exempeldata</button></div></div></section>`;
  return band(cc, now) + `<div class="grid">${live.map(a => card(a, cc, now)).join('')}<button class="card add" type="button" data-do="add">${I.plus}<span>Ny aktivitet</span><small>Egen timer och eget veckomål</small></button></div>` + logHtml(cc, now);
}
function band(cc0, now) {
  const b = bandVals(cc0, now), cc = b.stale ? Object.assign(cutCalc(b.end), { td: cc0.td }) : cc0, after = cc0.total - cc.total;
  b.left = S.goal - cc.total; b.track = Math.max(S.goal, cc.total);
  const segs = S.acts.filter(a => (cc.tot[a.id] || 0) > 0).map(a => `<i${b.stale ? '' : ` id="seg-${a.id}"`} style="--c:${color(a)};width:${(cc.tot[a.id] / b.track * 100).toFixed(3)}%"></i>`).join('');
  const sub = b.stale ? 'Veckan tog slut ' + fmtDay(addDays(b.end, -1)) : b.upcoming ? 'Börjar ' + fmtDay(b.mon) : fmtDay(now) + ' · ' + (S.days === 7 ? (b.daysLeft === 1 ? 'sista dagen' : b.daysLeft + ' dagar kvar') : b.daysLeft === 0 ? 'helg' : b.daysLeft === 1 ? 'sista vardagen' : b.daysLeft + ' vardagar kvar');
  const facts = [['Idag', dur(cc.td), 'live-today']];
  const ok = reached(cc.total, S.goal);
  if (!ok) { facts.push(['Kvar till målet', dur(b.left), 'live-left']); if (!b.stale && b.daysLeft > 0) facts.push([S.days === 7 ? 'Per dag resten av veckan' : 'Per vardag resten av veckan', dur(b.pace), 'live-pace']); }
  else if (-b.left >= MIN / 2) facts.push(['Över målet', dur(-b.left), 'live-left']);
  if (b.stale) facts.splice(0, facts.length, ...(mins(cc.total) === mins(S.goal) ? [] : [[ok ? 'Över målet' : 'Under målet', dur(Math.abs(b.left)), '']]));
  return `<section class="wk" aria-label="Veckans total">
<div class="wk-head"><div><h1>Vecka ${b.iw.w}</h1><p class="sub">${esc(sub)}</p></div>
<div class="wk-total"><div class="big"${b.stale ? '' : ' id="live-total"'}>${dur(cc.total)}</div><div class="of"><span>av ${dur(S.goal)}</span><span>·</span><span${b.stale ? '' : ' id="live-pct"'}>${pct(cc.total, S.goal)} %</span>${ok ? `<span class="ok">${I.check}Veckomålet nått</span>` : ''}</div></div></div>
<div class="mtr"><div class="meter">${segs}</div>${mins(cc.total) > mins(S.goal) ? `<i class="gm" style="left:${(S.goal / b.track * 100).toFixed(2)}%"></i>` : ''}</div>
${b.stale ? `<p class="notice">Vecka ${b.iw.w} är slut. Arkivera den, så börjar vecka ${isoWeek(b.end + 12 * H).w}${after >= MIN ? ' med ' + dur(after) + ' som du redan loggat' : ' från noll'}.</p>` : ''}
<div class="wk-foot"><ul class="facts">${facts.map(f => `<li><span>${f[0]}</span><b${f[2] ? ` id="${f[2]}"` : ''}>${f[1]}</b></li>`).join('')}</ul>
${b.stale ? `<button class="btn pri" type="button" data-do="endweek">${I.box}Arkivera veckan</button>` : ''}</div></section>`;
}
function card(a, cc, now) {
  const t = Math.max(0, cc.tot[a.id] || 0), run = a.run != null, col = color(a), id = a.id, nm = esc(a.name);
  return `<article class="card${run ? ' on' : ''}" style="--c:${col};--ci:${onInk(col)}">
<div class="card-h"><i class="dot"></i><button class="nm" type="button" data-do="rename" data-id="${id}" title="Byt namn">${nm}</button><button class="ib" type="button" data-do="menu" data-id="${id}" aria-label="Fler val för ${nm}" aria-haspopup="menu">${I.dots}</button></div>
<div class="clk mono" id="clk-${id}">${clock(t)}</div>
<div class="meta"><span id="pct-${id}">${pctTxt(t, a.goal)}</span><span>Idag <b id="tdy-${id}">${dur(cc.today[a.id] || 0)}</b></span></div>
${examRow(a, now)}
${reached(t, a.goal) ? `<p class="ok">${I.check}<span>Veckomålet nått<span id="ov-${id}">${t - a.goal >= MIN / 2 ? ' · ' + dur(t - a.goal) + ' över' : ''}</span></span></p>` : ''}
${run && now - a.run > 4 * H ? `<div class="warn"><span>Igång i <span id="lg-${id}">${dur(now - a.run)}</span>. Glömt att pausa?</span><button class="btn sm" type="button" data-do="fix" data-id="${id}">Ange sluttid</button></div>` : ''}
<div class="card-f"><button class="play" type="button" data-do="toggle" data-id="${id}" aria-pressed="${run}" aria-label="${run ? 'Pausa' : 'Starta'} ${nm}">${run ? I.pause : I.play}</button>
<span class="pass">${run ? `<small><i class="pulse"></i>Pass</small><b class="mono" id="pas-${id}">${clock(now - a.run)}</b>` : `<small>${t > 0 ? 'Pausad' : 'Starta timern'}</small>`}</span>
<button class="btn ghost" type="button" data-do="adjust" data-id="${id}">${I.pm}Justera<span class="lx">&nbsp;tid</span></button></div></article>`;
}
function logHtml(cc, now) {
  const it = [];
  for (const s of S.cur.ses) it.push({ k: 's', i: s.i, a: s.a, t: s.s, d: dayKey(s.s), ms: s.e - s.s, sub: hm(s.s) + '–' + hm(s.e) + (dayKey(s.e) !== dayKey(s.s) ? ' (+1)' : '') });
  for (const j of S.cur.adj) it.push({ k: 'j', i: j.i, a: j.a, t: j.t, d: j.d, ms: j.m, sub: j.m >= 0 ? 'Tillagt manuellt' : 'Avdraget manuellt' });
  for (const a of S.acts) if (a.run != null) it.push({ k: 'r', a: a.id, t: a.run, d: dayKey(a.run), ms: now - a.run, sub: 'Pågår sedan ' + hm(a.run) });
  if (!it.length) return '';
  const nS = S.cur.ses.length, nJ = S.cur.adj.length;
  const days = [...new Set(it.map(x => x.d))].sort().reverse();
  const body = days.map(d => `<h3><span>${cap(fmtDay(keyDate(d)))}</span><span>${dur(sumPos(cc.days[d]))}</span></h3><ul>${it.filter(x => x.d === d).sort((p, q) => q.t - p.t).map(x => {
    const a = act(x.a), nm = a ? a.name : 'Borttagen aktivitet', col = a ? color(a) : '#8591a8';
    return `<li><i class="dot" style="--c:${col}"></i><span class="lg-n">${esc(nm)}<small>${esc(x.sub)}</small></span><span class="lg-d"${x.k === 'r' ? ` id="lr-${x.a}"` : ''}>${x.k === 'j' && x.ms > 0 ? '+' : ''}${dur(x.ms)}</span>${x.k === 'r' ? '<span></span>' : `<button class="ib sm" type="button" data-do="delentry" data-k="${x.k}" data-id="${esc(x.i)}" aria-label="Ta bort ${x.k === 's' ? 'passet' : 'justeringen'} ${esc(nm)} ${esc(x.sub)}">${I.trash}</button>`}</li>`;
  }).join('')}</ul>`).join('');
  return `<details class="log"${logOpen ? ' open' : ''}><summary>Veckans pass<span>${nS} pass${nJ ? ' · ' + nJ + (nJ === 1 ? ' justering' : ' justeringar') : ''}</span></summary><div class="log-in">${body}</div></details>`;
}

/* ---------- view: Kompisar ---------- */
function vKompisar(now) {
  if (!demo && !cloudConfigured) {
    return `<section class="empty">${art()}<div><h2>Plugga tillsammans med kompisar</h2><p>Skapa en plugggrupp med inbjudningskod så ni ser varandras veckotimmar, mål och vem som har en timer igång just nu.</p><div class="btns"><button class="btn pri" type="button" data-do="demo-on">Testa kompisvyn med exempeldata</button><a class="btn ghost" href="#vecka">Till veckan</a></div><div class="setup-note">För att koppla på konton, molnsynk och grupper: lägg in <code>SUPABASE_URL</code> och <code>SUPABASE_ANON_KEY</code> i <code>config.js</code> (se <code>README.md</code>).</div></div></section>`;
  }
  if (!demo && !cloud.getUser()) {
    return `<section class="empty">${art()}<div><h2>Logga in för plugggrupper & molnsynk</h2><p>Med ett gratis konto synkas dina timers och veckor mellan dator och mobil, och du kan gå med i eller skapa plugggrupper med kompisar.</p><div class="btns"><button class="btn pri" type="button" data-do="account">Logga in / Skapa konto</button><button class="btn ghost" type="button" data-do="demo-on">Visa med exempeldata</button></div></div></section>`;
  }

  if (!GROUPS.length) {
    return `<header class="vh"><h1>Kompisar</h1><p>Skapa en plugggrupp och dela koden med kompisarna, eller gå med i en befintlig grupp.</p></header>
<section class="empty">${art()}<div><h2>Ingen plugggrupp än</h2><p>När ni är med i samma grupp ser ni veckans timmar, framsteg mot mål och vilka som pluggar live just nu.</p><div class="btns"><button class="btn pri" type="button" data-do="new-group">${I.plus}Skapa plugggrupp</button><button class="btn" type="button" data-do="join-group">${I.users}Gå med via kod</button></div></div></section>`;
  }

  const grp = GROUPS.find(g => g.id === activeGroupId) || GROUPS[0];
  const rows = grp.members.map(m => ({ m, stat: memberMetrics(m, now) }));
  const liveNow = rows.filter(r => r.stat.running).sort((a, b) => b.stat.runMs - a.stat.runMs);
  rows.sort((a, b) => {
    if (groupSort === 'pct') {
      const pa = a.stat.weekMs / a.stat.goalMs, pb = b.stat.weekMs / b.stat.goalMs;
      return pb - pa || b.stat.weekMs - a.stat.weekMs;
    }
    return b.stat.weekMs - a.stat.weekMs || a.m.name.localeCompare(b.m.name, 'sv');
  });

  const groupTotal = rows.reduce((s, r) => s + r.stat.weekMs, 0);
  const groupGoalHits = rows.filter(r => reached(r.stat.weekMs, r.stat.goalMs)).length;
  const maxTrack = Math.max(H, ...rows.map(r => Math.max(r.stat.weekMs, r.stat.goalMs)));
  const curW = isoWeek(now).w;

  const groupTabs = GROUPS.length > 1
    ? `<div class="grp-tabs" role="group" aria-label="Dina grupper">${GROUPS.map(g => `<button type="button" class="grp-tab" data-do="sel-group" data-id="${esc(g.id)}" aria-pressed="${g.id === grp.id}">${esc(g.name)}</button>`).join('')}</div>`
    : '<div></div>';

  const liveHtml = liveNow.length
    ? `<section class="panel"><h2>Pluggar just nu (${liveNow.length})</h2><p class="ps">Tickar i realtid medan kompisarnas timers är igång.</p><div class="live-strip">${liveNow.map(({ m, stat }) => {
        const col = colorC(stat.runColor);
        return `<div class="live-card" style="--c:${col}"><div class="live-card-h"><i class="pulse"></i><span>${esc(m.name)}</span></div><div class="live-card-c">${stat.runCourse ? esc(stat.runCourse) : 'Aktivt pass'}</div><div class="live-card-t mono" id="glive-${esc(m.userId)}">${clock(stat.runMs)}</div></div>`;
      }).join('')}</div></section>`
    : '';

  const lbHtml = rows.map(({ m, stat }, idx) => {
    const col = colorC(stat.runColor);
    const ok = reached(stat.weekMs, stat.goalMs);
    const track = Math.max(stat.goalMs, stat.weekMs);
    const segs = stat.courses.length
      ? stat.courses.map(c => `<i style="--c:${colorC(c.c)};width:${(c.ms / track * 100).toFixed(2)}%"></i>`).join('')
      : `<i style="--c:var(--tot);width:${(stat.weekMs / track * 100).toFixed(2)}%"></i>`;
    const courseTags = stat.courses.length
      ? `<div class="lb-courses">${stat.courses.map(c => `<span><i class="dot" style="--c:${colorC(c.c)}"></i>${esc(c.name)} ${dur(c.ms)}</span>`).join('')}</div>`
      : '';
    return `<article class="lb-card${m.isMe ? ' me' : ''}${stat.running ? ' on' : ''}" style="--c:${col}">
<div class="lb-top">
  <div class="lb-who">
    <span class="lb-rank${idx === 0 && stat.weekMs > 0 ? ' r1' : ''}">${idx + 1}</span>
    <div>
      <div class="lb-name">${esc(m.name)}${m.isMe ? '<span class="lb-me">Du</span>' : ''}${stat.running ? `<span class="pill live"><i class="pulse"></i>${stat.runCourse ? esc(stat.runCourse) : 'Pluggar nu'}</span>` : stat.staleRun ? `<span class="pill" title="Timer igång i över 12 h – pausas i topplistan tills kompisen fixar den">Timer >12 h</span>` : ''}</div>
      <div class="meta"><span>Idag <b id="gtdy-${esc(m.userId)}">${dur(stat.todayMs)}</b></span><span>Mål ${dur(stat.goalMs)} · <span id="gpct-${esc(m.userId)}">${pct(stat.weekMs, stat.goalMs)} %</span></span></div>
    </div>
  </div>
  <div class="lb-time">
    <b class="mono" id="gwk-${esc(m.userId)}">${dur(stat.weekMs)}</b>
    <small>${ok ? `<span class="ok">${I.check}Mål nått</span>` : stat.staleWeek ? 'Ej loggat v' + curW : dur(stat.goalMs - stat.weekMs) + ' kvar'}</small>
  </div>
</div>
<div class="mtr" style="margin:2px 0 0"><div class="meter">${segs}</div>${mins(stat.weekMs) > mins(stat.goalMs) ? `<i class="gm" style="left:${(stat.goalMs / track * 100).toFixed(2)}%"></i>` : ''}</div>
${courseTags}
</article>`;
  }).join('');

  return `<div class="grp-bar">${groupTabs}<div class="btns"><button class="btn sm" type="button" data-do="join-group">${I.users}Gå med</button><button class="btn sm pri" type="button" data-do="new-group">${I.plus}Ny grupp</button></div></div>
<section class="grp-head">
  <div>
    <h2>${esc(grp.name)}</h2>
    <p class="sub">Vecka ${curW} · ${rows.length} ${rows.length === 1 ? 'medlem' : 'medlemmar'} · Totalt ${dur(groupTotal)} tillsammans${groupGoalHits ? ' · ' + groupGoalHits + ' nått veckomålet' : ''}</p>
  </div>
  <div class="btns">
    <button class="grp-code mono" type="button" data-do="copy-code" data-id="${esc(grp.inviteCode)}" title="Klicka för att kopiera inbjudningskoden"><span>${esc(grp.inviteCode)}</span>${I.copy}</button>
    <button class="btn pri sm" type="button" data-do="share-invite" data-id="${esc(grp.id)}">${I.share}Dela grupp</button>
    ${!demo ? `<button class="btn ghost sm" type="button" data-do="leave-group" data-id="${esc(grp.id)}">${I.exit}Lämna</button>` : ''}
  </div>
</section>
${liveHtml}
<div class="filt"><span>Sortera vecka ${curW} efter</span><div class="seg" role="group" aria-label="Sortering"><button type="button" data-do="gsort" data-id="time" aria-pressed="${groupSort === 'time'}">Mest tid</button><button type="button" data-do="gsort" data-id="pct" aria-pressed="${groupSort === 'pct'}">% av mål</button></div></div>
<div class="lb" data-max="${maxTrack}">${lbHtml}</div>`;
}

/* ---------- view: Statistik ---------- */
function vStat(now) {
  if (!WEEKS.length) return emptyBox('Statistiken väntar på din första vecka', 'Den bygger på avslutade veckor. Varje måndag arkiveras förra veckan automatiskt, så fylls sidan med snitt, mål och mönster.', true);
  const ws = range ? WEEKS.slice(-range) : WEEKS.slice(), cs = ws.map(w => ({ w, c: wcalc(w) })), n = cs.length;
  const totals = cs.map(x => x.c.total), sum = totals.reduce((s, v) => s + v, 0), avg = sum / n;
  const hits = cs.filter(x => reached(x.c.total, x.w.goal)).length;
  let streak = 0;
  for (let i = WEEKS.length - 1; i >= 0 && reached(wcalc(WEEKS[i]).total, WEEKS[i].goal); i--) streak++;
  const bi = totals.indexOf(Math.max(...totals)), wi = totals.indexOf(Math.min(...totals));
  const wl = x => 'Vecka ' + x.c.iw.w + ' · ' + fmtSpan(x.c.span[0], x.c.span[1]);
  const avgGoal = cs.reduce((s, x) => s + x.w.goal, 0) / n, same = cs.every(x => x.w.goal === cs[0].w.goal), gl = (same ? 'målet på ' : 'snittmålet på ') + dur(avgGoal), diff = avg - avgGoal;
  const lede = `${Math.abs(diff) < MIN / 2 ? 'Precis på ' + gl : dur(Math.abs(diff)) + ' ' + (diff >= 0 ? 'över' : 'under') + ' ' + gl}${range && WEEKS.length > range ? ', räknat på de senaste ' + n + ' veckorna' : ''}. Målet nåddes ${hits} av ${n} ${n === 1 ? 'vecka' : 'veckor'}.`;
  const seg = [[4, '4 veckor'], [12, '12 veckor'], [0, 'Allt']].map(([v, l]) => `<button type="button" data-do="range" data-n="${v}" aria-pressed="${range === v}">${l}</button>`).join('');
  const cmap = new Map();
  for (const x of cs) for (const a of x.w.acts) { const r = cmap.get(a.id) || { id: a.id, sum: 0, n: 0, last: 0 }; r.name = a.name; r.c = a.c; r.goal = a.goal; r.sum += Math.max(0, x.c.tot[a.id] || 0); r.n++; r.last = x.w.end; cmap.set(a.id, r); }
  const cc = curCalc(now);
  for (const a of S.acts) if ((cc.tot[a.id] || 0) > 0 && !cmap.has(a.id)) cmap.set(a.id, { id: a.id, name: a.name, c: a.c, goal: a.goal, sum: 0, n: 0, last: now });
  for (const r of cmap.values()) { const a = act(r.id); if (a) { r.name = a.name; r.c = a.c; } r.col = colorC(r.c); }
  const courses = [...cmap.values()].sort((p, q) => q.last - p.last || p.name.localeCompare(q.name, 'sv'));
  const segsOf = tot => courses.map(r => ({ v: Math.max(0, tot[r.id] || 0), col: r.col, name: r.name }));
  const cols = cs.map((x, i) => ({
    lab: 'v' + x.c.iw.w, gh: false, goal: x.w.goal, vl: i === n - 1 ? dur(x.c.total) : '',
    aria: wl(x) + ': ' + dur(x.c.total) + ' av målet ' + dur(x.w.goal),
    tip: `<b>Vecka ${x.c.iw.w}</b> <small>${esc(fmtSpan(x.c.span[0], x.c.span[1]))}</small><strong>${dur(x.c.total)}</strong>${segsOf(x.c.tot).filter(s => s.v > 0).map(s => tipRow(s.col, s.name, dur(s.v))).join('')}<small>Mål ${dur(x.w.goal)} · ${reached(x.c.total, x.w.goal) ? 'nått' : dur(x.w.goal - x.c.total) + ' under'}</small>`,
    segs: segsOf(x.c.tot)
  }));
  cols.push({ lab: 'nu', gh: true, goal: S.goal, aria: 'Pågående vecka: ' + dur(cc.total) + ' av målet ' + dur(S.goal), tip: `<b>Pågående vecka</b><strong>${dur(cc.total)}</strong>${segsOf(cc.tot).filter(s => s.v > 0).map(s => tipRow(s.col, s.name, dur(s.v))).join('')}<small>Mål ${dur(S.goal)} · räknas in när du arkiverar veckan</small>`, segs: segsOf(cc.tot) });
  const wd = new Array(7).fill(0), hr = new Array(24).fill(0);
  for (const x of cs) { for (const k in x.c.days) wd[wdi(new Date(keyDate(k)))] += sumPos(x.c.days[k]); x.c.hours.forEach((v, h) => { hr[h] += v; }); }
  const wdA = wd.map(v => v / n), hrA = hr.map(v => v / n), wmax = wdA.indexOf(Math.max(...wdA));
  let bw = 0, bwv = -1;
  for (let i = 0; i <= 21; i++) { const v = hrA[i] + hrA[i + 1] + hrA[i + 2]; if (v > bwv) { bwv = v; bw = i; } }
  const hasHours = hrA.some(v => v > 0), W = mainW();
  const tied = wdA.map((v, i) => wdA[wmax] > 0 && wdA[wmax] - v < MIN ? i : -1).filter(i => i >= 0);
  const run = tied.length > 1 && tied[tied.length - 1] - tied[0] === tied.length - 1;
  const wdTitle = wdA[wmax] <= 0 ? 'Ingen tid loggad' : tied.length === 1 ? cap(WDL[wmax]) + ' är din starkaste dag' : 'Lika mycket ' + (run ? WDL[tied[0]] + '–' + WDL[tied[tied.length - 1]] : tied.slice(0, -1).map(i => WDL[i]).join(', ') + ' och ' + WDL[tied[tied.length - 1]]);
  const nz = hrA.map((v, h) => [v, h]).filter(x => x[0] >= MIN / 2), flat = nz.length > 1 && Math.max(...nz.map(x => x[0])) - Math.min(...nz.map(x => x[0])) < MIN;
  const hrTitle = !hasHours ? 'Ingen timerdata än' : flat ? 'Du pluggar kl. ' + nz[0][1] + '–' + (nz[nz.length - 1][1] + 1) : 'Mest plugg kl. ' + bw + '–' + (bw + 3);
  const wdChart = colChart({ h: 180, w: W / 2, every: 1, cols: wdA.map((v, i) => ({ lab: WD[i], vl: tied.length === 1 && i === wmax ? dur(v) : '', aria: cap(WDL[i]) + ': ' + dur(v) + ' i snitt', tip: `<b>${cap(WDL[i])}</b><strong>${dur(v)}</strong><small>i snitt per vecka</small>`, segs: [{ v, col: 'var(--tot)' }] })) });
  const hrChart = colChart({ h: 180, w: W / 2, every: 1, cols: hrA.map((v, h) => ({ lab: h % 6 === 0 ? String(h) : '', aria: 'Klockan ' + h + '–' + (h + 1) + ': ' + dur(v), tip: `<b>Kl. ${h}–${h + 1}</b><strong>${dur(v)}</strong><small>i snitt per vecka</small>`, segs: [{ v, col: flat || (h >= bw && h < bw + 3) ? 'var(--tot)' : 'var(--mut)' }] })) });
  const rows = courses.filter(r => r.n > 0).map(r => ({ name: r.name, col: r.col, v: r.sum / r.n, goal: r.goal, n: r.n }));
  const scale = Math.max(1, ...rows.map(r => Math.max(r.v, r.goal))) * 1.04;
  const table = `<details class="tv"><summary>Visa som tabell</summary><div class="scroll"><table><thead><tr><th>Vecka</th><th>Datum</th><th class="n">Totalt</th><th class="n">Mål</th><th class="n">Mot målet</th><th>Per kurs</th></tr></thead><tbody>${cs.slice().reverse().map(x => `<tr><td>v${x.c.iw.w}</td><td>${esc(fmtSpan(x.c.span[0], x.c.span[1]))}</td><td class="n">${dur(x.c.total)}</td><td class="n">${dur(x.w.goal)}</td><td class="n">${gapTxt(x.c.total, x.w.goal)}</td><td>${x.w.acts.map(a => esc((act(a.id) || a).name) + ' ' + dur(Math.max(0, x.c.tot[a.id] || 0))).join(', ')}</td></tr>`).join('')}</tbody></table></div></details>`;
  return `<div class="filt"><span>Period</span><div class="seg" role="group" aria-label="Period">${seg}</div></div>
<h1 class="finding">${dur(avg)} i snitt per vecka</h1><p class="lede">${esc(lede)}</p>
<div class="kpis" style="--n:${n > 1 ? 4 : 3}">
<div class="kpi"><span>Bästa veckan</span><b>${dur(totals[bi])}</b><small>${esc(wl(cs[bi]))}</small></div>
${n > 1 ? `<div class="kpi"><span>Svagaste veckan</span><b>${dur(totals[wi])}</b><small>${esc(wl(cs[wi]))}</small></div>` : ''}
<div class="kpi"><span>Mål i rad</span><b>${streak} ${streak === 1 ? 'vecka' : 'veckor'}</b><small>${streak > 1 ? 'De senaste veckorna nådde alla målet' : streak ? 'Senaste veckan nådde målet' : 'Senaste veckan nådde inte målet'}</small></div>
<div class="kpi"><span>Totalt i perioden</span><b>${dur(sum)}</b><small>${n} ${n === 1 ? 'vecka' : 'veckor'} arkiverade</small></div>
</div>
<section class="panel"><h2>Timmar per vecka</h2><p class="ps">Staplarna delas upp per kurs. Den ljusa stapeln längst till höger är veckan som pågår. Strecket vid varje stapel visar den veckans mål.</p>${legend(courses.map(r => ({ name: r.name, col: r.col })), 'Veckans mål')}${colChart({ h: 240, w: W, lw: 36, cols })}${table}</section>
<div class="two">
<section class="panel"><h2>${esc(cap(wdTitle))}</h2><p class="ps">Snitt per veckodag</p>${wdChart}</section>
<section class="panel"><h2>${esc(hrTitle)}</h2><p class="ps">Snitt per vecka och timme, från timerpassen</p>${hrChart}</section>
</div>
${rows.length ? `<section class="panel"><h2>Snitt per kurs och vecka</h2><p class="ps">Strecket visar kursens veckomål. Räknat på de veckor kursen fanns med.</p><div class="ml">${rows.map(r => `<div class="ml-r"><span class="ml-n"><i class="dot" style="--c:${r.col}"></i>${esc(r.name)}</span><span class="ml-b"><span class="ml-f" style="width:${(r.v / scale * 100).toFixed(2)}%;--c:${r.col}"></span><span class="ml-g" style="left:${(r.goal / scale * 100).toFixed(2)}%"></span></span><span class="ml-v">${dur(r.v)}<small> / ${dur(r.goal)}</small></span></div>`).join('')}</div></section>` : ''}`;
}

/* ---------- view: Veckor ---------- */
function vVeckor() {
  if (!WEEKS.length) return emptyBox('Inga arkiverade veckor än', 'Varje måndag kl. 00:00 arkiveras förra veckan automatiskt här, med tid per kurs, fördelning per dag och om du nådde målet.', true);
  const n = WEEKS.length, avg = WEEKS.reduce((s, w) => s + wcalc(w).total, 0) / n, W = mainW();
  const list = WEEKS.slice().reverse(), shown = allWeeks ? list : list.slice(0, 8);
  return vh('Veckor', n + ' arkiverade ' + (n === 1 ? 'vecka' : 'veckor') + ' · snitt ' + dur(avg) + ' per vecka') + `<div class="wl">${shown.map((w, i) => weekCard(w, i === 0, W)).join('')}</div>${list.length > shown.length ? `<div class="btns more"><button class="btn" type="button" data-do="morew">Visa alla ${list.length} veckor</button></div>` : ''}`;
}
function weekCard(w, latest, W) {
  const c = wcalc(w), diff = c.total - w.goal, ok = reached(c.total, w.goal);
  const mon = mondayOf(c.iw);
  let a = Math.min(mon, c.span[0]), b = Math.max(addDays(mon, 6), c.span[1]);
  const keys = [];
  for (let t = a; t <= b && keys.length < 14; t = addDays(t, 1)) keys.push(dayKey(t));
  const dayTot = keys.map(k => sumPos(c.days[k]));
  const bd = dayTot.indexOf(Math.max(...dayTot)), pos = dayTot.filter(v => v > 0), even = pos.length > 1 && Math.max(...pos) - Math.min(...pos) < MIN;
  const cols = keys.map((k, i) => ({
    lab: keys.length > 7 ? WD[wdi(new Date(keyDate(k)))] + ' ' + new Date(keyDate(k)).getDate() : WD[wdi(new Date(keyDate(k)))],
    aria: cap(fmtDay(keyDate(k))) + ': ' + dur(dayTot[i]),
    tip: `<b>${esc(cap(fmtDay(keyDate(k))))}</b><strong>${dur(dayTot[i])}</strong>${w.acts.filter(x => (c.days[k] || {})[x.id] > 0).map(x => tipRow(colorC((act(x.id) || x).c), (act(x.id) || x).name, dur(c.days[k][x.id]))).join('')}`,
    segs: w.acts.map(x => ({ v: Math.max(0, (c.days[k] || {})[x.id] || 0), col: colorC((act(x.id) || x).c) }))
  }));
  const rows = w.acts.map(x => { const v = Math.max(0, c.tot[x.id] || 0), nm = (act(x.id) || x).name, col = colorC((act(x.id) || x).c); return `<li><span class="rn"><i class="dot" style="--c:${col}"></i>${esc(nm)}</span><span class="rv">${dur(v)}<small> / ${dur(x.goal)}</small></span><span class="bar"><i style="--c:${col};width:${clamp(v / x.goal * 100, 0, 100).toFixed(1)}%"></i></span></li>`; }).join('');
  const pill = ok ? `<span class="pill good">${I.check}Målet nått${diff >= MIN / 2 ? ' · +' + dur(diff) : ''}</span>` : `<span class="pill">${I.down}${dur(-diff)} under målet</span>`;
  return `<article class="wc"><div><h2>Vecka ${c.iw.w}</h2><p class="dates">${esc(fmtSpan(c.span[0], c.span[1]))}</p><div class="tot">${dur(c.total)}</div>${pill}<ul class="rows">${rows}</ul></div>
<div>${colChart({ h: 150, w: W * 0.5, every: 1, cols: cols.map((x, i) => Object.assign(x, { vl: !even && i === bd && dayTot[i] > 0 ? dur(dayTot[i]) : '' })) })}
<p class="bd">${dayTot[bd] > 0 ? (even ? 'Lika mycket alla ' + pos.length + ' pluggdagar: ' + dur(pos[0]) + ' per dag' : 'Bästa dagen: ' + esc(fmtDay(keyDate(keys[bd]))) + ' med ' + dur(dayTot[bd])) : 'Ingen tid loggad den här veckan'}</p>
<div class="wc-a"><button class="btn ghost sm" type="button" data-do="adjweek" data-id="${esc(w.id)}">${I.pm}Justera tid</button><button class="btn ghost sm" type="button" data-do="delweek" data-id="${esc(w.id)}">${I.trash}Ta bort</button></div></div></article>`;
}

/* ---------- view: Avslutade ---------- */
function vAvsl(now) {
  const arch = S.acts.filter(a => a.arch).sort((p, q) => q.arch - p.arch);
  if (!arch.length) return emptyBox('Inga avslutade aktiviteter', 'När en kurs är klar väljer du Avsluta aktiviteten i kursens meny. Då hamnar den här med total tid, snitt per vecka och bästa vecka.', false);
  const cc = curCalc(now);
  return vh('Avslutade', arch.length + (arch.length === 1 ? ' aktivitet' : ' aktiviteter') + ' · statistiken bygger på arkiverade veckor') + `<div class="ag">${arch.map(a => {
    const ws = WEEKS.filter(w => w.acts.some(x => x.id === a.id)), vals = ws.map(w => Math.max(0, wcalc(w).tot[a.id] || 0));
    const total = vals.reduce((s, v) => s + v, 0), n = vals.length, avg = n ? total / n : 0, best = n ? Math.max(...vals) : 0;
    let first = null, last = null;
    for (const w of ws) for (const k in wcalc(w).days) if ((wcalc(w).days[k][a.id] || 0) > 0) { if (!first || k < first) first = k; if (!last || k > last) last = k; }
    const extra = Math.max(0, cc.tot[a.id] || 0), col = color(a), top = Math.max(best, a.goal) * 1.1 || 1;
    return `<article class="ac" style="--c:${col}"><h2><i class="dot"></i>${esc(a.name)}</h2><p class="dates">${first ? esc(fmtSpan(keyDate(first), keyDate(last))) + ' · ' : ''}avslutad ${esc(fmtDay(a.arch))}${a.exam ? ' · tenta ' + esc(examLabel(a)) : ''}</p>
<div class="st"><div><span>Total tid</span><b>${dur(total)}</b></div><div><span>Snitt per vecka</span><b>${dur(avg)}</b><small>mål ${dur(a.goal)}</small></div><div><span>Veckor</span><b>${n}</b></div><div><span>Bästa veckan</span><b>${dur(best)}</b></div></div>
${n ? `<div class="spark" role="img" aria-label="Timmar per vecka: ${esc(vals.map(v => dur(v)).join(', '))}"><i class="sg" style="bottom:${(a.goal / top * 100).toFixed(1)}%"></i>${vals.map(v => `<i style="height:${(v / top * 100).toFixed(1)}%"></i>`).join('')}</div>` : '<p class="ps">Inga arkiverade veckor med den här aktiviteten än.</p>'}
${extra > 0 ? `<p class="ps">+ ${dur(extra)} i pågående vecka, räknas in när veckan arkiveras.</p>` : ''}
<div class="btns"><button class="btn sm" type="button" data-do="unarch" data-id="${a.id}">${I.back}Återaktivera</button><button class="btn ghost sm" type="button" data-do="delact" data-id="${a.id}">${I.trash}Ta bort</button></div></article>`;
  }).join('')}</div>`;
}

/* ---------- render ---------- */
const VIEWS = { vecka: vVecka, kompisar: vKompisar, statistik: vStat, veckor: vVeckor, avslutade: vAvsl };
function focusKey() {
  const f = document.activeElement;
  if (!f || f === document.body || !($('#main').contains(f) || $('#runbar').contains(f))) return null;
  if (f.dataset.do) return `[data-do="${f.dataset.do}"]` + (f.dataset.id ? `[data-id="${CSS.escape(f.dataset.id)}"]` : '') + (f.dataset.n != null ? `[data-n="${f.dataset.n}"]` : '');
  return f.id ? '#' + CSS.escape(f.id) : null;
}
function signature(now) {
  if (!loaded || !S) return 'x';
  const cc = curCalc(now);
  return view + '|' + dayKey(now) + '|' + reached(cc.total, S.goal) + '|' + S.acts.map(a => { const t = cc.tot[a.id] || 0; return a.id + (a.run != null) + reached(t, a.goal) + (a.run != null && now - a.run > 4 * H); }).join(',') + (cc.total - S.goal >= MIN / 2);
}
function countLiveFriends(now) {
  const seen = new Set();
  for (const g of GROUPS) {
    for (const m of g.members) {
      if (!m.isMe && memberMetrics(m, now).running) seen.add(m.userId);
    }
  }
  return seen.size;
}
function updateHeader(now) {
  const liveCount = countLiveFriends(now);
  const kTab = document.querySelector('#tabs a[data-v="kompisar"]');
  if (kTab) kTab.innerHTML = 'Kompisar' + (liveCount > 0 ? `<span class="tab-badge" title="${liveCount} pluggar just nu">${liveCount}</span>` : '');
  const u = cloud.getUser(), prof = cloud.getProfile();
  const dot = $('#acct-dot'), lab = $('#acct-label');
  if (demo) { dot.className = 'acct-dot on'; lab.textContent = 'Exempel'; }
  else if (u) { dot.className = 'acct-dot on'; lab.textContent = (prof && prof.display_name) || (u.email ? u.email.split('@')[0] : 'Konto'); }
  else if (cloudConfigured) { dot.className = 'acct-dot'; lab.textContent = 'Logga in'; }
  else { dot.className = 'acct-dot'; lab.textContent = 'Lokal'; }
}
function render() {
  const now = Date.now(), fk = focusKey();
  hideTip();
  TIPS = [];
  document.querySelectorAll('#tabs a').forEach(a => { if (a.dataset.v === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  updateHeader(now);
  $('#main').innerHTML = loaded && S ? VIEWS[view](now) : `<div class="loading"><p>${loadNote || 'Laddar din tracker …'}</p></div>`;
  banner(); runbar(now);
  $('#foot').textContent = demo
    ? 'Exempeldata · inget sparas'
    : !store ? ''
    : store.kind === 'cloud' ? 'Synkas i molnet till ditt konto · öppen källkod på GitHub.'
    : store.kind === 'local' ? 'Sparas lokalt i den här webbläsaren.' + (cloudConfigured ? ' Logga in för molnsynk & kompisar.' : '')
    : 'Din data kan inte sparas i den här vyn.';
  sig = signature(now); lastDay = dayKey(now);
  if (fk) { const el = document.querySelector(fk); if (el) el.focus({ preventScroll: true }); }
}
function banner() {
  let h = '';
  if (demo) h = `<div class="bn"><div class="wrap"><span>${I.info}Du tittar på exempeldata (inkl. exempelkompisar). Inget du gör här sparas.</span><button class="btn sm pri" type="button" data-do="demo-off">Tillbaka till min tracker</button></div></div>`;
  $('#banner').innerHTML = h;
}
function runbar(now) {
  const rb = $('#runbar'), runs = loaded && S ? S.acts.filter(a => a.run != null) : [], show = runs.length > 0 && view !== 'vecka';
  document.body.classList.toggle('rb', show);
  if (!show) { rb.hidden = true; rb.innerHTML = ''; return; }
  const a = runs[0], col = color(a), cc = curCalc(now);
  rb.hidden = false; rb.style.setProperty('--c', col); rb.style.setProperty('--ci', onInk(col));
  rb.innerHTML = `<i class="pulse"></i><a href="#vecka">${esc(a.name)}${runs.length > 1 ? ' +' + (runs.length - 1) : ''}</a><span class="mono" id="rb-${a.id}">${clock(cc.tot[a.id] || 0)}</span><button class="play" type="button" data-do="toggle" data-id="${a.id}" aria-label="Pausa ${esc(a.name)}">${I.pause}</button>`;
}
const txt = (id, v) => { const el = document.getElementById(id); if (el && el.textContent !== v) el.textContent = v; };
function updateLive(now) {
  if (signature(now) !== sig) { render(); return; }
  const cc = curCalc(now);
  for (const a of S.acts) {
    if (a.run == null) continue;
    const t = Math.max(0, cc.tot[a.id] || 0);
    txt('clk-' + a.id, clock(t)); txt('tdy-' + a.id, dur(cc.today[a.id] || 0)); txt('pas-' + a.id, clock(now - a.run)); txt('pct-' + a.id, pctTxt(t, a.goal));
    txt('rb-' + a.id, clock(t)); txt('lr-' + a.id, dur(now - a.run)); txt('lg-' + a.id, dur(now - a.run));
    if (t - a.goal >= MIN / 2) txt('ov-' + a.id, ' · ' + dur(t - a.goal) + ' över');
  }
  if (view === 'vecka') {
    const b = bandVals(cc, now);
    if (!b.stale) {
      txt('live-total', dur(cc.total)); txt('live-pct', pct(cc.total, S.goal) + ' %'); txt('live-today', dur(cc.td));
      txt('live-left', dur(Math.abs(b.left))); txt('live-pace', dur(b.pace));
      for (const a of S.acts) { const el = document.getElementById('seg-' + a.id); if (el) el.style.width = (Math.max(0, cc.tot[a.id] || 0) / b.track * 100).toFixed(3) + '%'; }
    }
  } else if (view === 'kompisar' && GROUPS.length) {
    const grp = GROUPS.find(g => g.id === activeGroupId) || GROUPS[0];
    for (const m of grp.members) {
      const st = memberMetrics(m, now);
      if (!st.running) continue;
      txt('glive-' + m.userId, clock(st.runMs));
      txt('gwk-' + m.userId, dur(st.weekMs));
      txt('gtdy-' + m.userId, dur(st.todayMs));
      txt('gpct-' + m.userId, pct(st.weekMs, st.goalMs) + ' %');
    }
  }
}
function loop() {
  const now = Date.now();
  if (loaded && S) {
    const anyLive = S.acts.some(a => a.run != null) || (view === 'kompisar' && GROUPS.some(g => g.members.some(m => memberMetrics(m, now).running)));
    if (dayKey(now) !== lastDay) {
      lastDay = dayKey(now);
      autoArchiveIfStale(now).then(did => { if (!did) render(); });
    } else if (anyLive) updateLive(now);
  }
  setTimeout(loop, 1000 - now % 1000 + 8);
}

/* ---------- tooltip, menu, modal, toast ---------- */
function showTip(el) {
  const tip = $('#tip'), html = TIPS[+el.dataset.t];
  if (html == null) return;
  tip.innerHTML = html; tip.hidden = false;
  const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, st = el.querySelector('.cc-st');
  const top0 = st ? st.getBoundingClientRect().top : r.top;
  tip.style.left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px';
  tip.style.top = (top0 - h - 10 < 8 ? Math.min(r.bottom + 8, innerHeight - h - 8) : top0 - h - 10) + 'px';
}
function hideTip() { $('#tip').hidden = true; }
function openMenu(btn, id) {
  const a = act(id);
  if (!a) return;
  const m = $('#menu');
  m.innerHTML = `${a.run != null ? `<button type="button" role="menuitem" data-do="fix" data-id="${id}">${I.pause}Glömde pausa? Ange sluttid</button><hr>` : ''}<button type="button" role="menuitem" data-do="rename" data-id="${id}">${I.edit}Byt namn</button><button type="button" role="menuitem" data-do="goal" data-id="${id}">${I.target}Ändra veckomål</button><button type="button" role="menuitem" data-do="exam" data-id="${id}">${I.cal}${a.exam ? 'Ändra tentadatum' : 'Lägg till tentadatum'}</button><button type="button" role="menuitem" data-do="adjust" data-id="${id}">${I.pm}Justera tid</button><hr><button type="button" role="menuitem" data-do="archive" data-id="${id}">${I.box}Avsluta aktiviteten</button><button type="button" role="menuitem" class="dz" data-do="delact" data-id="${id}">${I.trash}Ta bort</button>`;
  m.hidden = false; menuFor = id;
  const r = btn.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
  m.style.left = clamp(r.right - mw, 8, innerWidth - mw - 8) + 'px';
  m.style.top = Math.max(8, r.bottom + 6 + mh > innerHeight - 8 ? r.top - mh - 6 : r.bottom + 6) + 'px';
  btn.setAttribute('aria-expanded', 'true');
  m.querySelector('button').focus({ preventScroll: true });
}
function closeMenu(refocus) {
  const m = $('#menu');
  if (m.hidden) return;
  m.hidden = true; m.innerHTML = '';
  const b = menuFor && document.querySelector(`[data-do="menu"][data-id="${CSS.escape(menuFor)}"]`);
  if (b) { b.removeAttribute('aria-expanded'); if (refocus) b.focus(); }
  menuFor = null;
}
function modal(o) {
  closeMenu();
  modalFrom = document.activeElement;
  const m = $('#modal');
  m.innerHTML = `<form class="sheet" role="dialog" aria-modal="true" aria-labelledby="m-t" novalidate><h2 id="m-t">${esc(o.title)}</h2>${o.body || ''}<div class="acts"><button type="button" class="btn ghost" data-close>${esc(o.cancel || 'Avbryt')}</button>${o.ok ? `<button type="submit" class="btn ${o.danger ? 'danger' : 'pri'}">${esc(o.ok)}</button>` : ''}</div></form>`;
  m.hidden = false; modalOk = o.onOk || null;
  const f = m.querySelector('form');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const sb = f.querySelector('[type=submit]');
    if (sb) sb.disabled = true;
    const r = modalOk ? await modalOk(f) : true;
    if (r === false) { if (sb) sb.disabled = false; return; }
    closeModal();
  });
  if (o.onOpen) o.onOpen(f);
  const first = f.querySelector('input:not([type=checkbox]),select,textarea') || f.querySelector('[type=submit]') || f.querySelector('button');
  if (first) { first.focus(); if (first.select && first.type !== 'number' && first.type !== 'password') first.select(); }
}
function closeModal() {
  const m = $('#modal');
  if (m.hidden) return;
  m.hidden = true; m.innerHTML = ''; modalOk = null;
  if (modalFrom && document.contains(modalFrom)) modalFrom.focus({ preventScroll: true });
}
const fail = (f, msg) => { f.querySelector('.err').textContent = msg; return false; };
function toast(msg, o = {}) {
  const box = $('#toasts'), el = document.createElement('div'), sp = document.createElement('span');
  el.className = 'toast' + (o.err ? ' err' : ''); sp.textContent = msg; el.append(sp);
  if (o.undo) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Ångra'; b.onclick = () => { el.remove(); o.undo(); }; el.append(b); }
  box.append(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), o.undo ? 9000 : o.err ? 8000 : 3500);
}
function copyText(text, okMsg) {
  try {
    navigator.clipboard.writeText(text).then(() => toast(okMsg), () => prompt('Kopiera:', text));
  } catch (e) {
    prompt('Kopiera:', text);
  }
}

/* ---------- dialogs ---------- */
function dlgAccount() {
  if (demo) { demoOff(); return; }
  if (!cloudConfigured) {
    modal({
      title: 'Molnsynk inte kopplat än',
      cancel: 'Stäng',
      body: `<p>Just nu sparas all din data lokalt i den här webbläsaren.</p><p>Vill du kunna synka mellan mobil/PC och dela en plugggrupp med kompisar, lägger du in <b>SUPABASE_URL</b> och <b>SUPABASE_ANON_KEY</b> i <code>config.js</code> (följ stegen i <code>README.md</code>).</p>`
    });
    return;
  }
  const u = cloud.getUser();
  if (u) {
    const prof = cloud.getProfile() || { display_name: '', share_courses: true };
    modal({
      title: 'Ditt konto',
      ok: 'Spara profil',
      body: `<p>Inloggad som <b style="color:var(--ink)">${esc(u.email || '')}</b></p>
<label class="fld">Visningsnamn för kompisar<input id="f-disp" maxlength="40" value="${esc(prof.display_name || '')}" placeholder="t.ex. Leo"></label>
<label class="chk"><input type="checkbox" id="f-share"${prof.share_courses !== false ? ' checked' : ''}>Visa mina kursnamn i plugggrupper</label>
<p class="err"></p>
<div class="btns" style="margin-top:16px"><button type="button" class="btn ghost sm" id="f-chpw">Byt lösenord</button><button type="button" class="btn danger sm" id="f-logout">${I.exit}Logga ut</button></div>`,
      onOpen: f => {
        f.querySelector('#f-chpw').addEventListener('click', () => dlgNewPassword());
        f.querySelector('#f-logout').addEventListener('click', async () => {
          await cloud.signOut();
          GROUPS = [];
          activeGroupId = null;
          store = localStore();
          closeModal();
          render();
          toast('Utloggad');
        });
      },
      onOk: async f => {
        const name = f.querySelector('#f-disp').value.trim();
        if (!name) return fail(f, 'Skriv ett visningsnamn.');
        try {
          await cloud.updateProfile({ display_name: name, share_courses: f.querySelector('#f-share').checked });
          await cloud.saveSummary(buildSummary(Date.now()));
          updateMyGroupSummaryLocal();
          render();
          toast('Profil sparad');
        } catch (e) {
          return fail(f, e.message || 'Kunde inte spara profilen.');
        }
      }
    });
    return;
  }

  let mode = 'login';
  modal({
    title: 'Logga in',
    ok: 'Logga in',
    body: `${pendingJoin ? `<p class="notice" style="margin-top:6px">Logga in eller skapa konto för att gå med i grupp <b>${esc(pendingJoin)}</b>.</p>` : '<p>Synka mellan dator och mobil och plugga ihop med kompisar.</p>'}
<div class="seg full" role="group" aria-label="Inloggning eller nytt konto"><button type="button" data-amode="login" aria-pressed="true">Logga in</button><button type="button" data-amode="signup" aria-pressed="false">Skapa konto</button></div>
<label class="fld" id="f-name-wrap" hidden>Visningsnamn<input id="f-disp" maxlength="40" autocomplete="name" placeholder="t.ex. Leo"></label>
<label class="fld">E-post<input id="f-email" type="email" autocomplete="email" placeholder="namn@exempel.se"></label>
<label class="fld" id="f-pass-wrap">Lösenord<input id="f-pass" type="password" autocomplete="current-password" placeholder="Minst 6 tecken"></label>
<div id="f-forgot-row" style="margin-top:10px"><button type="button" class="btn ghost sm" id="f-forgot" style="padding:0 8px">Glömt lösenord?</button></div>
<p class="err"></p>`,
    onOpen: f => {
      const sb = f.querySelector('[type=submit]');
      const nw = f.querySelector('#f-name-wrap');
      const pwWrap = f.querySelector('#f-pass-wrap');
      const pw = f.querySelector('#f-pass');
      const fRow = f.querySelector('#f-forgot-row');
      const setMode = next => {
        mode = next;
        f.querySelectorAll('[data-amode]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.amode === mode)));
        nw.hidden = mode !== 'signup';
        pwWrap.hidden = mode === 'reset';
        fRow.hidden = mode !== 'login';
        pw.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
        $('#m-t').textContent = mode === 'signup' ? 'Skapa konto' : mode === 'reset' ? 'Återställ lösenord' : 'Logga in';
        sb.textContent = mode === 'signup' ? 'Skapa konto' : mode === 'reset' ? 'Skicka återställningslänk' : 'Logga in';
        f.querySelector('.err').textContent = '';
      };
      f.querySelectorAll('[data-amode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.amode)));
      f.querySelector('#f-forgot').addEventListener('click', () => setMode('reset'));
    },
    onOk: async f => {
      const email = f.querySelector('#f-email').value.trim();
      const pass = f.querySelector('#f-pass').value;
      const disp = f.querySelector('#f-disp').value.trim();
      if (!email || !email.includes('@')) return fail(f, 'Skriv en giltig e-postadress.');
      if (mode === 'reset') {
        try {
          await cloud.resetPassword(email);
          toast('Återställningslänk skickad till ' + email);
          return true;
        } catch (e) {
          return fail(f, e.message || 'Kunde inte skicka återställningslänk.');
        }
      }
      if (pass.length < 6) return fail(f, 'Lösenordet måste vara minst 6 tecken.');
      try {
        if (mode === 'signup') {
          if (!disp) return fail(f, 'Skriv vad du vill heta i gruppen.');
          const res = await cloud.signUp(email, pass, disp);
          if (res.needsEmailConfirm) {
            toast('Konto skapat! Kolla din e-post för bekräftelselänk.');
            return true;
          }
          await hydrateCloudSession();
          render();
          toast('Välkommen, ' + disp + '!');
          return true;
        } else {
          await cloud.signIn(email, pass);
          await hydrateCloudSession();
          render();
          toast('Inloggad');
          return true;
        }
      } catch (e) {
        return fail(f, e.message || 'Inloggningen misslyckades.');
      }
    }
  });
}

function dlgNewPassword() {
  modal({
    title: 'Välj nytt lösenord',
    ok: 'Spara nytt lösenord',
    body: `<p>Ange ett nytt lösenord för ditt konto (minst 6 tecken).</p>
<label class="fld">Nytt lösenord<input id="f-npw1" type="password" autocomplete="new-password" placeholder="Minst 6 tecken"></label>
<label class="fld">Upprepa lösenord<input id="f-npw2" type="password" autocomplete="new-password" placeholder="Upprepa lösenordet"></label>
<p class="err"></p>`,
    onOk: async f => {
      const p1 = f.querySelector('#f-npw1').value, p2 = f.querySelector('#f-npw2').value;
      if (p1.length < 6) return fail(f, 'Lösenordet måste vara minst 6 tecken.');
      if (p1 !== p2) return fail(f, 'Lösenorden matchar inte.');
      try {
        await cloud.updatePassword(p1);
        toast('Lösenordet är uppdaterat');
      } catch (e) {
        return fail(f, e.message || 'Kunde inte uppdatera lösenordet.');
      }
    }
  });
}

function dlgNewGroup() {
  if (demo) { toast('Lämna exempeldata och logga in för att skapa en egen grupp.'); return; }
  modal({
    title: 'Ny plugggrupp',
    ok: 'Skapa grupp',
    body: `<p>Du får en kort inbjudningskod och en delningslänk att skicka till dina kompisar.</p>
<label class="fld">Gruppnamn<input id="f-gname" maxlength="60" placeholder="t.ex. LTU-gänget"></label><p class="err"></p>`,
    onOk: async f => {
      const name = f.querySelector('#f-gname').value.trim();
      if (!name) return fail(f, 'Skriv ett namn på gruppen.');
      try {
        const g = await cloud.createGroup(name);
        await cloud.saveSummary(buildSummary(Date.now()));
        await refreshGroups(true);
        if (g && g.id) activeGroupId = g.id;
        render();
        toast('Gruppen skapad · kod ' + g.invite_code);
      } catch (e) {
        return fail(f, e.message || 'Kunde inte skapa gruppen.');
      }
    }
  });
}

function dlgJoinGroup(prefill = '') {
  if (demo) { toast('Lämna exempeldata och logga in för att gå med i en grupp.'); return; }
  modal({
    title: 'Gå med i plugggrupp',
    ok: 'Gå med',
    body: `<p>Skriv in inbjudningskoden du fått av en kompis.</p>
<label class="fld">Inbjudningskod<input id="f-code" maxlength="16" class="mono" style="text-transform:uppercase;letter-spacing:.08em" value="${esc(prefill)}" placeholder="t.ex. AB3K9P"></label><p class="err"></p>`,
    onOk: async f => {
      const code = f.querySelector('#f-code').value.trim().toUpperCase();
      if (code.length < 4) return fail(f, 'Skriv in en giltig inbjudningskod.');
      try {
        const g = await cloud.joinGroup(code);
        await cloud.saveSummary(buildSummary(Date.now()));
        await refreshGroups(true);
        if (g && g.id) activeGroupId = g.id;
        render();
        toast('Gick med i ' + g.name);
      } catch (e) {
        return fail(f, e.message || 'Hittade ingen grupp med den koden.');
      }
    }
  });
}

function dlgLeaveGroup(gid) {
  const g = GROUPS.find(x => x.id === gid);
  if (!g) return;
  modal({
    title: 'Lämna ' + g.name + '?',
    ok: 'Lämna gruppen',
    danger: true,
    body: `<p>Du syns inte längre i gruppen och ser inte kompisarnas tider där. Du kan gå med igen senare med inbjudningskoden.</p>`,
    onOk: async () => {
      try {
        await cloud.leaveGroup(gid);
        await refreshGroups(true);
        toast('Lämnade ' + g.name);
      } catch (e) {
        toast(e.message || 'Kunde inte lämna gruppen', { err: true });
      }
    }
  });
}

function dlgAdd() {
  modal({ title: 'Ny aktivitet', ok: 'Lägg till', body: `<p>En kurs eller något annat du vill ta tid på. Den får en egen timer och ett eget veckomål.</p>
<label class="fld">Namn<input id="f-name" maxlength="60" autocomplete="off" placeholder="t.ex. Mekanik"></label>
<div class="two-f"><label class="fld">Veckomål (timmar)<input id="f-goal" type="number" inputmode="decimal" min="0.25" max="168" step="0.25" value="${S.defGoal / H}"></label><label class="fld">Tentadatum (valfritt)<input id="f-date" type="date"></label></div><p class="err"></p>`,
  onOk: f => {
    const name = f.querySelector('#f-name').value.trim(), g = parseH(f.querySelector('#f-goal').value);
    if (!name) return fail(f, 'Skriv ett namn.');
    if (!g) return fail(f, 'Ange ett veckomål mellan 0,25 och 168 timmar.');
    const ex = f.querySelector('#f-date').value;
    S.acts.push({ id: sid('a'), name, goal: g, c: pickColor(), run: null, arch: null, created: Date.now(), exam: DRE.test(ex) ? ex : null, examT: null });
    commit(); location.hash = 'vecka';
  } });
}
function dlgRename(id) {
  const a = act(id);
  if (!a) return;
  modal({ title: 'Byt namn', ok: 'Spara', body: `<label class="fld">Namn<input id="f-name" maxlength="60" autocomplete="off" value="${esc(a.name)}"></label><p class="err"></p>`,
    onOk: f => { const v = f.querySelector('#f-name').value.trim(); if (!v) return fail(f, 'Skriv ett namn.'); const x = act(id); if (x) { x.name = v; commit(); } } });
}
function dlgGoal(id) {
  const a = act(id);
  if (!a) return;
  modal({ title: 'Veckomål för ' + a.name, ok: 'Spara', body: `<label class="fld">Timmar per vecka<input id="f-goal" type="number" inputmode="decimal" min="0.25" max="168" step="0.25" value="${a.goal / H}"></label><p class="err"></p>`,
    onOk: f => { const g = parseH(f.querySelector('#f-goal').value); if (!g) return fail(f, 'Ange mellan 0,25 och 168 timmar.'); const x = act(id); if (x) { x.goal = g; commit(); } } });
}
function dlgExam(id) {
  const a = act(id);
  if (!a) return;
  modal({ title: 'Tentadatum för ' + a.name, ok: 'Spara', body: `<p>Kortet visar en nedräkning till tentadagen.</p>
<div class="two-f"><label class="fld">Datum<input id="f-date" type="date" value="${esc(a.exam || '')}"></label><label class="fld">Tid (valfritt)<input id="f-time" type="time" value="${esc(a.examT || '')}"></label></div>
${a.exam ? '<button type="button" class="btn ghost sm" id="f-clear" style="margin-top:14px">' + I.trash + 'Ta bort tentadatum</button>' : ''}<p class="err"></p>`,
  onOpen: f => { const c = f.querySelector('#f-clear'); if (c) c.addEventListener('click', () => { const x = act(id); if (x) { x.exam = null; x.examT = null; commit(); } closeModal(); }); },
  onOk: f => {
    const v = f.querySelector('#f-date').value, t = f.querySelector('#f-time').value;
    if (!DRE.test(v)) return fail(f, 'Välj ett datum.');
    const x = act(id);
    if (x) { x.exam = v; x.examT = TRE.test(t) ? t : null; commit(); }
  } });
}
function dlgAdjust(id, sign = 1) {
  const a = act(id);
  if (!a) return;
  const now = Date.now(), cc = curCalc(now), base = Math.max(0, cc.tot[a.id] || 0), t0 = sod(now), lw = WEEKS[WEEKS.length - 1];
  const start = Math.max(Math.min(sod(Math.min(S.cur.start, now)), mondayOf(isoWeek(now))), lw ? sod(lw.end) : -Infinity);
  const opts = [];
  for (let t = t0, i = 0; t >= start && i < 21; t = addDays(t, -1), i++) { const k = dayKey(t), have = Math.max(0, (cc.days[k] || {})[a.id] || 0); opts.push(`<option value="${k}" data-have="${have}">${cap(fmtDay(t))}${i === 0 ? ' (idag)' : i === 1 ? ' (igår)' : ''} · ${dur(have)}</option>`); }
  modal({ title: 'Justera tid', ok: 'Spara', body: `<p>${esc(a.name)} · ${dur(base)} hittills den här veckan</p>
<div class="seg full" role="group" aria-label="Lägg till eller ta bort"><button type="button" data-sign="1" aria-pressed="${sign > 0}">Lägg till tid</button><button type="button" data-sign="-1" aria-pressed="${sign < 0}">Ta bort tid</button></div>
<div class="chips">${[15, 30, 45, 60, 90, 120].map(q => `<button type="button" class="chip" data-q="${q}">${q < 60 ? q + ' min' : String(q / 60).replace('.', ',') + ' h'}</button>`).join('')}</div>
<div class="two-f"><label class="fld">Timmar<input id="f-h" type="number" inputmode="numeric" min="0" max="24" step="1" value="0"></label><label class="fld">Minuter<input id="f-m" type="number" inputmode="numeric" min="0" max="59" step="1" value="30"></label></div>
<label class="fld">Dag<select id="f-day">${opts.join('')}</select></label>
<p class="hint" id="f-prev"></p><p class="err"></p>`,
  onOpen: f => {
    let sg = sign;
    const amt = () => (Math.max(0, parseInt(f.querySelector('#f-h').value, 10) || 0) * 60 + Math.max(0, parseInt(f.querySelector('#f-m').value, 10) || 0)) * MIN;
    const upd = () => { const v = amt() * sg; f.querySelector('#f-prev').textContent = v ? 'Veckotiden blir ' + dur(Math.max(0, base + v)) : ''; f.querySelector('.err').textContent = ''; };
    f.querySelectorAll('[data-sign]').forEach(b => b.addEventListener('click', () => { sg = +b.dataset.sign; f.querySelectorAll('[data-sign]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); upd(); }));
    f.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { const q = +b.dataset.q; f.querySelector('#f-h').value = Math.floor(q / 60); f.querySelector('#f-m').value = q % 60; upd(); }));
    f.querySelectorAll('input,select').forEach(x => x.addEventListener('input', upd));
    f._sg = () => sg; f._amt = amt;
    upd();
  },
  onOk: f => {
    const v = f._amt(), sg = f._sg(), sel = f.querySelector('#f-day'), opt = sel.selectedOptions[0];
    if (!v) return fail(f, 'Ange hur mycket tid.');
    if (v > 24 * H) return fail(f, 'Högst 24 timmar åt gången.');
    const have = +(opt && opt.dataset.have || 0);
    if (sg < 0 && v > have + 500) return fail(f, 'Det finns bara ' + dur(have) + ' loggat den dagen. Välj en annan dag eller ett mindre belopp.');
    if (!act(id)) return true;
    S.cur.adj.push({ i: sid('j'), a: id, d: sel.value, m: v * sg, t: Date.now() });
    commit();
    toast((sg > 0 ? 'La till ' : 'Drog av ') + dur(v));
  } });
}
function dlgFixRun(id) {
  const a = act(id);
  if (!a || a.run == null) return;
  const start = a.run, now = Date.now(), elapsed = Math.max(0, now - start);
  const defEnd = start + Math.min(elapsed, elapsed > 2 * H ? 90 * MIN : Math.max(MIN, Math.round(elapsed / 2 / MIN) * MIN));
  const chips = [15, 30, 45, 60, 90, 120, 180].filter(q => q * MIN <= elapsed + 5 * MIN);
  modal({
    title: 'Glömde pausa ' + a.name + '?',
    ok: 'Spara & pausa',
    body: `<p>Passet startade <b>${esc(fmtDay(start))} kl. ${hm(start)}</b> (igång i ${dur(elapsed)}). Välj när du egentligen slutade.</p>
${chips.length ? `<div class="chips">${chips.map(q => `<button type="button" class="chip" data-dur="${q}">${q < 60 ? q + ' min' : String(q / 60).replace('.', ',') + ' h'}</button>`).join('')}</div>` : ''}
<div class="two-f"><label class="fld">Datum<input id="f-ed" type="date" value="${dayKey(defEnd)}"></label><label class="fld">Sluttid<input id="f-et" type="time" value="${hm(defEnd)}"></label></div>
<p class="hint" id="f-fprev"></p>
<div class="btns" style="margin-top:12px"><button type="button" class="btn ghost sm" id="f-drop">${I.trash}Kasta passet helt</button></div>
<p class="err"></p>`,
    onOpen: f => {
      const ed = f.querySelector('#f-ed'), et = f.querySelector('#f-et'), prev = f.querySelector('#f-fprev');
      const getEnd = () => {
        if (!DRE.test(ed.value) || !TRE.test(et.value)) return NaN;
        const [y, mo, d] = ed.value.split('-').map(Number);
        const [hh, mm] = et.value.split(':').map(Number);
        return new Date(y, mo - 1, d, hh, mm, 0, 0).getTime();
      };
      const upd = () => {
        const end = getEnd();
        f.querySelector('.err').textContent = '';
        if (!Number.isFinite(end) || end <= start) prev.textContent = 'Välj en sluttid efter ' + hm(start) + '.';
        else if (end > now + MIN) prev.textContent = 'Sluttiden kan inte ligga i framtiden.';
        else prev.textContent = 'Sparas som ' + hm(start) + '–' + hm(end) + ' (' + dur(end - start) + ') och timern pausas.';
      };
      f.querySelectorAll('[data-dur]').forEach(b => b.addEventListener('click', () => {
        const end = Math.min(now, start + +b.dataset.dur * MIN);
        ed.value = dayKey(end);
        et.value = hm(end);
        upd();
      }));
      ed.addEventListener('input', upd);
      et.addEventListener('input', upd);
      f.querySelector('#f-drop').addEventListener('click', () => {
        const x = act(id);
        if (!x) return;
        const prevRun = x.run;
        x.run = null;
        commit();
        closeModal();
        toast('Passet kastat', { undo: () => { const y = act(id); if (y && y.run == null) { y.run = prevRun; commit(); } } });
      });
      f._getEnd = getEnd;
      upd();
    },
    onOk: f => {
      const end = f._getEnd();
      if (!Number.isFinite(end) || end <= start) return fail(f, 'Välj en sluttid efter ' + hm(start) + '.');
      if (end > Date.now() + MIN) return fail(f, 'Sluttiden kan inte ligga i framtiden.');
      const x = act(id);
      if (!x || x.run == null) return true;
      const clampedEnd = Math.min(end, Date.now());
      const entry = { i: sid('s'), a: x.id, s: x.run, e: clampedEnd };
      if (entry.e - entry.s >= 1000) S.cur.ses.push(entry);
      x.run = null;
      commit();
      toast('Passet sparat (' + dur(entry.e - entry.s) + ') och timern pausad');
    }
  });
}
function dlgArchive(id) {
  const a = act(id);
  if (!a) return;
  modal({ title: 'Avsluta ' + a.name + '?', ok: 'Avsluta aktiviteten', body: `<p>Aktiviteten flyttas till Avslutade, där du ser total tid, snitt per vecka och bästa vecka. Tid som redan loggats den här veckan räknas med när du arkiverar veckan.</p><p>Du kan återaktivera den när som helst.</p>`,
    onOk: () => { const x = act(id); if (!x) return; if (x.run != null) stopRun(x, Date.now()); x.arch = Date.now(); commit(); toast(x.name + ' flyttad till Avslutade', { undo: () => { const y = act(id); if (y) { y.arch = null; commit(); } } }); } });
}
function dlgDelete(id) {
  const a = act(id);
  if (!a) return;
  const t = Math.max(0, curCalc(Date.now()).tot[id] || 0);
  modal({ title: 'Ta bort ' + a.name + '?', ok: 'Ta bort', danger: true, body: `<p>${a.arch ? 'Aktiviteten försvinner från Avslutade.' : t > 0 ? 'Veckans tid för aktiviteten (' + dur(t) + ') raderas också.' : 'Aktiviteten tas bort från veckan.'} Tiden i dina arkiverade veckor finns kvar.</p>`,
    onOk: () => {
      const i = S.acts.findIndex(x => x.id === id);
      if (i < 0) return;
      const x = S.acts.splice(i, 1)[0], ses = S.cur.ses.filter(s => s.a === id), adj = S.cur.adj.filter(j => j.a === id);
      S.cur.ses = S.cur.ses.filter(s => s.a !== id); S.cur.adj = S.cur.adj.filter(j => j.a !== id);
      commit();
      toast(x.name + ' borttagen', { undo: () => { if (act(id)) return; S.acts.splice(Math.min(i, S.acts.length), 0, x); S.cur.ses.push(...ses); S.cur.adj.push(...adj); commit(); } });
    } });
}
function dlgEndWeek() {
  const now0 = Date.now(), C = cutoff(now0), stale = C < now0, now = stale ? C : now0, running = S.acts.some(a => a.run != null);
  const cc = stale ? cutCalc(C) : curCalc(now);
  const iw = bandVals(curCalc(now0), now0).iw, diff = cc.total - S.goal, ok = reached(cc.total, S.goal);
  const list = S.acts.filter(a => !a.arch || (cc.tot[a.id] || 0) > 0);
  modal({ title: 'Arkivera vecka ' + iw.w + '?', ok: 'Arkivera vecka ' + iw.w, body: `<p class="dlg-big">${dur(cc.total)} <span>av ${dur(S.goal)}</span></p>
<p>${cc.total > 0 ? (ok ? 'Veckomålet är nått' + (diff >= MIN / 2 ? ', med ' + dur(diff) + ' över.' : '.') : dur(-diff) + ' under veckomålet.') : 'Veckan har ingen loggad tid. Den sparas ändå som en vecka med 0 h.'}</p>
<ul class="rows">${list.map(a => { const v = Math.max(0, cc.tot[a.id] || 0); return `<li><span class="rn"><i class="dot" style="--c:${color(a)}"></i>${esc(a.name)}</span><span class="rv">${dur(v)}<small> / ${dur(a.goal)}</small></span><span class="bar"><i style="--c:${color(a)};width:${clamp(v / a.goal * 100, 0, 100).toFixed(1)}%"></i></span></li>`; }).join('')}</ul>
<p>Veckan sparas under Veckor och alla timers börjar om från noll.${stale ? ' Tid som loggats efter ' + esc(fmtDay(C - 1)) + ' flyttas till nästa vecka.' : ''}${running ? ' En timer som är igång fortsätter i nästa vecka.' : ''}</p>`,
  onOk: () => endWeek() });
}
function dlgDelWeek(wid) {
  const w = WEEKS.find(x => x.id === wid);
  if (!w) return;
  const c = wcalc(w);
  modal({ title: 'Ta bort vecka ' + c.iw.w + '?', ok: 'Ta bort', danger: true, body: `<p>${esc(fmtSpan(c.span[0], c.span[1]))} · ${dur(c.total)}. Veckan försvinner från statistiken. Du kan ångra direkt efteråt.</p>`, onOk: () => delWeek(wid) });
}
function dlgAdjustWeek(wid) {
  const w = WEEKS.find(x => x.id === wid);
  if (!w) return;
  const c = wcalc(w), mon = mondayOf(c.iw);
  const courseMap = new Map();
  for (const x of w.acts) courseMap.set(x.id, { id: x.id, name: (act(x.id) || x).name, goal: x.goal, c: (act(x.id) || x).c });
  for (const a of S.acts) if (!a.arch && !courseMap.has(a.id)) courseMap.set(a.id, { id: a.id, name: a.name, goal: a.goal, c: a.c });
  const courses = [...courseMap.values()];
  if (!courses.length) { toast('Inga kurser att justera i den här veckan.'); return; }
  const dayOpts = [];
  for (let i = 0; i < 7; i++) {
    const t = addDays(mon, i), k = dayKey(t);
    dayOpts.push(`<option value="${k}">${cap(fmtDay(t))}</option>`);
  }
  modal({
    title: 'Justera tid · Vecka ' + c.iw.w,
    ok: 'Spara',
    body: `<p>Lägg till glömd tid eller dra av tid direkt på vecka ${c.iw.w} – påverkar inte din pågående vecka.</p>
<label class="fld">Kurs<select id="f-wact">${courses.map(x => `<option value="${esc(x.id)}">${esc(x.name)} · ${dur(Math.max(0, c.tot[x.id] || 0))}</option>`).join('')}</select></label>
<div class="seg full" role="group" aria-label="Lägg till eller ta bort"><button type="button" data-sign="1" aria-pressed="true">Lägg till tid</button><button type="button" data-sign="-1" aria-pressed="false">Ta bort tid</button></div>
<div class="chips">${[15, 30, 45, 60, 90, 120].map(q => `<button type="button" class="chip" data-q="${q}">${q < 60 ? q + ' min' : String(q / 60).replace('.', ',') + ' h'}</button>`).join('')}</div>
<div class="two-f"><label class="fld">Timmar<input id="f-h" type="number" inputmode="numeric" min="0" max="24" step="1" value="0"></label><label class="fld">Minuter<input id="f-m" type="number" inputmode="numeric" min="0" max="59" step="1" value="30"></label></div>
<label class="fld">Dag i vecka ${c.iw.w}<select id="f-day">${dayOpts.join('')}</select></label>
<p class="hint" id="f-prev"></p><p class="err"></p>`,
    onOpen: f => {
      let sg = 1;
      const actSel = f.querySelector('#f-wact');
      const amt = () => (Math.max(0, parseInt(f.querySelector('#f-h').value, 10) || 0) * 60 + Math.max(0, parseInt(f.querySelector('#f-m').value, 10) || 0)) * MIN;
      const upd = () => {
        const curMs = Math.max(0, c.tot[actSel.value] || 0), v = amt() * sg;
        f.querySelector('#f-prev').textContent = v ? 'Kurstiden i v' + c.iw.w + ' blir ' + dur(Math.max(0, curMs + v)) : '';
        f.querySelector('.err').textContent = '';
      };
      f.querySelectorAll('[data-sign]').forEach(b => b.addEventListener('click', () => { sg = +b.dataset.sign; f.querySelectorAll('[data-sign]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); upd(); }));
      f.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { const q = +b.dataset.q; f.querySelector('#f-h').value = Math.floor(q / 60); f.querySelector('#f-m').value = q % 60; upd(); }));
      f.querySelectorAll('input,select').forEach(x => x.addEventListener('input', upd));
      f._sg = () => sg; f._amt = amt;
      upd();
    },
    onOk: async f => {
      const v = f._amt(), sg = f._sg(), aid = f.querySelector('#f-wact').value, d = f.querySelector('#f-day').value;
      if (!v) return fail(f, 'Ange hur mycket tid.');
      if (v > 24 * H) return fail(f, 'Högst 24 timmar åt gången.');
      const curMs = Math.max(0, c.tot[aid] || 0);
      if (sg < 0 && v > curMs + 500) return fail(f, 'Kursen har bara ' + dur(curMs) + ' i vecka ' + c.iw.w + '.');
      if (!w.acts.some(x => x.id === aid)) {
        const meta = courseMap.get(aid);
        w.acts.push({ id: meta.id, name: meta.name, goal: meta.goal, c: meta.c, ms: 0 });
      }
      if (!w.ses.length && !w.adj.length) {
        // Bevara eventuella äldre sammanfattningsveckor som justeringar innan ny läggs till
        for (const x of w.acts) if (x.ms > 0) w.adj.push({ i: sid('j'), a: x.id, d: dayKey(mon), m: x.ms, t: mon });
      }
      w.adj.push({ i: sid('j'), a: aid, d, m: v * sg, t: Date.now() });
      WC.delete(w);
      const nc = wcalc(w);
      for (const x of w.acts) x.ms = Math.max(0, nc.tot[x.id] || 0);
      try { await P().saveWeek(w.id, weekBody(w)); } catch (e) { saveErr(e); return false; }
      render();
      toast('Vecka ' + c.iw.w + ' uppdaterad (' + (sg > 0 ? '+' : '−') + dur(v) + ')');
    }
  });
}
function dlgSettings() {
  const kind = demo ? 'demo' : store ? store.kind : '';
  const where = {
    cloud: 'Din data sparas i molnet på ditt konto och synkas mellan dator och mobil.',
    local: 'Din data sparas lokalt i den här webbläsaren.' + (cloudConfigured ? ' Logga in för molnsynk & kompisgrupper.' : ''),
    mem: 'Din data kan inte sparas i den här vyn och försvinner när sidan stängs.',
    demo: 'Du tittar på exempeldata. Inget sparas.'
  }[kind] || '';
  modal({ title: 'Inställningar', ok: 'Spara', body: `<p>Veckomålet totalt är <b style="color:var(--ink)">${dur(S.goal)}</b>, summan av de aktiva kursernas veckomål. Det ändras automatiskt när du ändrar, lägger till eller avslutar en kurs.</p><label class="fld">Mål för nya kurser (h)<input id="f-def" type="number" inputmode="decimal" min="0.25" max="168" step="0.25" value="${S.defGoal / H}"></label>
<label class="fld">Takten räknas på<select id="f-days"><option value="5"${S.days !== 7 ? ' selected' : ''}>Vardagar, måndag–fredag</option><option value="7"${S.days === 7 ? ' selected' : ''}>Alla veckans sju dagar</option></select></label>
<label class="chk"><input type="checkbox" id="f-single"${S.single ? ' checked' : ''}>Bara en timer igång åt gången</label><p class="err"></p>
<h3 class="sh">Data och backup</h3><p>${esc(where)} Veckor arkiveras automatiskt varje måndag kl. 00:00.</p>
<div class="btns"><button type="button" class="btn sm" id="f-copy">Kopiera backup</button><button type="button" class="btn ghost sm" id="f-imp">Återställ backup</button>${demo ? `<button type="button" class="btn ghost sm" data-do="demo-off">Lämna exemplet</button>` : `<button type="button" class="btn ghost sm" data-do="demo-on">Visa exempeldata</button>`}</div><div id="f-io"></div>`,
  onOpen: f => {
    const io = f.querySelector('#f-io');
    const dump = () => JSON.stringify({ app: 'pluggtracker', v: 1, exported: new Date().toISOString(), state: S, weeks: WEEKS.map(w => Object.assign({ id: w.id }, weekBody(w))) });
    f.querySelector('#f-copy').addEventListener('click', () => {
      const s = dump();
      const show = () => { io.innerHTML = `<label class="fld">Markera allt och kopiera<textarea id="f-dump" readonly></textarea></label>`; const ta = io.querySelector('textarea'); ta.value = s; ta.focus(); ta.select(); };
      try { navigator.clipboard.writeText(s).then(() => toast('Backup kopierad. Spara den i t.ex. en anteckning.'), show); } catch (e) { show(); }
    });
    f.querySelector('#f-imp').addEventListener('click', () => {
      io.innerHTML = `<label class="fld">Klistra in en backup<textarea id="f-in" placeholder='{"app":"pluggtracker", …}'></textarea></label><p class="err" id="f-ie"></p><button type="button" class="btn danger sm" id="f-do">Ersätt all data med backupen</button>`;
      io.querySelector('#f-do').addEventListener('click', async () => {
        let x = null;
        try { x = JSON.parse(io.querySelector('#f-in').value); } catch (e) { x = null; }
        if (!x || x.app !== 'pluggtracker' || !x.state) { io.querySelector('#f-ie').textContent = 'Det där ser inte ut som en backup från Pluggtracker.'; return; }
        if (demo) demoOff();
        const ns = normState(x.state), nw = (Array.isArray(x.weeks) ? x.weeks : []).map(w => normWeek(w && /^w-[A-Za-z0-9_-]{1,40}$/.test(w.id) ? w.id : 'w-' + sid(), w)).filter(Boolean).sort(byEnd);
        try {
          for (const w of nw) await P().saveWeek(w.id, weekBody(w));
          for (const w of WEEKS) if (!nw.some(y => y.id === w.id)) await P().deleteWeek(w.id);
        } catch (e) { saveErr(e); return; }
        S = ns; WEEKS = nw;
        commit(); closeModal(); toast('Backupen är återställd');
      });
    });
  },
  onOk: f => {
    const d = parseH(f.querySelector('#f-def').value);
    if (!d) return fail(f, 'Målet för nya kurser måste vara mellan 0,25 och 168 timmar.');
    S.defGoal = d; S.single = f.querySelector('#f-single').checked; S.days = f.querySelector('#f-days').value === '7' ? 7 : 5;
    commit();
  } });
}

/* ---------- demo ---------- */
function makeDemo() {
  let seed = 4721;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, now = Date.now();
  const thisMon = addDays(sod(now), -wdi(new Date(now)));
  const A = [['demoA', 'Mekanik', 0], ['demoB', 'Termodynamik', 1], ['demoC', 'Linjär algebra', 2], ['demoD', 'Programmering', 3]].map(([id, name, c]) => ({ id, name, goal: 20 * H, c, run: null, arch: null, created: 0 }));
  const wts = [1.25, 1.2, 1.1, 1.15, 0.95, 0.45, 0.6], wsum = wts.reduce((s, v) => s + v, 0);
  function gen(mon, cs, f, nd, limit) {
    const out = [];
    for (let d = 0; d < nd; d++) {
      const day = addDays(mon, d), end = day + 22.5 * H;
      let t = day + (8 + (d >= 5 ? 2 : 0)) * H + Math.floor(rnd() * 50) * MIN, turn = Math.floor(rnd() * 2), g = 0;
      const plan = cs.map(a => ({ a, left: a.goal * f / wsum * wts[d] * (0.7 + rnd() * 0.6) }));
      while (plan.some(p => p.left > 10 * MIN) && g++ < 30) {
        const p = plan[turn++ % plan.length];
        if (p.left <= 10 * MIN) continue;
        const len = Math.round(Math.min(p.left, (40 + rnd() * 80) * MIN) / MIN) * MIN;
        if (t + len > end || (limit && t + len > limit)) break;
        out.push({ i: 'ds' + day.toString(36) + out.length, a: p.a.id, s: t, e: t + len });
        p.left -= len; t += len + Math.round(10 + rnd() * 45 + (rnd() < 0.25 ? 60 : 0)) * MIN;
      }
    }
    return out;
  }
  const F = [0.9, 1.05, 0.95, 1.12, 0.62, 1.0, 0.88, 1.02, 1.18, 0.97, 0.66, 1.06], W = [];
  let prev = addDays(thisMon, -84) - 3 * H;
  for (let k = 12; k >= 1; k--) {
    const mon = addDays(thisMon, -7 * k), cs = k > 6 ? [A[2], A[3]] : [A[0], A[1]], ses = gen(mon, cs, F[12 - k], 7), end = addDays(mon, 6) + 21.5 * H;
    const tot = sumActs(daysOf(ses, [], [], 0));
    W.push(normWeek('w-demo' + k, { start: prev, end, goal: 40 * H, acts: cs.map(a => ({ id: a.id, name: a.name, goal: a.goal, c: a.c, ms: tot[a.id] || 0 })), ses, adj: [] }));
    prev = end;
    if (k === 7) { A[2].arch = end; A[3].arch = end; }
  }
  const ses = gen(thisMon, [A[0], A[1]], 1, wdi(new Date(now)) + 1, now - 35 * MIN);
  A[0].run = now - 27 * MIN;
  const demoS = normState({ goal: 40 * H, defGoal: 20 * H, single: true, acts: A, cur: { start: prev, ses, adj: [{ i: 'dj1', a: 'demoB', d: dayKey(thisMon), m: 45 * MIN, t: thisMon + 20 * H }] } });

  const iw = isoWeek(now), wk = isoKey(iw), tk = dayKey(now);
  const myDays = daysOf(demoS.cur.ses, demoS.cur.adj, [], now);
  const myTot = sumActs(myDays), myTd = myDays[tk] || {};
  const demoGroups = [{
    id: 'demo-g1',
    name: 'Plugggruppen (exempel)',
    inviteCode: 'DEMO26',
    members: [
      {
        userId: 'demo-me', isMe: true, name: 'Du', shareCourses: true,
        summary: {
          week_key: wk, week_label: iw.w, goal_ms: 40 * H,
          base_week_ms: (myTot.demoA || 0) + (myTot.demoB || 0),
          base_today_ms: (myTd.demoA || 0) + (myTd.demoB || 0),
          today_key: tk, running_since: A[0].run, running_course: A[0].name, running_color: 0,
          courses: [{ name: A[0].name, c: 0, ms: myTot.demoA || 0, run: A[0].run }, { name: A[1].name, c: 1, ms: myTot.demoB || 0, run: null }]
        }
      },
      {
        userId: 'demo-f1', isMe: false, name: 'Anna', shareCourses: true,
        summary: {
          week_key: wk, week_label: iw.w, goal_ms: 35 * H,
          base_week_ms: 28.5 * H, base_today_ms: 4.2 * H, today_key: tk,
          running_since: now - 52 * MIN, running_course: 'Termodynamik', running_color: 1,
          courses: [{ name: 'Mekanik', c: 0, ms: 13.5 * H, run: null }, { name: 'Termodynamik', c: 1, ms: 15 * H, run: now - 52 * MIN }]
        }
      },
      {
        userId: 'demo-f2', isMe: false, name: 'Erik', shareCourses: true,
        summary: {
          week_key: wk, week_label: iw.w, goal_ms: 40 * H,
          base_week_ms: 41.25 * H, base_today_ms: 5.5 * H, today_key: tk,
          running_since: null, running_course: null, running_color: 2,
          courses: [{ name: 'Mekanik', c: 2, ms: 21.25 * H, run: null }, { name: 'Termodynamik', c: 4, ms: 20 * H, run: null }]
        }
      },
      {
        userId: 'demo-f3', isMe: false, name: 'Sara', shareCourses: false,
        summary: {
          week_key: wk, week_label: iw.w, goal_ms: 30 * H,
          base_week_ms: 19.5 * H, base_today_ms: 2.5 * H, today_key: tk,
          running_since: now - 14 * MIN, running_course: null, running_color: 3,
          courses: []
        }
      }
    ]
  }];

  return { S: demoS, W: W.filter(Boolean), G: demoGroups };
}
function demoOn() {
  if (demo || !S) return;
  closeModal();
  demo = { S, W: WEEKS, G: GROUPS, gid: activeGroupId };
  const d = makeDemo();
  S = d.S; WEEKS = d.W; GROUPS = d.G; activeGroupId = d.G[0].id;
  render(); scrollTo(0, 0);
}
function demoOff() {
  if (!demo) return;
  closeModal();
  S = demo.S; WEEKS = demo.W; GROUPS = demo.G; activeGroupId = demo.gid;
  demo = null;
  render();
}

/* ---------- events ---------- */
const ACTIONS = {
  toggle: id => toggle(id),
  menu: (id, t) => { if (menuFor === id) closeMenu(); else openMenu(t, id); },
  account: () => dlgAccount(),
  'new-group': () => dlgNewGroup(),
  'join-group': () => dlgJoinGroup(),
  'leave-group': id => dlgLeaveGroup(id),
  'sel-group': id => { activeGroupId = id; render(); },
  gsort: id => { groupSort = id === 'pct' ? 'pct' : 'time'; render(); },
  'copy-code': code => copyText(code, 'Koden ' + code + ' kopierad'),
  'share-invite': gid => {
    const grp = GROUPS.find(g => g.id === gid) || GROUPS[0];
    if (!grp) return;
    const url = location.origin + location.pathname + '#join=' + grp.inviteCode;
    const text = 'Gå med i vår plugggrupp "' + grp.name + '" på Pluggtracker! Kod: ' + grp.inviteCode;
    if (navigator.share) {
      navigator.share({ title: 'Pluggtracker · ' + grp.name, text, url }).catch(e => {
        if (e && e.name !== 'AbortError') copyText(url, 'Inbjudningslänk kopierad (' + grp.inviteCode + ')');
      });
    } else {
      copyText(url, 'Inbjudningslänk kopierad – skicka den till kompisarna!');
    }
  },
  add: () => dlgAdd(), rename: id => dlgRename(id), goal: id => dlgGoal(id), adjust: id => dlgAdjust(id), exam: id => dlgExam(id),
  archive: id => dlgArchive(id), delact: id => dlgDelete(id), endweek: () => dlgEndWeek(),
  unarch: id => { const a = act(id); if (!a) return; a.arch = null; commit(); toast(a.name + ' är aktiv igen'); },
  delweek: id => dlgDelWeek(id), adjweek: id => dlgAdjustWeek(id),
  range: (id, t) => { range = +t.dataset.n; render(); },
  delentry: (id, t) => delEntry(t.dataset.k, id),
  settings: () => dlgSettings(), morew: () => { allWeeks = true; render(); }, 'demo-on': () => demoOn(), 'demo-off': () => demoOff(),
  fix: id => dlgFixRun(id)
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-do]');
  if (!e.target.closest('#menu') && !(t && t.dataset.do === 'menu')) closeMenu();
  if (e.target.closest('#modal') && (e.target.id === 'modal' || e.target.closest('[data-close]'))) { closeModal(); return; }
  if (!t || !loaded || !S) return;
  if (t.closest('#menu')) closeMenu();
  const fn = ACTIONS[t.dataset.do];
  if (fn) { e.preventDefault(); fn(t.dataset.id, t); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('#menu').hidden) closeMenu(true); else closeModal(); hideTip(); return; }
  const m = $('#menu');
  if (!m.hidden && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); const bs = [...m.querySelectorAll('button')], i = bs.indexOf(document.activeElement); bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus(); }
  if (e.key === 'Tab' && !$('#modal').hidden) {
    const fs = [...$('#modal').querySelectorAll('button:not([disabled]),input,select,textarea')];
    if (!fs.length) return;
    if (e.shiftKey && document.activeElement === fs[0]) { e.preventDefault(); fs[fs.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === fs[fs.length - 1]) { e.preventDefault(); fs[0].focus(); }
  }
});
document.addEventListener('pointerover', e => { const b = e.target.closest && e.target.closest('[data-t]'); if (b) showTip(b); });
document.addEventListener('pointerout', e => { const b = e.target.closest && e.target.closest('[data-t]'); if (b && !(e.relatedTarget && b.contains(e.relatedTarget))) hideTip(); });
document.addEventListener('focusin', e => { const b = e.target.closest && e.target.closest('[data-t]'); if (b) showTip(b); });
document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('[data-t]')) hideTip(); });
document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('log')) logOpen = e.target.open; }, true);
addEventListener('scroll', () => { hideTip(); closeMenu(); }, { passive: true });

function handleHash() {
  const h = location.hash.slice(1);
  if (h.startsWith('join=')) {
    const code = h.slice(5).trim().toUpperCase();
    view = 'kompisar';
    if (code) {
      if (loaded && cloud.getUser()) {
        dlgJoinGroup(code);
      } else {
        pendingJoin = code;
        if (loaded && cloudConfigured) dlgAccount();
      }
    }
    return true;
  }
  if (VIEWS[h] && h !== view) { view = h; closeMenu(); return true; }
  return false;
}
addEventListener('hashchange', () => { if (handleHash()) { render(); scrollTo(0, 0); } });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  autoArchiveIfStale();
  if (cloud.getUser()) refreshGroups(true);
});
let rw = 0, rt = null;
const ro = new ResizeObserver(() => { const w = $('#main').clientWidth; if (Math.abs(w - rw) > 40 && view !== 'vecka') { clearTimeout(rt); rt = setTimeout(render, 150); } rw = w; });
ro.observe($('#main'));

(async () => {
  handleHash();
  store = localStore();
  render();
  if (cloudConfigured) {
    try {
      const res = await cloud.init(
        async user => { if (user) { await hydrateCloudSession(); render(); } },
        () => { loaded = true; render(); dlgNewPassword(); }
      );
      if (res.user) await hydrateCloudSession();
    } catch (e) {
      toast('Kunde inte nå molnet – kör lokalt tills vidare.', { err: true });
    }
  }
  loaded = true;
  await autoArchiveIfStale();
  render();
  if (pendingJoin && cloudConfigured && !cloud.getUser()) dlgAccount();
  loop();
})();
