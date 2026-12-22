import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { serve } from "./server.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const audit = join(here, "..", "skills", "search-ready", "scripts", "audit.mjs");
const run = async (url, extra = []) => {
  try {
    const { stdout } = await promisify(execFile)("node", [audit, url, "--json", "--no-dns", ...extra]);
    return { code: 0, ...JSON.parse(stdout) };
  } catch (e) {
    return { code: e.code, ...JSON.parse(e.stdout) };
  }
};

test("well-prepared site passes with zero errors", async () => {
  const { server, origin } = await serve(join(here, "fixtures", "good"));
  const r = await run(origin + "/", ["--indexnow-key", "testindexnowkey123"]);
  server.close();
  const errors = r.results.filter((x) => x.level === "error");
  assert.deepEqual(errors, [], JSON.stringify(errors, null, 2));
  assert.equal(r.code, 0);
  const areas = new Set(r.results.filter((x) => x.level === "pass").map((x) => x.area));
  for (const a of ["homepage", "structured-data", "favicon", "robots", "sitemap", "sitemap-urls", "errors", "verification", "indexnow"]) assert.ok(areas.has(a), `expected pass in ${a}`);
});

test("broken site fails with the expected errors", async () => {
  const { server, origin } = await serve(join(here, "fixtures", "bad"), { spa: true });
  const r = await run(origin + "/");
  server.close();
  assert.equal(r.code, 1);
  const msgs = r.results.filter((x) => x.level === "error").map((x) => x.msg).join("\n");
  for (const re of [/Missing <title>/, /Missing rel=canonical/, /noindex/, /Invalid JSON-LD/, /viewport/, /blocks the entire site/, /not on/, /soft 404/, /No favicon/])
    assert.match(msgs, re);
});

test("--as audits a local build as its production address", async () => {
  const site = await mkdtemp(join(tmpdir(), "search-ready-"));
  await cp(join(here, "fixtures", "good"), site, { recursive: true });
  const production = "https://shop.example";
  const icon = Buffer.alloc(33);
  icon.writeUInt32BE(0x89504e47, 0); icon.writeUInt32BE(240, 16); icon.writeUInt32BE(120, 20);
  for (const f of ["index.html", "about.html", "robots.txt", "sitemap.xml"]) {
    let text = (await readFile(join(site, f), "utf8")).replaceAll("{{ORIGIN}}", production);
    if (f === "about.html") text = text.replace(/<title>.*?<\/title>/, "<title>Good Fixture Site | Search Ready Test</title>");
    if (f === "index.html") text = text.replace('"@type":"Organization"', '"@type":"Bakery","telephone":"1","aggregateRating":{"@type":"AggregateRating","ratingValue":"5"}').replace('href="/favicon.ico" sizes="32x32"', 'href="/wide.png"');
    await writeFile(join(site, f), text);
  }
  await writeFile(join(site, "wide.png"), icon);
  const { server, origin } = await serve(site);
  const plain = await run(origin);
  const r = await run(origin, ["--as", production]);
  server.close();
  await rm(site, { recursive: true });
  const msgs = (x, level) => x.results.filter((y) => y.level === level).map((y) => y.msg);
  assert.match(msgs(plain, "error").join(), /No URLs found in sitemap/); // the production host is not live
  assert.deepEqual(msgs(r, "error"), ["Icon /wide.png is not square (240x120)."]);
  assert.match(msgs(r, "warn").join(), /2 pages share the title/);
  assert.match(msgs(r, "warn").join(), /own aggregateRating/);
  assert.match(msgs(r, "pass").join(), /Organization-type JSON-LD present/);
  assert.match(msgs(r, "pass").join(), /Sampled 2 URL\(s\): all 200/);
});
