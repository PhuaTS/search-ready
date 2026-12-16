# Search launch handoff

Site: https://example.com
Prepared: YYYY-MM-DD
Audit: `node audit.mjs https://example.com` -> 0 errors, N warnings (list accepted warnings below)

## What was built
- [ ] robots.txt (env-gated), sitemap at /sitemap.xml (N URLs)
- [ ] Canonical, title, description, Open Graph on every page
- [ ] Favicon set + manifest
- [ ] JSON-LD: WebSite, Organization, (others)
- [ ] Redirects: http -> https, (www|apex) -> canonical host
- [ ] 404 status for unknown URLs
- [ ] Verification tags wired to env vars
- [ ] IndexNow key file + post-deploy submission (optional)

## Environment variables to set in production
| Variable | Where to get it | Status |
|---|---|---|
| SITE_URL | Canonical origin, e.g. https://example.com | |
| GOOGLE_SITE_VERIFICATION | GSC > Add property > URL prefix > HTML tag (only if not using DNS) | |
| BING_SITE_VERIFICATION | BWT > Add site > Meta tag (skip if importing from GSC) | |
| INDEXNOW_KEY | `node indexnow.mjs --gen-key` | |

## Owner checklist (needs your accounts)
1. Google Search Console: add a **Domain property** for example.com; add the TXT record at your DNS provider; verify.
2. GSC > Sitemaps: submit `https://example.com/sitemap.xml`.
3. GSC > URL Inspection: test live URL and request indexing for the homepage and up to 5 key pages.
4. Bing Webmaster Tools: sign in, **Import from Google Search Console**. Confirm the sitemap shows up.
5. BWT > IndexNow: confirm submissions are being received after the next deploy.
6. Day 3 to 7: GSC Pages report, Enhancements, Manual actions, Security issues; BWT Site Scan.
7. Keep verification tokens in place permanently.

## Accepted warnings and known gaps
- 
