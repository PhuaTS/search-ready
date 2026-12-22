# search-ready

[![ci](https://github.com/silentcapitalist/search-ready/actions/workflows/ci.yml/badge.svg)](https://github.com/silentcapitalist/search-ready/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node 18+](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)
![Dependencies: 0](https://img.shields.io/badge/dependencies-0-brightgreen.svg)

An agent skill that makes coding agents ship websites ready for **Google Search Console** and **Bing Webmaster Tools**: crawlable, correctly described, branded in results (favicon, site name, logo), verifiable, and submitted. It ends with an audit that proves it and a handoff for the steps only the site owner can do.

Works as a Claude Code plugin, an Agent Skill (`SKILL.md`), or plain instructions for any agent that reads `AGENTS.md` (Codex, Cursor, Copilot, Gemini CLI).

![search-ready audit catching a staging noindex, blocked robots.txt, broken JSON-LD and a soft 404](docs/audit-demo.png)

<sub>The audit run against the broken test fixture in `tests/fixtures/bad` (repeated per-page errors hidden).</sub>

## Why this exists
Agents build good-looking sites that search engines cannot use: client-rendered content, staging `noindex` left on, no canonical, `/favicon.ico` that is really a 200 HTML page, sitemaps full of redirects, invented verification tokens, and calls to retired ping endpoints. Most SEO prompts are prose checklists. This one is a workflow with a **definition of done enforced by a script**.

## What it covers
| Area | What the agent does |
|---|---|
| Crawlability | Env-gated robots.txt, generated sitemap (canonical 200 URLs only, real lastmod), canonicals, one-hop 301s, real 404s |
| Metadata | Unique title and description, lang, viewport, H1, Open Graph and Twitter cards, hreflang when needed |
| Identity | Favicon set that meets Google's rules, web manifest, WebSite (site name) and Organization (logo) JSON-LD |
| Structured data | Page-type JSON-LD only where it matches visible content, with an honest rich-results reality check |
| Google Search Console | Domain vs URL-prefix choice, env-wired verification, sitemap submission, URL Inspection, API notes |
| Bing Webmaster Tools | Import from GSC, manual verification, Bing-specific differences |
| IndexNow | Key file, post-deploy submitter script (Bing and partners; Google does not use it) |
| Performance | Core Web Vitals targets and the fixes that move them |
| AI search | AI crawler tokens, training vs citation trade-off, llms.txt facts vs hype |
| Frameworks | Next.js, Astro, Nuxt, SvelteKit, Remix, static generators, SPAs, WordPress |

## Quick start: audit any site in one command
```bash
npx search-ready example.com
```
No install, no dependencies, Node 18+. Exit code 1 if problems are found, so it works in CI. `npx search-ready --help` lists options.

## Install the agent skill

**Claude Code (plugin)**
```bash
/plugin marketplace add silentcapitalist/search-ready
/plugin install search-ready@search-ready
```

**Claude Code (skill only)**: copy `skills/search-ready/` to `~/.claude/skills/search-ready/` (all projects) or `.claude/skills/search-ready/` (one project).

**Other agents**: copy `skills/search-ready/` and `AGENTS.md` into the project, or point your agent's rules file at `skills/search-ready/SKILL.md`.

## Use
Ask your agent naturally: "make this site ready for Search Console and Bing", "audit SEO before launch", "why isn't my favicon showing in Google".

Or run the tools directly:
```bash
npx search-ready https://example.com
npx search-ready http://localhost:3000 --as https://example.com   # before launch
npx search-ready indexnow --gen-key
npx search-ready indexnow --host example.com --key KEY --sitemap https://example.com/sitemap.xml --dry-run
```
From a clone, `node bin/search-ready.mjs` does the same.

### What the audit checks
HTTPS and host consolidation, title, description, canonical (including canonicals that redirect or loop), noindex (meta and header), viewport, lang, H1, Open Graph, JSON-LD syntax, WebSite and Organization presence, favicon reachability and squareness, apple-touch-icon, manifest icons, robots.txt (blocking, `Noindex:` misuse, Sitemap line), sitemap validity and limits, foreign or duplicate URLs, identical lastmod, duplicate titles and descriptions, self-published ratings, sampled URLs (200, indexable, self-canonical), soft 404s, Google verification (meta or DNS TXT), Bing verification (meta or BingSiteAuth.xml), IndexNow key file.
Results come in four levels: `ERROR` (fix it), `WARN` (should fix), `CHECK` (the audit could not tell from where it ran, so look yourself) and `PASS`.
Exit codes: 0 no errors, 1 errors found, 2 site could not be reached. It drops straight into CI. See `examples/github-action-audit.yml`.

It does not replace Search Console. It catches the mistakes that stop Search Console from ever seeing your site.

## Layout
```
.claude-plugin/        plugin + marketplace manifests
bin/                   npx entry point (search-ready)
skills/search-ready/
  SKILL.md             the workflow (entry point)
  references/          one file per area, with official sources
  scripts/             audit.mjs, indexnow.mjs
  templates/           robots, sitemaps, manifest, head, JSON-LD, SEARCH-LAUNCH.md
tests/                 fixture sites + node:test suite
examples/              CI workflow for a website repo
AGENTS.md              entry point for non-Claude agents
```

## Roadmap
- [ ] `--dir` mode to audit a static build output without a server
- [ ] Structured data required-property checks per type
- [ ] Image checks: alt text coverage, oversized hero images
- [ ] Optional Search Console API helper (sitemap submit) for owners who provide a service account
- [ ] Evals: run the skill against sample broken sites and score audit results before/after

## Contributing
Search engine rules change. Every claim in `references/` links to an official source. See [CONTRIBUTING.md](CONTRIBUTING.md), report outdated rules with the **Outdated guidance** issue template, and see [SECURITY.md](SECURITY.md) for private reports. Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License
MIT
