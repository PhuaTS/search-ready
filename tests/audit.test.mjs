import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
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
