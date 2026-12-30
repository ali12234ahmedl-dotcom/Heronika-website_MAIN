import { Router } from "express";
import { pool } from "../../lib/db/src/index.js";
import { requireAuth, requirePermission } from "../middlewares/auth.js";

const router = Router();

router.get("/", async (req, res) => {
  const client = await pool.connect();
  try {
    const { section } = req.query;
    let query = "SELECT * FROM info_cards WHERE active = true";
    const params: any[] = [];
    if (section) {
      query += " AND section = $1";
      params.push(section);
    }
    query += " ORDER BY display_order ASC, id ASC";
    const { rows } = await client.query(query, params);
    res.json(rows);
  } catch (err) {
    res.json([]);
  } finally { client.release(); }
});

router.get("/all", requireAuth, requirePermission("manage_rules"), async (req, res) => {
  const client = await pool.connect();
  try {
    const { section } = req.query;
    let query = "SELECT * FROM info_cards";
    const params: any[] = [];
    if (section) {
      query += " WHERE section = $1";
      params.push(section);
    }
    query += " ORDER BY display_order ASC, id ASC";
    const { rows } = await client.query(query, params);
    res.json(rows);
  } catch (err) {
    res.json([]);
  } finally { client.release(); }
});

router.post("/", requireAuth, requirePermission("manage_rules"), async (req, res) => {
  const client = await pool.connect();
  try {
    const { section, category, title, subtitle, content, icon, displayOrder, active } = req.body;
    if (!title?.trim()) return res.status(400).json({ error: "Title is required." });
    const { rows } = await client.query(
      `INSERT INTO info_cards (section, category, title, subtitle, content, icon, display_order, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        section || "rules",
        category || "",
        title.trim(),
        subtitle || "",
        content || "",
        icon || "Info",
        displayOrder ?? 0,
        active !== undefined ? !!active : true,
      ]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create info card." });
  } finally { client.release(); }
});

router.patch("/:id", requireAuth, requirePermission("manage_rules"), async (req, res) => {
  const client = await pool.connect();
  try {
    const { section, category, title, subtitle, content, icon, displayOrder, active } = req.body;
    const { rows } = await client.query(
      `UPDATE info_cards SET
        section = CASE WHEN $1::text IS NOT NULL THEN $1 ELSE section END,
        category = CASE WHEN $2::text IS NOT NULL THEN $2 ELSE category END,
        title = CASE WHEN $3::text IS NOT NULL THEN $3 ELSE title END,
        subtitle = CASE WHEN $4::text IS NOT NULL THEN $4 ELSE subtitle END,
        content = CASE WHEN $5::text IS NOT NULL THEN $5 ELSE content END,
        icon = CASE WHEN $6::text IS NOT NULL THEN $6 ELSE icon END,
        display_order = CASE WHEN $7::int IS NOT NULL THEN $7 ELSE display_order END,
        active = CASE WHEN $8::boolean IS NOT NULL THEN $8 ELSE active END
       WHERE id = $9 RETURNING *`,
      [
        section ?? null,
        category ?? null,
        title ?? null,
        subtitle ?? null,
        content ?? null,
        icon ?? null,
        displayOrder ?? null,
        active ?? null,
        req.params.id,
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: "Card not found" });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update info card." });
  } finally { client.release(); }
});

router.delete("/:id", requireAuth, requirePermission("manage_rules"), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("DELETE FROM info_cards WHERE id = $1", [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete info card." });
  } finally { client.release(); }
});

router.get("/sections", async (_req, res) => {
  const client = await pool.connect();
  try {
    try {
      await client.query("ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS target_sections TEXT");
    } catch {}
    const { rows } = await client.query("SELECT target_sections FROM site_settings LIMIT 1");
    if (rows[0]?.target_sections) {
      try {
        return res.json(JSON.parse(rows[0].target_sections));
      } catch {}
    }
    res.json([]);
  } catch (err) {
    res.json([]);
  } finally { client.release(); }
});

router.put("/sections", requireAuth, requirePermission("manage_rules"), async (req, res) => {
  const client = await pool.connect();
  try {
    try {
      await client.query("ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS target_sections TEXT");
    } catch {}
    const sectionsStr = JSON.stringify(req.body || []);
    await client.query("UPDATE site_settings SET target_sections = $1", [sectionsStr]);
    res.json({ ok: true, sections: req.body });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save target sections." });
  } finally { client.release(); }
});

export default router;
