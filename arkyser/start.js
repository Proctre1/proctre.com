// Starter pathway page: questions, setup and decisions, and the filtered path.
// What to suggest lives in start-rules.js. Everything stays in this browser.
(function () {
  "use strict";
  var R = window.StarterRules, P = window.StarterPrompts;
  var KEY = "starter-pathway-v2";
  var STATUS = [["open", "Open"], ["leaning", "Leaning"], ["decided", "Decided"]];
  var VIEWS = ["questions", "setup", "path"];
  var STOPS = ["learn", "costs", "risks", "plan", "services", "market", "founder"];
  var MAX_OWN = 40, MAX_LOG = 50;
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, within) { return Array.prototype.slice.call((within || document).querySelectorAll(sel)); };

  // --- saved state. Anything odd in storage is dropped, never trusted.
  function obj(x) { return x && typeof x === "object" && !Array.isArray(x) ? x : {}; }
  function text(x, max) { return typeof x === "string" ? x.slice(0, max) : ""; }
  function status(x) { return STATUS.some(function (s) { return s[0] === x; }) ? x : "open"; }
  function fresh() { return { answers: {}, swaps: {}, marks: {}, own: [], log: [], done: {}, plan: {}, depth: "core", fit: true }; }
  function load() {
    var s = fresh(), raw;
    try { raw = obj(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return s; }
    R.QUESTIONS.forEach(function (q) { var v = obj(raw.answers)[q.id]; if (R.valid(q.id, v)) { s.answers[q.id] = v; } });
    R.SLOTS.forEach(function (slot) {
      var swap = obj(raw.swaps)[slot.id], m = obj(obj(raw.marks)[slot.id]);
      if (typeof swap === "string" && Object.prototype.hasOwnProperty.call(R.TOOLS, swap)) { s.swaps[slot.id] = swap; }
      s.marks[slot.id] = { status: status(m.status), tool: text(m.tool, 30), note: text(m.note, 300) };
    });
    if (Array.isArray(raw.own)) { s.own = raw.own.slice(0, MAX_OWN).map(obj).filter(function (o) { return text(o.text, 160); }).map(function (o) { return { text: text(o.text, 160), status: status(o.status) }; }); }
    if (Array.isArray(raw.log)) { s.log = raw.log.slice(0, MAX_LOG).map(obj).map(function (l) { return { at: text(l.at, 30), text: text(l.text, 400) }; }); }
    all(".todo input").forEach(function (b) { if (obj(raw.done)[b.id] === true) { s.done[b.id] = true; } });
    ["what", "who", "must", "not"].forEach(function (f) { s.plan[f] = text(obj(raw.plan)[f], 200); });
    s.depth = raw.depth === "all" ? "all" : "core";
    s.fit = raw.fit !== false;
    return s;
  }
  var state = load();
  // path-sync.js listens for "path-saved" and copies the path to a signed-in person's account.
  function told() { document.dispatchEvent(new Event("path-saved")); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} told(); }
  function log(what) { state.log.unshift({ at: new Date().toISOString(), text: what }); state.log.length = Math.min(state.log.length, MAX_LOG); }

  // --- small helpers. Text always goes in as text, never as HTML.
  function el(tag, cls, words) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (words !== undefined) { n.textContent = words; }
    return n;
  }
  function button(cls, words, act) { var b = el("button", cls, words); b.type = "button"; b.addEventListener("click", act); return b; }
  function label(q) { var v = state.answers[q.id]; return q.options.filter(function (o) { return o[0] === v; })[0]; }
  function toolName(id, pick) { return pick === "copy" ? "Copy kept elsewhere" : pick === "included" ? "Included with your tool" : R.TOOLS[pick].name; }
  function money(n) { return "$" + (Math.round(n * 100) / 100); }
  // Never show a firm total when part of it is unknown.
  function total(n, unsure) { return unsure ? (n ? money(n) + "+" : "Varies") : money(n); }
  function plural(n, one) { return n + " " + one + (n === 1 ? "" : "s"); }
  function when(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString(undefined, { day: "numeric", month: "short" }); }

  // Ask inside the page: pop-up questions are blocked in some browsers and previews.
  function ask(host, question, yes, act) {
    all(".ask-first:not(#sync)").forEach(function (n) { n.remove(); });
    var from = document.activeElement, box = el("div", "ask-first"), row = el("div", "actions");
    box.setAttribute("role", "group"); box.setAttribute("aria-label", question);
    box.appendChild(el("p", "", question));
    var sure = button("btn", yes, function () { box.remove(); act(); });
    row.appendChild(sure);
    row.appendChild(button("quiet", "Cancel", function () { box.remove(); if (from && from.isConnected) { from.focus(); } }));
    box.appendChild(row); host.appendChild(box); sure.focus();
    box.scrollIntoView({ block: "nearest" });
  }
  // New answers mean new choices, so tool swaps and statuses go too. Notes, the person's
  // own decisions, ticks and the history stay.
  function restart(host) {
    ask(host, "Start the questions again? Your answers and tool choices will be cleared. Your notes, other decisions and ticks stay.", "Yes, start again", function () {
      state.answers = {}; state.swaps = {};
      Object.keys(state.marks).forEach(function (k) { state.marks[k].status = "open"; });
      log("Started the questions again.");
      work(); save(); paintAll(); go("questions"); paintQuiz(true);
    });
  }

  var complete, setup;
  function work() {
    complete = R.answered(state.answers);
    // Before all seven are answered, the drawing previews what we'd suggest so far.
    var guess = { goal: "unsure", stage: "unsure", style: "unsure", data: "unsure", money: "no", sensitive: "no", budget: "unsure" };
    Object.keys(state.answers).forEach(function (k) { guess[k] = state.answers[k]; });
    setup = R.recommend(guess, state.swaps);
    if (!complete) { return; }
    // A decision was about one particular tool. If that tool changed, it's open again.
    R.SLOTS.forEach(function (s) {
      var m = state.marks[s.id] || (state.marks[s.id] = { status: "open", tool: "", note: "" }), slot = setup.slots[s.id];
      if (m.status !== "open" && (!slot.needed || m.tool !== slot.pick)) {
        m.status = "open";
        log(s.job + " is open again because your setup changed.");
      }
      m.tool = slot.pick;
    });
  }

  // --- the Ark drawing
  // Which parts each answer settles, so the drawing builds up question by question.
  var NEEDS = { address: ["stage"], builder: ["goal", "style"], hosting: ["goal", "stage", "style"], payments: ["goal", "money"], data: ["goal", "data"], email: ["goal", "data", "money"], code: ["goal"], visitors: ["stage", "budget"], backup: ["stage", "data"] };
  var SHORT = { code: "Versions", visitors: "Visitors", backup: "Backup" };
  function paintArk() {
    all(".part").forEach(function (g) {
      var id = g.dataset.part, slot = setup.slots[id], name = g.querySelector(".n");
      var known = complete || NEEDS[id].every(function (q) { return state.answers[q]; });
      var on = known && slot.needed, decided = complete && on && state.marks[id].status === "decided";
      g.setAttribute("class", "part" + (decided ? " set" : on ? " on" : ""));
      var pick = slot.pick === "included" ? "Included" : slot.pick === "undecided" ? "Your choice" : slot.pick === "copy" ? "Backup" : R.TOOLS[slot.pick].name;
      name.textContent = on ? pick : known ? (SHORT[id] ? "No " + SHORT[id].toLowerCase() : "Not yet") : (SHORT[id] || "?");
    });
  }

  // --- questions
  var at = 0;
  function firstGap() { for (var i = 0; i < R.QUESTIONS.length; i++) { if (!state.answers[R.QUESTIONS[i].id]) { return i; } } return R.QUESTIONS.length; }
  function paintQuiz(focus) {
    var box = $("quiz"), total = R.QUESTIONS.length;
    box.textContent = "";
    var done = at >= total;
    box.appendChild(el("span", "plac", done ? "All seven answered" : "Question " + (at + 1) + " of " + total));
    var ticks = el("div", "ticks"); ticks.setAttribute("aria-hidden", "true");
    R.QUESTIONS.forEach(function (q) { ticks.appendChild(el("i", state.answers[q.id] ? "done" : "")); });
    box.appendChild(ticks);
    var h = el("h2", "", done ? "Your setup is ready." : R.QUESTIONS[at].ask); h.tabIndex = -1; box.appendChild(h);

    if (done) {
      var list = el("ul", "answers");
      R.QUESTIONS.forEach(function (q, i) {
        var li = el("li"), b = button("", "", function () { at = i; paintQuiz(true); });
        b.appendChild(el("span", "", q.ask)); b.appendChild(el("b", "", label(q)[1]));
        li.appendChild(b); list.appendChild(li);
      });
      box.appendChild(list);
      var acts = el("div", "actions"); acts.appendChild(button("btn", "See my setup", function () { go("setup"); }));
      acts.appendChild(button("btn ghost", "Restart the questions", function () { restart(box); })); box.appendChild(acts);
      box.appendChild(el("div", "quizfoot", "Choose any answer above to change it."));
    } else {
      var q = R.QUESTIONS[at], opts = el("div", "opts");
      q.options.forEach(function (o) {
        var b = button("", o[1], function () { answer(q, o); });
        b.appendChild(el("small", "", o[2]));
        b.setAttribute("aria-pressed", String(state.answers[q.id] === o[0]));
        opts.appendChild(b);
      });
      box.appendChild(opts);
      var foot = el("div", "quizfoot");
      foot.appendChild(at ? button("quiet", "Back", function () { at--; paintQuiz(true); }) : el("span", "", "You can change any answer later."));
      if (complete) { foot.appendChild(button("quiet", "Keep my answer", function () { at = total; paintQuiz(true); })); }
      else if (at) { foot.appendChild(button("quiet", "Restart", function () { restart(box); })); }
      box.appendChild(foot);
    }
    if (focus) { h.focus({ preventScroll: true }); }
  }
  function answer(q, o) {
    var before = label(q), wasComplete = complete;
    state.answers[q.id] = o[0];
    if (wasComplete && before && before[0] !== o[0]) { log(q.ask + " changed from \"" + before[1] + "\" to \"" + o[1] + "\"."); }
    work();
    if (complete && !wasComplete) { log("Answered all seven questions."); }
    at = wasComplete ? R.QUESTIONS.length : firstGap();
    save(); paintAll(); paintQuiz(true);
    if ($("quiz").getBoundingClientRect().top < 0) { $("quiz").scrollIntoView({ block: "start" }); }
  }

  // --- my setup
  function seg(current, name, act) {
    var s = el("div", "seg"); s.setAttribute("role", "group"); s.setAttribute("aria-label", name);
    STATUS.forEach(function (x) {
      var b = button("", x[1], function () { act(x[0]); all("button", s).forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); }); });
      b.setAttribute("aria-pressed", String(x[0] === current)); s.appendChild(b);
    });
    return s;
  }
  function cost(slot) {
    var tool = R.TOOLS[slot.pick];
    if (slot.live === null) { return slot.pick === "firebase" ? "Pay for what you use" : "Check its price"; }
    if (slot.pick === "included") { return "No extra cost"; }
    if (slot.id === "address") { return tool.yearly ? money(tool.yearly) + " a year" : "Yearly fee"; }
    if (slot.pick === "stripe") { return "A fee per payment"; }
    return slot.live ? money(slot.live) + " a month" : slot.pick === "copy" ? "Your time" : "Free to start";
  }
  function words(s) { return STATUS.filter(function (x) { return x[0] === s; })[0][1]; }

  function row(s, open) {
    var slot = setup.slots[s.id], m = state.marks[s.id], d = el("details", "row"), sum = el("summary");
    d.dataset.slot = s.id; d.open = open;
    sum.appendChild(el("span", "", s.job));
    var b = el("b", "", toolName(s.id, slot.pick)); b.appendChild(el("small", "", cost(slot)));
    var names = slot.options.filter(function (t) { return t !== slot.pick && t !== "undecided" && t !== "included"; }).map(function (t) { return R.TOOLS[t].name; });
    if (names.length) { b.appendChild(el("small", "or", "or " + names.join(", "))); }
    sum.appendChild(b);
    var badge = el("span", "badge " + m.status, words(m.status)); sum.appendChild(badge); d.appendChild(sum);

    var body = el("div", "rowbody");
    body.appendChild(el("p", "", s.what));
    body.appendChild(el("p", "why", slot.pick === slot.suggested ? slot.why : "You chose this instead of " + toolName(s.id, slot.suggested) + "."));
    if (R.TOOLS[slot.pick].note) { body.appendChild(el("p", "", R.TOOLS[slot.pick].note)); }
    var f = el("div", "fields");
    if (slot.options.length > 2) {
      var l = el("label", "fld", "Use something else"), sel = el("select");
      slot.options.forEach(function (t) { var o = el("option", "", toolName(s.id, t) + (t === slot.suggested ? " (suggested)" : "")); o.value = t; o.selected = t === slot.pick; sel.appendChild(o); });
      sel.addEventListener("change", function () {
        log(s.job + " changed from " + toolName(s.id, slot.pick) + " to " + toolName(s.id, sel.value) + ".");
        if (sel.value === slot.suggested) { delete state.swaps[s.id]; } else { state.swaps[s.id] = sel.value; }
        work(); save(); paintAll();
        var again = document.querySelector('[data-slot="' + s.id + '"] select'); if (again) { again.focus(); }
      });
      l.appendChild(sel); f.appendChild(l);
    }
    var nl = el("label", "fld", "Why? (your notes)"), ni = el("input"); ni.type = "text"; ni.maxLength = 300; ni.value = m.note; ni.placeholder = "So you remember later";
    ni.addEventListener("input", function () { m.note = ni.value; save(); paintPrompt(); });
    nl.appendChild(ni); f.appendChild(nl); body.appendChild(f);
    body.appendChild(seg(m.status, "Status of " + s.job, function (v) {
      if (v === m.status) { return; }
      m.status = v; m.tool = slot.pick;
      log(s.job + (v === "decided" ? " decided: " + toolName(s.id, slot.pick) + "." : v === "leaning" ? ": leaning towards " + toolName(s.id, slot.pick) + "." : " is open again."));
      badge.className = "badge " + v; badge.textContent = words(v);
      save(); paintArk(); paintDials(); paintLog(); paintPrompt();
    }));
    var others = slot.options.filter(function (t) { return t !== slot.pick && t !== "undecided"; });
    if (others.length) {
      var alt = el("div", "alts"); alt.appendChild(el("b", "", "Others that fit")); var al = el("ul");
      others.forEach(function (t) {
        var tool = R.TOOLS[t], li = el("li"); li.appendChild(el("strong", "", toolName(s.id, t)));
        li.appendChild(el("span", "", cost({ id: s.id, pick: t, live: state.answers.stage === "practice" ? tool.learn : tool.live }) + (tool.note ? ". " + tool.note : "")));
        al.appendChild(li);
      });
      alt.appendChild(al); body.appendChild(alt);
    }
    if (R.TOOLS[slot.pick].url) {
      var p = el("p"), a = el("a", "", "Check " + R.TOOLS[slot.pick].name + "'s prices"); a.href = R.TOOLS[slot.pick].url; a.target = "_blank"; a.rel = "noopener noreferrer"; p.style.margin = "14px 0 0"; p.appendChild(a); body.appendChild(p);
    }
    d.appendChild(body);
    return d;
  }
  function needed() { return R.SLOTS.filter(function (s) { return setup.slots[s.id].needed; }); }

  function paintDials() {
    if (!complete) { return; }
    var list = needed(), done = list.filter(function (s) { return state.marks[s.id].status === "decided"; }).length;
    var extra = setup.unknown.length ? "a month, plus " + setup.unknown.join(" and ") : "a month";
    var practice = state.answers.stage === "practice";
    var learnUnsure = list.some(function (s) { return setup.slots[s.id].learn === null; });
    $("d-learn").textContent = total(setup.learn, learnUnsure);
    $("d-learn-n").textContent = learnUnsure ? (setup.learn ? extra : "Check its price") : "a month";
    $("d-live-l").textContent = practice ? "As practice" : "Once it's live";
    $("d-live").textContent = total(setup.live, setup.openEnded.length);
    $("d-live-n").textContent = (setup.openEnded.length && !setup.live ? "Depends on " + setup.openEnded.join(" and ") : extra) + (setup.yearly ? ", plus " + money(setup.yearly) + " a year" : "");
    $("d-done").textContent = done + " of " + list.length;
    $("d-done-n").textContent = done === list.length ? "Your ark is ready" : "Open a row to decide";
  }
  function paintLog() {
    var ul = $("log"); ul.textContent = "";
    state.log.forEach(function (l) { var li = el("li"); li.appendChild(el("time", "", when(l.at))); li.appendChild(el("span", "", l.text)); ul.appendChild(li); });
    $("log-box").hidden = !state.log.length;
  }
  function paintOwn() {
    var ul = $("own-list"); ul.textContent = "";
    state.own.forEach(function (o) {
      var li = el("li"); li.appendChild(el("span", "", o.text));
      li.appendChild(seg(o.status, "Status of " + o.text, function (v) { if (v === o.status) { return; } o.status = v; log("\"" + o.text + "\" is now " + words(v).toLowerCase() + "."); save(); paintLog(); paintPrompt(); }));
      var x = button("quiet", "Remove", function () { state.own.splice(state.own.indexOf(o), 1); log("Removed \"" + o.text + "\"."); save(); paintOwn(); paintLog(); paintPrompt(); $("own-text").focus(); });
      x.setAttribute("aria-label", "Remove " + o.text); li.appendChild(x); ul.appendChild(li);
    });
  }
  function paintSetup() {
    $("setup-empty").hidden = complete; $("setup-full").hidden = !complete;
    if (!complete) { return; }
    var open = all("#rows details[open]").map(function (d) { return d.dataset.slot; }), rows = $("rows");
    rows.textContent = "";
    needed().forEach(function (s) { rows.appendChild(row(s, open.indexOf(s.id) !== -1)); });
    var skip = $("skip"), rest = R.SLOTS.filter(function (s) { return !setup.slots[s.id].needed; }); skip.textContent = "";
    if (rest.length) {
      skip.appendChild(el("b", "", "Nothing to choose for now")); var ul = el("ul");
      rest.forEach(function (s) { ul.appendChild(el("li", "", s.job + ": " + setup.slots[s.id].why)); }); skip.appendChild(ul);
    }
    var flags = $("flags"); flags.textContent = "";
    setup.flags.forEach(function (f) { var d = el("div", "flag " + f.level); d.appendChild(el("b", "", f.title)); d.appendChild(el("p", "", f.text)); flags.appendChild(d); });
    var own = $("shop-note"); own.hidden = !setup.ownBuild;
    paintDials(); paintOwn(); paintLog();
  }
  $("build-own").addEventListener("click", function () {
    if (!setup.ownBuild) { return; }
    var to = setup.ownBuild;
    log("Building tool changed from Shopify to " + R.TOOLS[to].name + ", to build your own shop.");
    state.swaps.builder = to; work(); save(); paintAll();
    $("restart").focus({ preventScroll: true });
  });
  $("own-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var i = $("own-text"), v = i.value.trim(), err = $("own-err");
    var problem = !v ? "Write what needs deciding first." : state.own.length >= MAX_OWN ? "That's the limit of " + MAX_OWN + ". Remove one first." : "";
    err.textContent = problem; err.hidden = !problem; if (problem) { i.focus(); return; }
    state.own.push({ text: v, status: "open" }); log("Added \"" + v + "\"."); i.value = ""; save(); paintOwn(); paintLog(); paintPrompt(); i.focus();
  });
  $("own-text").addEventListener("input", function () { $("own-err").hidden = true; });

  // --- the plan as text
  function setupLines() {
    var lines = needed().map(function (s) {
      var m = state.marks[s.id], slot = setup.slots[s.id];
      return "- " + s.job + ": " + toolName(s.id, slot.pick) + " (" + words(m.status).toLowerCase() + ", " + cost(slot).toLowerCase() + ")" + (m.note.trim() ? ". Why: " + m.note.trim() : "");
    });
    state.own.forEach(function (o) { lines.push("- " + o.text + " (" + words(o.status).toLowerCase() + ")"); });
    return lines;
  }
  function planText() {
    var out = ["MY SETUP", "Saved " + new Date().toLocaleDateString(), "", "ANSWERS"];
    R.QUESTIONS.forEach(function (q) { out.push("- " + q.ask + " " + label(q)[1]); });
    out.push("", "TOOLS AND DECISIONS"); out = out.concat(setupLines());
    var note = setup.unknown.length ? ", plus " + setup.unknown.join(" and ") : "";
    out.push("", "COST", "- While learning: " + money(setup.learn) + " a month" + (needed().some(function (s) { return setup.slots[s.id].learn === null; }) ? note : ""),
             "- Once it's live: " + money(setup.live) + " a month" + note + (setup.yearly ? ", plus " + money(setup.yearly) + " a year" : ""), "- US dollars before tax, prices read on " + R.PRICES_CHECKED);
    if (setup.flags.length) { out.push("", "WATCH OUT"); setup.flags.forEach(function (f) { out.push("- " + f.title + ". " + f.text); }); }
    if (state.log.length) { out.push("", "HISTORY"); state.log.forEach(function (l) { out.push("- " + when(l.at) + ": " + l.text); }); }
    return out.join("\n");
  }
  function said(t, where) { var n = $(where || "plan-said"); n.textContent = t; setTimeout(function () { n.textContent = ""; }, 4000); }
  function download(words, file, where) {
    var url = URL.createObjectURL(new Blob([words], { type: "text/plain" })), a = el("a"); a.href = url; a.download = file;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000); said("Saved as " + file + ".", where);
  }
  $("copy-plan").addEventListener("click", function () {
    var fail = function () { said("Your browser blocked copying. Use Download instead."); };
    if (navigator.clipboard) { navigator.clipboard.writeText(planText()).then(function () { said("Copied."); }, fail); } else { fail(); }
  });
  $("save-plan").addEventListener("click", function () {
    download(planText(), "my-setup.txt");
  });

  // --- the full set of prompts, written from the setup (start-prompts.js)
  function prompts() { return P.build(state.answers, setup, state.plan, R.TOOLS); }
  function paintPrompts() {
    if (!complete) { return; }
    var open = all("#prompt-list details[open]").map(function (d) { return d.dataset.prompt; }), box = $("prompt-list");
    box.textContent = "";
    prompts().forEach(function (p, i) {
      var d = el("details", "row"), sum = el("summary"), b = el("b", "", (i + 1) + ". " + p.title), words = el("div", "prompt", p.text);
      words.tabIndex = 0; d.dataset.prompt = p.id; d.open = open.indexOf(p.id) !== -1;
      b.appendChild(el("small", "", p.when)); sum.appendChild(b); d.appendChild(sum); d.appendChild(words);
      var copy = button("copy", "Copy prompt", function () {
        var tell = function (t) { copy.textContent = t; setTimeout(function () { copy.textContent = "Copy prompt"; }, 1800); }, fail = function () { tell("Select and copy"); };
        if (navigator.clipboard) { navigator.clipboard.writeText(p.text).then(function () { tell("Copied"); }, fail); } else { fail(); }
      });
      copy.setAttribute("aria-label", "Copy prompt: " + p.title); d.appendChild(copy); box.appendChild(d);
    });
    $("prompts-need").hidden = ["what", "who", "must", "not"].every(function (k) { return (state.plan[k] || "").trim(); });
  }
  $("save-prompts").addEventListener("click", function () {
    download(prompts().map(function (p, i) { return (i + 1) + ". " + p.title.toUpperCase() + "\nWhen: " + p.when + "\n\n" + p.text; }).join("\n\n----------------------------------------\n\n"), "my-ai-prompts.txt", "prompts-said");
  });

  var form = $("planner");
  function paintPrompt() {
    function val(name, blank) { return (state.plan[name] || "").trim() || "[" + blank + "]"; }
    var lines = ["I'm not a developer. Help me plan before you write any code.", "", "What I'm building: " + val("what", "one sentence"), "Who it's for: " + val("who", "one kind of person"), "The one thing version 1 must do: " + val("must", "one thing"), "Not in version 1: " + val("not", "what can wait")];
    if (complete) {
      lines.push("", "My setup so far:"); lines = lines.concat(setupLines());
      if (state.answers.sensitive !== "no") { lines.push("- It may involve health, money or children's details. Remind me to get professional advice before collecting any."); }
    }
    lines.push("", "Please:", "1. Ask me up to five questions about anything unclear.", complete ? "2. Tell me if any part of my setup is a poor fit, and why. Don't change decided items without asking." : "2. Suggest the simplest setup, what each service costs, and what could make the bill jump.", "3. List the security and privacy risks for this project and how we'll handle each one.", "4. Break version 1 into small steps I can test myself, one at a time.", "5. Wait for my OK before you start step 1, and save a working copy after every step.");
    $("plan-prompt").textContent = lines.join("\n");
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  all("input", form).forEach(function (f) { f.value = state.plan[f.name] || ""; f.addEventListener("input", function () { state.plan[f.name] = f.value; save(); paintPrompt(); paintPrompts(); }); });

  // --- the path: one stop at a time, filtered
  var stop = "learn", boxes = all(".todo input");
  function paintPath() {
    STOPS.forEach(function (s) { $(s).hidden = s !== stop; });
    all("#stops [data-stop]").forEach(function (b) {
      var mine = boxes.filter(function (x) { return x.name === b.dataset.lamp; }), done = mine.filter(function (x) { return x.checked; }).length;
      b.setAttribute("aria-selected", String(b.dataset.stop === stop));
      b.classList.toggle("ok", done === mine.length);
      b.querySelector("i").textContent = done === mine.length ? "Done" : done + " of " + mine.length;
    });
    all("[data-depth]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.depth === state.depth)); });
    $("fit").checked = complete && state.fit; $("fit").disabled = !complete;
    $("fit-label").textContent = complete ? "Only what fits my setup" : "Answer the questions to filter by your setup";
    $("svc-pointer").querySelector("h3").textContent = complete ? "Your setup already picks these" : "Let the questions pick these";

    var hidden = 0;
    all("[data-more], [data-for]").forEach(function (n) {
      var tooDeep = n.hasAttribute("data-more") && state.depth === "core";
      var off = complete && state.fit && n.dataset.for && !n.dataset.for.split(" ").some(function (t) { return setup.tags.indexOf(t) !== -1; });
      n.hidden = tooDeep || Boolean(off);
      if (n.hidden && $(stop).contains(n)) { hidden++; }
    });
    // Never leave a heading or a table standing over nothing.
    all(".stop .table, .stop .links, .stop .cols").forEach(function (group) {
      var items = group.classList.contains("table") ? all("tbody tr", group) : Array.prototype.slice.call(group.children);
      var none = items.every(function (i) { return i.hidden; }); group.hidden = none;
      var before = group.previousElementSibling, after = group.nextElementSibling;
      if (before && before.classList.contains("sub")) { before.hidden = none; }
      if (after && after.classList.contains("sources") && group.classList.contains("table")) { after.hidden = none; }
    });
    var count = $("count"); count.textContent = "";
    if (hidden) { count.appendChild(el("span", "", plural(hidden, "more item") + " hidden. ")); count.appendChild(button("quiet", "Show everything", function () { state.depth = "all"; state.fit = false; save(); paintPath(); })); }
    else { count.textContent = "Showing everything at this stop."; }
  }
  boxes.forEach(function (b) { b.checked = state.done[b.id] === true; b.addEventListener("change", function () { state.done[b.id] = b.checked; save(); paintPath(); }); });
  all("[data-depth]").forEach(function (b) { b.addEventListener("click", function () { state.depth = b.dataset.depth; save(); paintPath(); }); });
  $("fit").addEventListener("change", function () { state.fit = $("fit").checked; save(); paintPath(); });

  // --- moving around. The address remembers where you are, so Back works.
  function paintAll() { paintArk(); paintSetup(); paintPrompt(); paintPrompts(); paintPath(); }
  function show(view) {
    $("intro").hidden = view !== "questions";
    VIEWS.forEach(function (v) { $("v-" + v).hidden = v !== view; $("t-" + v).setAttribute("aria-selected", String(v === view)); });
  }
  function place(h) {
    if (STOPS.indexOf(h) !== -1) { stop = h; show("path"); paintPath(); return true; }
    if (VIEWS.indexOf(h) !== -1) { show(h); return true; }
    return false;
  }
  function go(where) {
    var target = where === "path" ? stop : where;
    // Browsers limit how often the address may change, so moving never depends on it.
    if (location.hash !== "#" + target) { try { history.pushState(null, "", "#" + target); } catch (e) {} }
    if (where === "questions") { at = firstGap(); paintQuiz(); }
    place(target);
    var top = $("views").getBoundingClientRect().top; if (top < 0) { window.scrollBy(0, top - 90); }
    var bar = $("stops"), tab = bar.querySelector('[aria-selected="true"]');
    if (tab) { bar.scrollLeft = tab.offsetLeft - bar.offsetLeft - 60; }
    if (STOPS.indexOf(where) !== -1) { $(where + "-h").focus({ preventScroll: true }); }
  }
  all("[data-go]").forEach(function (b) { b.addEventListener("click", function () { go(b.dataset.go); }); });
  all("[data-stop]").forEach(function (b) { b.addEventListener("click", function () { go(b.dataset.stop); }); });
  window.addEventListener("popstate", function () { if (!place(location.hash.slice(1))) { show(complete ? "setup" : "questions"); } });
  // Left and right arrows move between tabs, as people using a keyboard expect.
  all('[role="tablist"]').forEach(function (bar) {
    bar.addEventListener("keydown", function (e) {
      var tabs = all('[role="tab"]', bar), i = tabs.indexOf(document.activeElement), step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (i === -1 || !step) { return; }
      e.preventDefault(); var next = tabs[(i + step + tabs.length) % tabs.length]; next.click(); next.focus();
    });
  });

  $("reset").addEventListener("click", function () {
    ask($("foot"), "Clear everything? This removes your answers, decisions, notes, ticks and history from this browser, and from your account if you're signed in. It can't be undone.", "Yes, clear everything", function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
      state = fresh(); at = 0; boxes.forEach(function (b) { b.checked = false; }); form.reset();
      told(); work(); paintAll(); paintQuiz(); go("questions");
    });
  });

  $("restart").addEventListener("click", function () { restart($("setup-top")); });
  ["views", "stops", "filters", "foot"].forEach(function (id) { $(id).hidden = false; });
  $("checked").textContent = R.PRICES_CHECKED;
  work(); at = firstGap(); paintAll(); paintQuiz();
  if (!place(location.hash.slice(1))) { show(complete ? "setup" : "questions"); }
})();
