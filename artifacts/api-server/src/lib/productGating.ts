/**
 * Product feature gating helpers.
 *
 * Check whether a module is enabled for an agency and retrieve
 * per-product feature restrictions (e.g. maxFlows, maxContacts).
 */

import { db, agencyProductsTable, productsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

interface FeatureRestrictions {
  maxFlows?: number;
  maxContacts?: number;
  maxEmailTemplates?: number;
  disabledModules?: string[];
  [key: string]: unknown;
}

/**
 * Returns the feature restrictions for a specific product assigned to an agency.
 * Returns null if the product is not assigned or not enabled.
 */
export async function getAgencyFeatureRestrictions(
  agencyId: number,
  productSlug: string,
): Promise<FeatureRestrictions | null> {
  const rows = await db
    .select({
      featureRestrictions: agencyProductsTable.featureRestrictions,
      isEnabled: agencyProductsTable.isEnabled,
      expiresAt: agencyProductsTable.expiresAt,
    })
    .from(agencyProductsTable)
    .innerJoin(productsTable, eq(agencyProductsTable.productId, productsTable.id))
    .where(
      and(
        eq(agencyProductsTable.agencyId, agencyId),
        eq(productsTable.slug, productSlug),
      ),
    );

  if (rows.length === 0) return null;

  const row = rows[0];
  if (!row.isEnabled) return null;
  if (row.expiresAt && row.expiresAt < new Date()) return null;

  return (row.featureRestrictions ?? {}) as FeatureRestrictions;
}

/**
 * Check if a specific module is enabled for an agency.
 * A module is disabled if it appears in any assigned product's
 * featureRestrictions.disabledModules array.
 */
export async function isModuleEnabled(
  agencyId: number,
  moduleName: string,
): Promise<boolean> {
  const rows = await db
    .select({
      featureRestrictions: agencyProductsTable.featureRestrictions,
      isEnabled: agencyProductsTable.isEnabled,
      expiresAt: agencyProductsTable.expiresAt,
    })
    .from(agencyProductsTable)
    .where(eq(agencyProductsTable.agencyId, agencyId));

  for (const row of rows) {
    if (!row.isEnabled) continue;
    if (row.expiresAt && row.expiresAt < new Date()) continue;

    const restrictions = (row.featureRestrictions ?? {}) as FeatureRestrictions;
    if (restrictions.disabledModules?.includes(moduleName)) {
      return false;
    }
  }

  return true;
}
