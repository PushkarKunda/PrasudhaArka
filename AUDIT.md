# PrasudhaArka Website — Audit Report
_Audited from the code in `C:\Users\t7907\OneDrive\Desktop\Solar\Website` (branch HEAD @ `58b50dd`), 2026-10-09. Live-site behavior, Lighthouse numbers, and Firebase/Cloudinary console settings are **not** verifiable from the repo — flagged where relevant._

## A. Executive Summary

**Stack & build/deploy:** React 19 SPA built with Vite 6, vanilla CSS (no Tailwind), Framer Motion, Lucide icons, React Router 7 (only 2 routes: `/` and `/admin/*`), Firebase (Auth + Firestore + Storage) and Cloudinary for the admin gallery. Built with `npm run build` → `dist/`, deployed to **Vercel** (`vercel.json`) and **Netlify** (`netlify.toml`), both auto-built from GitHub (`PushkarKunda/PrasudhaArka`), SPA rewrites to `index.html`, and both configs set HSTS, X-Frame-Options, nosniff, and Referrer-Policy headers. Bilingual EN/TE, WhatsApp-first lead capture, DISCOM tariff/solar ROI calculator.

**Overall health: 6.5 / 10.** The codebase is clean, well-organized, syntax-valid (all 56 source files parse; all local imports resolve), and the deploy setup with security headers is better than most small-business sites. The real gaps are: an unauthenticated upload path via Cloudinary, a public admin route shipped to every visitor, no CSP, heavy unoptimized images (LCP risk), missing SEO crawl infrastructure (no robots.txt/sitemap/JSON-LD), and zero automated testing or CI.

**Top 5 issues:**
1. **High** — Cloudinary unsigned upload preset embedded in the public bundle: anyone can run the upload code and push files (incl. 50 MB video) into your Cloudinary account. (`AdminPanel.jsx:85-98`, `.env.local`)
2. **High** — Admin panel and Firestore write logic ship in the public bundle at `/admin/*`; write safety depends entirely on Firestore rules we cannot verify from the repo. (`App.jsx:68`, `AdminPanel.jsx:113,135`)
3. **High** — LCP: 1.1 MB JPG hero image, no WebP/AVIF, no responsive `srcset`, whole page (incl. Firebase SDK) in one unsplit bundle. (`Hero.jsx:25-31`, `vite.config.js`)
4. **Medium** — No CSP; `sourcemap: true` in production; no 404 route (unknown URLs render a blank page). (`vercel.json`, `vite.config.js:18`, `App.jsx:66-69`)
5. **Medium** — SEO infrastructure missing: no robots.txt, no sitemap.xml, no JSON-LD, no canonical; all content is client-rendered.

## B. Detailed Findings

### 1. Code Quality & Architecture

| # | Sev | Where | Finding | Fix |
|---|-----|-------|---------|-----|
| 1.1 | Medium | `script.js` (88 KB), `styles.css` (68 KB) at repo root | Legacy vanilla-JS build is still in the repo. `index.html:39` loads `/src/main.jsx`, so these files are dead but will confuse contributors and inflate diffs. | Delete them. If the vanilla site is served elsewhere, move it to a separate branch/repo. |
| 1.2 | Medium | `assets/` vs `public/assets/` | Near-duplicate asset trees (`public/assets` is what Vite serves; `assets/` also contains two old logo PNGs with a typo: `prasudhaarka-engligh.png`). | Keep only `public/assets/`; delete `assets/` and stale `pra_v1/v3` variants (`pra_en.png`, `pra_te.png`, `pra_en_v3.png`, `pra_te_v3.png`) — only `*_v5` are referenced. |
| 1.3 | Low | `AdminPanel.jsx:124` | `document.getElementById('file-upload').value = ''` — global lookup instead of a ref; throws if the DOM order ever changes. | `const fileInputRef = useRef(null)`; clear with `fileInputRef.current.value = ''`. |
| 1.4 | Low | `GallerySection.jsx:65-71`, `AdminPanel.jsx` (all labels) | Hardcoded English copy violates the project's own rule 6 ("always add bilingual strings to i18n.js"). | Move into `i18n.js`. |
| 1.5 | Low | `AdminPanel.jsx:66,74,78,89,128` | Native `alert()` for validation/errors. | Inline error message like `LoginForm.jsx:52-63`. |
| 1.6 | Low | `src/components/index.js:12` | `AnnouncementBar` is still exported but was removed from the app in commit `2a57134` — verify it isn't imported anywhere, then drop it. | Grep-verify, then delete or keep as a documented "unmounted but available" component. |
| 1.7 | Low | no ESLint/Prettier/TypeScript config | 56 files with zero lint rules → style drift already visible (mixed `React.` and named imports, inline `style={{}}` blocks in Admin contradicting rule 9 "CSS only"). | Add `eslint` + `prettier` presets, one-time formatting pass. |

Architecture notes (positive): clean folder conventions, barrel exports, data-layer separated from UI, `getWhatsAppUrl` as single source for dealer links, carousel logic in a reusable hook. The `lang`/`t` prop pattern is repetitive but consistent.

### 2. Security

| # | Sev | Where | Finding | Fix |
|---|-----|-------|---------|-----|
| 2.1 | **High** | `AdminPanel.jsx:85-104` + `.env.local` | **Unsigned Cloudinary upload path.** The `VITE_CLOUDINARY_UPLOAD_PRESET` is baked into the client bundle (anyone can read it in devtools). Anyone can POST files to `api.cloudinary.com/.../upload` with that preset — images up to 5 MB, video up to 50 MB (limits enforced only in your JS, not by Cloudinary). Attack surface: storage/egress abuse, malware hosting on a trusted domain, cost burn. | Make the preset **restricted** in Cloudinary console, or proxy uploads through a small serverless function (Vercel/Netlify function) that carries a signed preset; validate type/size server-side too. At minimum, add a Cloudinary **usage/alert limit**. |
| 2.2 | **High** | `App.jsx:68` (`/admin/*`), `AdminPanel.jsx:113,135` | Admin UI (incl. Firestore `addDoc`/`deleteDoc` on `gallery_media`) is public on the static site. Login is Firebase email/password, which is fine, **but** the write side is only safe if Firestore rules restrict `gallery_media` to the admin user. Rules are not in this repo. | In Firebase console, verify `gallery_media` rules deny reads/writes to `!request.auth` (or `request.auth.uid == <admin-uid>`); same for the Storage bucket. Add the rules file to the repo (`firebase.json` + rules) so it's version-controlled. |
| 2.3 | Medium | `Hero.jsx:80,86` | `dangerouslySetInnerHTML` renders `i18n.js` strings containing markup. Today the content is developer-controlled and safe; the pattern is a future XSS trap the moment copy becomes dynamic (e.g., admin-editable). | Replace with React fragments: `heroTitle: ["Power Your Home With ", {highlight: "Free Solar Energy"}, ...]` rendered via `<><span className="title-energy-gradient">{...}</span>…</>`. |
| 2.4 | Medium | `vercel.json` / `netlify.toml` | No **Content-Security-Policy**. HSTS/XFO/nosniff/referrer are set (good). No CSP means a future script injection or third-party compromise has a wide blast radius. | Add CSP headers to both config files. Start with `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https://res.cloudinary.com data:; font-src 'self' https://fonts.gstatic.com; connect-src 'self' https://*.firebaseio.com wss://*.firebaseio.com https://firestore.googleapis.com https://api.cloudinary.com https://fonts.googleapis.com;` and iterate with `report-uri` first. |
| 2.5 | Low | `vite.config.js:18` | `sourcemap: true` in production build. Source is public on GitHub anyway, but sourcemaps make reverse-engineering the Cloudinary preset etc. trivial. | Set `sourcemap: false` (or `hidden` if you use an error service that needs them). |
| 2.6 | Low | git history | **No secrets in history** — `.env`/`.env.local` never tracked (verified via `git log --all` + `git ls-files`). Firebase web keys and Cloudinary identity are public-by-design for web apps, which is acceptable; only the upload preset (2.1) is the actual risk. | — |
| 2.7 | Low | `package.json` | Could not run `npm audit` — `node_modules` is installed for Windows, and the Linux sandbox can't fetch the missing platform packages. Deps are current at top level (React 19, Vite 6, Firebase 12); `lucide-react ^1.16.0` is an unusual major version — worth confirming on npm. | Run `npm audit` on your machine; pin lucide-react after verifying the published version. |
| 2.8 | Info | All `target="_blank"` links | Every new-tab link correctly carries `rel="noopener noreferrer"` (6/6 verified). `ContactSection.jsx:73` uses `window.open(url, '_blank')` — safe on modern browsers (implicit opener protection). | — |
| 2.9 | Info | Forms | Inquiry form has no server-side handling — it assembles a WhatsApp `wa.me` URL and opens it. No PII is stored anywhere, which is a genuine strength. `prefillInquiryForm` CustomEvent carries only town/capacity/dealer — no injection vector. | — |

### 3. Performance

| # | Sev | Where | Finding | Fix |
|---|-----|-------|---------|-----|
| 3.1 | **High** | `Hero.jsx:25-31`, `public/assets/hero_solar.jpg` | **LCP = a 1.1 MB, 1376×768 JPG**, loaded `loading="eager"` with no `fetchpriority="high"` and no `srcset`. It's the largest first-paint asset. | Convert to AVIF/WebP (≈80-90% smaller), add `srcset`/`sizes` (375/768/1376/1920w), `fetchpriority="high"`. Do the same for `solar_team.jpg` (892 KB) and `ro_plant.jpg` (812 KB) which are 1200×896/1376×768 JPEGs used mid-page. |
| 3.2 | Medium | `App.jsx`, `GallerySection.jsx:2` | No code splitting: the Firebase SDK (auth+firestore+storage) is pulled into the main page just for the gallery, and `AdminPanel` (admin UI + more Firebase) is eagerly imported though it's a separate route. | `const AdminPanel = lazy(() => import('./components/Admin/AdminPanel'))` behind the `/admin/*` route with `Suspense`; better: move the gallery read to a lightweight path or ship Firestore only on demand. Consider `React.lazy` for below-the-fold sections (Documents/Testimonials/Faq) — trivial with the existing section components. |
| 3.3 | Medium | `index.css:6` | `@import` of Google Fonts **inside the bundled CSS** — render-blocking: CSS parsing waits on the fonts request. Three font families × 5-8 weights, but only a few weights are actually used. | Move to `<link rel="stylesheet">` in `index.html` (preconnects already exist, lines 34-35), restrict to used weights, and self-host via `vite-plugin-static-copy` + `fontsource` for no-Flash-of-Invisible and caching control. |
| 3.4 | Low | `Hero.jsx:73`, navbar/footer logos | Language/logo PNGs (552 KB `pra_en_v5.png`, 388 KB `pra_te_v5.png`) swap at runtime — both versions of both logos are in the bundle paths; hero inline logo is a 2000px-wide PNG. | Export logos as PNG-quantized or SVG; only 2 sizes needed (nav ~40px, hero ~120px). |
| 3.5 | Low | `index.html:22,28` | `og:image`/`twitter:image` point to `/assets/logo_te.jpg` (164 KB, 1024×768) — acceptable, but a 1200×630 branded card would preview better on WhatsApp. | One purpose-made 1200×630 PNG. |
| 3.6 | Info | CWV | **LCP** is the risk (3.1). **CLS**: gallery uses padding-ratio boxes and the section returns `null` when empty — low shift risk; verify `services.js` carousel images also have fixed aspect boxes. **INP**: scroll handlers are rAF-throttled (`Navbar.jsx:57-70`, `FloatingActions.jsx:16-29`) — good. Verify with a real Lighthouse run, which I could not do from this sandbox. | — |

### 4. SEO

| # | Sev | Where | Finding | Fix |
|---|-----|-------|---------|-----|
| 4.1 | **Medium** | repo root | **No `robots.txt`, no `sitemap.xml`** (verified: neither exists in `public/`). Single-page site, so one sitemap URL suffices. | `public/robots.txt` allowing all + sitemap link; `public/sitemap.xml` with the one canonical URL. |
| 4.2 | **Medium** | `index.html` | Good base: title, description, keywords, OG + Twitter cards, robots meta, semantic `html/head/body` in components, proper `h1` in hero, `h2` per section, section landmarks (`main`, `header`, `footer`, `nav`). Missing: **canonical URL**, **JSON-LD** (`LocalBusiness`/`SolarInstallation` schema with address, phone, `aggregateRating` from testimonials), and `og:url`. | Add `<link rel="canonical">` + one `<script type="application/ld+json">` block in `index.html`. |
| 4.3 | Low | `index.html:2` | `lang="te"` is the static default but the app default language is `te` — actually consistent (good). However crawlers see Telugu as the primary locale; if EN is the target for ranking, consider a default of `en` with `hreflang` or accept Telugu-first. | Decide locale strategy; add `hreflang` only if you host both as separate URLs (you don't — it's one page, so skip). |
| 4.4 | Low | all | Full client-side rendering: Google will execute JS, but rich snippets, sitelinks, and instant crawl of FAQ content benefit from the JSON-LD in 4.2. | — |

### 5. Accessibility (WCAG 2.2 AA)

| # | Sev | Where | Finding | Fix |
|---|-----|-------|---------|-----|
| 5.1 | Medium | `Navbar.jsx:207-304` | Mobile menu is `role="dialog" aria-modal="true"` with Escape-to-close and scroll lock — good — but there is **no focus trap / focus move on open, and no focus return to the toggle on close**. Keyboard users lose place. | On open, focus the close button; on close, `toggleRef.current?.focus()`. Consider `tabbable-element` cycling. |
| 5.2 | Medium | `FloatingActions.jsx:41-121` | Dealer popup opens via button but has no `role="dialog"`/`aria-modal`, no focus management, no Escape handler (navbar has one, this doesn't). | Add `role="dialog" aria-modal`, Escape listener, focus to the close button. |
| 5.3 | Low | `GallerySection.jsx:93-102` | Cards get `cursor:pointer` + hover-lift (affordance implying clickable) but **no click action and no `tabindex`** — misleading, and keyboard users can't reach it. | If they aren't interactive, drop the pointer/hover; if they should open a lightbox, add a button + focusable trigger. |
| 5.4 | Low | `Hero.jsx:48`, `Navbar.jsx:133-137` | `onError` handlers toggle `style.display` inline (violates project rule 9) and the Navbar fallback text has `style={{display:'none'}}` — a CSS class would be cleaner; a11y-wise the fallback text is correctly present. | Move to CSS classes (`.brand-logo-img[error-state] ~ .brand-text-fallback { display:flex }`). |
| 5.5 | Low | form inputs (`ContactSection.jsx:194-298`, `QuickQuoteCard`) | Labels exist for every field (good), radios are wrapped in `<label>` (good), but radio chips are visually-hidden inputs — confirm they remain keyboard-focusable with a visible focus ring (check `.dealer-chip input:focus-visible + span` in CSS — not present in current CSS; add it). | Add `:focus-visible` outline styles to `.dealer-chip` and `.custom-input`. |
| 5.6 | Info | `index.css:412+`, `Hero.css:751`, `useCarouselAutoplay.js:14-18`, reactbits | `prefers-reduced-motion` is handled in CSS and by the autoplay hook — a real strength. Contrast: muted slate (`#94a3b8`) on dark navy (`#0f172a`) ≈ 7:1 — passes AA. Gold on dark passes for large text; verify small gold body text (≥4.5:1) with an actual contrast pass. | — |

### 6. Responsiveness & UX

| # | Sev | Where | Finding | Fix |
|---|-----|-------|---------|-----|
| 6.1 | **Medium** | `App.jsx:66-69` + `vercel.json` rewrites | **No 404 route.** `BrowserRouter` has only `/` and `/admin/*`; the platform rewrite sends every unknown path to `index.html`, and any other path renders a **blank white page**. | Add `<Route path="*" element={<Navigate to="/" replace />} />` (or a real 404 page). |
| 6.2 | Medium | `vite.config.js:9-14` | Dev config allows arbitrary `*.ngrok-free.dev` / `*.ngrok.io` hosts — a personal-tunnel leftover in the shared repo. | Remove `allowedHosts` or scope to the specific ngrok URL. |
| 6.3 | Low | `GallerySection.jsx:36-39` | Loading state is bare centered text; error state shows "Failed to load gallery" but **the section then also returns `null`** (line 42-45) so the error message is never actually rendered. | Decide: render the error card when `error` is set. |
| 6.4 | Info | Breakpoints | CSS uses mobile-first single-container layout with grids (`auto-fill minmax`) — the layout is inherently fluid; verify at 320px, 768px, 1024px on device (couldn't run the dev server here). | — |

### 7. Content & Functionality

| # | Sev | Where | Finding | Fix |
|---|-----|-------|---------|-----|
| 7.1 | Medium | `AdminPanel.jsx` | The Cloudinary "delete" removes only the Firestore doc, not the Cloudinary asset (noted in the confirm dialog, line 133) — orphaned media accumulates and costs egress/storage. | On delete, also call the Cloudinary destroy endpoint (server-side, since destroy needs an API key). |
| 7.2 | Low | `assets/prasudhaarka-engligh.png`; `dealers.js:6,18` | Typo in filename (`engligh`); the Telugu "Adhikaarika Dealer" text used for "Authorised Dealer" looks like a machine-translation artifact — verify with a native Telugu speaker (I can't certify the correct spelling myself). | Fix. |
| 7.3 | Info | Forms end-to-end | All three lead paths (inquiry form, quick quote, calculator) compile WhatsApp URLs correctly via `getWhatsAppUrl` and were verified by reading the code — actual WhatsApp delivery is outside the repo. Test once manually on both dealers' numbers. | — |

### 8. DevOps & Maintainability

| # | Sev | Where | Finding | Fix |
|---|-----|-------|---------|-----|
| 8.1 | Medium | repo root | **No CI, no tests, no LICENSE file** (README badge claims MIT but no license file exists → legally the code has no license by default). No monitoring/analytics (e.g., Vercel/Netlify analytics, Sentry). | Add `.github/workflows/ci.yml` (build + `npm audit`), a `LICENSE` (MIT), and consider `@sentry/browser` or at minimum platform analytics. |
| 8.2 | Medium | `.env.local` | Env vars are **not documented**: no `.env.example`. A new dev (or a rebuild on a fresh machine) has to guess the 8 required `VITE_*` keys; missing keys silently degrade Firebase/Cloudinary (the app "works" without them because of `if (!db)` guards — dangerous silent failure). | Commit `.env.example`; add a dev-time check that fails loudly if required keys are missing. |
| 8.3 | Low | README | README is thorough on business context; setup section assumes you have the keys. Minor: it still references the old vanilla architecture in places. | Trim to the React reality. |
| 8.4 | Info | `.gitignore` | Correctly excludes `.env*`, `node_modules`, `dist`, and local AI artifacts. | — |

## C. Quick Wins (< 1 hour each)

1. Delete dead code: root `script.js`, `styles.css`, `assets/` folder, unreferenced `pra_*` image variants, `prasudhaarka-engligh.png` typo file.
2. Add the 404 route: `<Route path="*" element={<Navigate to="/" replace />} />` in `App.jsx`.
3. `vite.config.js`: `sourcemap: false`, remove the ngrok `allowedHosts` block.
4. Add `public/robots.txt` + `public/sitemap.xml` + canonical + JSON-LD `LocalBusiness` block in `index.html`.
5. Make the Cloudinary upload preset restricted in the console today (console-only, no code change); file off the server-side proxy.
6. Fix the `GallerySection` error-state dead branch and have the Telugu dealer titles ('Adhikaarika Dealer' in `dealers.js`) proofread by a native speaker (7.2).
7. Commit `LICENSE` (MIT) and `.env.example`; verify Firestore rules for `gallery_media`.

## D. 2-Week Roadmap

**Week 1 — Security & core health**
- Day 1-2: Firestore rules audit + commit rules file (2.2); restrict Cloudinary preset and add usage alerts (2.1).
- Day 3: Image pipeline: AVIF/WebP conversion of the 6 heavy JPGs, `srcset`, `fetchpriority` on hero (3.1).
- Day 4: CSP headers on Vercel + Netlify, `sourcemap: false`, ngrok host removal (2.4, 2.5, 6.2).
- Day 5: 404 route, dead-code cleanup, `LICENSE`, `.env.example` (6.1, C.1, 8.1, 8.2).

**Week 2 — SEO, a11y, performance, CI**
- Day 1: SEO pass — robots.txt, sitemap.xml, canonical, JSON-LD (4.1, 4.2).
- Day 2: Code splitting — lazy `AdminPanel`, lazy-render below-fold sections (3.2); move Google Fonts `@import` to preloaded `index.html` links (3.3).
- Day 3: a11y — focus management for both dialogs (5.1, 5.2), focus-visible styles on chips/inputs (5.5), gallery interactivity decision (5.3).
- Day 4: CI — GitHub Actions: build, `npm audit`, ESLint + Prettier (1.7, 8.1); `dangerouslySetInnerHTML` refactor to fragments (2.3).
- Day 5: Verify on device + Lighthouse (perf/a11y/SEO ≥ 90 targets), manual WhatsApp end-to-end test on both dealers (7.3), Cloudinary destroy-on-delete (7.1).

**What I could not verify and what I'd need:** a live URL + Lighthouse/CWV report (LCP/CLS/INP numbers, contrast in a real render), the Firebase project rules and Cloudinary console settings (2.1/2.2), `npm audit` output on your machine (2.7), and whether `AnnouncementBar` is referenced anywhere (1.6).
