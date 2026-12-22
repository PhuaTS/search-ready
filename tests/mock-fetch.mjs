// Preloaded with --import. Replaces fetch so tests can use real-looking https hosts offline.
// MOCK_SCENARIO picks how the fictional site behaves; pages come from fixtures/good.
import { readFileSync } from "node:fs";

const scenario = process.env.MOCK_SCENARIO;
const site = scenario === "www-host" ? "https://www.site.test" : "https://site.test";
const types = { html: "text/html", txt: "text/plain", xml: "application/xml", svg: "image/svg+xml", ico: "image/x-icon", png: "image/png", webmanifest: "application/manifest+json" };
const file = (name) => {
  try { return readFileSync(new URL(`./fixtures/good/${name}`, import.meta.url), "utf8").replaceAll("{{ORIGIN}}", site); } catch { return null; }
};
const redirect = (to) => ({ status: 307, headers: { location: to } });

function respond(url) {
  const u = new URL(url);
  if (u.origin !== site) {
    if (scenario === "www-host" && u.hostname === "site.test") return redirect(`${site}${u.pathname}`);
    if (scenario === "http-ok" && u.protocol === "http:") return redirect(url.replace("http:", "https:"));
    if (scenario === "http-200" && u.protocol === "http:") return { status: 200, headers: { "content-type": "text/html" }, body: "plain" };
    return null; // unreachable
  }
  // Like hosts that serve /about but redirect /about.html to it.
  if (u.pathname.endsWith(".html")) return redirect(u.pathname.replace(/\.html$/, ""));
  const name = u.pathname === "/" ? "index.html" : u.pathname.slice(1);
  let body = file(name) ?? file(`${name}.html`);
  if (body === null) return { status: 404, headers: { "content-type": "text/html" }, body: "Not found" };
  const type = types[(file(name) !== null ? name : "x.html").split(".").pop()];
  if (scenario === "loop") body = body.replaceAll(`${site}/about`, `${site}/about.html`);
  if (scenario === "canonical-404" && name === "about") body = body.replace(`rel="canonical" href="${site}/about"`, `rel="canonical" href="${site}/gone"`);
  if (scenario === "unverified") body = body.replace(/<meta name="(google-site-verification|msvalidate\.01)"[^>]*>/g, "");
  if (scenario === "snippet-none") body = body.replace("</title>", '</title><meta name="robots" content="index, max-image-preview:none">');
  return { status: 200, headers: { "content-type": type }, body };
}

globalThis.fetch = async (input, { redirect: mode = "follow" } = {}) => {
  let url = String(input);
  for (let hop = 0; hop < 10; hop++) {
    const r = scenario === "down" ? null : respond(url);
    if (!r) throw new TypeError("fetch failed", { cause: Object.assign(new Error("not found"), { code: "ENOTFOUND" }) });
    if (r.status === 307 && mode === "follow") { url = new URL(r.headers.location, url).href; continue; }
    const res = new Response(r.body ?? "", { status: r.status, headers: r.headers });
    Object.defineProperty(res, "url", { value: url });
    return res;
  }
  throw new TypeError("fetch failed", { cause: new Error("redirect count exceeded") });
};
