#!/usr/bin/env node
// search-ready audit: checks a live or local URL for Google Search Console and
// Bing Webmaster Tools readiness. Zero dependencies. Node 18+.
//
// Usage:
//   node audit.mjs https://example.com [--json] [--max-urls 25] [--indexnow-key KEY] [--no-dns] [--as https://production]
//
// Levels: error = fix it, warn = should fix, unknown = could not be determined from here,
// pass = fine. Exit code: 0 = no errors, 1 = errors found, 2 = could not run.

import { resolveTxt } from "node:dns/promises";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
// Accept "example.com" as well as "https://example.com".
const optsWithValue = new Set(["--max-urls", "--indexnow-key", "--as"]);
const rawTarget = args.find((a, i) => !a.startsWith("-") && !optsWithValue.has(args[i - 1]));
const target = rawTarget && (/^https?:\/\//.test(rawTarget) ? rawTarget : /^[\w.-]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(rawTarget) ? `https://${rawTarget}` : null);
if (!target) {
  console.error("Usage: search-ready <url> [--json] [--max-urls N] [--indexnow-key KEY] [--no-dns] [--as https://production]\nExample: npx github:silentcapitalist/search-ready example.com");
  process.exit(2);
}

// --as https://example.com audits a local build as if it were already live on that origin:
// requests for the production origin are answered by the server given as <url>.
const AS = (() => {
  const v = opt("--as", null);
  if (!flag("--as")) return null;
  try { const u = new URL(v); if (/^https?:$/.test(u.protocol)) return u.origin; } catch { /* reported below */ }
  console.error("--as needs the production address, for example: --as https://example.com");
  process.exit(2);
})();
const LOCAL = new URL(target).origin;
const MAX_URLS = Number(opt("--max-urls", 25)) || 25;
const INDEXNOW_KEY = opt("--indexnow-key", null);
// Corporate and sandbox proxies can answer http:// requests and DNS lookups themselves,
// so those two results are not evidence about the site when a proxy is configured.
const BEHIND_PROXY = Boolean(process.env.HTTPS_PROXY || process.env.https_proxy);
const UA = "search-ready-audit/1.0";
const results = [];
const report = (level, area, msg, fix) => results.push({ level, area, msg, fix });
const err = (a, m, f) => report("error", a, m, f);
const warn = (a, m, f) => report("warn", a, m, f);
const unknown = (a, m, f) => report("unknown", a, m, f);
const ok = (a, m) => report("pass", a, m);
const examples = (list) => list.slice(0, 3).join("; ") + (list.length > 3 ? `; and ${list.length - 3} more` : "");

const toProduction = (location, from) => { const u = new URL(location, from); return u.origin === LOCAL ? AS + u.href.slice(LOCAL.length) : u.href; };
async function fetchAs(url, options) {
  let u = new URL(url).href;
  for (let hop = 0; hop < 10; hop++) {
    if (new URL(u).origin !== AS) throw new Error("not checked with --as");
    const res = await fetch(LOCAL + u.slice(AS.length), { ...options, redirect: "manual", headers: { ...options.headers, "x-forwarded-proto": new URL(AS).protocol.slice(0, -1) } });
    const location = res.headers.get("location");
    if (options.redirect === "manual" || res.status < 300 || res.status >= 400 || !location) return { res, finalUrl: u };
    u = toProduction(location, u);
  }
  throw new Error("too many redirects");
}
async function get(url, { redirect = "follow" } = {}) {
  try {
    const options = { redirect, headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) };
    const { res, finalUrl } = AS ? await fetchAs(url, options) : { res: await fetch(url, options) };
    const bytes = Buffer.from(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, body: new TextDecoder().decode(bytes), bytes, url: finalUrl || res.url || url };
  } catch (e) {
    return { status: 0, headers: new Headers(), body: "", bytes: Buffer.alloc(0), url, error: String(e.cause?.code || e.cause?.message || e.message).replace(/\.$/, "") };
  }
}
const cache = new Map();
const getCached = (url) => { if (!cache.has(url)) cache.set(url, get(url)); return cache.get(url); };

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
const ldNodes = (blocks) => {
  const nodes = [];
  const walk = (n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === "object") {
      if (n["@type"]) nodes.push({ ...n, types: [].concat(n["@type"]) });
      Object.values(n).forEach(walk);
    }
  };
  blocks.filter((b) => b.ok).forEach((b) => walk(b.data));
  return nodes;
};
// schema.org has hundreds of LocalBusiness subtypes (Bakery, Dentist...), so also recognise a business by its properties.
const isEntity = (n) => n.types.some((t) => /Organization|LocalBusiness|Person|Corporation/.test(t)) ||
  Boolean(n.name && (n.address || n.telephone || n.openingHours || n.openingHoursSpecification) && !n.types.some((t) => /Place|Event|JobPosting/.test(t)));
const pngSize = (b) => (b.length > 24 && b.readUInt32BE(0) === 0x89504e47 ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null);
const abs = (href, base) => { try { return new URL(href, base).href; } catch { return null; } };
const norm = (u) => { try { const x = new URL(u); x.hash = ""; return x.href.replace(/\/$/, ""); } catch { return u; } };
const exact = (u) => { try { const x = new URL(u); x.hash = ""; return x.href; } catch { return u; } };
// Reads directives one by one, so "max-image-preview:none" is not mistaken for noindex.
const blocksIndexing = (value) => (value || "").toLowerCase().split(",").some((part) => {
  const [name, ...rest] = part.split(":").map((x) => x.trim());
  if (!rest.length) return name === "noindex" || name === "none";
  return ["googlebot", "bingbot"].includes(name) && ["noindex", "none"].includes(rest.join(":"));
});
const isNoindex = (html, headers) =>
  ["robots", "googlebot", "bingbot"].some((n) => metaBy(html, "name", n).some((t) => blocksIndexing(t.content))) ||
  blocksIndexing(headers.get("x-robots-tag"));

// ---------- checks ----------
async function checkTransport(base) {
  const u = new URL(base);
  const isLocal = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(u.hostname);
  if (u.protocol !== "https:" && !isLocal) err("transport", "Site is not served over HTTPS.", "Serve every URL over HTTPS; both Google and Bing prefer HTTPS canonicals.");
  if (u.protocol === "https:") {
    const http = await get(base.replace(/^https:/, "http:"), { redirect: "manual" });
    if (http.status >= 300 && http.status < 400 && (http.headers.get("location") || "").startsWith("https:")) ok("transport", "HTTP redirects to HTTPS.");
    else if (!http.status || BEHIND_PROXY) unknown("transport", `Could not check whether http:// redirects to https:// (${http.status ? "a proxy may have answered" : http.error}).`, `Open ${base.replace(/^https:/, "http:")} in a browser; it should end up on https://.`);
    else warn("transport", `HTTP version returned ${http.status} instead of a redirect to HTTPS.`, "Add a single 301 from http:// to https://.");
  }
  if (!isLocal) {
    const alt = new URL(base);
    alt.hostname = u.hostname.startsWith("www.") ? u.hostname.slice(4) : `www.${u.hostname}`;
    const r = await get(alt.href, { redirect: "manual" });
    if (r.status >= 300 && r.status < 400) ok("transport", `${alt.hostname} redirects (host is consolidated).`);
    else if (r.status === 200) warn("transport", `Both ${u.hostname} and ${alt.hostname} return 200 (duplicate host).`, "Pick one host and 301 the other to it.");
    else unknown("transport", `Could not check ${alt.hostname} (${r.status ? `status ${r.status}` : r.error === "ENOTFOUND" ? "no DNS record found" : r.error}).`, `If people may type ${alt.hostname}, make it 301 to ${u.hostname}.`);
  }
}

// A canonical must be a URL that answers 200 itself. If it redirects back to the page that
// declares it, search engines get contradictory signals on which URL to index.
const canonicalLoops = [];
async function checkCanonicalTarget(area, pageUrl, canonicalUrl) {
  if (exact(canonicalUrl) === exact(pageUrl)) return true;
  const r = await getCached(canonicalUrl);
  const fix = "Point the canonical at the final URL that returns 200.";
  if (r.status === 0) unknown(area, `Could not check canonical ${canonicalUrl} (${r.error}).`);
  else if (r.status !== 200) err(area, `Canonical ${canonicalUrl} returns ${r.status}.`, fix);
  else if (exact(r.url) === exact(canonicalUrl)) {
    if (norm(canonicalUrl) === norm(pageUrl)) return true; // only a trailing slash apart, both 200
    warn(area, `Canonical points elsewhere: ${canonicalUrl}`, "Fine only if intentional (duplicate page). Otherwise make it self-referencing.");
  } else if (exact(r.url) === exact(pageUrl)) canonicalLoops.push(`${pageUrl} names ${canonicalUrl}, which redirects back`);
  else err(area, `Canonical ${canonicalUrl} redirects to ${r.url}.`, fix);
  return false;
}
function reportCanonicalLoops() {
  if (canonicalLoops.length) err("canonical", `Canonical loop on ${canonicalLoops.length} page(s): ${examples(canonicalLoops)}.`,
    "Use the URL the server actually serves in canonicals, sitemap, internal links and JSON-LD. Common cause: hosts that redirect /page.html to /page.");
}

const pageTexts = [];
function reportDuplicates() {
  for (const field of ["title", "description"]) {
    const groups = {};
    for (const x of pageTexts) if (x[field]) (groups[x[field]] ||= []).push(x.path);
    for (const [text, paths] of Object.entries(groups)) if (paths.length > 1) warn("duplicates", `${paths.length} pages share the ${field} "${text.slice(0, 60)}": ${examples(paths)}.`, `Give each page its own ${field}.`);
  }
}

async function checkPageHead(url, res, { isHome }) {
  let canonicalOk = false;
  const html = res.body;
  const area = isHome ? "homepage" : `page ${new URL(url).pathname}`;
  const t = title(html);
  if (!t) err(area, "Missing <title>.", "Add a unique, descriptive <title> (about 50 to 60 characters).");
  else if (t.length > 65) warn(area, `Title is ${t.length} chars; may be truncated.`, "Aim for 50 to 60 characters.");
  else if (t.length < 10) warn(area, `Title is very short (${t.length} chars).`);
  const d = metaContent(html, "name", "description");
  if (!isNoindex(html, res.headers)) pageTexts.push({ path: new URL(res.url).pathname, title: t, description: d });
  if (!d) warn(area, "Missing meta description.", "Add a unique summary of about 120 to 160 characters.");
  else if (d.length > 170) warn(area, `Meta description is ${d.length} chars; will be truncated.`);
  const canon = links(html, "canonical");
  if (canon.length === 0) err(area, "Missing rel=canonical.", "Add <link rel=\"canonical\" href=\"<absolute self URL>\">.");
  else if (canon.length > 1) err(area, `${canon.length} canonical tags found.`, "Keep exactly one.");
  else {
    const href = canon[0].href || "";
    if (!/^https?:\/\//.test(href)) warn(area, `Canonical is relative (${href}).`, "Use an absolute URL.");
    const c = abs(href, url);
    if (c) canonicalOk = await checkCanonicalTarget(area, res.url, c);
    else err(area, `Canonical is not a valid URL (${href}).`);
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
  return { blocks, html, canonicalOk };
}

async function checkHomepage(base) {
  const res = await get(base);
  if (res.status === 0) {
    const proxied = BEHIND_PROXY && !process.env.NODE_USE_ENV_PROXY;
    err("homepage", `Could not reach ${base} (${res.error}). Nothing was audited; this may be your connection, not the site.`,
      proxied ? "A proxy is configured but Node ignores it by default. On recent Node 22 or 24, retry with NODE_USE_ENV_PROXY=1." : "Check the address and that the site opens in a browser.");
    return undefined;
  }
  if (res.status !== 200) { err("homepage", `Homepage returned ${res.status}.`); return null; }
  ok("homepage", "Homepage returns 200.");
  const { blocks, html } = await checkPageHead(res.url, res, { isHome: true });
  const nodes = ldNodes(blocks);
  if (!nodes.some((n) => n.types.includes("WebSite"))) warn("structured-data", "No WebSite JSON-LD on homepage.", "Add WebSite {name, url} so Google shows your preferred site name.");
  else ok("structured-data", "WebSite JSON-LD present.");
  if (!nodes.some(isEntity)) warn("structured-data", "No Organization/LocalBusiness/Person JSON-LD.", "Add Organization {name, url, logo, sameAs}.");
  else ok("structured-data", "Organization-type JSON-LD present.");
  if (nodes.some((n) => isEntity(n) && n.aggregateRating)) warn("structured-data", "The business marks up its own aggregateRating.", "Self-published ratings are not eligible for stars. Remove it, above all if the reviews are not visible on the page.");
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
  let largest = 0;
  for (const l of icons) {
    const u = abs(l.href, home.url);
    const r = await get(u);
    if (r.status === 0) warn("favicon", `Icon ${l.href} could not be fetched (${r.error}). Check it is publicly reachable.`);
    else if (r.status !== 200) err("favicon", `Icon ${l.href} returned ${r.status}.`);
    else {
      const ct = r.headers.get("content-type") || "";
      if (!/image|icon|svg|octet-stream/.test(ct)) warn("favicon", `Icon ${l.href} served as "${ct}".`, "Serve with an image/* content type.");
      else ok("favicon", `Icon ${l.href} reachable (${ct}).`);
      const size = pngSize(r.bytes);
      if (size && size[0] !== size[1]) err("favicon", `Icon ${l.href} is not square (${size.join("x")}).`, "Google requires a 1:1 favicon.");
      else if (size) largest = Math.max(largest, size[0]);
    }
    if (l.sizes && /\d+x\d+/.test(l.sizes) && !pngSize(r.bytes)) {
      const [w, h] = l.sizes.split("x").map(Number);
      if (w !== h) err("favicon", `Icon ${l.href} is not square (${l.sizes}).`, "Google requires a 1:1 favicon.");
    }
  }
  if (largest < 48 && !icons.some((l) => /svg/.test(l.type || "") || /\.svg(\?|$)/.test(l.href || "")) && !icons.some((l) => Number((l.sizes || "0").split("x")[0]) >= 48))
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

async function checkSampledUrls(urls, base, home) {
  const host = new URL(base).host;
  const sample = [...new Set(urls)].filter((u) => { try { return new URL(u).host === host; } catch { return false; } }).slice(0, MAX_URLS);
  if (!sample.length) return;
  // Fetch a few at a time, then report in sitemap order.
  const pages = new Array(sample.length);
  let next = 0;
  await Promise.all(Array.from({ length: 5 }, async () => { while (next < sample.length) { const i = next++; pages[i] = await getCached(sample[i]); } }));
  const redirects = [];
  const seen = new Set([exact(home.url)]);
  let bad = 0;
  for (const [i, u] of sample.entries()) {
    const r = pages[i];
    if (r.status === 0) { bad++; unknown("sitemap-urls", `Could not check ${u} (${r.error}).`); continue; }
    if (exact(r.url) !== exact(u)) { bad++; redirects.push(`${u} to ${r.url}`); }
    if (r.status !== 200) { bad++; err("sitemap-urls", `${u} returned ${r.status}.`); continue; }
    if (isNoindex(r.body, r.headers)) { bad++; err("sitemap-urls", `${u} is in the sitemap but noindex.`, "Remove it from the sitemap or drop noindex."); }
    // Audit the page a redirect lands on too, but only once and only on this host.
    if (seen.has(exact(r.url)) || new URL(r.url).host !== host) continue;
    seen.add(exact(r.url));
    const { canonicalOk } = await checkPageHead(r.url, r, { isHome: false });
    if (!canonicalOk) bad++;
  }
  if (redirects.length) err("sitemap-urls", `${redirects.length} sitemap URL(s) redirect: ${examples(redirects)}.`, "List only final, canonical 200 URLs.");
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
  let dnsG = false, dnsChecked = false;
  const host = new URL(base).hostname;
  if (!AS && !flag("--no-dns") && !/^(localhost|127\.)/.test(host)) {
    const apex = host.replace(/^www\./, "");
    try {
      const txt = (await resolveTxt(apex)).map((r) => r.join(""));
      dnsChecked = !BEHIND_PROXY;
      dnsG = txt.some((t) => t.startsWith("google-site-verification="));
      if (dnsG) ok("verification", `DNS TXT google-site-verification found on ${apex} (Domain property ready).`);
    } catch (e) { dnsChecked = e.code === "ENODATA" && !BEHIND_PROXY; /* ENODATA = looked up fine, no TXT records */ }
  }
  // Absence of a tag never proves a site is unverified, so these are "unknown", not warnings.
  if (!g && !dnsG) unknown("verification", `No Google verification seen ${dnsChecked ? "on the homepage or in DNS" : "on the homepage (DNS could not be checked)"}. The site may still be verified by ${dnsChecked ? "" : "DNS, "}HTML file, Analytics or Tag Manager.`, "Look in Search Console. If the site is not listed there, see references/google-search-console.md.");
  if (!b && !(bingXml.status === 200 && /<users>/i.test(bingXml.body))) unknown("verification", "No Bing verification seen on the homepage or in BingSiteAuth.xml. The site may still be verified by DNS or imported from Search Console.", "Look in Bing Webmaster Tools. If it is not listed, import it from Google Search Console.");
}

async function checkIndexNow(base) {
  if (!INDEXNOW_KEY) return;
  const r = await get(new URL(`/${INDEXNOW_KEY}.txt`, base).href);
  if (r.status === 200 && r.body.trim() === INDEXNOW_KEY) ok("indexnow", "IndexNow key file served correctly.");
  else err("indexnow", `IndexNow key file /${INDEXNOW_KEY}.txt missing or wrong content (status ${r.status}).`, "Serve a UTF-8 text file whose only content is the key.");
}

// ---------- run ----------
const home = await checkHomepage(AS ? AS + new URL(target).href.slice(LOCAL.length) : target);
if (home) {
  // example.com may redirect to www.example.com: audit the host that actually serves the site.
  const base = new URL(home.url).origin + "/";
  if (AS) unknown("transport", "HTTPS, www and DNS cannot be checked before launch.", "Run the audit again without --as once the site is live.");
  else await checkTransport(base);
  await checkFavicons(base, home);
  const sm = await checkRobots(base);
  const urls = await checkSitemap(base, sm);
  if (urls.length) await checkSampledUrls(urls, base, home);
  reportCanonicalLoops();
  reportDuplicates();
  await checkSoft404(base);
  await checkVerification(base, home);
  await checkIndexNow(base);
}

const counts = { error: 0, warn: 0, unknown: 0, pass: 0 };
results.forEach((r) => counts[r.level]++);
if (flag("--json")) {
  console.log(JSON.stringify({ target, ...(AS && { auditedAs: AS }), counts, results }, null, 2));
} else {
  const icon = { error: "ERROR", warn: "WARN ", unknown: "CHECK", pass: "PASS " };
  console.log(`\nsearch-ready audit: ${target}${AS ? ` as ${AS}` : ""}\n`);
  for (const level of ["error", "warn", "unknown", "pass"]) {
    for (const r of results.filter((x) => x.level === level)) {
      console.log(`${icon[level]} [${r.area}] ${r.msg}${r.fix ? `\n        fix: ${r.fix}` : ""}`);
    }
  }
  console.log(`\n${counts.error} error(s), ${counts.warn} warning(s), ${counts.unknown} to check by hand, ${counts.pass} passed.`);
}
process.exitCode = home === undefined ? 2 : counts.error ? 1 : 0;
