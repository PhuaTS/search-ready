# Structured data (JSON-LD)

Use JSON-LD in a `<script type="application/ld+json">`, server-rendered. Mark up only what is **visible on the page** and true. Misleading markup can earn a manual action.

## Homepage: site name and logo (always)
```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://example.com/#website",
      "name": "Brand",
      "alternateName": ["Brand Inc", "BR"],
      "url": "https://example.com/",
      "publisher": { "@id": "https://example.com/#org" }
    },
    {
      "@type": "Organization",
      "@id": "https://example.com/#org",
      "name": "Brand Inc",
      "url": "https://example.com/",
      "logo": "https://example.com/logo-512.png",
      "sameAs": [
        "https://www.linkedin.com/company/brand",
        "https://github.com/brand"
      ]
    }
  ]
}
```
- `WebSite.name` is how Google picks the **site name** shown above results. Keep it consistent with `og:site_name`, title suffix and on-page branding.
- Logo: at least 112x112, crawlable, square or close to it looks best.
- Use `LocalBusiness` (or a subtype such as `Restaurant`) instead of `Organization` for a physical business; add `address`, `telephone`, `openingHoursSpecification`, `geo`. Keep it identical to the Google Business Profile.
- A personal site can use `Person`.

## Page-type markup (only when it matches)
| Page | Type | Key properties |
|---|---|---|
| Blog post, news | `Article` / `BlogPosting` / `NewsArticle` | `headline`, `image`, `datePublished`, `dateModified`, `author` (with `url`) |
| Product page | `Product` + `Offer` | `name`, `image`, `offers.price`, `priceCurrency`, `availability`; `aggregateRating` only with real reviews |
| Any nested page | `BreadcrumbList` | `itemListElement` with `position`, `name`, `item` |
| Software | `SoftwareApplication` | `name`, `operatingSystem`, `applicationCategory`, `offers` |
| Event | `Event` | `startDate`, `location`, `eventStatus` |
| Job listing | `JobPosting` | `datePosted`, `validThrough`, `hiringOrganization`, `jobLocation` |
| Video | `VideoObject` | `name`, `thumbnailUrl`, `uploadDate`, `contentUrl` or `embedUrl` |

## Rich result reality check
- Eligibility is not a guarantee.
- `FAQPage` rich results: only well-known government and health sites.
- `HowTo` rich results: retired.
- Self-serving reviews (a business marking up reviews of itself) are not eligible for review stars.
- Check Google's search gallery for what is currently supported before adding a type for rich results.

## Validation
- Google Rich Results Test: https://search.google.com/test/rich-results
- Schema.org validator: https://validator.schema.org/
- The audit script checks JSON syntax and presence of WebSite / Organization; it does not validate required properties.

Sources:
- https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data
- https://developers.google.com/search/docs/appearance/site-names
- https://developers.google.com/search/docs/appearance/structured-data/organization
- https://developers.google.com/search/docs/appearance/structured-data/search-gallery
