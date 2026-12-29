/* SOAP Note Lab · storage. One small tree API, two back ends:
   demo = this browser only; live = Firebase Authentication + Realtime Database over REST. */
(function () { 'use strict';
var CFG = window.SOAPLAB, C = window.SLCore, mem = {};
var LS = { get: function (k) { try { var v = localStorage.getItem(k); return v == null ? (mem[k] || null) : v; } catch (e) { return mem[k] || null; } }, set: function (k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) {} }, del: function (k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) {} } };
function walk(o, p) { p = p.split('/'); for (var i = 0; i < p.length && o != null; i++) o = o[p[i]]; return o === undefined ? null : o; }
function put(o, p, v) { p = p.split('/'); var l = p.pop(); p.forEach(function (x) { if (typeof o[x] !== 'object' || o[x] === null) o[x] = {}; o = o[x]; }); if (v === null) delete o[l]; else o[l] = v; }
function copy(v) { return v == null ? null : JSON.parse(JSON.stringify(v)); }

/* ---------- demo ---------- */
function Demo(pack) {
  var KEY = 'soaplab-demo-v1', d = null, me = null;
  function save() { LS.set(KEY, JSON.stringify(d)); }
  function load() { try { d = JSON.parse(LS.get(KEY)); } catch (e) {} if (!d || !d.users) { d = seed(pack); save(); } }
  load();
  return { demo: true,
    init: function () { var r = LS.get('soaplab-demo-user'); return Promise.resolve(r ? as(r) : null); },
    enter: function (r) { LS.set('soaplab-demo-user', r); return Promise.resolve(as(r)); },
    signOut: function () { LS.del('soaplab-demo-user'); me = null; return Promise.resolve(); },
    get: function (p) { var top = p.split('/')[0]; if (top === 'index') { var ix = Object.assign({}, pack.index, d.index || {}); Object.keys(ix).forEach(function (k) { ix[k] = Object.assign({ ok: false }, ix[k], (d.ok || {})[k] ? { ok: true } : {}); }); return Promise.resolve(copy(walk({ index: ix }, p))); }
      var v = walk(d, p); if (v == null && (top === 'content' || top === 'keys')) v = walk(pack, p); return Promise.resolve(copy(v)); },
    put: function (p, v) { put(d, p, copy(v)); save(); return Promise.resolve(); },
    patch: function (p, o) { Object.keys(o).forEach(function (k) { put(d, p + '/' + k, copy(o[k])); }); save(); return Promise.resolve(); },
    approve: function (ids, on) { d.ok = d.ok || {}; ids.forEach(function (i) { if (on) d.ok[i] = Date.now(); else delete d.ok[i]; }); save(); return Promise.resolve(); },
    evaluate: async function (uid, id, rev) { var sub = await this.get('subs/' + uid + '/' + id + '/' + rev), c = await this.get('content/' + id), k = await this.get('keys/' + id), s = JSON.parse(sub.json), ai = null, note = null;
      var rub = C.evaluate(sub.kind, s, c, k);
      if (window.SOAPLAB_AI && (sub.kind === 'case' || sub.kind === 'free')) { try { var text = C.noteText(s.note); ai = C.checkAI(await window.SOAPLAB_AI(C.aiPrompt(text, c, k, Math.random().toString(36).slice(2, 10))), text); if (!ai) note = 'AI review came back incomplete. Your rubric check is complete; you can try again.'; } catch (e) { note = 'AI review did not run (' + (e && e.code || 'unavailable') + '). Your rubric check is complete.'; } }
      else if (sub.kind === 'case' || sub.kind === 'free') note = 'AI review is not connected in this demo. This is the automatic rubric check only.';
      var old = await this.get('grades/' + uid + '/' + id + '/' + rev), g = Object.assign(C.combine(rub, ai), { kind: sub.kind, at: Date.now(), note: note, final: old && old.final || null }); await this.put('grades/' + uid + '/' + id + '/' + rev, g); return g; },
    reset: function () { d = seed(pack); save(); return Promise.resolve(); } };
  function as(r) { me = r === 'staff' ? { uid: 'demo-preceptor', name: 'Demo Preceptor', staff: true } : { uid: 'demo-student', name: 'Demo Student', cohort: 'fall', staff: false }; return me; }
}
/* Fictional students. Their notes are cut-down model notes, scored by the same engine a real note goes through. */
function seed(pack) {
  var now = Date.now(), D = 864e5, t = { cohorts: { fall: { name: 'Internal medicine, block A', uni: 'Sample University', start: '', end: '' }, urgent: { name: 'Urgent care, block B', uni: 'Example College', start: '', end: '' } }, invites: { 'DEMO-2026': { cohort: 'fall', active: true, at: now } }, users: {}, subs: {}, grades: {}, progress: {}, assign: {}, ok: {}, release: {} };
  var cs = Object.keys(pack.index).filter(function (i) { return pack.index[i].k === 'case'; });
  function u(id, n, c) { t.users[id] = { name: n, email: id + '@example.edu', cohort: c, invite: 'DEMO-2026', at: now - 40 * D }; }
  u('demo-student', 'Demo Student', 'fall'); u('demo-a', 'Sample Student A', 'fall'); u('demo-b', 'Sample Student B', 'fall'); u('demo-c', 'Sample Student C', 'urgent');
  function add(uid, id, rev, drop, days, extra) { if (cs.indexOf(id) < 0) return; var c = pack.content[id], k = pack.keys[id], n = Object.assign(C.modelNote(c, k)), cut = function (s, f) { var a = String(s).split(/(?<=[.;\n])\s*/); return a.slice(0, Math.max(1, Math.ceil(a.length * f))).join(' '); };
    var keep = [1, .8, .6, .4, .2][drop]; ['hpi', 'pe', 'as', 'plan', 'edu', 'rp'].forEach(function (f) { n[f] = cut(n[f], keep); }); if (drop > 1) n.as = cut(n.as, .5); if (drop > 2) { n.edu = ''; n.dx = ''; } if (drop > 3) { n.rp = ''; n.fu = 'PRN'; }
    Object.assign(n, extra || {});
    var at = now - days * D, s = { note: n, mode: 'guided' }; put(t, 'subs/' + uid + '/' + id + '/' + rev, { at: at, kind: 'case', prev: rev === 'r1' ? null : 'r' + (+rev[1] - 1), json: JSON.stringify(s) }); put(t, 'grades/' + uid + '/' + id + '/' + rev, Object.assign(C.combine(C.evaluate('case', s, c, k), null), { kind: 'case', at: at, note: 'Sample data', final: null })); }
  var pick = function (i) { return cs[i % cs.length]; }, w = ['pul-01', 'id-01', 'car-02', 'msk-02', 'gi-02', 'id-05'].map(function (x, i) { return cs.indexOf(x) >= 0 ? x : pick(i); });
  add('demo-a', w[0], 'r1', 4, 30); add('demo-a', w[0], 'r2', 2, 29); add('demo-a', w[1], 'r1', 3, 22, { plan: 'Ciprofloxacin 500 mg PO twice daily for 7 days.' }); add('demo-a', w[1], 'r2', 1, 21); add('demo-a', w[2], 'r1', 2, 12); add('demo-a', w[3], 'r1', 1, 5);
  add('demo-b', w[0], 'r1', 4, 28); add('demo-b', w[1], 'r1', 4, 18); add('demo-b', w[3], 'r1', 3, 6); add('demo-c', w[0], 'r1', 2, 15); add('demo-c', w[4], 'r1', 1, 4);
  t.assign.fall = {}; [w[0], w[1]].forEach(function (id, i) { t.assign.fall['d' + i] = { id: id, due: new Date(now + (3 + i * 4) * D).toISOString().slice(0, 10), note: '', at: now }; });
  return t;
}

/* ---------- live ---------- */
function Live() {
  var F = CFG.firebase, S = null, KEY = 'soaplab-session', AU = CFG.authURL || 'https://identitytoolkit.googleapis.com/v1/accounts:', TK = CFG.tokenURL || 'https://securetoken.googleapis.com/v1/token';
  var MSG = { EMAIL_EXISTS: 'An account with this email already exists. Sign in instead.', INVALID_LOGIN_CREDENTIALS: 'Email or password is incorrect.', EMAIL_NOT_FOUND: 'Email or password is incorrect.', INVALID_PASSWORD: 'Email or password is incorrect.', WEAK_PASSWORD: 'Use at least 8 characters.', TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many attempts. Wait a few minutes.', OPERATION_NOT_ALLOWED: 'Email sign-in is not turned on in Firebase yet. See SETUP.md, step 1.', INVALID_EMAIL: 'Check the email address.', USER_DISABLED: 'This account is turned off. Contact your preceptor.' };
  async function net(u, o) { try { return await fetch(u, o); } catch (e) { throw new Error('No connection. Check your internet and try again.'); } }
  async function auth(a, b) { var r = await net(AU + a + '?key=' + F.apiKey, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }), j = await r.json(); if (!r.ok) { var c = String(j.error && j.error.message || '').split(' ')[0]; throw new Error(MSG[c] || 'Sign-in did not work. Try again.'); } return j; }
  function keep(j) { S = { uid: j.localId || j.user_id, id: j.idToken || j.id_token, re: j.refreshToken || j.refresh_token, exp: Date.now() + (+(j.expiresIn || j.expires_in) - 120) * 1000 }; LS.set(KEY, JSON.stringify(S)); }
  async function token() { if (!S) throw new Error('Please sign in.'); if (Date.now() > S.exp) { var r = await net(TK + '?key=' + F.apiKey, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(S.re) }); if (!r.ok) { S = null; LS.del(KEY); throw new Error('Your session ended. Please sign in again.'); } keep(await r.json()); } return S.id; }
  async function db(p, m, v) { var r = await net(F.databaseURL + '/soap/' + p.split('/').map(encodeURIComponent).join('/') + '.json?auth=' + await token(), { method: m || 'GET', body: v === undefined ? undefined : JSON.stringify(v) }); if (r.status === 401 || r.status === 403) { var e = new Error('You do not have access to this.'); e.denied = true; throw e; } if (!r.ok) throw new Error('Could not save or load. Try again.'); return r.json(); }
  async function who() { if (await db('staff/' + S.uid) === true) return { uid: S.uid, name: 'Preceptor', staff: true }; var u = await db('users/' + S.uid); return u ? { uid: S.uid, name: u.name, cohort: u.cohort, staff: false } : { uid: S.uid, name: '', pending: true }; }
  return { demo: false,
    init: async function () { try { S = JSON.parse(LS.get(KEY)); } catch (e) {} if (!S) return null; try { return await who(); } catch (e) { if (!S) return null; throw e; } },
    signIn: async function (e, p) { keep(await auth('signInWithPassword', { email: e, password: p, returnSecureToken: true })); return who(); },
    signUp: async function (n, e, p, code) { keep(await auth('signUp', { email: e, password: p, returnSecureToken: true })); return this.join(n, e, code); },
    join: async function (n, e, code) { code = code.trim().toUpperCase(); if (!/^[A-Z0-9-]{4,40}$/.test(code)) throw new Error('That invitation code is not valid.'); var i = await db('invites/' + code); if (!i || !i.active) { var x = new Error('That invitation code is not active. Ask your preceptor for a new one.'); x.join = true; throw x; } await db('users/' + S.uid, 'PUT', { name: n, email: e, cohort: i.cohort, invite: code, at: Date.now() }); return who(); },
    reset: function (e) { return auth('sendOobCode', { requestType: 'PASSWORD_RESET', email: e }); },
    signOut: function () { S = null; LS.del(KEY); return Promise.resolve(); },
    get: function (p) { return db(p); }, put: function (p, v) { if (/^subs\//.test(p) && v) v = Object.assign({}, v, { at: { '.sv': 'timestamp' } }); return v === null ? db(p, 'DELETE') : db(p, 'PUT', v); },
    patch: function (p, o) { return db(p, 'PATCH', o); },
    approve: async function (ids, on) { for (var i = 0; i < ids.length; i++) { await db('index/' + ids[i] + '/ok', 'PUT', !!on); await db('index/' + ids[i] + '/okAt', 'PUT', on ? Date.now() : 0); } },
    canGrade: function () { return !!CFG.server; },
    evaluate: async function (uid, id, rev) {
      if (CFG.server) { var r = await net(CFG.server.replace(/\/$/, '') + '/evaluate', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + await token() }, body: JSON.stringify({ uid: uid, id: id, rev: rev }) }), j = await r.json().catch(function () { return {}; }); if (!r.ok) throw new Error(j.error || 'The grading server did not answer. Your work is saved.'); return j; }
      /* No server yet: a signed-in preceptor may run the rubric here, because only staff can read answer keys and write grades. */
      var sub = await db('subs/' + uid + '/' + id + '/' + rev), a = await Promise.all([db('content/' + id), db('keys/' + id), db('grades/' + uid + '/' + id + '/' + rev)]), g = Object.assign(C.combine(C.evaluate(sub.kind, JSON.parse(sub.json), a[0], a[1]), null), { kind: sub.kind, at: Date.now(), note: 'Rubric check run by preceptor', final: a[2] && a[2].final || null }); await db('grades/' + uid + '/' + id + '/' + rev, 'PUT', g); return g; } };
}
window.SLStore = { LS: LS, make: function (pack) { return CFG.mode === 'live' ? Live() : Demo(pack); } };
})();
