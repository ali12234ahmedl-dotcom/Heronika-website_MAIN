import { Router } from "express";
import crypto from "node:crypto";
import { db } from "../../lib/db/src/index.js";
import { ordersTable, storeItemsTable, couponsTable } from "../../lib/db/src/schema/index.js";
import { eq, desc, and, or, isNull, sql } from "drizzle-orm";
import { requireAuth, requirePermission } from "../middlewares/auth.js";
import { requirePlayer } from "../middlewares/playerAuth.js";
import type { Request } from "express";
import type { AdminPayload } from "../middlewares/auth.js";
import type { PlayerPayload } from "../middlewares/playerAuth.js";

const router = Router();

type AuthReq = Request & { admin?: AdminPayload; player?: PlayerPayload };

function parsePriceToCents(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw).replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

function formatCents(cents: number): string {
  const safe = Math.max(0, Math.round(cents));
  if (safe % 100 === 0) return String(safe / 100);
  return (safe / 100).toFixed(2);
}

router.post("/", requirePlayer, async (req: AuthReq, res) => {
  try {
    const player = req.player!;
    const itemId = Number(req.body?.itemId);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      res.status(400).json({ error: "Valid itemId is required" });
      return;
    }

    const [storeItem] = await db
      .select()
      .from(storeItemsTable)
      .where(and(eq(storeItemsTable.id, itemId), eq(storeItemsTable.active, true)))
      .limit(1);
    if (!storeItem) {
      res.status(404).json({ error: "Store item not found or unavailable" });
      return;
    }

    const rawPrice = storeItem.salePrice && String(storeItem.salePrice).trim()
      ? storeItem.salePrice
      : storeItem.price;
    const baseCents = parsePriceToCents(rawPrice);
    if (baseCents === null) {
      res.status(500).json({ error: "Store item has an invalid price configuration" });
      return;
    }

    let appliedCouponCode: string | null = null;
    let discountCents = 0;

    const requestedCoupon = typeof req.body?.couponCode === "string" ? req.body.couponCode.trim().toUpperCase() : "";
    if (requestedCoupon) {
      const [coupon] = await db
        .select()
        .from(couponsTable)
        .where(eq(couponsTable.code, requestedCoupon))
        .limit(1);
      if (!coupon || !coupon.active) {
        res.status(400).json({ error: "Invalid or expired coupon code" });
        return;
      }
      if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
        res.status(400).json({ error: "This coupon has expired" });
        return;
      }
      if (coupon.minOrder && coupon.minOrder > 0 && baseCents < coupon.minOrder * 100) {
        res.status(400).json({ error: `Minimum order of ${coupon.minOrder} required for this coupon` });
        return;
      }

      const redeemed = await db
        .update(couponsTable)
        .set({ usesCount: sql`COALESCE(${couponsTable.usesCount}, 0) + 1` })
        .where(and(
          eq(couponsTable.id, coupon.id),
          eq(couponsTable.active, true),
          or(
            isNull(couponsTable.maxUses),
            eq(couponsTable.maxUses, 0),
            sql`COALESCE(${couponsTable.usesCount}, 0) < ${coupon.maxUses}`,
          ),
        ))
        .returning({ id: couponsTable.id });

      if (redeemed.length === 0) {
        res.status(400).json({ error: "This coupon has reached its usage limit" });
        return;
      }

      if (coupon.type === "percent") {
        const pct = Math.min(Math.max(0, Number(coupon.value) || 0), 100);
        discountCents = Math.floor((baseCents * pct) / 100);
      } else {
        discountCents = Math.min(Math.max(0, Math.round((Number(coupon.value) || 0) * 100)), baseCents);
      }
      appliedCouponCode = coupon.code;
    }

    const finalCents = Math.max(0, baseCents - discountCents);
    const meta = (storeItem.meta && typeof storeItem.meta === "object")
      ? (storeItem.meta as Record<string, unknown>)
      : {};
    const derivedItemType = String(meta.type || (storeItem.category === "ls-money" || storeItem.category === "bw-coins" ? "currency" : "rank"));
    const safeNotes = typeof req.body?.notes === "string" ? req.body.notes.replace(/<[^>]*>/g, "").trim().slice(0, 300) : null;

    const [order] = await db
      .insert(ordersTable)
      .values({
        playerId: player.id,
        playerUsername: player.username,
        minecraftUsername: player.minecraftUsername,
        itemId: storeItem.id,
        itemName: storeItem.name,
        itemType: derivedItemType,
        gamemode: storeItem.category,
        price: formatCents(finalCents),
        couponCode: appliedCouponCode,
        discountAmount: discountCents > 0 ? formatCents(discountCents) : null,
        paymentVerified: false,
        paymentReference: null,
        status: "pending",
        notes: safeNotes || null,
      })
      .returning();

    res.status(201).json(order);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to place order" });
  }
});

router.post("/payment-webhook", async (req, res) => {
  try {
    const expectedSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    if (!expectedSecret) {
      res.status(503).json({ error: "Payment webhook is not configured" });
      return;
    }
    const providedSecret = String(req.headers["x-payment-webhook-secret"] || "");
    const a = Buffer.from(providedSecret);
    const b = Buffer.from(expectedSecret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { orderId, paymentReference, paidAmount, status } = req.body || {};
    const id = Number(orderId);
    if (!Number.isInteger(id) || id <= 0 || !paymentReference) {
      res.status(400).json({ error: "orderId and paymentReference are required" });
      return;
    }
    if (status !== "paid" && status !== "confirmed" && status !== "completed") {
      res.status(400).json({ error: "Unsupported payment status" });
      return;
    }

    const ref = String(paymentReference).trim().slice(0, 120);
    if (!ref) {
      res.status(400).json({ error: "Invalid paymentReference" });
      return;
    }

    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, id)).limit(1);
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    if (order.paymentVerified) {
      if (order.paymentReference === ref) {
        res.json({ ok: true, duplicate: true, order });
        return;
      }
      res.status(409).json({ error: "Order has already been paid with a different reference" });
      return;
    }
    const [existingRef] = await db
      .select({ id: ordersTable.id })
      .from(ordersTable)
      .where(eq(ordersTable.paymentReference, ref))
      .limit(1);
    if (existingRef && existingRef.id !== id) {
      res.status(409).json({ error: "Payment reference has already been used for another order" });
      return;
    }
    const expectedCents = parsePriceToCents(order.price);
    const paidCents = parsePriceToCents(paidAmount);
    if (expectedCents === null || paidCents === null || paidCents < expectedCents) {
      res.status(400).json({ error: "Paid amount does not match order total" });
      return;
    }

    const [updated] = await db
      .update(ordersTable)
      .set({
        paymentVerified: true,
        paymentReference: ref,
        status: "confirmed",
        updatedAt: new Date(),
      })
      .where(and(eq(ordersTable.id, id), eq(ordersTable.paymentVerified, false)))
      .returning();
    if (!updated) {
      res.status(409).json({ error: "Order was already verified" });
      return;
    }

    res.json({ ok: true, order: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("unique")) {
      res.status(409).json({ error: "Payment reference has already been used" });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Failed to process payment webhook" });
  }
});

router.get("/my", requirePlayer, async (req: AuthReq, res) => {
  try {
    const player = req.player!;
    const orders = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.playerId, player.id))
      .orderBy(desc(ordersTable.createdAt));
    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch orders" });
  }
});

router.get("/", requireAuth, requirePermission("manage_store"), async (_req, res) => {
  try {
    const orders = await db
      .select()
      .from(ordersTable)
      .orderBy(desc(ordersTable.createdAt));
    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch orders" });
  }
});

router.patch("/:id", requireAuth, requirePermission("manage_store"), async (req: AuthReq, res) => {
  try {
    const id = Number(req.params.id);
    const { status, notes } = req.body;
    const validStatuses = ["pending", "confirmed", "completed", "cancelled"];
    if (status && !validStatuses.includes(status)) {
      res.status(400).json({ error: "Invalid status" });
      return;
    }

    const [existing] = await db.select().from(ordersTable).where(eq(ordersTable.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    if (status === "completed" && !existing.paymentVerified) {
      res.status(409).json({ error: "Cannot mark order as completed before payment is verified via webhook." });
      return;
    }

    const updates: Partial<typeof ordersTable.$inferInsert> = { updatedAt: new Date() };
    if (status) updates.status = status;
    if (notes !== undefined) updates.notes = notes;

    const [updated] = await db
      .update(ordersTable)
      .set(updates)
      .where(eq(ordersTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update order" });
  }
});

export default router;
