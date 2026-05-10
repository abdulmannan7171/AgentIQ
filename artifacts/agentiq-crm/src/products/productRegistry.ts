/**
 * Product type definitions — frontend mirror of the DB products table.
 * All actual product data is fetched from the API (GET /api/products,
 * GET /api/admin/products).  Nothing is hardcoded here.
 */

export interface Product {
  id: number;
  slug: string;
  name: string;
  description: string;
  /** Lucide icon name */
  icon: string;
  /** Hex color accent for the product tile */
  color: string;
  /** Grouping: "core", "addon", "integration" */
  category: string;
  modules: string[];
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

/** Product with per-agency assignment metadata (admin endpoint only) */
export interface ProductWithAssignment extends Product {
  assigned: boolean;
  isEnabled: boolean;
  assignmentId: number | null;
}
