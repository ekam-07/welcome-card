// Welcome to India — tiny zero-dependency server
// Run:  node server.js     then open http://localhost:3000  (admin: /admin)
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "india2026";
const ROOT = __dirname;
// Everything the site needs lives in docs/ so GitHub Pages can serve it as-is
const PUBLIC_DIR = path.join(ROOT, "docs");
const UPLOAD_DIR = path.join(PUBLIC_DIR, "uploads");
const DATA_FILE = path.join(PUBLIC_DIR, "data.json");
const MAX_BODY = 25 * 1024 * 1024; // 25 MB (base64 images)

const DEFAULT_CONTENT = {
  eyebrow: "A little note, just for you",
  title: "Welcome to India",
  subtitle: "We've been counting down the days",
  message:
    "Having you here means more than words can say. Here are a few of our favourite memories together, and we can't wait to make so many more.",
  signature: "With all our love",
  polaroids: [
    { caption: "where it all began", image: "" },
    { caption: "our favourite day", image: "" },
    { caption: "always smiling", image: "" },
    { caption: "many more to come", image: "" },
  ],
};

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function readContent() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    fs.writeFileSync(DATA_FILE, JSON.stringify(DEFAULT_CONTENT, null, 2));
    return structuredClone(DEFAULT_CONTENT);
  }
}
function writeContent(c) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(c, null, 2));
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};
const IMAGE_EXT = { "image/png": ".png", "image/jpeg": ".jpg", "image/gif": ".gif", "image/webp": ".webp" };

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function serveFile(res, baseDir, relPath) {
  const filePath = path.normalize(path.join(baseDir, relPath));
  if (!filePath.startsWith(baseDir + path.sep)) return send(res, 403, { error: "Forbidden" });
  fs.readFile(filePath, (err, data) => {
    if (err) return send(res, 404, { error: "Not found" });
    send(res, 200, data, MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream");
  });
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error("Payload too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function isAdmin(req) {
  const given = Buffer.from(String(req.headers["x-admin-password"] || ""));
  const want = Buffer.from(ADMIN_PASSWORD);
  return given.length === want.length && crypto.timingSafeEqual(given, want);
}

const str = (v, max = 2000) => String(v ?? "").slice(0, max);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = decodeURIComponent(url.pathname);

  try {
    // ---------- API ----------
    if (p === "/api/content" && req.method === "GET") return send(res, 200, readContent());

    if (p === "/api/login" && req.method === "POST")
      return isAdmin(req) ? send(res, 200, { ok: true }) : send(res, 401, { error: "Wrong password" });

    if (p === "/api/content" && req.method === "PUT") {
      if (!isAdmin(req)) return send(res, 401, { error: "Unauthorized" });
      const body = await readJson(req);
      const current = readContent();
      const next = {
        eyebrow: str(body.eyebrow, 200),
        title: str(body.title, 200),
        subtitle: str(body.subtitle, 400),
        message: str(body.message, 3000),
        signature: str(body.signature, 300),
        polaroids: current.polaroids.map((pol, i) => ({
          caption: str(body.polaroids?.[i]?.caption, 200),
          image: pol.image, // images change only via upload/remove
        })),
      };
      writeContent(next);
      return send(res, 200, next);
    }

    const up = p.match(/^\/api\/polaroid\/([0-3])\/image$/);
    if (up) {
      if (!isAdmin(req)) return send(res, 401, { error: "Unauthorized" });
      const idx = Number(up[1]);
      const content = readContent();
      const old = content.polaroids[idx].image;
      const removeOld = () => {
        if (old && /^\/?uploads\//.test(old)) fs.rm(path.join(UPLOAD_DIR, path.basename(old)), () => {});
      };

      if (req.method === "DELETE") {
        removeOld();
        content.polaroids[idx].image = "";
        writeContent(content);
        return send(res, 200, content);
      }
      if (req.method === "POST") {
        const { dataUrl } = await readJson(req);
        const m = /^data:(image\/(?:png|jpeg|gif|webp));base64,(.+)$/.exec(dataUrl || "");
        if (!m) return send(res, 400, { error: "Please upload a PNG, JPG, GIF or WEBP image" });
        const name = `polaroid-${idx + 1}-${Date.now()}${IMAGE_EXT[m[1]]}`;
        fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(m[2], "base64"));
        removeOld();
        content.polaroids[idx].image = `uploads/${name}`; // relative, so it also works on GitHub Pages
        writeContent(content);
        return send(res, 200, content);
      }
    }

    // ---------- Pages & static ----------
    if (req.method !== "GET") return send(res, 405, { error: "Method not allowed" });
    if (p === "/" || p === "/index.html") return serveFile(res, PUBLIC_DIR, "index.html");
    if (p === "/admin" || p === "/admin.html") return serveFile(res, PUBLIC_DIR, "admin.html");
    if (p === "/admin/") { res.writeHead(302, { Location: "/admin" }); return res.end(); }
    return serveFile(res, PUBLIC_DIR, p.slice(1));
  } catch (e) {
    return send(res, e.message === "Payload too large" ? 413 : 400, { error: e.message });
  }
});

server.listen(PORT, () => {
  console.log(`\n  Welcome card:  http://localhost:${PORT}`);
  console.log(`  Admin panel:   http://localhost:${PORT}/admin`);
  console.log(`  Admin password: ${ADMIN_PASSWORD === "india2026" ? "india2026 (default — set ADMIN_PASSWORD to change)" : "(from ADMIN_PASSWORD)"}\n`);
});
