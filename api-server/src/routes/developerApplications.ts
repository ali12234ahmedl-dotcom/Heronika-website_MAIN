import { Router } from "express";
import { pool } from "../../lib/db/src/index.js";
import { requireAuth, requireOwner } from "../middlewares/auth.js";
import { optionalPlayer } from "../middlewares/playerAuth.js";
import type { Request } from "express";

const router = Router();
type PlayerRequest = Request & { player?: { id: number } };

const DEFAULT_FORM_CONFIG = {
  fields: [
    { id: "minecraftUsername", label: "Minecraft Username", type: "text", placeholder: "e.g. Steve", required: true, active: true, core: true },
    { id: "discordUsername", label: "Discord Username", type: "text", placeholder: "e.g. steve#0001", required: true, active: true, core: true },
    { id: "age", label: "Age", type: "text", placeholder: "e.g. 16", required: true, active: true, core: false },
    { id: "timezone", label: "Timezone", type: "select", placeholder: "", required: true, active: true, core: false, options: ["EST/EDT (North America)", "CST/CDT (North America)", "PST/PDT (North America)", "GMT/BST (Europe)", "CET/CEST (Europe)", "AEST/AEDT (Australia)", "Asia/Oceania", "Other"] },
    { id: "hoursPerWeek", label: "Hours per week", type: "text", placeholder: "e.g. 10-15 hours", required: false, active: true, core: false },
    { id: "whyApply", label: "Why do you want to be developer?", type: "textarea", placeholder: "Tell us why you want to join the team and what makes you a good fit...", required: true, active: true, core: false },
    { id: "experience", label: "Previous developer experience", type: "textarea", placeholder: "List any previous Minecraft developer experience, server names, roles, etc.", required: false, active: true, core: false },
  ],
};

const FIXED_FIELD_MAP: Record<string, string> = {
  minecraftUsername: "minecraft_username",
  discordUsername: "discord_username",
  age: "age",
  timezone: "timezone",
  hoursPerWeek: "hours_per_week",
  whyApply: "why_apply",
  experience: "experience",
};

router.get("/status", async (_req, res) => {
  const client = await pool.connect();
  try {
    const { rows } = await client.query("SELECT developer_apps_open FROM site_settings LIMIT 1");
    res.json({ open: rows[0]?.developer_apps_open ?? false });
  } catch { res.json({ open: false }); }
  finally { client.release(); }
});

router.get("/check", optionalPlayer, async (req, res) => {
  const accountId = (req as PlayerRequest).player?.id ?? null;
  const username = req.query.username?.toString().trim();
  if (!username) return res.status(400).json({ error: "Username required" });
  const client = await pool.connect();
  try {
    const { rows } = await client.query(
        `SELECT id, status, submitted_at, admin_notes FROM developer_applications
         WHERE ($1::integer IS NOT NULL AND account_id = $1)
          OR ($1::integer IS NULL AND LOWER(minecraft_username) = LOWER($2))
       ORDER BY submitted_at DESC LIMIT 1`,
        [accountId, username]
    );
    if (!rows[0]) return res.json({ found: false });

    const COOLDOWN_DAYS = 10;
    const COOLDOWN_MS = COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
    const submittedMs = new Date(rows[0].submitted_at).getTime();
    const elapsedMs = Date.now() - submittedMs;
    const inCooldown = elapsedMs < COOLDOWN_MS;
    const daysLeft = Math.ceil((COOLDOWN_MS - elapsedMs) / (1000 * 60 * 60 * 24));

    const canReapply = rows[0].status === "rejected" && !inCooldown;

    res.json({
      found: true,
      status: rows[0].status,
      submittedAt: rows[0].submitted_at,
      adminNotes: rows[0].admin_notes || "",
      reviewNote: rows[0].admin_notes || "",
      canReapply,
      inCooldown: rows[0].status === "rejected" ? inCooldown : false,
      cooldownRemainingDays: daysLeft > 0 ? daysLeft : 0,
    });
  } catch { res.status(500).json({ error: "Server error" }); }
  finally { client.release(); }
});

const DEFAULT_TIMEZONE_OPTIONS = [
  "EST/EDT (North America)",
  "CST/CDT (North America)",
  "PST/PDT (North America)",
  "GMT/BST (Europe)",
  "CET/CEST (Europe)",
  "AEST/AEDT (Australia)",
  "Asia/Oceania",
  "Other",
];

function sanitizeFormConfig(config: any) {
  if (!config || !Array.isArray(config.fields)) return config;
  const tzField = config.fields.find((f: any) => f.id === "timezone");
  if (tzField) {
    if (!Array.isArray(tzField.options) || tzField.options.length <= 1 || tzField.options.includes("1") || tzField.options.includes("Option 1")) {
      tzField.options = DEFAULT_TIMEZONE_OPTIONS;
    }
  }
  return config;
}

router.get("/form", async (_req, res) => {
  const client = await pool.connect();
  try {
    const { rows } = await client.query("SELECT developer_form_config FROM site_settings LIMIT 1");
    const raw = rows[0]?.developer_form_config;
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        return res.json(sanitizeFormConfig(parsed));
      } catch {}
    }
    res.json(sanitizeFormConfig(DEFAULT_FORM_CONFIG));
  } catch { res.json(sanitizeFormConfig(DEFAULT_FORM_CONFIG)); }
  finally { client.release(); }
});

router.put("/form", requireAuth, requireOwner, async (req, res) => {
  const client = await pool.connect();
  try {
    const sanitized = sanitizeFormConfig(req.body);
    await client.query("UPDATE site_settings SET developer_form_config = $1", [JSON.stringify(sanitized)]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save form config." });
  } finally { client.release(); }
});

router.post("/", optionalPlayer, async (req, res) => {
  const accountId = (req as PlayerRequest).player?.id ?? null;
  const client = await pool.connect();
  try {
    const { rows: cfg } = await client.query("SELECT developer_apps_open, developer_form_config FROM site_settings LIMIT 1");
    if (!cfg[0]?.developer_apps_open) return res.status(403).json({ error: "Developer applications are currently closed." });

    let formConfig = DEFAULT_FORM_CONFIG;
    if (cfg[0]?.developer_form_config) {
      try { formConfig = JSON.parse(cfg[0].developer_form_config); } catch {}
    }

    const body = req.body;
    const customAnswers: Record<string, string> = {};

    for (const field of formConfig.fields) {
      if (!field.active) continue;
      const answerVal = (body[field.id] ?? body[field.label] ?? "")?.toString().trim();
      if (field.required && !answerVal) {
        return res.status(400).json({ error: `"${field.label}" is required.` });
      }
      if (!FIXED_FIELD_MAP[field.id]) {
        const qKey = field.label && field.label.trim() ? field.label.trim() : field.id;
        customAnswers[qKey] = answerVal || "";
      }
    }

    const minecraftUsername = body.minecraftUsername?.toString().trim() || "";
    const discordUsername = body.discordUsername?.toString().trim() || "";
    if (!minecraftUsername || !discordUsername) {
      return res.status(400).json({ error: "Minecraft username and Discord username are required." });
    }

    const { rows: existing } = await client.query(
      `SELECT status, submitted_at FROM developer_applications
       WHERE ($1::integer IS NOT NULL AND account_id = $1)
         OR ($1::integer IS NULL AND LOWER(minecraft_username) = LOWER($2))
       ORDER BY submitted_at DESC LIMIT 1`,
      [accountId, minecraftUsername]
    );
    if (existing[0]) {
      if (existing[0].status !== "rejected") {
        return res.status(409).json({
          error: "An active application for this Minecraft username already exists.",
          existingStatus: existing[0].status,
        });
      }
      const COOLDOWN_MS = 10 * 24 * 60 * 60 * 1000;
      const submittedMs = new Date(existing[0].submitted_at).getTime();
      const elapsedMs = Date.now() - submittedMs;
      if (elapsedMs < COOLDOWN_MS) {
        const daysLeft = Math.ceil((COOLDOWN_MS - elapsedMs) / (1000 * 60 * 60 * 24));
        return res.status(429).json({
          error: `You must wait 10 days between application submissions. Cooldown active for ${daysLeft} more day(s).`,
          cooldownRemainingDays: daysLeft,
        });
      }
    }

    await client.query(
      `INSERT INTO developer_applications
        (account_id, minecraft_username, discord_username, age, timezone, why_apply, experience, hours_per_week, custom_answers)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        accountId,
        minecraftUsername,
        discordUsername,
        body.age?.toString().trim() || "",
        body.timezone?.toString().trim() || "",
        body.whyApply?.toString().trim() || "",
        body.experience?.toString().trim() || "",
        body.hoursPerWeek?.toString().trim() || "",
        JSON.stringify(customAnswers),
      ]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to submit application." });
  } finally { client.release(); }
});

router.get("/", requireAuth, async (_req, res) => {
  const client = await pool.connect();
  try {
    const { rows } = await client.query("SELECT * FROM developer_applications ORDER BY submitted_at DESC");
    res.json(rows);
  } finally { client.release(); }
});

router.patch("/:id", requireAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const { status, adminNotes } = req.body;
    const { rows } = await client.query(
      `UPDATE developer_applications SET
        status = CASE WHEN $1::text IS NOT NULL THEN $1 ELSE status END,
        admin_notes = CASE WHEN $2::text IS NOT NULL THEN $2 ELSE admin_notes END
       WHERE id = $3 RETURNING *`,
      [status ?? null, adminNotes ?? null, req.params.id]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update." });
  } finally { client.release(); }
});

router.post("/toggle", requireAuth, requireOwner, async (req, res) => {
  const client = await pool.connect();
  try {
    const { open } = req.body;
    const result = await client.query("UPDATE site_settings SET developer_apps_open = $1", [!!open]);
    if (result.rowCount === 0) {
      await client.query("INSERT INTO site_settings (developer_apps_open) VALUES ($1)", [!!open]);
    }
    res.json({ ok: true, open: !!open });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to toggle." });
  } finally { client.release(); }
});

router.delete("/:id", requireAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const { rows } = await client.query("DELETE FROM developer_applications WHERE id = $1 RETURNING *", [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: "Application not found" });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete application." });
  } finally { client.release(); }
});

export default router;
