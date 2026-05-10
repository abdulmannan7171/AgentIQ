/**
 * Product feature limit enforcement.
 *
 * Works in tandem with productGating.ts — this module checks numeric
 * limits and boolean feature flags stored in agency_products.featureRestrictions.
 *
 * Throws AccessLimitError (HTTP 403 semantics) when a limit is exceeded.
 */

import { getAgencyFeatureRestrictions } from "./productGating.js";

class AccessLimitError extends Error {
  statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = "AccessLimitError";
  }
}

/**
 * Enforce a numeric feature limit for a product assigned to an agency.
 *
 * @param agencyId    - The agency to check
 * @param productSlug - Product slug (e.g. "crm", "pos")
 * @param limitKey    - Key in featureRestrictions (e.g. "maxFlows", "maxContacts")
 * @param currentCount - Current usage count
 *
 * @throws AccessLimitError if the limit is exceeded
 */
export async function enforceFeatureLimit(
  agencyId: number,
  productSlug: string,
  limitKey: string,
  currentCount: number,
): Promise<void> {
  const restrictions = await getAgencyFeatureRestrictions(agencyId, productSlug);
  if (!restrictions) return; // no restrictions = no limit

  const limit = restrictions[limitKey];
  if (typeof limit === "number" && currentCount >= limit) {
    throw new AccessLimitError(
      `Feature limit reached: ${limitKey} (${currentCount}/${limit}). Upgrade your plan or contact support.`,
    );
  }
}

/**
 * Check if a boolean feature flag is enabled for a product.
 *
 * @param agencyId    - The agency to check
 * @param productSlug - Product slug
 * @param flagKey     - Key in featureRestrictions (e.g. "canExportCSV", "canBulkImport")
 * @returns true if not restricted (default), false if explicitly set to false
 */
export async function isFeatureEnabled(
  agencyId: number,
  productSlug: string,
  flagKey: string,
): Promise<boolean> {
  const restrictions = await getAgencyFeatureRestrictions(agencyId, productSlug);
  if (!restrictions) return true; // no restrictions = feature enabled

  const flag = restrictions[flagKey];
  if (typeof flag === "boolean") return flag;
  return true; // not set = enabled
}

export { AccessLimitError };
