/**
 * Product manifest registry.
 *
 * Central registry of all product manifests. When adding a new product,
 * import its manifest and add it to PRODUCT_MANIFESTS — no changes to
 * App.tsx or routing are needed.
 */

import type { ProductManifest } from "./types";
import { crmManifest } from "./crm";
import { posManifest } from "./pos";

export const PRODUCT_MANIFESTS: Record<string, ProductManifest> = {
  crm: crmManifest,
  pos: posManifest,
};

/**
 * Look up a product manifest by slug.
 * Returns undefined if the slug doesn't match any registered product.
 */
export function getManifest(slug: string): ProductManifest | undefined {
  return PRODUCT_MANIFESTS[slug];
}

export type { ProductManifest, ProductNavItem } from "./types";
