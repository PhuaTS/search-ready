# Favicons and site icons

Google shows the favicon next to your result. Bing and browsers use it too. Get it wrong and you get a generic globe.

## The minimal modern set
| File | Size | Purpose |
|---|---|---|
| `/favicon.ico` | 32x32 (can bundle 16 and 48) | Legacy browsers, tools that request it blindly |
| `/icon.svg` | vector, square viewBox | Modern browsers, scales cleanly, can support dark mode via `prefers-color-scheme` in the SVG |
| `/apple-touch-icon.png` | 180x180, opaque background | iOS home screen |
| `/icon-192.png`, `/icon-512.png` | 192, 512 | Web app manifest, Android |
| `/icon-mask.png` (optional) | 512, content in safe zone | `purpose: maskable` |

```html
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
```
See `templates/site.webmanifest`.

## Google's favicon requirements
- Declared with `<link rel="icon">` (also accepted: `shortcut icon`, `apple-touch-icon`, `apple-touch-icon-precomposed`) on the **homepage** of the host.
- **Square (1:1)**. Minimum 8x8, strongly recommended **larger than 48x48** (use multiples of 48: 48, 96, 144, 192, or SVG).
- The icon URL and the homepage must be crawlable: not blocked in robots.txt for Googlebot / Googlebot-Image.
- Stable URL. If you change it, Google picks it up on recrawl, which can take days to weeks.
- One favicon per hostname (subdomains can have their own; subdirectories cannot).
- Must be a visual representation of the brand; inappropriate icons get replaced with a default.

## Generating the set
- Start from one square SVG or a 512x512+ PNG with padding.
- Any of: `realfavicongenerator.net` (manual), `sharp` / ImageMagick in a script, framework conventions (Next.js `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico` auto-generate tags).
- ImageMagick example:
  ```bash
  magick icon-1024.png -resize 180x180 -background white -flatten apple-touch-icon.png
  magick icon-1024.png -resize 192x192 icon-192.png
  magick icon-1024.png -resize 512x512 icon-512.png
  magick icon-1024.png -define icon:auto-resize=48,32,16 favicon.ico
  ```

## Common failures
- Icon only declared on inner pages, not the homepage.
- Non-square source stretched or cropped badly.
- Icon served with `text/html` (a 404 page) or behind auth/CDN rules.
- Transparent apple-touch-icon turning black on iOS.

Sources:
- https://developers.google.com/search/docs/appearance/favicon-in-search
- https://web.dev/articles/add-manifest
- https://evilmartians.com/chronicles/how-to-favicon-in-2021-six-files-that-fit-most-needs
