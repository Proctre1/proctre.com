# proctre.com

The public website for Proctre LLC and its brands: Compositr, Arkyser, Working Dollars, Fulcra and Evidence Weighed.
Plain static files: no build step, no framework, no package manager.

## Publishing

- **Pushing `main` publishes the live site.** GitHub Pages serves this repo at proctre.com (see `CNAME`), usually within a minute or two. There is no staging site.
- **Get the owner's go-ahead before pushing to `main`**, and preview locally first:
  `python -m http.server 8765 --bind 127.0.0.1`, then open http://localhost:8765/.
  Check desktop and phone widths, both themes, and that nothing scrolls sideways.
- After pushing, confirm the change is live (for example `curl -s https://proctre.com/ | grep <something new>`).
- **Other sessions also change this repo**, often through pull requests from `claude/...` branches. Run `git fetch` and bring `main` up to date before starting work.
- The local server does not show the custom 404 page for missing addresses (GitHub does). Open `/404.html` directly to check it.
- Line-ending warnings from git ("LF will be replaced by CRLF") are harmless.

## This repo is public

- Commit only website files. Everything here can be read on GitHub.
- Fulcra's application source code lives in a separate private repository. Never copy app code, build plans or internal docs into this repo.
- A second git remote, `private-archive`, points to an old private copy of this repo that holds unreleased app history. Never push its branches to `origin`.
- No secrets, keys, personal data or real customer figures in any file. Example numbers on the Fulcra page are labelled "Example figures".

## Files

| Path | What it is |
|---|---|
| `index.html` | Home page |
| `about/index.html` | About page: where the name comes from, the origin story and the standing orders |
| `fulcra/index.html` | Fulcra product page (`<body class="ledger">`); has its own inline motion script |
| `ledger/index.html` | Redirect from the old `/ledger` address to `/fulcra/` |
| `privacy/index.html` | Privacy policy for proctre.com and Fulcra. Arkyser keeps its own at `arkyser/privacy.html`. Linked from every footer |
| `404.html` | Error page. Uses root-relative paths (`/style.css`), because it is served at any depth |
| `style.css` | All styles for every page |
| `img/` | Product pictures and brand logos for the home page. The pictures come from the products' own public sites; replace them when those screens change |
| `site.js` | Theme switch, pinned-header hairline, footer year, optional footer email |
| `_og/card.html` | Source for the 1200×630 share image `og-image.png`. Folders starting with `_` are not published |
| `sitemap.xml`, `robots.txt` | For search engines. Update `<lastmod>` when a page's content changes |
| `_config.yml` | GitHub Pages settings: keeps `CLAUDE.md` off the live site |
| `CLAUDE.md` | These notes. Visible on GitHub, but not served on proctre.com |

## Colours and themes

- Dark is the default. A sun/moon button in the header switches to light, saved in `localStorage` under `proctre-theme`.
- Each page's `<head>` has a one-line script that applies a saved light choice before the page paints. It must come **after** the `theme-color` meta tag, which it updates.
- `style.css` starts with two token groups:
  - **Brand palette** (`--navy`, `--paper`, `--orange`, `--violet`, `--green`, `--cyan`, `--ink`): the same in both themes. `--rust` (Compositr) and `--teal` (Working Dollars) are those brands' own colours and take white text.
  - **Theme roles** (`--bg`, `--bg-2`, `--fg`, `--fg-2`, `--orange-text`, `--cyan-text`, `--define-bg`, `--define-fg`, `--block-plain`, `--line`): redefined under `:root[data-theme="light"]`.
- Rules for new styles:
  - Page and section backgrounds and text use the theme roles. Never use `--navy`, `--paper` or a hex colour directly for those.
  - Bright blocks (orange, violet, green, cyan fills) take `--ink` text.
  - Orange or cyan **text** on the page background uses `--orange-text` / `--cyan-text`, which are darkened in light mode to stay readable.
  - A cream-coloured block never uses `--paper`, or it vanishes in light mode. On the page background use `--block-plain`. Inside a `--bg-2` panel use `--define-bg` with `--define-fg` (cream in dark mode, navy in light).
  - Keep text at a contrast ratio of at least 4.5:1 in both themes.
- Check every visual change in both themes.

## Design direction

The owner approved this look and rejected others:

- Flat blocks of solid colour with square edges. No glows, gradients, rounded "pill" buttons or frosted glass.
- Wide, heavy uppercase headlines (Archivo); body copy and long text in a serif (Newsreader).
- Little motion. The home page has none beyond small hover nudges. The Fulcra page has gentle load and scroll reveals that respect reduced-motion settings, and its content is visible without them.
- The owner asked for the site to look "less like AI did it". Avoid decorative effects added for their own sake.
- For a bigger visual change, show a mockup before editing the live files.
- Home page tools: Compositr and Working Dollars are featured in matching frames with product pictures; the other brands sit in a smaller row below (the "Showcase" layout, chosen by the owner in December 2026).
- Keep the owner's wording. Don't trim or rewrite the origin story or other copy unless asked.

## Changing files

- **Every time `style.css` or `site.js` changes, raise the `?v=` number on its link in all five pages** (`index.html`, `about/index.html`, `fulcra/index.html`, `privacy/index.html`, `404.html`), and keep the number the same on all five. Otherwise returning visitors get an old saved copy.
- The header (logo, menu, theme button) appears on all five pages. Keep its markup in step across them. The menu is the same Tools / About pair (`nav nav-site`, which stays visible on phones) on the home, About, Fulcra and Privacy pages; the 404 page has no menu. On the About page, its own link carries `aria-current="page"`.
- When the share image changes: edit `_og/card.html`, render it (command at the top of that file), then raise the `?v=` on `og-image.png` in the `og:image` and `twitter:image` tags of each page that uses it.
- Section links in the header jump to `id`s inside `<main>`. Those sections leave room for the pinned header through `scroll-margin-top`.

## Security policy

- The five main pages and `ledger/index.html` carry the same `Content-Security-Policy` and `referrer` meta tags, right after `<meta charset>`. Keep them identical across those six pages. GitHub Pages can't send custom response headers, so X-Frame-Options, X-Content-Type-Options and Permissions-Policy aren't possible without a proxy such as Cloudflare in front.
- The policy runs only script files from proctre.com plus three scripts written into pages, each allowed by a `sha256-` fingerprint of its exact text: the theme one-liner (all five pages), the Fulcra motion script, and the `/ledger/` redirect. **Changing even one character of any of them stops it running** until the fingerprint is updated in all six pages. Prefer putting new code in `site.js`.
- Compute a fingerprint with: `python -c "import hashlib,base64,sys;print(base64.b64encode(hashlib.sha256(sys.stdin.read().replace('\r\n','\n').encode()).digest()).decode())" < snippet.txt`, where `snippet.txt` holds exactly the text between `<script>` and `</script>`.
- Anything new from another site (fonts, analytics, embeds, payment buttons) must be added to the policy first, or browsers will block it.
- `/arkyser/` pages have their own policy, kept in the Arkyser repository (`marketing/`) and copied here. Scripts are files only (no inline scripts or fingerprints), and `connect-src` allows its Supabase address. account.html and back-soon/ have stricter ones. Arkyser's session owns those files.
- After any change, preview each page with the browser console open (F12) and check for "Refused to..." messages.
