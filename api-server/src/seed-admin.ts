import { db } from "../lib/db/src/index.js";
import { adminUsersTable } from "../lib/db/src/schema/index.js";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

async function seedAdmins() {
  const seedPassword = (process.env.SEED_ADMIN_PASSWORD || "").trim();
  if (seedPassword.length < 12) {
    console.error("Set SEED_ADMIN_PASSWORD (min 12 chars) before running seed-admin.");
    process.exit(1);
  }

  const owners = [
    { username: "SIKKA", role: "owner" },
    { username: "NOTzBB", role: "owner" },
    { username: "GAMINGTHAMI", role: "owner" },
    { username: "NEXTLEVEL", role: "owner" },
    { username: "Maleesha", role: "owner" },
    { username: "MRNAVI", role: "admin" },
  ];

  for (const owner of owners) {
    const existing = await db
      .select()
      .from(adminUsersTable)
      .where(eq(adminUsersTable.username, owner.username))
      .limit(1);

    if (existing.length > 0) {
      console.log(`${owner.username} already exists, skipping.`);
      continue;
    }

    const hash = await bcrypt.hash(seedPassword, 12);
    await db.insert(adminUsersTable).values({
      username: owner.username,
      passwordHash: hash,
      role: owner.role,
    });
    console.log(`Created ${owner.role}: ${owner.username}`);
  }

  console.log("Done seeding accounts from SEED_ADMIN_PASSWORD. Rotate passwords after first login.");
  process.exit(0);
}

seedAdmins().catch((e) => { console.error(e); process.exit(1); });
