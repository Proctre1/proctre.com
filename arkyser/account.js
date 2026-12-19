// Free account page: ask for an email, check the code, then show the account.
(function () {
  "use strict";
  var A = window.ArkyserAccount, c = window.arkyserAccount, $ = function (id) { return document.getElementById(id); };
  var VIEWS = ["closed", "email", "code", "in"], address = "", wait = null;
  function show(view, focus) {
    VIEWS.forEach(function (v) { $("s-" + v).hidden = v !== view; });
    if (focus) { $(focus).focus(); }
  }
  function say(words) { $("say").textContent = words || ""; $("say").hidden = !words; if (words) { $("say").scrollIntoView({ block: "nearest" }); } }
  // Runs one job at a time and always gives the button back.
  function job(button, work) {
    if (button.disabled) { return; }
    say(""); button.disabled = true;
    return work().catch(function (e) {
      if (e.kind === "signin") { show("email", "email"); }
      say(A.words(e));
    }).then(function () { button.disabled = false; });
  }
  function pause(seconds) {                                // the service allows one code a minute
    var left = seconds || 60, b = $("again"); clearInterval(wait); b.disabled = true;
    function tick() { b.textContent = left ? "Send a new code in " + left + "s" : "Send a new code"; b.disabled = left > 0; if (!left) { clearInterval(wait); } left--; }
    tick(); wait = setInterval(tick, 1000);
  }
  function enterCode(sent) {
    $("sent-new").hidden = !sent; $("sent-before").hidden = sent;
    $("sent-to").textContent = $("sent-for").textContent = address; $("code").value = ""; show("code", "code");
  }
  function account(focus) {
    $("who").textContent = c.session().email; show("in", focus);
    $("updates").disabled = true;
    c.loadUpdates().then(function (yes) { $("updates").checked = yes; $("updates").disabled = false; }, function (e) {
      if (e.kind === "signin") { show("email"); }
      say(A.words(e));
    });
  }
  if (!c) { show("closed"); return; }

  $("f-email").addEventListener("submit", function (e) {
    e.preventDefault(); address = $("email").value.trim();
    job($("send"), function () {
      return c.sendCode(address).then(function () { enterCode(true); pause(); }, function (x) {
        if (x.kind === "soon") { enterCode(false); pause(x.seconds); }   // one was sent moments ago, so let them use it
        throw x;
      });
    });
  });
  $("have").addEventListener("click", function () {
    address = $("email").value.trim();
    if (!/^\S+@\S+$/.test(address)) { say(A.words({ kind: "email" })); $("email").focus(); return; }
    say(""); clearInterval(wait); $("again").disabled = false; $("again").textContent = "Send a new code"; enterCode(false);
  });
  $("f-code").addEventListener("submit", function (e) {
    e.preventDefault(); var code = $("code").value.replace(/\D/g, "");
    if (code.length < 6) { say(A.words({ kind: "code" })); $("code").focus(); return; }
    job($("check"), function () { return c.verifyCode(address, code).then(function () { clearInterval(wait); account("in-h"); }); });
  });
  $("again").addEventListener("click", function () {
    var left = 60;
    job($("again"), function () {
      return c.sendCode(address).then(function () { say("We've sent a new code. The old one no longer works."); }, function (x) { left = x.seconds || 60; throw x; });
    }).then(function () { pause(left); });
  });
  $("other").addEventListener("click", function () { say(""); clearInterval(wait); show("email", "email"); });
  $("updates").addEventListener("change", function () {
    var box = $("updates"), want = box.checked; say(""); box.disabled = true;
    c.saveUpdates(want).then(function () { say(want ? "We'll email you about paid plans. You can untick this at any time." : "We won't email you about paid plans."); }, function (e) { box.checked = !want; say(A.words(e)); }).then(function () { box.disabled = false; });
  });
  $("out").addEventListener("click", function () {
    job($("out"), function () { return c.signOut().then(function (cleared) { show("email", "email"); say(cleared ? "You're signed out. Your path is in your account, and has been removed from this browser." : "You're signed out. Anything in this browser that wasn't in your account is still here."); }); });
  });
  $("delete").addEventListener("click", function () { $("sure").hidden = false; $("sure-no").focus(); });
  $("sure-no").addEventListener("click", function () { $("sure").hidden = true; $("delete").focus(); });
  $("sure-yes").addEventListener("click", function () {
    job($("sure-yes"), function () { return c.deleteAccount().then(function () { $("sure").hidden = true; show("email", "email"); say("Your account and saved path have been deleted."); }); });
  });
  if (c.session()) { account(); } else { show("email"); }
}());
