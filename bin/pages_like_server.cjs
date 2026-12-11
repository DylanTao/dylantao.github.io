// node bin/pages_like_server.cjs [--dir=_site] [--port=4443] [--plain]
//
// Serves a built copy of the site the way GitHub Pages serves it where that changes timing:
// HTTP/2 over TLS, gzip for text, models and wasm (not for fonts, pictures or sound),
// `cache-control: max-age=600`, an ETag and 304 answers. It exists so that a change can be timed
// before and after on one machine (bin/measure_first_seconds.cjs starts it by itself).
//
// The certificate is self-signed and made on first use with the `openssl` command, under
// .jekyll-cache/pages-like-server/. Browsers must be told to accept it (Playwright:
// ignoreHTTPSErrors). With --plain, or when `openssl` is missing, it serves HTTP/1.1 without TLS
// and says so. That is slower for a page with many files, so do not compare the two.
//
// Build first, as the deploy does:
//   JEKYLL_ENV=production bundle exec jekyll build && npx --no-install purgecss -c purgecss.config.js
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const http2 = require("node:http2");
const zlib = require("node:zlib");
const { execFileSync } = require("node:child_process");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".cjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".ktx2": "image/ktx2",
  ".wasm": "application/wasm",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".pdf": "application/pdf",
  ".bib": "text/plain; charset=utf-8",
  ".ipynb": "application/json; charset=utf-8",
};

// Measured on the live site on December 10, 2026: these arrive gzipped, the rest do not.
const GZIP = new Set([
  ".html",
  ".css",
  ".js",
  ".mjs",
  ".cjs",
  ".json",
  ".map",
  ".webmanifest",
  ".xml",
  ".txt",
  ".md",
  ".svg",
  ".glb",
  ".gltf",
  ".wasm",
  ".bib",
  ".ipynb",
]);

/** Maps a request path to a file under root, or null when it leaves root or does not exist. */
function resolveFile(root, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split("?")[0].split("#")[0]);
  } catch {
    return null;
  }
  const full = path.join(root, decoded);
  if (full !== root && !full.startsWith(root + path.sep)) return null;
  let stat = fs.statSync(full, { throwIfNoEntry: false });
  if (stat?.isDirectory()) {
    if (!decoded.endsWith("/")) return { redirect: decoded + "/" };
    const index = path.join(full, "index.html");
    stat = fs.statSync(index, { throwIfNoEntry: false });
    return stat ? { file: index, stat } : null;
  }
  if (stat?.isFile()) return { file: full, stat };
  // GitHub Pages also answers /name for name.html.
  const html = fs.statSync(full + ".html", { throwIfNoEntry: false });
  return html?.isFile() ? { file: full + ".html", stat: html } : null;
}

function makeHandler(root, swaps = {}) {
  const gzipped = new Map(); // file -> { tag, body }
  return (req, res) => {
    // A swapped path answers with another file, so a variant can be timed without building the site again.
    const swapped = swaps[(req.url || "/").split("?")[0]];
    const swapStat = swapped ? fs.statSync(swapped, { throwIfNoEntry: false }) : null;
    const found = swapStat ? { file: swapped, stat: swapStat, as: (req.url || "/").split("?")[0] } : resolveFile(root, req.url || "/");
    if (found?.redirect) {
      res.writeHead(301, { location: found.redirect });
      return res.end();
    }
    let status = 200;
    let target = found;
    if (!target) {
      const missing = path.join(root, "404.html");
      const stat = fs.statSync(missing, { throwIfNoEntry: false });
      status = 404;
      if (!stat) {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        return res.end("Not found");
      }
      target = { file: missing, stat };
    }
    // A swapped file is served as the kind of file its address names ("/" and "/blog/" are pages).
    const ext = target.as ? path.extname(target.as).toLowerCase() || ".html" : path.extname(target.file).toLowerCase();
    const tag = `"${target.stat.size.toString(16)}-${Math.floor(target.stat.mtimeMs).toString(16)}"`;
    const headers = {
      "content-type": TYPES[ext] || "application/octet-stream",
      "cache-control": "max-age=600",
      etag: tag,
      "last-modified": target.stat.mtime.toUTCString(),
      vary: "Accept-Encoding",
    };
    if (status === 200 && req.headers["if-none-match"] === tag) {
      res.writeHead(304, headers);
      return res.end();
    }
    const wantsGzip = GZIP.has(ext) && /\bgzip\b/.test(String(req.headers["accept-encoding"] || ""));
    if (!wantsGzip) {
      res.writeHead(status, { ...headers, "content-length": target.stat.size });
      if (req.method === "HEAD") return res.end();
      return fs.createReadStream(target.file).pipe(res);
    }
    let entry = gzipped.get(target.file);
    if (!entry || entry.tag !== tag) {
      entry = { tag, body: zlib.gzipSync(fs.readFileSync(target.file), { level: 6 }) };
      gzipped.set(target.file, entry);
    }
    res.writeHead(status, { ...headers, "content-encoding": "gzip", "content-length": entry.body.length });
    return res.end(req.method === "HEAD" ? undefined : entry.body);
  };
}

/** Returns { cert, key } as PEM text, making a self-signed pair on first use, or null without openssl. */
function certificate(cacheDir) {
  const certFile = path.join(cacheDir, "cert.pem");
  const keyFile = path.join(cacheDir, "key.pem");
  if (!fs.existsSync(certFile) || !fs.existsSync(keyFile)) {
    fs.mkdirSync(cacheDir, { recursive: true });
    try {
      execFileSync(
        "openssl",
        [
          "req",
          "-x509",
          "-newkey",
          "rsa:2048",
          "-nodes",
          "-keyout",
          keyFile,
          "-out",
          certFile,
          "-days",
          "90",
          "-subj",
          "/CN=127.0.0.1",
          "-addext",
          "subjectAltName=IP:127.0.0.1,DNS:localhost",
        ],
        { stdio: "ignore" }
      );
    } catch {
      return null;
    }
  }
  return { cert: fs.readFileSync(certFile), key: fs.readFileSync(keyFile) };
}

/**
 * Starts the server. Resolves to { origin, protocol, close }.
 * protocol is "h2" (HTTP/2 over TLS) or "http/1.1" (plain).
 * swaps: { "/assets/css/main.css": "/absolute/other.css" } answers those paths with other files.
 */
function startServer({ dir = "_site", port = 0, plain = false, cacheDir, swaps = {} } = {}) {
  const root = path.resolve(dir);
  if (!fs.existsSync(path.join(root, "index.html"))) throw new Error(`No built site at ${root} (index.html is missing). Build it first.`);
  for (const [urlPath, file] of Object.entries(swaps)) if (!fs.existsSync(file)) throw new Error(`Swap for ${urlPath}: no file at ${file}`);
  const handler = makeHandler(root, swaps);
  const pair = plain ? null : certificate(cacheDir || path.resolve(".jekyll-cache", "pages-like-server"));
  const server = pair ? http2.createSecureServer({ ...pair, allowHTTP1: true }, handler) : http.createServer(handler);
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      const origin = `${pair ? "https" : "http"}://127.0.0.1:${server.address().port}`;
      resolve({
        origin,
        protocol: pair ? "h2" : "http/1.1",
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}

module.exports = { startServer, resolveFile, GZIP, TYPES };

if (require.main === module) {
  const opt = Object.fromEntries(
    process.argv.slice(2).map((a) => {
      const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/);
      return m ? [m[1], m[2] ?? true] : [a, true];
    })
  );
  startServer({ dir: opt.dir || "_site", port: Number(opt.port || 4443), plain: Boolean(opt.plain) }).then(
    (s) => console.log(`Serving ${path.resolve(opt.dir || "_site")} at ${s.origin}/ (${s.protocol}, gzip, max-age=600). Ctrl+C stops it.`),
    (e) => {
      console.error(String(e.message || e));
      process.exit(1);
    }
  );
}
