import { Router, type Response, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db } from "../lib/db.js";
import {
  banAppealsTable,
  muteAppealsTable,
  staffApplicationsTable,
  builderApplicationsTable,
  developerApplicationsTable,
  partnerApplicationsTable,
  reportsTable,
  suggestionsTable,
  feedbackTable,
} from "../lib/db/src/schema/index.js";
import { authenticateToken, requireAdmin, type AuthenticatedRequest } from "../middlewares/auth.js";
import { writeAuditLog } from "../lib/audit.js";

const router: IRouter = Router();

// Helper to map category name to Drizzle table
function getTable(category: string) {
  switch (category.toLowerCase()) {
    case "ban": case "ban-appeals": return banAppealsTable;
    case "mute": case "mute-appeals": return muteAppealsTable;
    case "staff": case "staff-applications": return staffApplicationsTable;
    case "builder": case "builder-applications": return builderApplicationsTable;
    case "developer": case "dev": case "developer-applications": return developerApplicationsTable;
    case "partner": case "partner-applications": return partnerApplicationsTable;
    case "reports": case "report": return reportsTable;
    case "suggestions": case "suggestion": return suggestionsTable;
    case "feedback": return feedbackTable;
    default: return null;
  }
}

// ── GET APPLICATIONS ─────────────────────────────────────────
router.get("/:type", authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const table = getTable(req.params.type);
  if (!table) return res.status(400).json({ error: "Invalid application type" });
  try {
    const rows = await db.select().from(table as any).orderBy(desc((table as any).submittedAt));
    return res.json(rows);
  } catch (err) {
    console.error(`GET ${req.params.type} error:`, err);
    return res.status(500).json({ error: "Failed to fetch applications" });
  }
});

// ── POST ADD APPLICATION (ADMIN) ─────────────────────────────
router.post("/:type/admin", authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const type = req.params.type.toLowerCase();
  const table = getTable(type);
  if (!table) return res.status(400).json({ error: "Invalid application type" });

  try {
    const body = req.body || {};
    const minecraftUsername = String(body.minecraftUsername || "").trim();
    if (!minecraftUsername) return res.status(400).json({ error: "Minecraft username is required" });

    const newValues: Record<string, any> = {
      minecraftUsername,
      discordUsername: String(body.discordUsername || "").trim(),
      status: String(body.status || "pending").toLowerCase(),
      adminNotes: String(body.adminNotes || "").trim(),
      customAnswers: typeof body.customAnswers === "object" ? JSON.stringify(body.customAnswers) : String(body.customAnswers || "{}"),
      submittedAt: Date.now(),
    };

    if (type.includes("ban")) {
      newValues.banReason = String(body.banReason || "").trim();
      newValues.appealReason = String(body.appealReason || "").trim();
      newValues.additionalInfo = String(body.additionalInfo || "").trim();
    } else if (type.includes("mute")) {
      newValues.muteReason = String(body.muteReason || "").trim();
      newValues.appealReason = String(body.appealReason || "").trim();
      newValues.additionalInfo = String(body.additionalInfo || "").trim();
    } else if (type.includes("staff")) {
      newValues.age = String(body.age || "").trim();
      newValues.timezone = String(body.timezone || "").trim();
      newValues.whyApply = String(body.whyApply || "").trim();
      newValues.experience = String(body.experience || "").trim();
      newValues.hoursPerWeek = String(body.hoursPerWeek || "").trim();
    } else if (type.includes("partner")) {
      newValues.name = String(body.name || minecraftUsername).trim();
      newValues.channelUrl = String(body.channelUrl || "").trim();
      newValues.platform = String(body.platform || "YouTube").trim();
      newValues.subscriberCount = String(body.subscriberCount || "").trim();
      newValues.contentType = String(body.contentType || "").trim();
      newValues.whyPartner = String(body.whyPartner || "").trim();
    } else if (type.includes("report")) {
      newValues.reportedPlayer = String(body.reportedPlayer || "").trim();
      newValues.reason = String(body.reason || "").trim();
      newValues.evidence = String(body.evidence || "").trim();
    } else if (type.includes("suggestion")) {
      newValues.title = String(body.title || "").trim();
      newValues.suggestion = String(body.suggestion || "").trim();
      newValues.category = String(body.category || "General").trim();
    } else if (type.includes("feedback")) {
      newValues.rating = String(body.rating || "5").trim();
      newValues.feedbackText = String(body.feedbackText || "").trim();
      newValues.category = String(body.category || "General").trim();
    }

    const [row] = await db.insert(table as any).values(newValues).returning();
    await writeAuditLog(req.user, `create_${type}_app`, `App #${row.id} (${row.minecraftUsername || row.name || ""})`, { status: row.status });
    return res.status(201).json(row);
  } catch (err) {
    console.error(`POST ${type} error:`, err);
    return res.status(500).json({ error: "Failed to create application" });
  }
});

// ── PATCH EDIT APPLICATION (ADMIN) ───────────────────────────
router.patch("/:type/:id", authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const type = req.params.type.toLowerCase();
  const table = getTable(type);
  if (!table) return res.status(400).json({ error: "Invalid application type" });

  try {
    const id = Number(req.params.id);
    const body = req.body || {};
    const updates: Record<string, any> = {};

    if (body.minecraftUsername !== undefined) updates.minecraftUsername = String(body.minecraftUsername).trim();
    if (body.discordUsername !== undefined) updates.discordUsername = String(body.discordUsername).trim();
    if (body.status !== undefined) updates.status = String(body.status).toLowerCase();
    if (body.adminNotes !== undefined) updates.adminNotes = String(body.adminNotes).trim();
    if (body.customAnswers !== undefined) {
      updates.customAnswers = typeof body.customAnswers === "object" ? JSON.stringify(body.customAnswers) : String(body.customAnswers);
    }

    if (type.includes("ban")) {
      if (body.banReason !== undefined) updates.banReason = String(body.banReason).trim();
      if (body.appealReason !== undefined) updates.appealReason = String(body.appealReason).trim();
    } else if (type.includes("mute")) {
      if (body.muteReason !== undefined) updates.muteReason = String(body.muteReason).trim();
      if (body.appealReason !== undefined) updates.appealReason = String(body.appealReason).trim();
    } else if (type.includes("staff")) {
      if (body.age !== undefined) updates.age = String(body.age).trim();
      if (body.timezone !== undefined) updates.timezone = String(body.timezone).trim();
      if (body.whyApply !== undefined) updates.whyApply = String(body.whyApply).trim();
      if (body.experience !== undefined) updates.experience = String(body.experience).trim();
      if (body.hoursPerWeek !== undefined) updates.hoursPerWeek = String(body.hoursPerWeek).trim();
    } else if (type.includes("report")) {
      if (body.reportedPlayer !== undefined) updates.reportedPlayer = String(body.reportedPlayer).trim();
      if (body.reason !== undefined) updates.reason = String(body.reason).trim();
      if (body.evidence !== undefined) updates.evidence = String(body.evidence).trim();
    } else if (type.includes("suggestion")) {
      if (body.title !== undefined) updates.title = String(body.title).trim();
      if (body.suggestion !== undefined) updates.suggestion = String(body.suggestion).trim();
    } else if (type.includes("feedback")) {
      if (body.rating !== undefined) updates.rating = String(body.rating).trim();
      if (body.feedbackText !== undefined) updates.feedbackText = String(body.feedbackText).trim();
    }

    const [row] = await db.update(table as any).set(updates).where(eq((table as any).id, id)).returning();
    if (!row) return res.status(404).json({ error: "Application not found" });

    const actionName = body.status === "accepted" || body.status === "approved" ? `approve_${type}_app`
      : body.status === "rejected" ? `deny_${type}_app` : `edit_${type}_app`;

    await writeAuditLog(req.user, actionName, `App #${id} (${row.minecraftUsername || row.name || ""})`, { status: row.status, adminNotes: row.adminNotes });
    return res.json(row);
  } catch (err) {
    console.error(`PATCH ${type} error:`, err);
    return res.status(500).json({ error: "Failed to update application" });
  }
});

// ── DELETE APPLICATION (ADMIN) ───────────────────────────────
router.delete("/:type/:id", authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const type = req.params.type.toLowerCase();
  const table = getTable(type);
  if (!table) return res.status(400).json({ error: "Invalid application type" });

  try {
    const id = Number(req.params.id);
    const [row] = await db.delete(table as any).where(eq((table as any).id, id)).returning();
    if (!row) return res.status(404).json({ error: "Application not found" });

    await writeAuditLog(req.user, `delete_${type}_app`, `App #${id} (${row.minecraftUsername || row.name || ""})`, { id });
    return res.json({ success: true });
  } catch (err) {
    console.error(`DELETE ${type} error:`, err);
    return res.status(500).json({ error: "Failed to delete application" });
  }
});

export default router;
