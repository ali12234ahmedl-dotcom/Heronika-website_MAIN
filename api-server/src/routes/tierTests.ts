import { Router, type Response, type Request, type IRouter } from "express";
import { eq, asc } from "drizzle-orm";
import { db } from "../../lib/db/src/index.js";
import { tierTestsTable } from "../../lib/db/src/schema/index.js";
import { requireAuth, requirePermission, type AdminPayload } from "../middlewares/auth.js";

type AuthReq = Request & { admin?: AdminPayload };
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

const handleCreate = async (req: AuthReq, res: Response) => {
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
      })
      .returning();

    return res.status(201).json(row);
  } catch (err) {
    console.error("POST tier-tests error:", err);
    return res.status(500).json({ error: "Failed to create tier test" });
  }
};

const handleUpdate = async (req: AuthReq, res: Response) => {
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

    return res.json(row);
  } catch (err) {
    console.error("PUT tier-tests error:", err);
    return res.status(500).json({ error: "Failed to update tier test" });
  }
};

const handleDelete = async (req: AuthReq, res: Response) => {
  try {
    const id = Number(req.params.id);
    const [row] = await db.delete(tierTestsTable).where(eq(tierTestsTable.id, id)).returning();
    if (!row) return res.status(404).json({ error: "Tier test entry not found" });

    return res.json({ success: true });
  } catch (err) {
    console.error("DELETE tier-tests error:", err);
    return res.status(500).json({ error: "Failed to delete tier test" });
  }
};

router.post("/", requireAuth, requirePermission("manage_tier_tests"), handleCreate);
router.post("/admin", requireAuth, requirePermission("manage_tier_tests"), handleCreate);

router.put("/:id", requireAuth, requirePermission("manage_tier_tests"), handleUpdate);
router.put("/admin/:id", requireAuth, requirePermission("manage_tier_tests"), handleUpdate);

router.delete("/:id", requireAuth, requirePermission("manage_tier_tests"), handleDelete);
router.delete("/admin/:id", requireAuth, requirePermission("manage_tier_tests"), handleDelete);

export default router;
