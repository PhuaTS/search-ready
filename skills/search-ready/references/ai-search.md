# AI search and AI crawlers

Separate fact from hype before acting.

## What is established
- Google AI Overviews / AI Mode draw from the normal Google index. There is **no special markup** required; standard SEO applies. Pages must be indexable and eligible for a snippet.
- Bing's index feeds Microsoft Copilot and several third-party AI search tools. Bing readiness matters more than it used to.
- Most AI crawlers **do not execute JavaScript**. Server-rendered HTML is the single biggest lever.
- Clear entity data (Organization JSON-LD, consistent name, `sameAs`) and plain, well-structured text help any system summarise you correctly.

## Controlling AI crawlers in robots.txt
Decide per business goal: being cited in AI answers (allow search/user-fetch bots) vs. keeping content out of model training (block training bots). Tokens change; check each vendor's docs before shipping.

| Vendor | Training crawler | Search / citation | User-triggered fetch |
|---|---|---|---|
| OpenAI | `GPTBot` | `OAI-SearchBot` | `ChatGPT-User` |
| Anthropic | `ClaudeBot` | `Claude-SearchBot` | `Claude-User` |
| Perplexity | n/a | `PerplexityBot` | `Perplexity-User` |
| Google | `Google-Extended` (Gemini use; does not affect Google Search) | Googlebot | n/a |
| Apple | `Applebot-Extended` (training opt-out) | `Applebot` | n/a |
| Common Crawl | `CCBot` | n/a | n/a |

Example: allow AI search citation, opt out of training:
```
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

User-agent: Google-Extended
Disallow: /

User-agent: CCBot
Disallow: /

User-agent: *
Allow: /

Sitemap: https://example.com/sitemap.xml
```
- Blocking `Googlebot` or `Bingbot` to avoid AI features removes you from search entirely. Do not.
- robots.txt is voluntary; user-triggered fetchers may not honour it the same way.

## llms.txt
A proposed convention (`/llms.txt`, markdown index of key pages for LLMs). **Not used by Google Search**, and no major AI search engine has confirmed using it for ranking or citation. It is cheap to add for documentation sites whose users paste docs into coding agents. Do not present it as an SEO feature.

Sources:
- https://developers.google.com/search/docs/appearance/ai-features
- https://developers.google.com/search/docs/crawling-indexing/overview-google-crawlers
- https://platform.openai.com/docs/bots
- https://support.anthropic.com (search "crawler")
- https://llmstxt.org/
