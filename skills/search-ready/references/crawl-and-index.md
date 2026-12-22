# Crawl and index

## robots.txt
Served at `/robots.txt`, `text/plain`, status 200. A 404 means "allow all". A 5xx can make Google pause crawling the whole site.

Production:
```
User-agent: *
Allow: /

Sitemap: https://example.com/sitemap.xml
```
Staging / previews (gate on env, never hand-edit): best behind a password. Otherwise send `X-Robots-Tag: noindex` on every response and **leave crawling allowed**, because a crawler that is blocked in robots.txt never sees the noindex. Do not combine the two.
Rules:
- robots.txt controls **crawling**, not indexing. A blocked URL can still be indexed from links (without content). To keep a page out of results use `noindex`, and do **not** block it in robots.txt, or crawlers never see the noindex.
- `Noindex:` inside robots.txt is not supported by Google.
- Do not block CSS, JS or images that are needed to render the page.
- `Sitemap:` must be an absolute URL. Multiple lines are allowed.
- Disallow private areas (`/admin`, `/api`, cart, internal search) only if they would waste crawl budget; it is not a security control.

## XML sitemap
- Location: `/sitemap.xml` (or a sitemap index). Reference it in robots.txt and submit it in both consoles.
- Limits per file: 50,000 URLs and 50 MB uncompressed. Use a sitemap index above that. No nested indexes.
- Include only URLs that are: absolute, same host and protocol, status 200, indexable, self-canonical. No redirects, no 404s, no noindex pages, no parameter duplicates.
- `lastmod`: real last significant content change, W3C date (`2026-12-16` or full ISO). Google uses it only if it is consistently accurate. Do not stamp build time on every URL.
- `changefreq` and `priority` are ignored by Google. Leave them out.
- Generate from the route source of truth (CMS, file routes, DB), not a hand-kept list.
- Image/video/news sitemap extensions only if those are a real traffic goal.

## Canonicals and duplicates
- Every indexable page: `<link rel="canonical" href="https://example.com/path">` absolute, self-referencing.
- Pick one of each and 301 the rest: `https` over `http`; `www` or apex; trailing slash or not; lowercase paths.
- Query parameters for tracking/sorting/filtering: canonical points to the clean URL.
- Paginated lists: each page self-canonical (do not canonical page 2 to page 1).
- The canonical must itself return 200. If `/about` declares `/about.html` and the host redirects `/about.html` to `/about`, that is a **canonical loop**: search engines get contradictory signals on which URL to index.
- Canonical is a hint. Conflicting signals (sitemap lists A, canonical says B, internal links go to C) make Google pick its own.

## Status codes
- 200 for real content. 301 (or 308) for permanent moves. 302/307 only for temporary.
- 404 or 410 for missing content. SPA catch-all routes that return 200 for everything create soft 404s.
- Avoid redirect chains; one hop.
- 503 with `Retry-After` for planned downtime, never 200 with a maintenance page.

## noindex
- `<meta name="robots" content="noindex">` or HTTP header `X-Robots-Tag: noindex` (use the header for PDFs and non-HTML).
- Typical noindex targets: thank-you pages, internal search results, login, account, faceted filter combinations, staging.

## Internal links
- Real `<a href="...">` links. Crawlers do not click `onClick` handlers or buttons.
- Every indexable page reachable within a few clicks from the homepage. Orphan pages in the sitemap alone index poorly.
- Descriptive anchor text.

## JavaScript rendering
- Google renders JS but in a deferred second wave; Bing renders less reliably; most AI crawlers do not run JS at all.
- Prefer SSG or SSR for anything that should rank. Verify with `curl -s URL | grep '<title>'`.

Sources:
- https://developers.google.com/search/docs/crawling-indexing/robots/intro
- https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- https://developers.google.com/search/docs/crawling-indexing/block-indexing
- https://www.bing.com/webmasters/help/webmasters-guidelines-30fba23a
