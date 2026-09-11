import { Router, type Response, type IRouter } from "express";
import { eq, asc } from "drizzle-orm";
import { db } from "../lib/db.js";
import { tierTestsTable } from "../lib/db/src/schema/index.js";
import { authenticateToken, requireAdmin, type AuthenticatedRequest } from "../middlewares/auth.js";
import { writeAuditLog } from "../lib/audit.js";

const router: IRouter = Router();

// GET all tier tests
router.get("/", async (_req, res: Response) => {
  try {
    const rows = await db.select().from(tierTestsTable).orderBy(asc(tierTestsTable.id));
    return res.json(rows);
  } catch (err) {
    console.error("GET tier-tests error:", err);
    return res.status(500).json({ error: "Failed to fetch tier tests" });
  }
});

// POST add new tier test (Admin)
router.post("/admin", authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { ign, tester, tier, photo } = req.body || {};
    if (!ign || !tier) {
      return res.status(400).json({ error: "IGN and tier are required" });
    }
    const [row] = await db
      .insert(tierTestsTable)
      .values({
        ign: String(ign).trim(),
        tester: String(tester || "").trim(),
        tier: String(tier).trim(),
        photo: photo ? String(photo) : null,
        createdAt: Date.now(),
      })
      .returning();

    await writeAuditLog(req.user, "add_tier_test", `Tier Test: ${row.ign} (${row.tier})`, { tester: row.tester, tier: row.tier });
    return res.status(201).json(row);
  } catch (err) {
    console.error("POST tier-tests error:", err);
    return res.status(500).json({ error: "Failed to create tier test" });
  }
});

// PUT edit tier test (Admin)
router.put("/admin/:id", authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { ign, tester, tier, photo } = req.body || {};
    const updates: Record<string, any> = {};
    if (ign !== undefined) updates.ign = String(ign).trim();
    if (tester !== undefined) updates.tester = String(tester).trim();
    if (tier !== undefined) updates.tier = String(tier).trim();
    if (photo !== undefined) updates.photo = photo ? String(photo) : null;

    const [row] = await db.update(tierTestsTable).set(updates).where(eq(tierTestsTable.id, id)).returning();
    if (!row) return res.status(404).json({ error: "Tier test entry not found" });

    await writeAuditLog(req.user, "edit_tier_test", `Tier Test #${id} (${row.ign})`, { updates });
    return res.json(row);
  } catch (err) {
    console.error("PUT tier-tests error:", err);
    return res.status(500).json({ error: "Failed to update tier test" });
  }
});

// DELETE tier test (Admin)
router.delete("/admin/:id", authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const [row] = await db.delete(tierTestsTable).where(eq(tierTestsTable.id, id)).returning();
    if (!row) return res.status(404).json({ error: "Tier test entry not found" });

    await writeAuditLog(req.user, "delete_tier_test", `Tier Test #${id} (${row.ign || ""})`, { id });
    return res.json({ success: true });
  } catch (err) {
    console.error("DELETE tier-tests error:", err);
    return res.status(500).json({ error: "Failed to delete tier test" });
  }
});

export default router;
