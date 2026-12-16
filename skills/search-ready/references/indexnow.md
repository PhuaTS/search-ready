# IndexNow

A push protocol to tell participating search engines a URL was added, updated or deleted. Submitting to one endpoint shares with all participants (Bing, Yandex, Seznam, Naver, Yep, and others). **Google does not use IndexNow.**

## Setup
1. Generate a key: `node scripts/indexnow.mjs --gen-key` (8 to 128 chars, `a-z A-Z 0-9 -`).
2. Store it as env var `INDEXNOW_KEY` (it is not a secret in the strong sense since it is public in the key file, but keep it out of source to rotate easily).
3. Serve `https://example.com/<key>.txt` with the key as the only content (UTF-8, text/plain). Framework recipes: a static file generated at build, or a route that returns `process.env.INDEXNOW_KEY`.
4. Verify: `node scripts/audit.mjs https://example.com --indexnow-key <key>`.

## Submitting
After each production deploy (CI step) or on content publish (CMS webhook):
```bash
node scripts/indexnow.mjs --host example.com --key "$INDEXNOW_KEY" --sitemap https://example.com/sitemap.xml
node scripts/indexnow.mjs --host example.com --key "$INDEXNOW_KEY" https://example.com/new-post
```
- Submit only changed URLs when you can. Resubmitting an entire unchanged sitemap on every deploy wastes quota and can be treated as noise.
- Up to 10,000 URLs per POST. All URLs must be on the `host`.
- Responses: 200 OK, 202 accepted (key pending), 400 bad request, 403 key invalid, 422 URL/host mismatch, 429 too many requests.
- Deleted pages: submit the URL; it should now return 404/410.

## Platform shortcuts
- Cloudflare: "Crawler Hints" sends IndexNow automatically.
- WordPress: Yoast, Rank Math or the official IndexNow plugin.
- Hosted builders (Wix, Shopify, etc.) increasingly send it natively; check before adding a script.

Sources:
- https://www.indexnow.org/documentation
- https://www.bing.com/indexnow
