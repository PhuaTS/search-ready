# Bing Webmaster Tools (BWT)

Bing's index also feeds DuckDuckGo, Yahoo, Ecosia, Microsoft Copilot and several AI search products, so it is worth the ten minutes.

## Fastest path: import from Google Search Console
After GSC is verified, in BWT choose **Import from Google Search Console**. It imports verified sites and their sitemaps. No tokens needed. Recommend this first.

## Manual verification options
1. **XML file**: `BingSiteAuth.xml` in the web root, served as-is.
2. **Meta tag** on the homepage, env-gated:
   ```html
   <meta name="msvalidate.01" content="${BING_SITE_VERIFICATION}">
   ```
3. **DNS CNAME** record provided by BWT.

## After verification (owner checklist)
1. **Sitemaps**: submit the sitemap URL (also discovered from robots.txt `Sitemap:`).
2. **URL Inspection** on the homepage and key pages.
3. **IndexNow**: enable instant change notification (see `indexnow.md`). This is Bing's preferred submission method.
4. **Site Scan** (free crawler in BWT): run once after launch; it catches missing titles, descriptions, broken links.
5. Check **Search Performance** and **Recommendations** after a week.

## Bing differences that matter
- Bing renders JavaScript less reliably than Google. Server-render.
- Bing pays more attention to exact-match titles, meta descriptions, and `<html lang>` / content language.
- Bing honours `crawl-delay` in robots.txt (Google ignores it). Only set it if the server genuinely struggles.
- Bing's anonymous sitemap ping endpoint is retired; use IndexNow or the console.
- Social and brand signals plus clear entity data (Organization JSON-LD, sameAs) help.

## Optional automation
- **Bing Webmaster API** with an API key from BWT settings (URL submission, sitemap management). Prefer IndexNow for URL notifications; it needs no account API key.

Sources:
- https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b
- https://www.bing.com/webmasters/help/import-sites-from-google-search-console-6a8fc80c
- https://www.bing.com/webmasters/help/webmasters-guidelines-30fba23a
- https://learn.microsoft.com/en-us/bingwebmaster/
