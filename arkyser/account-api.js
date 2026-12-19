// Talks to the sign-in service and the saved path. No page code, so it can be tested on its own
// (tests/account_api.test.js). There are no passwords: people sign in with a code sent by email.
(function (root) {
  "use strict";
  var SESSION = "arkyser-session", SYNC = "arkyser-path-sync", PATH = "starter-pathway-v2";

  // Closed unless everything is there and the key is the public kind.
  function open(c) {
    return !!c && (/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(c.url) || /^http:\/\/127\.0\.0\.1:\d+$/.test(c.url)) &&
      /^sb_publishable_[\w-]+$/.test(c.key) && /^[^\s@<>"?&]+@[^\s@<>"?&]+\.[^\s@<>"?&]+$/.test(c.contact);
  }
  function fail(kind) { var e = new Error(kind); e.kind = kind; return e; }
  function plain(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  // The same text for the same content, whatever order the parts are in.
  function canon(x) {
    if (Array.isArray(x)) { return "[" + x.map(canon).join(",") + "]"; }
    if (plain(x)) { return "{" + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ":" + canon(x[k]); }).join(",") + "}"; }
    return JSON.stringify(x === undefined ? null : x);
  }
  function some(x) { return plain(x) && Object.keys(x).some(function (k) { return !!x[k]; }); }
  function empty(p) {
    return !plain(p) || !(some(p.answers) || some(p.swaps) || some(p.done) || some(p.plan) || (Array.isArray(p.own) && p.own.length) ||
      (plain(p.marks) && Object.keys(p.marks).some(function (k) { return plain(p.marks[k]) && p.marks[k].note; })));
  }
  // What to do when a signed-in person opens the path. Never overwrites work without asking.
  function decide(local, remote, last, user) {
    var mine = plain(last) && last.user === user;
    if (!remote) { return empty(local) ? "none" : "push"; }
    if (canon(local || {}) === canon(remote.data)) { return "synced"; }
    if (!mine) { return empty(local) ? "pull" : "ask"; }
    if (canon(local || {}) === last.text) { return "pull"; }
    return last.version === remote.version ? "push" : "ask";
  }

  function client(config, deps) {
    var d = deps || {}, store = d.storage, send = d.fetch, now = d.now || Date.now, refreshing = null;
    function read(key) { try { var v = JSON.parse(store.getItem(key)); return plain(v) ? v : null; } catch (e) { return null; } }
    function write(key, v) { try { if (v) { store.setItem(key, JSON.stringify(v)); } else { store.removeItem(key); } return true; } catch (e) { return false; } }
    function session() {
      var s = read(SESSION);
      return s && typeof s.access === "string" && typeof s.refresh === "string" && typeof s.id === "string" ? s : null;
    }
    function keep(body) {
      if (!plain(body) || !body.access_token || !body.refresh_token || !plain(body.user) || !body.user.id) { throw fail("other"); }
      var s = { access: body.access_token, refresh: body.refresh_token, until: now() + (Number(body.expires_in) || 3600) * 1000, id: body.user.id, email: String(body.user.email || "") };
      if (!write(SESSION, s)) { throw fail("storage"); }
      return s;
    }
    function call(method, path, body, token, prefer) {
      var h = { apikey: config.key };
      if (token) { h.Authorization = "Bearer " + token; }
      if (body !== undefined) { h["Content-Type"] = "application/json"; }
      if (prefer) { h.Prefer = prefer; }
      var o = { method: method, headers: h, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" };
      if (body !== undefined) { o.body = JSON.stringify(body); }
      if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) { o.signal = AbortSignal.timeout(15000); }
      return Promise.resolve().then(function () { return send(config.url + path, o); }).catch(function () { throw fail("offline"); }).then(function (r) {
        return r.text().then(function (t) { var b = null; try { b = t ? JSON.parse(t) : null; } catch (e) { b = null; } return { status: r.status, ok: r.status >= 200 && r.status < 300, body: b }; }, function () { throw fail("offline"); });
      });
    }
    function trouble(r) {
      var code = plain(r.body) ? String(r.body.error_code || r.body.code || "") : "";
      if (r.status === 429) { return fail("limit"); }
      if (r.status >= 500) { return fail("offline"); }
      if (code === "signup_disabled" || code === "otp_disabled") { return fail("closed"); }
      if (r.status === 401) { return fail("signin"); }
      return fail("other");
    }

    // existing: only for people who already have an account, so it never creates one.
    function sendCode(email, existing) {
      return call("POST", "/auth/v1/otp", { email: email, create_user: !existing }).then(function (r) {
        if (r.ok) { return; }
        var code = plain(r.body) ? r.body.error_code : "", left, e;
        if (code === "over_email_send_rate_limit") {       // one code a minute each, and an hourly limit for everyone
          left = /after (\d{1,4}) second/.exec(String(r.body.msg || r.body.message || ""));
          e = fail(left ? "soon" : "emails"); if (left) { e.seconds = Number(left[1]); }
          throw e;
        }
        throw /^(validation_failed|email_address_invalid)$/.test(code) ? fail("email") : trouble(r);
      });
    }
    function verifyCode(email, code) {
      return call("POST", "/auth/v1/verify", { type: "email", email: email, token: code }).then(function (r) {
        if (r.ok) { return keep(r.body); }
        throw r.status === 429 || r.status >= 500 ? trouble(r) : fail("code");
      });
    }
    // A sign-in lasts about an hour, then is renewed. Only one renewal may run at a time.
    function renew(old) {
      var s = session();
      if (!s) { throw fail("signin"); }
      if (s.access !== old) { return s; }                 // another tab has just done it
      return call("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh }).then(function (r) {
        if (r.ok) { return keep(r.body); }
        if (r.status === 429 || r.status >= 500) { throw trouble(r); }
        write(SESSION, null); throw fail("signin");
      });
    }
    function fresh(old) {
      if (!refreshing) {
        var run = function () { return Promise.resolve().then(function () { return renew(old); }); };
        refreshing = (d.locks ? d.locks.request("arkyser-session", run) : run()).finally(function () { refreshing = null; });
      }
      return refreshing;
    }
    function authed(method, path, body, prefer) {
      var s = session();
      if (!s) { return Promise.reject(fail("signin")); }
      return (s.until - now() < 60000 ? fresh(s.access) : Promise.resolve(s)).then(function (good) {
        return call(method, path, body, good.access, prefer).then(function (r) {
          if (r.status !== 401) { return r; }
          return fresh(good.access).then(function (again) { return call(method, path, body, again.access, prefer); });
        });
      });
    }
    function row(r) { return Array.isArray(r.body) && plain(r.body[0]) ? r.body[0] : null; }
    function loadPath() {
      return authed("GET", "/rest/v1/saved_paths?select=data,version,updated_at").then(function (r) { if (!r.ok) { throw trouble(r); } return row(r); });
    }
    // version is the copy we last saw, or null if there wasn't one. If someone else saved since, stop.
    function savePath(data, version) {
      var make = version === null, where = "/rest/v1/saved_paths?" + (make ? "" : "version=eq." + Number(version) + "&") + "select=version,updated_at";
      return authed(make ? "POST" : "PATCH", where, { data: data }, "return=representation").then(function (r) {
        if (r.status === 409 && plain(r.body) && r.body.code === "23505") { throw fail("conflict"); }
        if (!r.ok) { throw trouble(r); }
        if (!row(r)) { throw fail("conflict"); }
        return row(r);
      });
    }
    function loadUpdates() {
      return authed("GET", "/rest/v1/account_settings?select=wants_updates").then(function (r) { if (!r.ok) { throw trouble(r); } return !!row(r) && row(r).wants_updates === true; });
    }
    function saveUpdates(yes) {
      return authed("POST", "/rest/v1/account_settings?on_conflict=user_id", { wants_updates: yes === true }, "resolution=merge-duplicates").then(function (r) { if (!r.ok) { throw trouble(r); } });
    }
    // Forget this person here. Their path stays in the browser only if it hadn't been saved yet.
    function forget(always) {
      var s = session(), last = read(SYNC), saved = !!s && !!last && last.user === s.id && canon(read(PATH) || {}) === last.text;
      if (saved || always) { write(PATH, null); }
      write(SYNC, null); write(SESSION, null);
      return saved || !!always;
    }
    function signOut() {
      var done = function () { return forget(false); };
      return authed("POST", "/auth/v1/logout?scope=local").then(done, done);
    }
    function deleteAccount() {
      return authed("POST", "/rest/v1/rpc/delete_my_account", {}).then(function (r) { if (!r.ok) { throw trouble(r); } forget(true); });
    }
    return {
      session: session, sendCode: sendCode, verifyCode: verifyCode, signOut: signOut, deleteAccount: deleteAccount,
      request: authed, trouble: trouble, adopt: keep,      // for the admin portal
      loadPath: loadPath, savePath: savePath, loadUpdates: loadUpdates, saveUpdates: saveUpdates,
      localPath: function () { return read(PATH); }, setLocalPath: function (p) { return write(PATH, p); },
      last: function () { return read(SYNC); }, remember: function (version, data) { var s = session(); return !!s && write(SYNC, { user: s.id, version: version, text: canon(data || {}) }); }
    };
  }

  var WORDS = {
    email: "That email address doesn't look right. Check it and try again.",
    code: "That code didn't work. Check it, or ask for a new one.",
    limit: "Too many tries. Wait a few minutes, then try again.",
    soon: "We can only send one code a minute. If you already have one, use the newest. If not, wait a minute and ask again.",
    emails: "We can't send any more codes right now. If you already have one, use the newest. If not, try again in an hour.",
    closed: "Sign-up is closed right now. The starter path works without an account.",
    offline: "We couldn't reach the sign-in service. Check your connection and try again.",
    storage: "Your browser is blocking saved data, so we can't keep you signed in.",
    signin: "You've been signed out. Sign in again to keep saving.",
    other: "Something went wrong. Try again in a minute."
  };
  var api = { open: open, client: client, decide: decide, canon: canon, empty: empty, words: function (e) { return WORDS[e && e.kind] || WORDS.other; } };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.ArkyserAccount = api;
  // One ready-made client for the page, or null while sign-up is closed.
  root.arkyserAccount = open(root.ARKYSER_ACCOUNT) ? client(root.ARKYSER_ACCOUNT, { storage: root.localStorage, fetch: root.fetch.bind(root), locks: root.navigator.locks }) : null;
}(typeof window !== "undefined" ? window : this));
