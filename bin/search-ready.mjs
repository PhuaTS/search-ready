#!/usr/bin/env node
// One command entry point:  npx github:silentcapitalist/search-ready <url>   |   npx github:silentcapitalist/search-ready indexnow ...
import { readFileSync } from "node:fs";

const [cmd] = process.argv.slice(2);
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const help = `search-ready ${pkg.version}
Check if a website is ready for Google Search Console and Bing Webmaster Tools.

Usage
  npx github:silentcapitalist/search-ready <url> [options]      Run the readiness audit
  npx github:silentcapitalist/search-ready indexnow [options]   Submit URLs to IndexNow (Bing and partners)

Audit options
  --json               Machine-readable output
  --max-urls <n>       Sitemap URLs to sample (default 25)
  --indexnow-key <k>   Also check the IndexNow key file
  --as <origin>        Audit a local build as if live there (use before launch)
  --no-dns             Skip the DNS TXT verification lookup

IndexNow options
  --gen-key                                  Print a new key
  --host <host> --key <key> --sitemap <url>  Submit every URL in a sitemap
  --host <host> --key <key> <url> [url...]   Submit specific URLs
  --dry-run                                  Show what would be sent

Exit codes: 0 no errors, 1 errors found, 2 could not run or reach the site.
CHECK lines are things the audit could not determine; look at those yourself.
Docs: ${pkg.homepage}`;

if (!cmd || cmd === "-h" || cmd === "--help" || cmd === "help") { console.log(help); process.exit(cmd ? 0 : 2); }
if (cmd === "-v" || cmd === "--version") { console.log(pkg.version); process.exit(0); }

if (cmd === "indexnow") {
  process.argv.splice(2, 1);
  await import("../skills/search-ready/scripts/indexnow.mjs");
} else {
  await import("../skills/search-ready/scripts/audit.mjs");
}
