# Performance and page experience

Core Web Vitals are a light ranking signal and a real conversion factor. Do not block launch on a perfect score; do block on broken mobile rendering.

## Targets (75th percentile of real users)
| Metric | Good | Usual culprits |
|---|---|---|
| LCP (Largest Contentful Paint) | <= 2.5 s | Unoptimised hero image, render-blocking CSS/JS, slow TTFB |
| INP (Interaction to Next Paint) | <= 200 ms | Heavy JS on the main thread, large hydration, third-party scripts |
| CLS (Cumulative Layout Shift) | <= 0.1 | Images/embeds without size, late-loading fonts and banners |

## Checklist
- Hero image: modern format (AVIF/WebP), correct size, `fetchpriority="high"`, never `loading="lazy"` above the fold. Lazy-load below the fold.
- All images and iframes have `width` and `height` (or `aspect-ratio`).
- Fonts: self-host, `font-display: swap`, preload the one or two critical files, subset.
- Ship less JS: static where possible, defer third-party tags, avoid hydrating static content.
- Cache static assets with long `Cache-Control` and hashed file names. Compress (Brotli/gzip). Use a CDN.
- Mobile-first: Google indexes the mobile rendering. Same content and structured data on mobile and desktop.
- HTTPS everywhere, no mixed content.
- No intrusive interstitials covering content on mobile.

## Measuring
- Lab: Lighthouse (`npx lighthouse https://example.com --view`), PageSpeed Insights.
- Field: GSC Core Web Vitals report and CrUX (needs real traffic; new sites show "not enough data").

Sources:
- https://web.dev/articles/vitals
- https://developers.google.com/search/docs/appearance/page-experience
