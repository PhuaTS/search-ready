# Page metadata

## Required on every indexable page
```html
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Primary keyword phrase | Brand</title>
  <meta name="description" content="One or two sentences that summarise this page for a searcher.">
  <link rel="canonical" href="https://example.com/this-page">
</head>
```
- **Title**: unique per page, specific, front-load the topic, about 50 to 60 characters before truncation. Brand at the end. No keyword stuffing. Google may rewrite titles that are vague, duplicated or misleading.
- **Meta description**: unique, about 120 to 160 characters, not a ranking factor but drives click-through. Google often generates its own snippet; Bing uses the description more often.
- **One `<h1>`** that matches the page intent. Logical `h2`/`h3` hierarchy.
- **`lang`** on `<html>`; matches the content language.
- **Images**: meaningful `alt`, explicit `width`/`height`, descriptive file names.

## Open Graph and Twitter cards
Not a Google ranking factor. Used by Bing, social networks, Slack, chat apps and many AI tools for previews.
```html
<meta property="og:type" content="website">
<meta property="og:site_name" content="Brand">
<meta property="og:title" content="Page title">
<meta property="og:description" content="Page description">
<meta property="og:url" content="https://example.com/this-page">
<meta property="og:image" content="https://example.com/og/this-page.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="What the image shows">
<meta name="twitter:card" content="summary_large_image">
```
- `og:image` absolute URL, 1200x630, under about 5 MB, publicly reachable (not behind auth or robots-blocked).

## Multilingual (only if real)
```html
<link rel="alternate" hreflang="en" href="https://example.com/en/page">
<link rel="alternate" hreflang="ms" href="https://example.com/ms/page">
<link rel="alternate" hreflang="x-default" href="https://example.com/page">
```
- Every language version lists all versions including itself (return links required).
- Use language-region (`en-GB`) only when content truly differs by region.
- Bing relies more on `<html lang>` and `content-language` than hreflang.

## Things not to do
- `meta keywords` (ignored by Google; Bing treats stuffing as spam signal).
- Duplicated titles/descriptions from a layout default on every page.
- Hidden text, doorway pages, auto-generated thin pages at scale.

Sources:
- https://developers.google.com/search/docs/appearance/title-link
- https://developers.google.com/search/docs/appearance/snippet
- https://developers.google.com/search/docs/specialty/international/localized-versions
- https://ogp.me/
