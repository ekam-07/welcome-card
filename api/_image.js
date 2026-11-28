// Shared by the Vercel functions and the local server.js.
// Photos arrive as the raw file bytes (application/octet-stream). The real type is read
// from the file's first bytes, never trusted from the browser.
const MAX_BYTES = 4.3 * 1024 * 1024; // Vercel functions accept request bodies up to 4.5 MB

function sniffImage(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { type: "image/jpeg", ext: "jpg" };
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { type: "image/png", ext: "png" };
  if (buf.slice(0, 4).toString("ascii") === "GIF8") return { type: "image/gif", ext: "gif" };
  if (buf.slice(0, 4).toString("ascii") === "RIFF" && buf.slice(8, 12).toString("ascii") === "WEBP") return { type: "image/webp", ext: "webp" };
  return null;
}

function readRaw(req, limit = MAX_BYTES + 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error("too_large"), { code: "too_large" })); req.destroy(); }
      else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

// Returns { buf, type, ext } or { error, status }.
async function readImage(req) {
  let buf;
  if (Buffer.isBuffer(req.body)) buf = req.body; // Vercel parses octet-stream bodies to a Buffer
  else if (typeof req.body === "string") buf = Buffer.from(req.body, "binary");
  else if (req.body && req.body.dataUrl) { // older admin page
    const m = /^data:image\/[\w+.-]+;base64,(.+)$/.exec(req.body.dataUrl);
    buf = m ? Buffer.from(m[1], "base64") : Buffer.alloc(0);
  } else {
    try { buf = await readRaw(req); }
    catch (e) { if (e.code === "too_large") return { status: 413, error: "That photo is too big. Please use one under 4 MB." }; throw e; }
  }
  if (buf.length > MAX_BYTES) return { status: 413, error: "That photo is too big. Please use one under 4 MB." };
  const kind = sniffImage(buf);
  if (!kind) return { status: 400, error: "Please upload a JPG, PNG, WEBP or GIF image." };
  return { buf, ...kind };
}

module.exports = { readImage, sniffImage, MAX_BYTES };
