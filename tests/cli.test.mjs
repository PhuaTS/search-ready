import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { serve } from "./server.mjs";

const cli = fileURLToPath(new URL("../bin/search-ready.mjs", import.meta.url));
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const run = (...a) => promisify(execFile)("node", [cli, ...a]).catch((e) => e);

test("--help explains usage", async () => {
  const { stdout } = await run("--help");
  assert.match(stdout, /npx github:silentcapitalist\/search-ready <url>/);
});

test("--version prints package version", async () => {
  const { stdout } = await run("--version");
  assert.equal(stdout.trim(), pkg.version);
});

test("no arguments exits 2 with help", async () => {
  const r = await run();
  assert.equal(r.code, 2);
});

test("indexnow subcommand reaches the IndexNow script", async () => {
  const { stdout } = await run("indexnow", "--gen-key");
  assert.match(stdout.trim(), /^[a-f0-9]{32}$/);
});

test("bare domain is treated as https", async () => {
  const r = await run("example.invalid", "--json", "--no-dns");
  assert.equal(JSON.parse(r.stdout).target, "https://example.invalid");
});

test("audit runs through the CLI against a good site", async () => {
  const { server, origin } = await serve(fileURLToPath(new URL("./fixtures/good", import.meta.url)));
  const r = await run(origin + "/", "--json", "--no-dns");
  server.close();
  assert.equal(JSON.parse(r.stdout).counts.error, 0);
});
