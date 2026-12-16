# Google Search Console (GSC)

The agent prepares; the **owner** verifies and submits (needs their Google account).

## Choose a property type
| Type | Covers | Verification |
|---|---|---|
| **Domain property** (recommended) | All subdomains and both protocols: `example.com`, `www.`, `http`, `https` | DNS TXT record only |
| URL-prefix property | Exactly one origin + path prefix, e.g. `https://www.example.com/` | HTML file, meta tag, GA, GTM, or DNS |

Recommend a Domain property plus, optionally, a URL-prefix property for the canonical origin (some tools and the Bing import work more smoothly with it).

## Verification methods the agent can wire up
1. **DNS TXT** (Domain property): owner adds `google-site-verification=<token>` at the apex in their DNS provider. Agent can only document this. If the DNS is managed as code (Terraform, Cloudflare API, Vercel DNS), the agent may add the record there with the owner's token.
2. **Meta tag**: render on the homepage `<head>` only when the env var is set:
   ```html
   <meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}">
   ```
3. **HTML file**: place the downloaded `google<hash>.html` in the static/public root unchanged. Must stay forever; removing it unverifies the site.

Keep the token after verification. Removing it can drop verification.

## After verification (owner checklist)
1. **Sitemaps** report: submit `https://example.com/sitemap.xml` (or the index).
2. **URL Inspection**: inspect the homepage and 2 to 5 key pages; "Test live URL"; then "Request indexing". Quota is small; do not use it for every page.
3. **Settings > Users**: add other owners/agencies with the least access needed.
4. Wait 3 to 7 days, then check:
   - **Pages** (Indexing) report: "Not indexed" reasons. "Discovered, currently not indexed" and "Crawled, currently not indexed" are mostly quality/importance signals, not bugs.
   - **Core Web Vitals** and **HTTPS** reports.
   - **Enhancements**: structured data errors.
   - **Manual actions** and **Security issues**: should be empty.

## Optional automation (owner-authorised only)
- **Search Console API**: `PUT https://www.googleapis.com/webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}` submits a sitemap. Needs OAuth or a service account added as an owner in GSC. Useful for CI on many sites; overkill for one.
- **Indexing API**: only for `JobPosting` and `BroadcastEvent` pages. Do not use for general pages.
- **Sitemap ping** (`google.com/ping?sitemap=`): retired. Do not add it.

## Site moves and migrations
- 301 every old URL to its new equivalent (one hop), keep redirects at least a year.
- Use the **Change of address** tool when moving domains.
- Submit the new sitemap; keep the old one available briefly so Google can follow redirects.

Sources:
- https://support.google.com/webmasters/answer/9008080
- https://support.google.com/webmasters/answer/34592
- https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap#addsitemap
- https://developers.google.com/webmaster-tools/v1/sitemaps/submit
- https://developers.google.com/search/apis/indexing-api/v3/quickstart
