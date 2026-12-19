// Starter pathway: turns a person's answers into a suggested setup.
// Decisions only: no page, no storage, no network, so it can be tested on its own
// (node --test tests/start_rules.test.js).
//
// Prices are US dollars before tax, read on each company's own pages on PRICES_CHECKED.
// Re-check them before publishing and every quarter. null = we couldn't confirm a price.
(function (root) {
  "use strict";

  var PRICES_CHECKED = "18 December 2026";

  var QUESTIONS = [
    { id: "goal", ask: "What are you making?", options: [
      ["site", "A website", "It tells people about a business, a project or you."],
      ["app", "An app", "People sign in and do something with it."],
      ["shop", "A shop", "You mainly want to sell products."],
      ["unsure", "Not sure yet", "We'll plan for a simple app. You can change it later."]] },
    { id: "stage", ask: "Is this practice or a real business?", options: [
      ["practice", "Practice", "I'm learning. It's fine if it breaks."],
      ["business", "A real business", "Customers will rely on it."],
      ["unsure", "Not sure yet", "We'll plan for a business, which is the safer choice."]] },
    { id: "style", ask: "How do you want to work?", options: [
      ["browser", "In my browser", "Describe it and watch it appear. Quickest start."],
      ["computer", "On my own computer", "Slower first day, but the files are yours from the start."],
      ["unsure", "Not sure yet", "We'll start you in the browser."]] },
    { id: "data", ask: "Will it keep information about people?", options: [
      ["yes", "Yes", "Accounts, names, bookings, messages or uploads."],
      ["no", "No", "Visitors only read it."],
      ["unsure", "Not sure yet", "We'll plan for it, so you're not caught out."]] },
    { id: "money", ask: "Will people pay you through it?", options: [
      ["yes", "Yes", "One-off payments or subscriptions."],
      ["later", "Later", "Not in the first version."],
      ["no", "No", "It won't take money."]] },
    { id: "sensitive", ask: "Will it touch health, money or children's details?", options: [
      ["yes", "Yes", "Any one of the three counts."],
      ["no", "No", "Only everyday details, or none."],
      ["unsure", "Not sure yet", "We'll remind you to find out first."]] },
    { id: "budget", ask: "What can you spend each month?", options: [
      ["0", "Nothing yet", "I want to learn for free."],
      ["50", "Up to $50", "Enough for one or two paid tools."],
      ["150", "Up to $150", "Room for backups and extras."],
      ["unsure", "Not sure yet", "We'll show the cost and you can decide."]] }
  ];

  // learn / live = fixed cost per month. note = anything the number leaves out.
  var TOOLS = {
    lovable: { name: "Lovable", url: "https://lovable.dev/pricing", learn: 0, live: 25 },
    bolt: { name: "Bolt", url: "https://bolt.new/pricing", learn: 0, live: 25 },
    v0: { name: "v0", url: "https://v0.app/pricing", learn: 0, live: 30 },
    replit: { name: "Replit", url: "https://replit.com/pricing", learn: 20, live: 20 },
    claude: { name: "Claude Code", url: "https://claude.com/pricing", learn: 20, live: 20 },
    grok: { name: "Grok Build", url: "https://docs.grok.com/build/agents-window/help/account-and-billing/pricing.md", learn: 0, live: 8 },
    shopify: { name: "Shopify", url: "https://www.shopify.com/pricing", learn: null, live: null },
    included: { name: "Included", learn: 0, live: 0 },
    netlify: { name: "Netlify", url: "https://www.netlify.com/pricing/", learn: 0, live: 0, note: "The free plan allows business use, but sites pause if the month's credits run out." },
    cloudflare: { name: "Cloudflare", url: "https://developers.cloudflare.com/workers/platform/pricing/", learn: 0, live: 0, note: "Free up to 100,000 requests a day. Paid plans start at $5." },
    vercel: { name: "Vercel", url: "https://vercel.com/pricing", learn: 0, live: 20, note: "The free plan is for personal projects only." },
    supabase: { name: "Supabase", url: "https://supabase.com/pricing", learn: 0, live: 25, note: "The free plan has no automatic backups and pauses after a week without activity." },
    firebase: { name: "Firebase", url: "https://firebase.google.com/pricing", learn: 0, live: null, note: "You pay for what you use, and its budget alerts don't stop the spending." },
    stripe: { name: "Stripe", url: "https://stripe.com/pricing", learn: 0, live: 0, note: "No monthly fee. 2.9% plus 30 cents on a standard US online card payment." },
    resend: { name: "Resend", url: "https://resend.com/pricing", learn: 0, live: 0, note: "Free for 3,000 emails a month, up to 100 a day. Then $20." },
    porkbun: { name: "Porkbun", url: "https://porkbun.com/tld/com", learn: 0, live: 0, yearly: 11.81, note: "$11.81 a year for a .com." },
    cfdomain: { name: "Cloudflare", url: "https://www.cloudflare.com/products/registrar/", learn: 0, live: 0, yearly: null, note: "Sold at cost. Check the yearly price on its page." },
    github: { name: "GitHub", url: "https://github.com/pricing", learn: 0, live: 0, note: "Private projects are free." },
    plausible: { name: "Plausible", url: "https://plausible.io/#pricing", learn: 0, live: 9, note: "30-day trial, then $9." },
    posthog: { name: "PostHog", url: "https://posthog.com/pricing", learn: 0, live: 0, note: "Free up to 1 million events a month. Set your own spending limit." },
    copy: { name: "Second copy", learn: 0, live: 0, note: "A regular export, kept outside your main accounts. Try restoring it once." },
    undecided: { name: "Something else", learn: null, live: null, note: "Write what you chose in your notes." }
  };

  var SLOTS = [
    { id: "address", job: "Web address", what: "The name people type to find you." },
    { id: "builder", job: "Building tool", what: "Where you describe what you want and it gets made." },
    { id: "hosting", job: "Hosting", what: "Keeps it online for visitors." },
    { id: "payments", job: "Payments", what: "Takes the money safely, so you never handle card numbers." },
    { id: "data", job: "Data and logins", what: "Remembers people and what they did." },
    { id: "email", job: "App email", what: "Sends receipts and password resets." },
    { id: "code", job: "Saved versions", what: "Every version of your project, so you can go back." },
    { id: "visitors", job: "Visitor numbers", what: "Shows what people use and where they give up." },
    { id: "backup", job: "Backup", what: "What saves you when an account or a project is lost." }
  ];

  var BROWSER = ["lovable", "bolt", "replit", "v0"];

  function has(list, x) { return list.indexOf(x) !== -1; }

  function answered(answers) {
    return QUESTIONS.every(function (q) { return valid(q.id, answers[q.id]); });
  }
  function valid(id, value) {
    return QUESTIONS.some(function (q) {
      return q.id === id && q.options.some(function (o) { return o[0] === value; });
    });
  }

  /** answers: {questionId: value}. swaps: {slotId: toolId} the person chose instead. */
  function recommend(answers, swaps) {
    swaps = swaps || {};
    var a = {
      goal: answers.goal === "unsure" ? "app" : answers.goal,
      business: answers.stage !== "practice",
      browser: answers.style !== "computer",
      data: answers.data !== "no" || answers.goal === "app",
      pay: answers.money === "yes" || answers.goal === "shop",
      budget: answers.budget === "unsure" ? null : Number(answers.budget)
    };
    var slots = {};

    // pick = our suggestion, why = reason, options = what it can be swapped for.
    // "needed: false" means it can wait, and why says so.
    function put(id, needed, pick, why, options) {
      var tool = has(options || [], swaps[id]) ? swaps[id] : pick;
      slots[id] = { id: id, needed: needed, pick: tool, suggested: pick, why: why,
                    options: options || [] };
      return tool;
    }

    var builders = a.browser
      ? ["lovable", "bolt", "replit", "v0", "claude", "grok", "undecided"]
      : ["claude", "grok", "lovable", "bolt", "replit", "v0", "undecided"];
    var builder = a.goal === "shop"
      ? put("builder", true, "shopify", "A ready-made shop handles stock, tax settings and checkout. Building your own is slower and riskier.", ["shopify"].concat(builders))
      : a.browser
        ? put("builder", true, "lovable", "You see results right away, and the free plan is enough to find out if you like it.", builders)
        : put("builder", true, "claude", "It works on files you keep, so you can change hosting or tools later.", builders);
    var shop = builder === "shopify";
    var elsewhere = builder === "undecided";

    // Hosting depends on the building tool actually chosen, not the one suggested.
    if (shop || has(["lovable", "bolt", "replit"], builder)) {
      put("hosting", true, "included", TOOLS[builder].name + " can put it online for you, so there's nothing extra to choose.", ["included", "netlify", "cloudflare", "vercel", "undecided"]);
    } else if (builder === "v0") {
      put("hosting", true, "vercel", "The same company makes v0, so they fit together.", ["vercel", "netlify", "cloudflare", "undecided"]);
    } else {
      put("hosting", true, "netlify", a.business ? "Its free plan allows business use. Vercel's doesn't." : "Simple to start with, and you can stay if it becomes a business.", ["netlify", "cloudflare", "vercel", "undecided"]);
    }

    if (shop) {
      put("data", false, "included", "Your shop keeps customer and order records.", []);
      put("payments", true, "included", "Use your shop's own checkout to begin with.", ["included", "stripe", "undecided"]);
      put("email", false, "included", "Your shop sends receipts and order updates.", []);
      put("code", false, "included", "There's no code to save until you start customizing.", []);
    } else {
      if (a.data) {
        put("data", true, "supabase", "Logins, data and files in one place, in an account you own. Turn on access rules for every table.", ["supabase", "firebase", "undecided"]);
      } else {
        put("data", false, "included", "You're not keeping information about people, so there's nothing to leak.", []);
      }
      if (a.pay) {
        put("payments", true, "stripe", "Customers type card details on Stripe's page, not yours.", ["stripe", "undecided"]);
      } else {
        put("payments", false, "included", answers.money === "later" ? "Leave it out of version 1. Add Stripe when someone wants to pay." : "You're not taking money.", []);
      }
      if (a.data || a.pay) {
        put("email", true, "resend", "Password resets and receipts need a proper sender, or they land in spam.", ["resend", "undecided"]);
      } else {
        put("email", false, "included", "It has no reason to send email yet.", []);
      }
      put("code", true, "github", "The undo button for your whole project. Keep it private.", ["github", "undecided"]);
    }

    if (a.business) {
      put("address", true, "porkbun", "Buy it in your own name. Turn on the domain lock and automatic renewal.", ["porkbun", "cfdomain", "undecided"]);
      put("visitors", !shop, shop ? "included" : a.budget === 0 ? "posthog" : "plausible", shop ? "Your shop reports visits and sales." : a.budget === 0 ? "Free to start, and more than you need at first." : "One simple page you'll actually read.", shop ? [] : ["plausible", "posthog", "undecided"]);
    } else {
      put("address", false, "included", "The free address from your tool is fine for practice.", []);
      put("visitors", false, "included", "Skip it until real people visit.", []);
    }
    if (a.business || a.data) {
      put("backup", true, "copy", "Services lock accounts and people delete things by accident.", ["copy", "undecided"]);
    } else {
      put("backup", false, "included", "Saved versions are enough while you practice.", []);
    }

    // What to switch to if a shop owner would rather build their own.
    var ownBuild = shop ? (a.browser ? "lovable" : "claude") : null;

    // --- cost
    var learn = 0, live = 0, yearly = 0, unknown = [], openEnded = [], biggest = null;
    SLOTS.forEach(function (s) {
      var slot = slots[s.id];
      if (!slot.needed) { slot.learn = slot.live = 0; return; }
      var tool = TOOLS[slot.pick];
      slot.learn = tool.learn;
      // Practice projects can stay on free plans, except where there isn't one.
      slot.live = a.business ? tool.live : tool.learn;
      if (slot.live === null || tool.yearly === null) { unknown.push(tool.name === "Something else" ? s.job : tool.name); }
      if (slot.live === null) { openEnded.push(tool.name === "Something else" ? "your own " + s.job.toLowerCase() : tool.name); }
      learn += slot.learn || 0;
      live += slot.live || 0;
      yearly += tool.yearly || 0;
      if (slot.live && (!biggest || slot.live > slots[biggest].live)) { biggest = s.id; }
    });

    // --- things to say out loud
    var flags = [];
    if (answers.sensitive === "yes") {
      flags.push({ level: "stop", title: "Get professional advice before you build", text: "Health, money and children's details have extra legal rules. The setup below isn't enough by itself. Don't collect real details until someone qualified has looked at your plan." });
    } else if (answers.sensitive === "unsure") {
      flags.push({ level: "warn", title: "Find out what details you'll collect", text: "Health, money and children's details have extra legal rules. Settle this before you collect anything real." });
    }
    if (openEnded.length) {
      flags.push({ level: "warn", title: "Check a price yourself", text: "The monthly total leaves out " + openEnded.join(" and ") + ", because we can't give a fixed price. Look it up before you commit" + (a.budget === null ? "." : ", and compare it with your limit of $" + a.budget + " a month.") });
    }
    if (a.budget !== null && live > a.budget) {
      flags.push({ level: "warn", title: "This goes over your limit", text: "Once it's live, this costs $" + live + " a month and your limit is " + (a.budget ? "$" + a.budget : "nothing yet") + ". " + SLOTS.filter(function (s) { return s.id === biggest; })[0].job + " is the biggest part, at $" + slots[biggest].live + ". " + (learn <= a.budget ? "You can learn within your limit first." : "Try swapping the building tool below.") });
    }
    if (a.business && slots.hosting.pick === "vercel") {
      flags.push({ level: "warn", title: "Vercel's free plan is off limits here", text: "It's for personal, non-commercial projects. A business needs the paid plan." });
    }
    if (elsewhere) {
      flags.push({ level: "warn", title: "Check your own building tool", text: "We can't tell what it includes, so confirm hosting and prices yourself." });
    }

    var tags = [a.business ? "business" : "practice", has(BROWSER, builder) ? "browser" : "computer"];
    if (shop) { tags = [tags[0], "shop"]; }
    SLOTS.forEach(function (s) { if (slots[s.id].needed) { tags.push(s.id); } });
    tags.push(builder);

    return { slots: slots, learn: learn, live: live, yearly: yearly, unknown: unknown, openEnded: openEnded,
             flags: flags, tags: tags, ownBuild: ownBuild };
  }

  var api = { PRICES_CHECKED: PRICES_CHECKED, QUESTIONS: QUESTIONS, TOOLS: TOOLS, SLOTS: SLOTS,
              answered: answered, valid: valid, recommend: recommend };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; } else { root.StarterRules = api; }
})(this);
