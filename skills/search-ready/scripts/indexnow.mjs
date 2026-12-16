#!/usr/bin/env node
// Submit URLs to IndexNow (Bing, Yandex, Seznam, Naver and others share submissions).
// Google does NOT use IndexNow. Zero dependencies. Node 18+.
//
// Usage:
//   node indexnow.mjs --host example.com --key <KEY> --sitemap https://example.com/sitemap.xml [--dry-run]
//   node indexnow.mjs --host example.com --key <KEY> https://example.com/a https://example.com/b
//   node indexnow.mjs --gen-key        # prints a new random key
//
// The key file must already be live at https://<host>/<KEY>.txt containing only the key.

import { randomBytes } from "node:crypto";

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };

if (args.includes("--gen-key")) { console.log(randomBytes(16).toString("hex")); process.exit(0); }

const host = opt("--host");
const key = opt("--key") || process.env.INDEXNOW_KEY;
const sitemap = opt("--sitemap");
const dry = args.includes("--dry-run");
if (!host || !key) { console.error("Required: --host <host> --key <key> (or INDEXNOW_KEY env)."); process.exit(2); }
if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) { console.error("Key must be 8 to 128 chars of a-z, A-Z, 0-9, '-'."); process.exit(2); }

let urls = args.filter((a) => /^https?:\/\//.test(a) && a !== sitemap);
if (sitemap) {
  const read = async (u) => {
    const xml = await (await fetch(u)).text();
    const locs = [...xml.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, "&"));
    return /<sitemapindex\b/i.test(xml) ? (await Promise.all(locs.map(read))).flat() : locs;
  };
  urls.push(...(await read(sitemap)));
}
urls = [...new Set(urls)].filter((u) => new URL(u).host === host);
if (!urls.length) { console.error("No URLs on that host to submit."); process.exit(2); }

const keyLocation = `https://${host}/${key}.txt`;
const check = await fetch(keyLocation).then((r) => r.text()).catch(() => "");
if (check.trim() !== key) { console.error(`Key file not live or wrong at ${keyLocation}. Deploy it first.`); process.exit(1); }

for (let i = 0; i < urls.length; i += 10000) {
  const urlList = urls.slice(i, i + 10000);
  const body = { host, key, keyLocation, urlList };
  if (dry) { console.log(`[dry-run] would submit ${urlList.length} URL(s)`); continue; }
  const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
  });
  const meaning = { 200: "OK", 202: "Accepted, key validation pending", 400: "Bad request", 403: "Key not valid", 422: "URLs do not match host/key", 429: "Too many requests" }[r.status] || "";
  console.log(`IndexNow: ${r.status} ${meaning} (${urlList.length} URLs)`);
  if (r.status >= 400) process.exit(1);
}
