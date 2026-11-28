// Shared helpers for the Vercel functions. Files starting with "_" are not routes.
// Storage: Vercel Blob. Each save writes a new content/<…>.json (unique URL, so never stale),
// then deletes the older ones. Photos go to photos/.
const crypto = require("crypto");
const { put, list, del } = require("@vercel/blob");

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

function sendJson(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json(body);
}

// Returns true when the request carries the right password, otherwise answers the request itself.
function requireAdmin(req, res) {
  const want = process.env.ADMIN_PASSWORD;
  if (!want) {
    sendJson(res, 500, { error: "Set ADMIN_PASSWORD in your Vercel project's Environment Variables, then redeploy." });
    return false;
  }
  const given = Buffer.from(String(req.headers["x-admin-password"] || ""));
  const wantBuf = Buffer.from(want);
  if (given.length === wantBuf.length && crypto.timingSafeEqual(given, wantBuf)) return true;
  sendJson(res, 401, { error: "Wrong password" });
  return false;
}

// Vercel connects a Blob store either with BLOB_STORE_ID (newer, OIDC) or BLOB_READ_WRITE_TOKEN (older).
// If the store was connected with a custom prefix (e.g. MYSTORE_STORE_ID), copy it to the standard name.
(function normaliseBlobEnv() {
  const env = process.env;
  for (const [suffix, std] of [["_STORE_ID", "BLOB_STORE_ID"], ["_READ_WRITE_TOKEN", "BLOB_READ_WRITE_TOKEN"]]) {
    if (env[std]) continue;
    const key = Object.keys(env).find((k) => k.endsWith(suffix) && env[k]);
    if (key) env[std] = env[key];
  }
})();

function hasStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function checkStorage(res) {
  if (hasStorage()) return true;
  sendJson(res, 500, { error: "Connect a Blob store to this Vercel project (Storage tab), then redeploy." });
  return false;
}

// Readable message for storage failures, so the admin page shows the real cause.
function storageError(e) {
  const msg = e && e.message ? String(e.message).replace(/^Vercel Blob:\s*/i, "") : "";
  return msg ? `Storage error: ${msg}` : "Could not reach storage. Try again in a moment.";
}

async function listContentBlobs() {
  const { blobs } = await list({ prefix: "content/" });
  return blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
}

function normalise(c) {
  const src = c && typeof c === "object" ? c : {};
  const str = (v, max) => String(v ?? "").slice(0, max);
  return {
    eyebrow: str(src.eyebrow ?? DEFAULT_CONTENT.eyebrow, 200),
    title: str(src.title ?? DEFAULT_CONTENT.title, 200),
    subtitle: str(src.subtitle ?? DEFAULT_CONTENT.subtitle, 400),
    message: str(src.message ?? DEFAULT_CONTENT.message, 3000),
    signature: str(src.signature ?? DEFAULT_CONTENT.signature, 300),
    polaroids: [0, 1, 2, 3].map((i) => ({
      caption: str(src.polaroids?.[i]?.caption ?? DEFAULT_CONTENT.polaroids[i].caption, 200),
      image: str(src.polaroids?.[i]?.image ?? "", 1000),
    })),
  };
}

// Latest saved content; before the first save, the data.json that ships with the site.
async function getContent(req) {
  if (hasStorage()) {
    const blobs = await listContentBlobs();
    if (blobs.length) {
      const r = await fetch(blobs[0].url, { cache: "no-store" });
      if (r.ok) return normalise(await r.json());
    }
  }
  try {
    const proto = req.headers["x-forwarded-proto"] || "https";
    const r = await fetch(`${proto}://${req.headers.host}/data.json`, { cache: "no-store" });
    if (r.ok) {
      const c = normalise(await r.json());
      // photos in data.json are relative to the site
      c.polaroids.forEach((p) => { if (p.image && !/^https?:/.test(p.image)) p.image = "/" + p.image.replace(/^\/+/, ""); });
      return c;
    }
  } catch {}
  return normalise(DEFAULT_CONTENT);
}

async function saveContent(content) {
  const clean = normalise(content);
  await put("content/content.json", JSON.stringify(clean, null, 2), {
    access: "public",
    contentType: "application/json",
    addRandomSuffix: true,
  });
  const blobs = await listContentBlobs();
  const old = blobs.slice(1).map((b) => b.url);
  if (old.length) await del(old);
  return clean;
}

function isBlobUrl(url) {
  return /^https:\/\/[^/]+\.blob\.vercel-storage\.com\//.test(url || "");
}

module.exports = { put, del, sendJson, requireAdmin, checkStorage, storageError, getContent, saveContent, isBlobUrl };
