# search-ready

[![ci](https://github.com/silentcapitalist/search-ready/actions/workflows/ci.yml/badge.svg)](https://github.com/silentcapitalist/search-ready/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node 18+](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)
![Dependencies: 0](https://img.shields.io/badge/dependencies-0-brightgreen.svg)

**Find out in one command what is stopping Google and Bing from indexing your site.**

```bash
npx github:silentcapitalist/search-ready example.com
```

Free, no account, nothing to install beyond Node 18+ and Git. Most problems come with a suggested fix.

![search-ready listing a noindex tag, a blocking robots.txt, broken JSON-LD and a soft 404, each with its fix](docs/audit-demo.png)

<sub>Output for the deliberately broken site in `tests/fixtures/bad`. Repeated errors, warnings and passes are hidden.</sub>

## What it catches
| Problem | Why it matters |
|---|---|
| `noindex` or `Disallow: /` left over from staging | Search engines are told not to index or crawl the site |
| Canonical loops: `/shop` names `/shop.html`, which redirects back to `/shop` | Search engines get contradictory signals on which URL to index |
| Sitemap URLs that redirect, 404 or are `noindex` | The sitemap points crawlers at the wrong pages |
| Missing pages that return 200 (soft 404) | Junk URLs look like real pages |
| Missing, relative or broken canonicals | Duplicates compete with each other |
| Missing or duplicate titles and descriptions | Poor, repetitive search results |
| Missing, non-square or unreachable favicon | A generic icon next to your result |
| Invalid JSON-LD, self-published star ratings | Markup is ignored or not eligible |

It also checks HTTPS and `www` redirects, viewport, language, headings, Open Graph tags, the web manifest, sitemap limits and dates, signs of Google and Bing verification, and your IndexNow key file.

## Reading the result
| Label | Meaning |
|---|---|
| `ERROR` | Fix it |
| `WARN` | Should fix |
| `CHECK` | The audit could not tell from where it ran. Look yourself |
| `PASS` | Fine |

Exit codes: `0` no errors, `1` errors found, `2` the site could not be reached.

**What it cannot tell you:** whether a page is indexed or how it ranks. Only [Google Search Console](https://search.google.com/search-console) and [Bing Webmaster Tools](https://www.bing.com/webmasters) know that. It reads the HTML your server sends and does not run JavaScript.

## More ways to run it
**Before launch.** Audit a local build as if it were already on its production address:
```bash
npx github:silentcapitalist/search-ready http://localhost:3000 --as https://example.com
```

**In CI.** Errors fail the build. Add `--json` for machine-readable output, or copy the [weekly GitHub workflow](examples/github-action-audit.yml).

**Tell Bing about new pages** with [IndexNow](https://www.indexnow.org/), which Google does not use:
```bash
npx github:silentcapitalist/search-ready indexnow --gen-key
npx github:silentcapitalist/search-ready indexnow --host example.com --key KEY --sitemap https://example.com/sitemap.xml --dry-run
```
Remove `--dry-run` to submit. `npx github:silentcapitalist/search-ready --help` lists every option.

## Let your coding agent fix it
The same repository is an agent skill. It gives a coding agent an eight-phase workflow, reference guides linked to official sources, and templates. The agent fixes the site, proves it with the audit, and writes `SEARCH-LAUNCH.md`, a short list of the steps only you can do, such as verifying ownership.

**Claude Code**
```
/plugin marketplace add silentcapitalist/search-ready
/plugin install search-ready@search-ready
```
Then ask: "Get this site ready for Search Console and Bing."

**Other agents.** Copy `skills/search-ready/` into your project and point your agent's instructions file at its `SKILL.md`.

Guides cover [crawling and indexing](skills/search-ready/references/crawl-and-index.md), [metadata](skills/search-ready/references/metadata.md), [favicons](skills/search-ready/references/favicons.md), [structured data](skills/search-ready/references/structured-data.md), [Search Console](skills/search-ready/references/google-search-console.md), [Bing](skills/search-ready/references/bing-webmaster-tools.md), [IndexNow](skills/search-ready/references/indexnow.md), [performance](skills/search-ready/references/performance.md), [AI search](skills/search-ready/references/ai-search.md) and [framework recipes](skills/search-ready/references/framework-recipes.md) for Next.js, Astro, Nuxt, SvelteKit, WordPress and others.

## Roadmap
- [ ] Required-property checks for structured data
- [ ] Detect content and navigation that only work with JavaScript
- [ ] Find indexable pages missing from the sitemap
- [ ] Repeatable tests of the agent skill across several broken sites

## Contributing
Found a wrong result? [Open an issue](https://github.com/silentcapitalist/search-ready/issues/new/choose) with the command and its output. Search engine rules change, so every rule needs an official source. See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) and [CHANGELOG.md](CHANGELOG.md).

## License
[MIT](LICENSE)
