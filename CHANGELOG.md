# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-22
### Added
- `npx search-ready <url>` one-command audit, with `indexnow` subcommand, `--help` and `--version`. Accepts bare domains.
- `search-ready` skill: 8-phase workflow from discovery to owner handoff.
- References: crawl and index, metadata, favicons, structured data, Google Search Console, Bing Webmaster Tools, IndexNow, performance, AI search, framework recipes.
- `audit.mjs`: zero-dependency readiness audit with `--json` output and CI exit codes.
- Audit detects canonicals that redirect, loop back to their own page, or return an error.
- `CHECK` level for anything the audit cannot determine (unreachable `www` or `http`, verification done by DNS or file, results behind a proxy), so unknowns are neither hidden nor reported as faults.
- Audit follows a bare domain to the host that serves the site, and exits 2 when the site cannot be reached.
- `--as <origin>` audits a local build as if it were live, so inner pages and the sitemap are checked before launch.
- Audit flags duplicate titles and descriptions, self-published ratings and non-square PNG icons, and recognises LocalBusiness subtypes such as Bakery.
- `indexnow.mjs`: key generation and URL submission.
- Templates: robots.txt, sitemaps, web manifest, head snippet, JSON-LD, `SEARCH-LAUNCH.md`.
- Claude Code plugin and marketplace manifests, `AGENTS.md` for other agents.
- Fixture-based and CLI tests, CI on Node 18, 20, 22, 24, and automatic npm publishing on release.

[Unreleased]: https://github.com/silentcapitalist/search-ready/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/silentcapitalist/search-ready/releases/tag/v0.1.0
