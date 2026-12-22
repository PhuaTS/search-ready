#!/usr/bin/env node
// search-ready audit: checks a live or local URL for Google Search Console and
// Bing Webmaster Tools readiness. Zero dependencies. Node 18+.
//
// Usage:
//   node audit.mjs https://example.com [--json] [--max-urls 25] [--indexnow-key KEY] [--no-dns]
//
// Exit code: 0 = no errors, 1 = errors found, 2 = could not run.

import { resolveTxt } from "node:dns/promises";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
// Accept "example.com" as well as "https://example.com".
const optsWithValue = new Set(["--max-urls", "--indexnow-key"]);
const rawTarget = args.find((a, i) => !a.startsWith("-") && !optsWithValue.has(args[i - 1]));
const target = rawTarget && (/^https?:\/\//.test(rawTarget) ? rawTarget : /^[\w.-]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(rawTarget) ? `https://${rawTarget}` : null);
if (!target) {
  console.error("Usage: search-ready <url> [--json] [--max-urls N] [--indexnow-key KEY] [--no-dns]\nExample: npx search-ready example.com");
  process.exit(2);
}

const MAX_URLS = Number(opt("--max-urls", 25));
const INDEXNOW_KEY = opt("--indexnow-key", null);
const UA = "search-ready-audit/1.0";
const results = [];
const report = (level, area, msg, fix) => results.push({ level, area, msg, fix });
const err = (a, m, f) => report("error", a, m, f);
const warn = (a, m, f) => report("warn", a, m, f);
const ok = (a, m) => report("pass", a, m);

async function get(url, { redirect = "follow" } = {}) {
  try {
    const res = await fetch(url, { redirect, headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) });
    const body = redirect === "manual" ? "" : await res.text();
    return { status: res.status, headers: res.headers, body, url: res.url || url };
  } catch (e) {
    return { status: 0, headers: new Headers(), body: "", url, error: e.message };
  }
}

// ---------- tiny HTML helpers (regex based; good enough for a linter) ----------
const attrs = (tag) => {
  const out = {};
  for (const m of tag.matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
    out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return out;
};
const head = (html) => (html.match(/<head[\s\S]*?<\/head>/i) || [html])[0];
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => attrs(m[0].slice(name.length + 1)));
const metaBy = (html, key, val) => tags(head(html), "meta").filter((t) => (t[key] || "").toLowerCase() === val.toLowerCase());
const metaContent = (html, key, val) => metaBy(html, key, val)[0]?.content;
const links = (html, rel) => tags(head(html), "link").filter((t) => (t.rel || "").toLowerCase().split(/\s+/).includes(rel));
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const title = (html) => { const m = head(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i); return m ? decode(m[1].trim()) : null; };
const jsonLd = (html) =>
  [...html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => {
    try { return { ok: true, data: JSON.parse(m[1]) }; } catch (e) { return { ok: false, error: e.message }; }
  });
const ldTypes = (blocks) => {
  const types = new Set();
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === "object") {
      [].concat(n["@type"] || []).forEach((t) => types.add(t));
      Object.values(n).forEach(walk);
    }
  };
  blocks.filter((b) => b.ok).forEach((b) => walk(b.data));
  return types;
};
const abs = (href, base) => { try { return new URL(href, base).href; } catch { return null; } };
const norm = (u) => { try { const x = new URL(u); x.hash = ""; return x.href.replace(/\/$/, ""); } catch { return u; } };
const isNoindex = (html, headers) =>
  /noindex|none/i.test(metaContent(html, "name", "robots") || "") ||
  /noindex|none/i.test(metaContent(html, "name", "googlebot") || "") ||
  /noindex|none/i.test(headers.get("x-robots-tag") || "");

// ---------- checks ----------
async function checkTransport(base) {
  const u = new URL(base);
  const isLocal = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(u.hostname);
  if (u.protocol !== "https:" && !isLocal) err("transport", "Site is not served over HTTPS.", "Serve every URL over HTTPS; both Google and Bing prefer HTTPS canonicals.");
  if (u.protocol === "https:") {
    const http = await get(base.replace(/^https:/, "http:"), { redirect: "manual" });
    if (http.status >= 300 && http.status < 400 && (http.headers.get("location") || "").startsWith("https:")) ok("transport", "HTTP redirects to HTTPS.");
    else if (http.status) warn("transport", `HTTP version returned ${http.status} instead of a redirect to HTTPS.`, "Add a single 301 from http:// to https://.");
  }
  if (!isLocal) {
    const alt = new URL(base);
    alt.hostname = u.hostname.startsWith("www.") ? u.hostname.slice(4) : `www.${u.hostname}`;
    const r = await get(alt.href, { redirect: "manual" });
    if (r.status >= 300 && r.status < 400) ok("transport", `${alt.hostname} redirects (host is consolidated).`);
    else if (r.status === 200) warn("transport", `Both ${u.hostname} and ${alt.hostname} return 200 (duplicate host).`, "Pick one host and 301 the other to it.");
  }
}

function checkPageHead(url, res, { isHome }) {
  const html = res.body;
  const area = isHome ? "homepage" : `page ${new URL(url).pathname}`;
  const t = title(html);
  if (!t) err(area, "Missing <title>.", "Add a unique, descriptive <title> (about 50 to 60 characters).");
  else if (t.length > 65) warn(area, `Title is ${t.length} chars; may be truncated.`, "Aim for 50 to 60 characters.");
  else if (t.length < 10) warn(area, `Title is very short (${t.length} chars).`);
  const d = metaContent(html, "name", "description");
  if (!d) warn(area, "Missing meta description.", "Add a unique summary of about 120 to 160 characters.");
  else if (d.length > 170) warn(area, `Meta description is ${d.length} chars; will be truncated.`);
  const canon = links(html, "canonical");
  if (canon.length === 0) err(area, "Missing rel=canonical.", "Add <link rel=\"canonical\" href=\"<absolute self URL>\">.");
  else if (canon.length > 1) err(area, `${canon.length} canonical tags found.`, "Keep exactly one.");
  else {
    const href = canon[0].href || "";
    if (!/^https?:\/\//.test(href)) warn(area, `Canonical is relative (${href}).`, "Use an absolute URL.");
    const c = abs(href, url);
    if (c && norm(c) !== norm(res.url)) warn(area, `Canonical points elsewhere: ${c}`, "Fine only if intentional (duplicate page). Otherwise make it self-referencing.");
  }
  if (isNoindex(html, res.headers)) err(area, "Page is noindex (meta robots or X-Robots-Tag).", "Remove noindex from pages meant to rank. Check staging flags leaked to production.");
  if (!/<html\b[^>]*\blang\s*=/i.test(html)) warn(area, "<html> has no lang attribute.");
  if (!metaBy(html, "name", "viewport").length) err(area, "Missing viewport meta (mobile-first indexing).", "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">");
  const h1 = (html.match(/<h1\b/gi) || []).length;
  if (h1 === 0) warn(area, "No <h1> found in the HTML (if added by JS, crawlers may still see it, but server-render it).");
  for (const p of ["og:title", "og:description", "og:image", "og:url"]) {
    if (!metaContent(html, "property", p)) warn(area, `Missing ${p}.`, "Open Graph drives link previews (Bing, social, chat apps).");
  }
  const blocks = jsonLd(html);
  blocks.filter((b) => !b.ok).forEach((b) => err(area, `Invalid JSON-LD: ${b.error}`, "Fix the JSON syntax; invalid blocks are ignored entirely."));
  return { blocks, html };
}

async function checkHomepage(base) {
  const res = await get(base);
  if (res.status !== 200) { err("homepage", `Homepage returned ${res.status || res.error}.`); return null; }
  ok("homepage", "Homepage returns 200.");
  const { blocks, html } = checkPageHead(base, res, { isHome: true });
  const types = ldTypes(blocks);
  if (!types.has("WebSite")) warn("structured-data", "No WebSite JSON-LD on homepage.", "Add WebSite {name, url} so Google shows your preferred site name.");
  else ok("structured-data", "WebSite JSON-LD present.");
  if (![...types].some((t) => /Organization|LocalBusiness|Person|Corporation/.test(t))) warn("structured-data", "No Organization/LocalBusiness/Person JSON-LD.", "Add Organization {name, url, logo, sameAs}.");
  else ok("structured-data", "Organization-type JSON-LD present.");
  return res;
}

async function checkFavicons(base, home) {
  const html = home.body;
  const icons = [...links(html, "icon"), ...links(html, "shortcut")];
  if (!icons.length) {
    const ico = await get(new URL("/favicon.ico", base).href);
    const icoType = ico.headers.get("content-type") || "";
    if (ico.status === 200 && !/text\/html/.test(icoType)) warn("favicon", "No <link rel=icon>; only /favicon.ico fallback found.", "Declare icons explicitly on the homepage.");
    else err("favicon", "No favicon declared and /favicon.ico missing.", "See references/favicons.md.");
  }
  for (const l of icons) {
    const u = abs(l.href, home.url);
    const r = await get(u);
    if (r.status === 0) warn("favicon", `Icon ${l.href} could not be fetched (${r.error}). Check it is publicly reachable.`);
    else if (r.status !== 200) err("favicon", `Icon ${l.href} returned ${r.status}.`);
    else {
      const ct = r.headers.get("content-type") || "";
      if (!/image|icon|svg|octet-stream/.test(ct)) warn("favicon", `Icon ${l.href} served as "${ct}".`, "Serve with an image/* content type.");
      else ok("favicon", `Icon ${l.href} reachable (${ct}).`);
    }
    if (l.sizes && /\d+x\d+/.test(l.sizes)) {
      const [w, h] = l.sizes.split("x").map(Number);
      if (w !== h) err("favicon", `Icon ${l.href} is not square (${l.sizes}).`, "Google requires a 1:1 favicon.");
    }
  }
  if (!icons.some((l) => /svg/.test(l.type || "") || /\.svg(\?|$)/.test(l.href || "")) && !icons.some((l) => Number((l.sizes || "0").split("x")[0]) >= 48))
    warn("favicon", "No icon of 48x48+ or SVG declared.", "Add <link rel=\"icon\" href=\"/icon.svg\" type=\"image/svg+xml\"> or a 48/96/192 px PNG.");
  if (!links(html, "apple-touch-icon").length) warn("favicon", "No apple-touch-icon (180x180).");
  const man = links(html, "manifest")[0];
  if (!man) warn("favicon", "No web app manifest linked.", "Link /site.webmanifest with 192 and 512 px icons.");
  else {
    const r = await get(abs(man.href, home.url));
    try {
      const m = JSON.parse(r.body);
      const sizes = (m.icons || []).map((i) => i.sizes).join(" ");
      if (!/192x192/.test(sizes) || !/512x512/.test(sizes)) warn("favicon", "Manifest lacks 192x192 and/or 512x512 icons.");
      else ok("favicon", "Manifest has 192 and 512 icons.");
    } catch { err("favicon", `Manifest ${man.href} is missing or not valid JSON (status ${r.status}).`); }
  }
}

async function checkRobots(base) {
  const r = await get(new URL("/robots.txt", base).href);
  if (r.status === 404) { warn("robots", "robots.txt missing (treated as allow-all).", "Add one with a Sitemap: line."); return []; }
  if (r.status >= 500) { err("robots", `robots.txt returned ${r.status}. Google may pause crawling the whole site.`); return []; }
  if (r.status !== 200) { warn("robots", `robots.txt returned ${r.status}.`); return []; }
  ok("robots", "robots.txt reachable.");
  // Parse groups for * , Googlebot, Bingbot
  const lines = r.body.split(/\r?\n/).map((l) => l.replace(/#.*/, "").trim()).filter(Boolean);
  let agents = [], inRules = false;
  const groups = {};
  for (const line of lines) {
    const [k, ...v] = line.split(":");
    const key = k.trim().toLowerCase(), val = v.join(":").trim();
    if (key === "user-agent") { if (inRules) { agents = []; inRules = false; } agents.push(val.toLowerCase()); }
    else if (key === "disallow" || key === "allow") { inRules = true; agents.forEach((a) => (groups[a] ||= []).push([key, val])); }
  }
  for (const bot of ["*", "googlebot", "bingbot"]) {
    const g = groups[bot];
    if (g && g.some(([k, v]) => k === "disallow" && v === "/") && !g.some(([k, v]) => k === "allow" && v === "/"))
      err("robots", `robots.txt blocks the entire site for "${bot}".`, "Remove \"Disallow: /\" (common leftover from staging).");
  }
  if (/^\s*noindex\s*:/im.test(r.body)) warn("robots", "robots.txt uses \"Noindex:\", which Google does not support.", "Use meta robots or X-Robots-Tag.");
  const sitemaps = [...r.body.matchAll(/^\s*sitemap\s*:\s*(\S+)/gim)].map((m) => m[1]);
  if (!sitemaps.length) warn("robots", "No Sitemap: line in robots.txt.", "Add \"Sitemap: https://<host>/sitemap.xml\" so Bing and others discover it.");
  sitemaps.filter((s) => !/^https?:\/\//.test(s)).forEach((s) => err("robots", `Sitemap URL must be absolute: ${s}`));
  return sitemaps;
}

async function collectSitemap(url, out, depth = 0) {
  const r = await get(url);
  if (r.status !== 200) { err("sitemap", `${url} returned ${r.status || r.error}.`); return; }
  if (!/<(urlset|sitemapindex)\b/i.test(r.body)) { err("sitemap", `${url} is not a valid XML sitemap.`); return; }
  const locs = [...r.body.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)].map((m) => decode(m[1]));
  if (/<sitemapindex\b/i.test(r.body)) {
    if (depth > 0) { err("sitemap", `Nested sitemap index at ${url} (not allowed).`); return; }
    for (const l of locs) await collectSitemap(l, out, depth + 1);
    return;
  }
  if (locs.length > 50000) err("sitemap", `${url} has ${locs.length} URLs (max 50,000).`, "Split into multiple sitemaps under a sitemap index.");
  if (Buffer.byteLength(r.body) > 50 * 1024 * 1024) err("sitemap", `${url} exceeds 50 MB uncompressed.`);
  const lastmods = (r.body.match(/<lastmod>/gi) || []).length;
  if (lastmods && new Set([...r.body.matchAll(/<lastmod>([^<]+)</gi)].map((m) => m[1])).size === 1 && locs.length > 5)
    warn("sitemap", "Every <lastmod> is identical; search engines will learn to ignore it.", "Use the real last content change date per URL.");
  out.push(...locs);
}

async function checkSitemap(base, robotsSitemaps) {
  const list = robotsSitemaps.length ? robotsSitemaps : [new URL("/sitemap.xml", base).href];
  const urls = [];
  for (const s of list) await collectSitemap(s, urls);
  if (!urls.length) { err("sitemap", "No URLs found in sitemap(s)."); return []; }
  ok("sitemap", `${urls.length} URL(s) in sitemap.`);
  const host = new URL(base).host;
  const foreign = urls.filter((u) => { try { return new URL(u).host !== host; } catch { return true; } });
  if (foreign.length) err("sitemap", `${foreign.length} sitemap URL(s) not on ${host} or not absolute (e.g. ${foreign[0]}).`, "Sitemap URLs must be absolute and on the same host/protocol.");
  const dup = urls.length - new Set(urls).size;
  if (dup) warn("sitemap", `${dup} duplicate URL(s) in sitemap.`);
  return urls;
}

async function checkSampledUrls(urls, base) {
  const host = new URL(base).host;
  const sample = urls.filter((u) => { try { return new URL(u).host === host; } catch { return false; } }).slice(0, MAX_URLS);
  let bad = 0;
  for (const u of sample) {
    const r = await get(u, { redirect: "manual" });
    if (r.status >= 300 && r.status < 400) { bad++; err("sitemap-urls", `${u} redirects (${r.status}) to ${r.headers.get("location")}.`, "List only final, canonical 200 URLs."); continue; }
    if (r.status !== 200) { bad++; err("sitemap-urls", `${u} returned ${r.status || r.error}.`); continue; }
    const body = await (await get(u)).body;
    const fake = { body, headers: r.headers, url: u };
    if (isNoindex(body, r.headers)) { bad++; err("sitemap-urls", `${u} is in the sitemap but noindex.`, "Remove it from the sitemap or drop noindex."); }
    const c = links(body, "canonical")[0];
    if (c && norm(abs(c.href, u)) !== norm(u)) { bad++; warn("sitemap-urls", `${u} canonicalizes to ${c.href}.`, "Sitemaps should list canonical URLs only."); }
    if (norm(u) !== norm(base)) checkPageHead(u, fake, { isHome: false });
  }
  if (!bad) ok("sitemap-urls", `Sampled ${sample.length} URL(s): all 200, indexable, self-canonical.`);
}

async function checkSoft404(base) {
  const r = await get(new URL(`/search-ready-404-check-${Date.now()}`, base).href);
  if (r.status === 200) err("errors", "Non-existent URL returns 200 (soft 404).", "Return a real 404 status for unknown routes (SPA catch-alls often break this).");
  else if (r.status === 404 || r.status === 410) ok("errors", `Unknown URLs return ${r.status}.`);
  else warn("errors", `Unknown URL returned ${r.status}.`);
}

async function checkVerification(base, home) {
  const g = metaContent(home.body, "name", "google-site-verification");
  const b = metaContent(home.body, "name", "msvalidate.01");
  if (g) ok("verification", "google-site-verification meta tag found.");
  if (b) ok("verification", "msvalidate.01 (Bing) meta tag found.");
  const bingXml = await get(new URL("/BingSiteAuth.xml", base).href);
  if (bingXml.status === 200 && /<users>/i.test(bingXml.body)) ok("verification", "BingSiteAuth.xml found.");
  let dnsG = false;
  const host = new URL(base).hostname;
  if (!flag("--no-dns") && !/^(localhost|127\.)/.test(host)) {
    const apex = host.replace(/^www\./, "");
    try {
      const txt = (await resolveTxt(apex)).map((r) => r.join(""));
      dnsG = txt.some((t) => t.startsWith("google-site-verification="));
      if (dnsG) ok("verification", `DNS TXT google-site-verification found on ${apex} (Domain property ready).`);
    } catch { /* no TXT or DNS unavailable */ }
  }
  if (!g && !dnsG) warn("verification", "No Google verification detected (meta or DNS TXT). HTML-file method cannot be auto-detected.", "See references/google-search-console.md. Owner must add the token from GSC.");
  if (!b && bingXml.status !== 200) warn("verification", "No Bing verification detected.", "Fastest path: import the site from Google Search Console inside Bing Webmaster Tools.");
}

async function checkIndexNow(base) {
  if (!INDEXNOW_KEY) return;
  const r = await get(new URL(`/${INDEXNOW_KEY}.txt`, base).href);
  if (r.status === 200 && r.body.trim() === INDEXNOW_KEY) ok("indexnow", "IndexNow key file served correctly.");
  else err("indexnow", `IndexNow key file /${INDEXNOW_KEY}.txt missing or wrong content (status ${r.status}).`, "Serve a UTF-8 text file whose only content is the key.");
}

// ---------- run ----------
const base = new URL(target).origin + "/";
const home = await checkHomepage(target);
if (home) {
  await checkTransport(base);
  await checkFavicons(base, home);
  const sm = await checkRobots(base);
  const urls = await checkSitemap(base, sm);
  if (urls.length) await checkSampledUrls(urls, base);
  await checkSoft404(base);
  await checkVerification(base, home);
  await checkIndexNow(base);
}

const counts = { error: 0, warn: 0, pass: 0 };
results.forEach((r) => counts[r.level]++);
if (flag("--json")) {
  console.log(JSON.stringify({ target, counts, results }, null, 2));
} else {
  const icon = { error: "ERROR", warn: "WARN ", pass: "PASS " };
  console.log(`\nsearch-ready audit: ${target}\n`);
  for (const level of ["error", "warn", "pass"]) {
    for (const r of results.filter((x) => x.level === level)) {
      console.log(`${icon[level]} [${r.area}] ${r.msg}${r.fix ? `\n        fix: ${r.fix}` : ""}`);
    }
  }
  console.log(`\n${counts.error} error(s), ${counts.warn} warning(s), ${counts.pass} passed.`);
}
process.exit(counts.error ? 1 : 0);
