const { sendJson, requireAdmin, checkStorage } = require("./_lib");

// POST /api/login -> 200 when the password is right
module.exports = (req, res) => {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  if (!requireAdmin(req, res) || !checkStorage(res)) return;
  return sendJson(res, 200, { ok: true });
};
