import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(new URL("../skills/search-ready/scripts/audit.mjs", import.meta.url));
const mock = new URL("./mock-fetch.mjs", import.meta.url).href;
const { HTTPS_PROXY, https_proxy, ...cleanEnv } = process.env;
const run = async (scenario, env = {}, url = "https://site.test/") => {
  const r = await promisify(execFile)("node", ["--import", mock, audit, url, "--json", "--no-dns"], { env: { ...cleanEnv, ...env, MOCK_SCENARIO: scenario } }).catch((e) => e);
  const out = JSON.parse(r.stdout);
  return { code: r.code ?? 0, ...out, at: (level, area) => out.results.filter((x) => x.level === level && (!area || x.area === area)).map((x) => x.msg) };
};

test("a correct https site has no errors", async () => {
  const r = await run("http-ok");
  assert.deepEqual(r.at("error"), []);
  assert.equal(r.code, 0);
  assert.match(r.at("pass", "transport").join(), /HTTP redirects to HTTPS/);
});

test("canonical that redirects back to its own page is reported as a loop", async () => {
  const r = await run("loop");
  assert.equal(r.code, 1);
  const [loop, ...others] = r.at("error", "canonical");
  assert.match(loop, /Canonical loop on 1 page\(s\): https:\/\/site\.test\/about names https:\/\/site\.test\/about\.html, which redirects back/);
  assert.deepEqual(others, []);
  assert.match(r.at("error", "sitemap-urls").join(), /1 sitemap URL\(s\) redirect/);
});

test("canonical pointing at a missing page is an error", async () => {
  const r = await run("canonical-404");
  assert.match(r.at("error", "page /about").join(), /\/gone returns 404/);
});

test("unreachable www and http are reported, not skipped or failed", async () => {
  const r = await run("default");
  assert.equal(r.code, 0);
  const msgs = r.at("unknown", "transport").join("\n");
  assert.match(msgs, /http:\/\/ redirects to https:\/\/ \(ENOTFOUND\)/);
  assert.match(msgs, /www\.site\.test \(no DNS record found\)/);
});

test("missing verification tags are unknown, not a warning", async () => {
  const r = await run("unverified");
  assert.equal(r.at("unknown", "verification").length, 2);
  assert.match(r.at("unknown", "verification")[0], /DNS could not be checked/);
  assert.deepEqual(r.at("warn", "verification"), []);
});

test("bare domain that redirects to www is audited on www", async () => {
  const r = await run("www-host");
  assert.deepEqual(r.at("error"), []);
});

test("max-image-preview:none is not mistaken for noindex", async () => {
  const r = await run("snippet-none");
  assert.deepEqual(r.at("error"), []);
});

test("a site that cannot be reached exits 2", async () => {
  const r = await run("down");
  assert.equal(r.code, 2);
  assert.match(r.at("error", "homepage")[0], /Could not reach .*ENOTFOUND/);
});

test("http without redirect is a warning, but not trusted behind a proxy", async () => {
  const direct = await run("http-200");
  assert.match(direct.at("warn", "transport").join(), /HTTP version returned 200/);
  const proxied = await run("http-200", { HTTPS_PROXY: "http://proxy.test:8080" });
  assert.deepEqual(proxied.at("warn", "transport"), []);
  assert.match(proxied.at("unknown", "transport").join(), /a proxy may have answered/);
});
