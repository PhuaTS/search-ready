# Security policy

## Supported versions
The latest release on `main` receives fixes.

## Reporting a vulnerability
Do not open a public issue. Use GitHub's private reporting: **Security > Report a vulnerability** on this repository. You should get a reply within 7 days.

## Scope
- `scripts/audit.mjs` and `scripts/indexnow.mjs` only make HTTP GET requests (and one IndexNow POST) to URLs you pass them. They do not execute fetched content.
- The skill instructs agents never to invent or commit verification tokens or keys. Report any instruction that could lead an agent to leak secrets.
