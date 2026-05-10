/**
 * Product manifest type definitions.
 *
 * Each product declares a manifest that defines how it renders on the frontend:
 * routing, navigation, permissions, and lazy-loaded component.
 */

import type { ComponentType, LazyExoticComponent } from "react";

export interface ProductManifest {
  /** URL-safe slug matching the DB products.slug */
  slug: string;
  /** Display name */
  name: string;
  /** Lucide icon name */
  icon: string;
  /** Hex accent color */
  color: string;
  /** Route base path, e.g. "/products/crm" */
  basePath: string;
  /** Main navigation items */
  navItems: ProductNavItem[];
  /** Settings navigation items (shown in settings section) */
  settingsNavItems?: ProductNavItem[];
  /** Product-scoped permission keys this product uses */
  permissions: string[];
  /** Lazy-loaded root component for this product */
  component: LazyExoticComponent<ComponentType>;
}

export interface ProductNavItem {
  /** Display label */
  label: string;
  /** Lucide icon name */
  icon: string;
  /** Path relative to the product's basePath */
  path: string;
  /** If set, this nav item is only shown when the user has this permission */
  requiredPermission?: string;
  /** If set, this nav item is only shown when this module is enabled */
  requiredModule?: string;
  /** Sub-items (one level deep) */
  children?: Omit<ProductNavItem, "children">[];
}
