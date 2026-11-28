const { put, del, sendJson, requireAdmin, checkStorage, getContent, saveContent, isBlobUrl } = require("../../_lib");

const EXT = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp" };

// POST   /api/polaroid/:i/image  { dataUrl }  -> upload a photo (admin)
// DELETE /api/polaroid/:i/image               -> remove it (admin)
module.exports = async (req, res) => {
  const idx = Number(req.query.i);
  if (![0, 1, 2, 3].includes(idx)) return sendJson(res, 404, { error: "No such polaroid" });
  if (req.method !== "POST" && req.method !== "DELETE") return sendJson(res, 405, { error: "Method not allowed" });
  if (!requireAdmin(req, res) || !checkStorage(res)) return;

  try {
    const content = await getContent(req);
    const old = content.polaroids[idx].image;

    if (req.method === "POST") {
      const m = /^data:(image\/(?:png|jpeg|gif|webp));base64,(.+)$/.exec(req.body?.dataUrl || "");
      if (!m) return sendJson(res, 400, { error: "Please upload a PNG, JPG, GIF or WEBP image" });
      const blob = await put(`photos/polaroid-${idx + 1}.${EXT[m[1]]}`, Buffer.from(m[2], "base64"), {
        access: "public",
        contentType: m[1],
        addRandomSuffix: true,
      });
      content.polaroids[idx].image = blob.url;
    } else {
      content.polaroids[idx].image = "";
    }

    const saved = await saveContent(content);
    if (isBlobUrl(old)) await del(old).catch(() => {});
    return sendJson(res, 200, saved);
  } catch (e) {
    console.error(e);
    return sendJson(res, 500, { error: "Upload failed. Try a smaller photo or try again." });
  }
};
