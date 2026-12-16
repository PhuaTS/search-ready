# Instructions for coding agents

When asked to build, launch, migrate or audit a website for search engines (SEO, Google Search Console, Bing Webmaster Tools, sitemap, robots.txt, favicon, structured data, indexing), follow `skills/search-ready/SKILL.md` and load files from `skills/search-ready/references/` only as each phase needs them.

Prove the result with:
```bash
node skills/search-ready/scripts/audit.mjs <url>
```
You are done when it exits 0 on the live URL and `SEARCH-LAUNCH.md` exists in the target project.
