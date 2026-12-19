// Keeps the starter path saved to a signed-in person's account. Does nothing for everyone else.
(function () {
  "use strict";
  var A = window.ArkyserAccount, c = window.arkyserAccount, box = document.getElementById("sync"), where = document.getElementById("where"), timer = null, busy = false, again = false, asking = false;
  var offer = document.getElementById("account");
  if (!c) { return; }
  if (!c.session()) { return; }
  offer.hidden = true;
  document.getElementById("private").textContent = "What you type is saved to your account. Don't include passwords, keys or customer details.";

  function say(words, act, label) {
    box.hidden = false; box.replaceChildren(document.createTextNode(words + " "));
    if (act) { var b = document.createElement("button"); b.type = "button"; b.className = "quiet"; b.textContent = label; b.addEventListener("click", act); box.appendChild(b); }
  }
  function note(words) { where.textContent = words; }
  function saved() { note("Saved to your account, and in this browser."); if (!asking) { box.hidden = true; } }
  function problem(e) {
    note("Saved in this browser. Not saved to your account yet.");
    if (e.kind === "signin") { say(A.words(e)); var a = document.createElement("a"); a.href = "account.html"; a.textContent = "Sign in"; box.appendChild(a); }
    else { say("We couldn't save to your account. Your work is safe in this browser.", check, "Try again"); }
  }
  function push(version) {
    var data = c.localPath() || {};
    return c.savePath(data, version).then(function (r) { c.remember(r.version, data); saved(); });
  }
  function pull(remote) {
    if (!c.setLocalPath(remote.data)) { throw Object.assign(new Error("storage"), { kind: "storage" }); }
    c.remember(remote.version, remote.data); location.reload();
  }
  function ask(remote) {
    asking = true; note("Saved in this browser. Choose which copy to keep.");
    box.hidden = false; box.className = "sync ask-first";
    var p = document.createElement("p"), row = document.createElement("div"), d = new Date(remote.updated_at);
    p.textContent = "This browser and your account have different versions of your path. Which one do you want to keep? The other one will be replaced.";
    row.className = "actions";
    [["My account's copy" + (isNaN(d) ? "" : ", saved " + d.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })), function () { return pull(remote); }],
      ["This browser's copy", function () { return push(remote.version); }]].forEach(function (o) {
      var b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = o[0];
      b.addEventListener("click", function () { asking = false; box.className = "sync"; run(o[1]); });
      row.appendChild(b);
    });
    box.replaceChildren(p, row);
  }
  function run(job) {
    if (busy) { again = true; return; }
    busy = true;
    Promise.resolve().then(job).catch(function (e) { if (e.kind === "conflict") { again = true; } else { problem(e); } }).then(function () {
      busy = false; if (again && !asking) { again = false; check(); }
    });
  }
  function check() {
    run(function () {
      return c.loadPath().then(function (remote) {
        var local = c.localPath(), s = c.session(), what = A.decide(local, remote, c.last(), s ? s.id : "");
        if (what === "push") { return push(remote ? remote.version : null); }
        if (what === "pull") { return pull(remote); }
        if (what === "ask") { return ask(remote); }
        if (what === "synced") { c.remember(remote.version, remote.data); }
        saved();
      });
    });
  }
  document.addEventListener("path-saved", function () {
    if (asking) { return; }
    note("Saving to your account…"); clearTimeout(timer); timer = setTimeout(check, 1200);
  });
  check();
}());
