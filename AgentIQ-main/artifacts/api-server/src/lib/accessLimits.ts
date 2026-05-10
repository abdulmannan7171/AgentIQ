/**
 * Access limit enforcement utilities.
 *
 * Each function checks whether a limit is exceeded and throws a descriptive
 * error (with HTTP 403 semantics) if so. Returns silently when the limit is
 * null (unlimited) or not yet reached.
 */

import { db, agenciesTable, agencyMembersTable, accountsTable, accountMembersTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";

class AccessLimitError extends Error {
  statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = "AccessLimitError";
  }
}

export async function enforceAgencyAccountLimit(agencyId: number): Promise<void> {
  const [agency] = await db
    .select({ maxAccounts: agenciesTable.maxAccounts })
    .from(agenciesTable)
    .where(eq(agenciesTable.id, agencyId));

  if (!agency || agency.maxAccounts === null) return;

  const [{ value: currentCount }] = await db
    .select({ value: count() })
    .from(accountsTable)
    .where(eq(accountsTable.agencyId, agencyId));

  if (currentCount >= agency.maxAccounts) {
    throw new AccessLimitError(
      `Agency account limit reached (${currentCount}/${agency.maxAccounts}). Upgrade your plan or contact support.`,
    );
  }
}

export async function enforceAgencyMemberLimit(agencyId: number): Promise<void> {
  const [agency] = await db
    .select({ maxMembers: agenciesTable.maxMembers })
    .from(agenciesTable)
    .where(eq(agenciesTable.id, agencyId));

  if (!agency || agency.maxMembers === null) return;

  const [{ value: currentCount }] = await db
    .select({ value: count() })
    .from(agencyMembersTable)
    .where(eq(agencyMembersTable.agencyId, agencyId));

  if (currentCount >= agency.maxMembers) {
    throw new AccessLimitError(
      `Agency member limit reached (${currentCount}/${agency.maxMembers}). Upgrade your plan or contact support.`,
    );
  }
}

export async function enforceAccountMemberLimit(accountId: number): Promise<void> {
  // Look up the account's agency to check the limit
  const [account] = await db
    .select({ agencyId: accountsTable.agencyId })
    .from(accountsTable)
    .where(eq(accountsTable.id, accountId));

  if (!account || !account.agencyId) return;

  const [agency] = await db
    .select({ maxAccountMembers: agenciesTable.maxAccountMembers })
    .from(agenciesTable)
    .where(eq(agenciesTable.id, account.agencyId));

  if (!agency || agency.maxAccountMembers === null) return;

  const [{ value: currentCount }] = await db
    .select({ value: count() })
    .from(accountMembersTable)
    .where(eq(accountMembersTable.accountId, accountId));

  if (currentCount >= agency.maxAccountMembers) {
    throw new AccessLimitError(
      `Account member limit reached (${currentCount}/${agency.maxAccountMembers}). Contact your agency administrator.`,
    );
  }
}

export { AccessLimitError };
