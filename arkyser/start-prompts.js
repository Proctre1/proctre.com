// Starter pathway: turns a person's setup into prompts for their AI tool.
// Words only: no page, no storage, no network, so it can be tested on its own
// (node --test tests/start_prompts.test.js).
//
// covers = the names of the daily checks a line gets a new site ready for (the boxes in
// product/admin/admin-rules.js). The test fails if a check is added there and nothing here covers it.
(function (root) {
  "use strict";

  var SAFE = "Never ask me to paste a password, secret key or sign-in code into this chat. Tell me where to enter it myself.";
  var DOCS = "Check each company's current official instructions before you rely on memory. If you can't, say so.";
  var PROOF = "When you finish, list what you changed, what you couldn't do or check, and how I can confirm each item myself. Don't say something works unless you tested it.";
  var WALK = "Walk me through one step at a time and wait for me to say it's done. Tell me to type website addresses myself, not follow links in emails.";

  /** answers and setup come from start-rules.js. plan = {what, who, must, not} in the person's words.
      Returns [{id, title, when, text, covers}], in the order to use them. */
  function build(answers, setup, plan, tools) {
    var s = setup.slots, shop = s.builder.pick === "shopify", practice = answers.stage === "practice";
    var inBrowser = ["lovable", "bolt", "replit", "v0"].indexOf(s.builder.pick) !== -1;
    var out = [];

    function on(id) { return s[id].needed && s[id].pick !== "included"; }
    function name(id, other) { return ["included", "undecided", "copy"].indexOf(s[id].pick) === -1 ? tools[s[id].pick].name : other; }
    function mine(key, blank) { return String((plan || {})[key] || "").replace(/\s+/g, " ").trim() || "[" + blank + "]"; }

    var host = s.hosting.pick === "included" ? name("builder", "my building tool") : name("hosting", "my hosting company");
    var db = name("data", "my database"), pay = name("payments", "my payment company"), mail = name("email", "my email service");
    var registrar = name("address", "the company where I bought my domain"), builder = name("builder", "my building tool");

    // items: strings, or [string, names of the checks it covers]. Anything false is left out.
    function add(id, title, when, intro, items, ending) {
      var covers = [], lines = items.filter(Boolean).map(function (item, i) {
        if (typeof item !== "string") { covers = covers.concat(item[1]); item = item[0]; }
        return (i + 1) + ". " + item;
      });
      out.push({ id: id, title: title, when: when, covers: covers, text: [intro, ""].concat(lines, "", ending.join(" ")).join("\n") });
    }

    // --- 1. rules for the whole project
    var facts = ["Building: " + mine("what", "one sentence"), "For: " + mine("who", "one kind of person"),
      "Version 1 must: " + mine("must", "one thing"), "Not in version 1: " + mine("not", "what can wait"),
      practice ? "This is practice. Use made-up details only." : "This is for a real business, so customers will rely on it.",
      "Tools: " + (shop ? "Shopify, which includes hosting, checkout and customer records" : [builder + " to build", host + " for hosting", on("data") && db + " for data and logins", on("payments") && pay + " for payments", on("email") && mail + " for app email", on("code") && name("code", "a private code store") + " for saved versions"].filter(Boolean).join(", ")) + "."];
    if (answers.sensitive !== "no") {
      facts.push(answers.sensitive === "yes" ? "It involves health, money or children's details. Remind me to get professional advice, and use made-up details until I say I have it."
        : "I'm not sure if it involves health, money or children's details. Help me find out before we collect anything real.");
    }
    add("rules", shop ? "Set the rules for your shop" : "Set the rules for the project", "First, before you build anything",
      "I'm not a developer. These are the rules for this project. " + (shop ? "Follow them in everything we do." : "Save them in the project's instructions file if this tool has one, and follow them in every change.") + "\n\n" + facts.join("\n") + "\n\nRules:", [
        "Explain your plan in plain English and wait for my OK before you change anything.",
        "Make one small change at a time, tell me how to test it, and " + (shop ? "work on a copy of the theme, never the live one." : "save a working version before the next one."),
        "Ask before you add a paid service, a new account, " + (shop ? "or an app." : "or an outside package."),
        [shop ? "Keep passwords and secret keys out of theme code and custom scripts, because every visitor can read them." : "Keep secret keys on the server, in " + host + "'s settings for secrets. Never put one in code that reaches the browser or in saved versions.", ["Secret keys"]],
        !shop && "Check every permission on the server. Hiding a button isn't protection.",
        !shop && "Check anything a visitor types on the server too, and show it as text, never as code.",
        "Collect only the personal details we need.",
        "Never delete or overwrite data without asking me first and telling me if it can be undone.",
        "After two failed fixes, stop and suggest a different approach."
      ], [SAFE, DOCS, "Start by telling me what's unclear, in up to five questions."]);

    // --- 2. data and logins
    if (on("data")) {
      add("data", "Set up data and logins", "Before you save anything about people",
        "Plan the data and logins for this project using " + db + ". Show me the plan first, then build it one step at a time.", [
          "List each kind of record we'll keep, why we need it, and who may read, add, change or delete it.",
          [(db === "Supabase" ? "Turn on Row Level Security for every table in Supabase, and write rules" : db === "Firebase" ? "Write Firebase Security Rules for every collection and file, and start from no access" : "Turn on access rules for every table") + " so people can reach only their own records. A signed-out visitor should see nothing private.", ["Database"]],
          ["Only the public key may reach the browser. The admin or service key stays on the server.", ["Secret keys"]],
          "Use " + db + "'s own sign-in. Don't write your own password system.",
          "Protect files people upload with the same rules, and limit their type and size.",
          ["Set sign-in cookies as Secure, HttpOnly and SameSite where the sign-in method allows it. Tell me if it doesn't, and what that means.", ["Cookies"]],
          "Limit repeated sign-in attempts, and don't reveal if an email address has an account.",
          "Make every database change through a saved migration, never by hand on the live database.",
          "Create two made-up users, A and B. Write tests that A can't read, change or delete anything of B's, and that a signed-out visitor can't either.",
          "Give people a way to delete their account and their data."
        ], [SAFE, DOCS, PROOF]);
    }

    // --- 3. payments
    if (on("payments")) {
      add("payments", "Take payments safely", "When you're ready to add checkout",
        "Add payments with " + pay + ". Use its test mode until I say we're ready to go live.", [
          "Use " + (pay === "Stripe" ? "Stripe's own checkout page" : "the company's own checkout page") + ", so card details never touch our site.",
          "Set prices on the server. Never trust a price or amount sent by the browser.",
          ["Keep the secret key and the webhook signing secret on the server only.", ["Secret keys"]],
          "Treat an order as paid only after a webhook (the payment company's message to our server) arrives and its signature is checked. The thank-you page isn't proof.",
          "Handle the same webhook arriving twice without charging, delivering or emailing twice.",
          "Test a successful payment, a declined card, a refund" + (shop ? "" : ", a cancelled subscription if we have them") + " and a customer closing the page halfway.",
          "List what I must do myself in " + pay + " before going live, including two-step sign-in and alerts for disputes."
        ], [SAFE, DOCS, PROOF]);
    }

    // --- 4. site protections
    add("protect", shop ? "Check your shop's protections" : "Protect the site", "Before anyone else uses it",
      shop ? "Shopify runs the server for my shop, so some protections are its job and some are mine. Go through this list with me. Say which are Shopify's, which are mine, and how to check each one. Don't invent workarounds for settings Shopify controls."
        : "Go through this project and put these protections in place. Report what's missing first, then fix one item at a time." + (inBrowser ? " If " + builder + " doesn't let us change something, say so and tell me the choices." : ""), [
        [shop ? "Look through theme code and custom scripts for secret keys." : "Search the code that reaches the browser, and every saved version, for secret keys and tokens. If one was ever public, tell me where to cancel it and make a new one. Never print the full key.", ["Secret keys"]],
        [shop ? "Look for private files, exports or customer lists uploaded where anyone with the link can open them." : "Make sure nobody can download private files from the live site, such as .env, .git, .npmrc, .DS_Store, editor settings, database exports or backup zips.", ["Private files"]],
        shop && ["Check who can see customer and order records. Remove staff, apps and access tokens that aren't needed.", ["Database"]],
        ["Send every http:// visit to https://, and load every image, script and style over https://.", ["Secure address"]],
        [(shop ? "Check" : "Add") + " these headers: Strict-Transport-Security, Content-Security-Policy, X-Frame-Options, X-Content-Type-Options, Referrer-Policy and Permissions-Policy." + (shop ? "" : " Try the content policy in report-only mode first, so it doesn't break the site. Start Strict-Transport-Security with a short time, and don't include subdomains until all of them use https://."), ["Browser protections"]],
        [(shop ? "Check that" : "Make sure") + " every cookie is marked Secure, and sign-in cookies are also HttpOnly.", ["Cookies"]],
        ["Check that the site accepts only TLS 1.2 or newer. TLS is the encryption behind https://.", ["Old encryption"]],
        [shop ? "Tell me if I can publish a security.txt file on Shopify. If I can't, help me put a security contact on my contact page." : "Publish /.well-known/security.txt with a contact address I choose and an expiry date, so people can report a problem.", ["Security contact"]],
        !shop && "Show visitors a plain error page. Keep technical details in private logs, with no passwords, keys or personal details in them.",
        shop ? "List every app I've installed, what it can read, and which I could remove." : "Check outside packages for known security problems, and turn on update alerts" + (name("code", "") === "GitHub" ? " with GitHub's Dependabot" : "") + "."
      ], [SAFE, DOCS, PROOF]);

    // --- 5. domain, certificate and email
    if (s.address.needed) {
      add("domain", "Lock down your domain and email", "When you buy your web address",
        "Help me set up my domain and its email safely. My domain is [your domain], bought from " + registrar + ", and my site is hosted by " + host + ". You can't reach these accounts, so I'll make each change myself.", [
          ["Turn on automatic renewal, and check the card and contact email on file.", ["Domain renewal"]],
          ["Turn on the domain lock, also called transfer lock.", ["Domain lock"]],
          ["Before we change any DNS records, help me save a copy of all of them. Then tell me what each one is for.", ["DNS servers"]],
          ["Point the domain at " + host + ", and confirm that the certificate is trusted and renews by itself.", ["Certificate"]],
          ["Add CAA records, which limit the companies that may issue certificates for my domain. Find out which ones " + host + " uses first, because leaving one out can stop renewals.", ["Certificate limits"]],
          ["Show me how to get an email when a new certificate is issued for my domain, so I notice one I didn't ask for.", ["New certificates"]],
          ["List every service that sends email as my domain" + (on("email") ? ", including " + mail : "") + ". Then publish one SPF record that covers them all. If I send no email, set it to say so.", ["Fake email"]],
          ["Turn on DKIM, which signs my email, in each of those services.", ["Email signing"]],
          ["Publish a DMARC record. Start by only collecting reports. Once my real email passes, move it to quarantine.", ["Fake email"]],
          ["Find DNS records that point to services I no longer use. Ask me before removing any.", ["Old subdomains"]]
        ], [WALK, SAFE, DOCS]);
    }

    // --- 6. search engines
    if (!practice) {
      add("search", "Make it quick and easy to find", "Just before you open to the public",
        "Get this site ready for search engines and slow phones. Report what you find first, then fix one item at a time.", [
          ["Make sure public pages have no \"noindex\" setting and robots.txt doesn't block them." + (shop ? " Check that the shop's password page is off." : " Leftover settings from testing often hide a whole site."), ["Seen by Google"]],
          "Keep private pages, such as accounts and admin, out of search. They must also need a sign-in, because hiding a page doesn't protect it.",
          ["Publish a valid sitemap with only public pages, and list it in robots.txt.", ["Sitemap"]],
          ["Give every public page its own title, description and one main heading, in words my customers use.", ["Page titles", "Page descriptions", "Main headings"]],
          ["Make sure each page's canonical link points to its own address, unless two pages are copies.", ["Preferred address"]],
          ["Describe every image that carries meaning, and find links that lead nowhere.", ["Image descriptions", "Broken links"]],
          ["Check every page on a phone, and let people zoom.", ["Phone layout"]],
          ["Make the home page light: under 3 MB, images resized and in a modern format, unused scripts removed, and text files compressed.", ["Page weight", "Large images", "Compression"]],
          ["Tell me which page is slowest to arrive from the server, and why.", ["Response time"]],
          ["Walk me through adding the site to Google Search Console, and show me where it reports security problems.", ["Google's danger list"]]
        ], [SAFE, DOCS, PROOF]);
    }

    // --- 7. backups and lockouts
    if (s.backup.needed) {
      add("recover", "Plan for a bad day", "Before you have real customers",
        "Help me prepare for losing an account, losing data or being hacked. Write a one-page plan in plain English that someone I trust could follow.", [
          "List every account this project depends on, what stops if I lose it, and who else can get in. Include my email, domain, hosting" + (on("code") ? ", code" : "") + (on("data") ? ", database" : "") + (on("payments") || shop ? " and payments" : "") + ".",
          "Walk me through two-step sign-in and printed backup codes for each one, starting with my email because it can reset the others.",
          shop ? "Show me how to export products, customers and orders, and save a copy of the theme, outside Shopify." : "Set up a regular copy of the code" + (on("data") ? ", the database and uploaded files" : "") + ", kept outside the main accounts." + (db === "Supabase" && on("data") ? " Supabase's free plan has no automatic backups." : ""),
          "Help me restore a copy into a separate test place, so we know it works. Never test on the live one.",
          "Write the steps for a hacked site in order: put up a \"back soon\" page, change passwords and keys, restore data from before the trouble, put back clean code, add new keys, then reopen.",
          ["Help me set up a free check that tells me when the site is down.", ["Is it up?"]],
          "Suggest a date every three months to remove old people, apps and keys, and test a restore again."
        ], ["Don't write passwords, keys or backup codes in the plan. Say where I keep them instead.", WALK, SAFE]);
    }

    // --- 8. last look
    add("launch", practice ? "Check your work" : "Check everything before launch", practice ? "When version 1 works" : "The day before you open, and after big changes",
      "Review this " + (shop ? "shop" : "project") + " as a careful outsider would, using the public site and " + (shop ? "the settings I show you" : "the code") + ". Don't change anything yet. Only test my own site, and use made-up accounts and details.", [
        "Does version 1 do its one job on a phone and a computer, including with empty boxes and wrong details?",
        [(shop ? "Can customers reach checkout, and does every important page load?" : "Do all the important pages load without errors?"), ["Is it up?"]],
        ["Are there any secret keys in public code, or private files anyone can download?", ["Secret keys", "Private files"]],
        on("data") && ["Can a signed-out visitor, or user A, reach user B's data by changing an address or calling the database directly?", ["Database"]],
        on("payments") && !shop && "Can someone change a price, skip payment or reuse an old payment?",
        ["Are https://, the security headers and cookie protections in place on the live site?", ["Secure address", "Browser protections", "Cookies"]],
        s.address.needed && ["Is the certificate trusted? Are domain lock, automatic renewal, SPF, DKIM and DMARC on?", ["Certificate", "Domain lock", "Domain renewal", "Fake email", "Email signing"]],
        !practice && ["Can Google see the public pages, and is the sitemap valid?", ["Seen by Google", "Sitemap"]],
        !practice && "Is there a privacy notice that matches what we really collect, and a working way to contact me?",
        s.backup.needed && "Do we have a recent copy that we've restored once?",
        "Which services charge by use, and does each one have a spending limit or alert?"
      ], ["Give me a table with each item, Pass, Fail or Couldn't check, and how you know. Then list the fixes, most serious first, and wait for my OK.", "Never print a full secret key.", SAFE]);

    return out;
  }

  var api = { build: build };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; } else { root.StarterPrompts = api; }
})(this);
