// Tiny static server for fixtures. mode "spa" returns index.html with 200 for unknown paths (soft 404).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";

const types = { ".html": "text/html", ".txt": "text/plain", ".xml": "application/xml", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".png": "image/png", ".webmanifest": "application/manifest+json" };

export function serve(dir, { spa = false } = {}) {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      const origin = `http://${req.headers.host}`;
      let p = new URL(req.url, origin).pathname;
      if (p === "/") p = "/index.html";
      const candidates = [p, `${p}.html`];
      for (const c of candidates) {
        try {
          let body = await readFile(join(dir, c));
          const t = types[extname(c)] || "application/octet-stream";
          if (/text|xml|json|manifest/.test(t)) body = body.toString().replaceAll("{{ORIGIN}}", origin);
          res.writeHead(200, { "content-type": t });
          return res.end(body);
        } catch {}
      }
      if (spa) {
        const body = (await readFile(join(dir, "index.html"))).toString();
        res.writeHead(200, { "content-type": "text/html" });
        return res.end(body);
      }
      res.writeHead(404, { "content-type": "text/html" });
      res.end("<h1>Not found</h1>");
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` }));
  });
}
