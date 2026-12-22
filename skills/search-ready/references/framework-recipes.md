# Framework recipes

Use the framework's native mechanism before writing files by hand. Always derive URLs from one `SITE_URL` env var.

## Next.js (App Router)
- Metadata: `export const metadata` / `generateMetadata()` in `layout.tsx` / `page.tsx`. Set `metadataBase: new URL(process.env.SITE_URL)` in the root layout, and `alternates: { canonical: '/path' }` per page.
- Verification: `metadata.verification = { google: process.env.GOOGLE_SITE_VERIFICATION, other: { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } }`.
- `app/robots.ts` returning `MetadataRoute.Robots`; for previews send `X-Robots-Tag: noindex` rather than disallowing.
- `app/sitemap.ts` returning `MetadataRoute.Sitemap`; use `generateSitemaps` above 50,000 URLs.
- Icons: drop `app/favicon.ico`, `app/icon.svg` (or `icon.png`), `app/apple-icon.png`; Next emits the tags. `app/manifest.ts` for the manifest.
- OG images: `app/opengraph-image.tsx` or static `opengraph-image.png`.
- JSON-LD: render `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />` in the page.
- 404: `notFound()` from server components returns a real 404.
- IndexNow key: `app/[key].txt/route.ts` is awkward; instead write `public/<key>.txt` at build from the env var, or a route handler at `app/indexnow-key/route.ts` plus a rewrite.

## Astro
- `site: process.env.SITE_URL` in `astro.config.mjs` (required for canonical and sitemap).
- `@astrojs/sitemap` integration; filter out noindex pages via `filter`.
- Head tags in a shared `<BaseHead>` component; canonical from `new URL(Astro.url.pathname, Astro.site)`.
- `public/robots.txt` or `src/pages/robots.txt.ts` for env-gated output.
- `src/pages/404.astro` produces a 404 page; ensure the host serves it with 404 status.

## Nuxt
- `@nuxtjs/seo` (bundles sitemap, robots, schema-org, og-image) or individual modules. Set `site.url`.
- `useSeoMeta()` / `useHead()` per page.

## SvelteKit
- `<svelte:head>` per page; `+page.server.ts` for data. `src/routes/sitemap.xml/+server.ts` and `robots.txt/+server.ts`. Prerender where possible.

## Remix / React Router v7
- `meta` export per route; `links` export for canonical. Resource routes for `sitemap.xml` and `robots.txt`.

## Plain HTML / static site generators (Hugo, Eleventy, Jekyll)
- Shared head partial from `templates/head.html`. Hugo and Jekyll (`jekyll-sitemap`, `jekyll-seo-tag`) have built-ins. Eleventy: generate `sitemap.xml` from `collections.all`.

## Small custom servers (Node, Python, PHP)
- Return 404 for unknown paths, 301 for `.html` and trailing-slash variants, and 400 for malformed URLs.
- Generate `robots.txt` and `sitemap.xml` from the list of real pages and one `SITE_URL`.

## Single-page apps (Vite + React/Vue without SSR)
Highest risk. In order of preference:
1. Move to an SSR/SSG framework or prerender routes (`vite-plugin-ssr`/Vike, `react-snap`-style prerendering).
2. Prerender at least all marketing pages to static HTML.
3. Configure the host so unknown paths return 404 for prerendered sites rather than rewriting everything to `index.html` with 200.

## WordPress
- Use one SEO plugin (Yoast or Rank Math), not both. Settings > Reading: untick "Discourage search engines". Plugin handles sitemap, canonical, schema, verification fields, IndexNow.

## Hosting notes
- **Clean URLs on static hosts**: some hosts redirect `/page.html` to `/page` (Cloudflare does by default; Vercel does with `cleanUrls`). Then canonicals, sitemap, internal links, `og:url` and JSON-LD must all use `/page`. Check with `curl -I https://example.com/page.html` before choosing a URL style.
- Vercel / Netlify / Cloudflare Pages: preview deployments must be noindex (Vercel adds `X-Robots-Tag: noindex` on preview URLs by default; verify for others). Configure redirects for www/apex in the host dashboard.
