const { sendJson, requireAdmin, checkStorage, getContent, saveContent } = require("./_lib");

// GET  /api/content  -> the card's current text and photos (public)
// PUT  /api/content  -> save text and captions (admin); photos only change via /api/polaroid/:i/image
module.exports = async (req, res) => {
  try {
    if (req.method === "GET") return sendJson(res, 200, await getContent(req));

    if (req.method === "PUT") {
      if (!requireAdmin(req, res) || !checkStorage(res)) return;
      const body = req.body || {};
      const current = await getContent(req);
      const next = {
        ...body,
        polaroids: current.polaroids.map((p, i) => ({ caption: body.polaroids?.[i]?.caption, image: p.image })),
      };
      return sendJson(res, 200, await saveContent(next));
    }

    res.setHeader("Allow", "GET, PUT");
    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (e) {
    console.error(e);
    return sendJson(res, 500, { error: "Could not reach storage. Try again in a moment." });
  }
};
