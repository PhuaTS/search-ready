# Contributing

Thanks for helping. Search engine rules change often, so accuracy matters more than volume.

## Ground rules
- **Cite an official source** (Google Search Central, Bing Webmaster help, schema.org, indexnow.org, framework docs) for every rule you add or change in `skills/search-ready/references/`. No blog posts as the only source.
- **Keep `SKILL.md` short.** Detail belongs in `references/`; the skill links to it.
- **No dependencies** in `scripts/`. Node 18+ built-ins only.
- **Every audit change needs a test.** Add or update a fixture in `tests/fixtures/` and an assertion in `tests/audit.test.mjs`.
- Plain language, no hype, no em dashes.

## Workflow
1. Fork and create a branch: `git checkout -b fix/short-description`.
2. Make the change and run `npm test`.
3. Add a line under `[Unreleased]` in `CHANGELOG.md`.
4. Open a pull request using the template.

## Reporting outdated guidance
Open an issue with the **Outdated guidance** template and link the official page that changed.
