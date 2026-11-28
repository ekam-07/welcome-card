const { put, del, sendJson, requireAdmin, checkStorage, storageError, getContent, saveContent, isBlobUrl } = require("../../_lib");

const { readImage } = require("../../_image");

// POST   /api/polaroid/:i/image  <raw image bytes>  -> upload a photo (admin)
// DELETE /api/polaroid/:i/image               -> remove it (admin)
module.exports = async (req, res) => {
  const idx = Number(req.query.i);
  if (![0, 1, 2, 3].includes(idx)) return sendJson(res, 404, { error: "No such polaroid" });
  if (req.method !== "POST" && req.method !== "DELETE") return sendJson(res, 405, { error: "Method not allowed" });
  if (!requireAdmin(req, res) || !checkStorage(res)) return;

  try {
    let image;
    if (req.method === "POST") {
      image = await readImage(req);
      if (image.error) return sendJson(res, image.status, { error: image.error });
    }

    const content = await getContent(req);
    const old = content.polaroids[idx].image;

    if (req.method === "POST") {
      const blob = await put(`photos/polaroid-${idx + 1}.${image.ext}`, image.buf, {
        access: "public",
        contentType: image.type,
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
    return sendJson(res, 500, { error: storageError(e) });
  }
};
