/**
 * Seed script for auth/RBAC tables.
 *
 * Creates sample users, agency memberships, and account memberships
 * for local development so the Members UI renders real data immediately.
 *
 * Run with:
 *   pnpm --filter @workspace/api-server exec tsx scripts/seed-auth.ts
 *
 * Or from repo root:
 *   npx tsx scripts/seed-auth.ts
 *
 * Safe to run multiple times — skips rows that already exist.
 */

import "dotenv/config";
import bcrypt from "bcryptjs";
import {
  db,
  usersTable,
  agencyMembersTable,
  accountMembersTable,
  agenciesTable,
} from "../lib/db/src/index.js";
import { eq } from "drizzle-orm";

const HASH_ROUNDS = 12;

async function hashPwd(pw: string) {
  return bcrypt.hash(pw, HASH_ROUNDS);
}

async function upsertUser(data: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  systemRole: "superadmin" | "user";
}) {
  const [existing] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, data.email.toLowerCase()));

  if (existing) {
    console.log(`  skip user ${data.email} — already exists`);
    return existing.id;
  }

  const passwordHash = await hashPwd(data.password);
  const [user] = await db
    .insert(usersTable)
    .values({
      email: data.email.toLowerCase(),
      passwordHash,
      firstName: data.firstName,
      lastName: data.lastName,
      systemRole: data.systemRole,
      status: "active",
    })
    .returning({ id: usersTable.id });

  if (!user) throw new Error(`Failed to insert user ${data.email}`);
  console.log(`  created user ${data.email} (id=${user.id})`);
  return user.id;
}

async function upsertAgencyMember(agencyId: number, userId: number, role: string, permissions: Record<string, boolean> = {}) {
  const [existing] = await db
    .select({ id: agencyMembersTable.id })
    .from(agencyMembersTable)
    .where(eq(agencyMembersTable.userId, userId));

  if (existing) {
    console.log(`  skip agency_member userId=${userId} — already exists`);
    return;
  }

  await db.insert(agencyMembersTable).values({
    agencyId,
    userId,
    role: role as "owner" | "admin" | "manager" | "viewer",
    isAccepted: true,
    acceptedAt: new Date(),
    permissions,
  });
  console.log(`  created agency_member userId=${userId} role=${role}`);
}

async function upsertAccountMember(accountId: number, userId: number, role: string, permissions: Record<string, boolean> = {}) {
  const [existing] = await db
    .select({ id: accountMembersTable.id })
    .from(accountMembersTable)
    .where(eq(accountMembersTable.userId, userId));

  if (existing) {
    console.log(`  skip account_member userId=${userId} — already exists`);
    return;
  }

  await db.insert(accountMembersTable).values({
    accountId,
    userId,
    role: role as "admin" | "manager" | "agent" | "viewer",
    isAccepted: true,
    acceptedAt: new Date(),
    permissions,
  });
  console.log(`  created account_member userId=${userId} role=${role} accountId=${accountId}`);
}

async function main() {
  console.log("=== Seeding auth / RBAC data ===\n");

  // Ensure at least one agency exists (id=1)
  const [firstAgency] = await db
    .select({ id: agenciesTable.id })
    .from(agenciesTable)
    .limit(1);

  const agencyId = firstAgency?.id;
  if (!agencyId) {
    console.warn("No agencies found — create an agency first via the app, then re-run this seed.");
    return;
  }
  console.log(`Using agencyId=${agencyId} for agency memberships`);

  // Account IDs from CLAUDE.md
  const HOUSTON_HVAC_ID = 6;
  const LUMINARY_MED_SPA_ID = 7;

  console.log("\n--- Creating users ---");

  // 1. Superadmin
  const superadminId = await upsertUser({
    email: "admin@elifcrm.com",
    password: "Admin123!",
    firstName: "Super",
    lastName: "Admin",
    systemRole: "superadmin",
  });

  // 2. Agency owner
  const agencyOwnerId = await upsertUser({
    email: "owner@agency.dev",
    password: "Owner123!",
    firstName: "Alex",
    lastName: "Owner",
    systemRole: "user",
  });

  // 3. Agency manager
  const agencyManagerId = await upsertUser({
    email: "manager@agency.dev",
    password: "Manager123!",
    firstName: "Morgan",
    lastName: "Manager",
    systemRole: "user",
  });

  // 4. Account admin on Houston HVAC
  const hvacAdminId = await upsertUser({
    email: "admin@hvac.dev",
    password: "Hvac123!",
    firstName: "Jordan",
    lastName: "HvacAdmin",
    systemRole: "user",
  });

  // 5. Account agent on Luminary Med Spa
  const spaAgentId = await upsertUser({
    email: "agent@medspa.dev",
    password: "Spa123!",
    firstName: "Casey",
    lastName: "SpaAgent",
    systemRole: "user",
  });

  console.log("\n--- Creating agency memberships ---");

  await upsertAgencyMember(agencyId, agencyOwnerId, "owner");
  await upsertAgencyMember(agencyId, agencyManagerId, "manager", {
    // Custom override: revoke billing:read even though manager role doesn't grant it
    "contacts:delete": false,  // explicitly revoke
    "reports:read": true,       // explicitly grant (already in role, shows override UI)
  });

  console.log("\n--- Creating account memberships ---");

  await upsertAccountMember(HOUSTON_HVAC_ID, hvacAdminId, "admin");
  await upsertAccountMember(LUMINARY_MED_SPA_ID, spaAgentId, "agent", {
    "forms:read": true,   // override: grant forms:read even though agent role doesn't include it
  });

  console.log("\n=== Seed complete ===");
  console.log("\nCredentials for local dev:");
  console.log("  Superadmin:    admin@elifcrm.com / Admin123!");
  console.log("  Agency owner:  owner@agency.dev / Owner123!");
  console.log("  Agency mgr:    manager@agency.dev / Manager123!");
  console.log("  HVAC admin:    admin@hvac.dev / Hvac123!");
  console.log("  Spa agent:     agent@medspa.dev / Spa123!");

  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
