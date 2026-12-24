---
name: search-ready
description: Make a website ready to be verified, crawled and indexed by Google Search Console and Bing Webmaster Tools. Use when building, launching, migrating or auditing a website, or when the user mentions SEO, indexing, sitemap, robots.txt, canonical, favicon, structured data, JSON-LD, Open Graph, Search Console, Bing Webmaster, IndexNow, or "why is my site not on Google".
---

# search-ready

Your job: ship a site that search engines can **verify, crawl, understand and index**, then hand the owner a short list of steps only they can do (account logins, DNS).

You cannot log in to Search Console or Bing Webmaster Tools. Do not pretend to. Build everything up to that line, prove it with the audit script, and write the handoff.

## Rules that override your defaults

1. **Server-render indexable content.** Title, meta, canonical, JSON-LD, main text and internal links must be in the initial HTML response. Client-only rendering is a risk for Google and a bigger one for Bing and AI crawlers.
2. **One canonical URL per page.** One protocol (https), one host (www or apex), one trailing-slash policy. Everything else 301s to it.
3. **Never leave `noindex` or `Disallow: /` from staging in production.** Gate them on an environment variable, not a comment. With the variable unset, production must be indexable: a forgotten variable should never hide a launched site.
4. **Unknown URLs return HTTP 404**, not a 200 "not found" page.
5. **Do not invent verification tokens, API keys or IndexNow keys** you were not given. Leave a clearly named env var or placeholder and list it in the handoff.
6. **Do not use the Google Indexing API** for normal pages. It is only for `JobPosting` and `BroadcastEvent` pages.
7. **Do not promise rich results.** Structured data makes pages eligible, never guaranteed. FAQ rich results are limited to authoritative government and health sites; HowTo rich results are retired.
8. **Sitemap "ping" endpoints are dead** (Google and Bing both retired them). Remove old ping calls from deploy scripts. Submit in the consoles, reference in robots.txt, and use IndexNow for Bing.

## Workflow

### Phase 0. Discover (read, do not edit)
- Detect the framework and rendering mode (SSG, SSR, SPA). See `references/framework-recipes.md`.
- Find the production origin. Ask if unknown (if nobody can answer, use a named placeholder and list it in the handoff); it is needed for canonicals, sitemap and Open Graph. Store it once (e.g. `SITE_URL`) and derive every absolute URL from it.
- List existing: robots.txt, sitemap, favicon files, head/meta component, JSON-LD, redirects, 404 handling.

### Phase 1. Crawlability (blocking)
Follow `references/crawl-and-index.md`.
- `robots.txt` with `Sitemap:` line, environment-gated.
- XML sitemap generated from real routes: only canonical, 200, indexable URLs; real `lastmod`.
- Canonical tag on every page, absolute, self-referencing by default.
- 301 redirects for host/protocol/slash variants. Real 404 status.

### Phase 2. Page metadata
Follow `references/metadata.md`.
- Unique `<title>` and meta description per page, `lang`, viewport, one `<h1>`.
- Open Graph and Twitter card tags with a 1200x630 image.
- `hreflang` only if the site is genuinely multilingual.

### Phase 3. Identity: favicon, site name, logo
Follow `references/favicons.md` and `references/structured-data.md`.
- Favicon set: `favicon.ico`, `icon.svg`, `apple-touch-icon.png` (180), manifest icons (192, 512). Square, crawlable, declared on the homepage.
- Homepage JSON-LD: `WebSite` (site name) and `Organization` (logo, sameAs).
- Page-type JSON-LD only where it matches visible content (Article, Product, BreadcrumbList, LocalBusiness, etc.).

### Phase 4. Verification and submission prep
Follow `references/google-search-console.md`, `references/bing-webmaster-tools.md`, `references/indexnow.md`.
- Wire verification meta tags to env vars (`GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`) rendered only when set.
- If the owner wants IndexNow: serve `/<key>.txt` from `INDEXNOW_KEY`, and add a post-deploy step running `scripts/indexnow.mjs`.

### Phase 5. Quality signals (do not block launch on these)
Follow `references/performance.md` and, if asked about AI search, `references/ai-search.md`.

### Phase 6. Prove it
Run against a production build served locally, then against the live URL after deploy:

```bash
node <skill-dir>/scripts/audit.mjs http://localhost:3000 --as https://example.com
node <skill-dir>/scripts/audit.mjs https://example.com --indexnow-key "$INDEXNOW_KEY"
```

If the package is installed or the user prefers, `npx github:silentcapitalist/search-ready <url>` runs the same audit.

Fix every ERROR. Fix WARNs unless there is a stated reason. Exit code 1 means errors remain; you are not done. Exit code 2 means the site was not reached and nothing was audited.
CHECK lines are unknowns, not failures: never report one as a problem with the site. Resolve it yourself or list it in the handoff as a question for the owner (for example, whether the site is already verified).
`--as` answers production URLs from the local server, so canonicals, the sitemap and inner pages are all audited before launch. HTTPS, www and DNS still need a run on the live URL.
The audit does not see everything. Also check by hand: content that only appears after JavaScript runs, navigation by buttons instead of links, indexable pages missing from the sitemap, 302s that should be 301s, and structured data claims not visible on the page.

### Phase 7. Handoff
Write `SEARCH-LAUNCH.md` in the project root from `templates/SEARCH-LAUNCH.md`: what you built, the audit result, and the owner checklist (verify in GSC, import into Bing, submit sitemap, set env vars, request indexing for key pages, what to check in 3 to 7 days). Tell the user it exists.

## Definition of done
- Audit exits 0 on the live URL. Before launch, it exits 0 with `--as`, and the live run is listed in the handoff as still to do.
- `SEARCH-LAUNCH.md` exists with every owner action and every placeholder env var listed.
- No staging `noindex`/`Disallow` reachable in production config.

## Files
- `references/` detailed rules per area, with official sources
- `scripts/audit.mjs` readiness audit (zero deps, Node 18+, `--json` for CI)
- `scripts/indexnow.mjs` IndexNow submitter (`--gen-key`, `--sitemap`, `--dry-run`)
- `templates/` robots.txt, sitemap.xml, site.webmanifest, head snippet, JSON-LD, handoff doc
