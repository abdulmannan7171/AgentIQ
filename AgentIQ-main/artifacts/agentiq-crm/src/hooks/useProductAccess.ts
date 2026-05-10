import { useState, useEffect, useCallback } from "react";
import { apiFetch } from "@/lib/api";

interface ProductAccess {
  id: number;
  slug: string;
  name: string;
  isEnabled: boolean;
  featureRestrictions: {
    disabledModules?: string[];
    [key: string]: unknown;
  };
}

/**
 * Fetches the products assigned to an agency and provides a helper
 * to check whether a specific module is enabled.
 */
export function useProductAccess(agencyId: number | null) {
  const [products, setProducts] = useState<ProductAccess[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!agencyId) { setLoading(false); return; }

    apiFetch<ProductAccess[]>(`/admin/agencies/${agencyId}/products`)
      .then((data) => {
        setProducts(data.filter((p) => p.isEnabled));
      })
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [agencyId]);

  const isModuleEnabled = useCallback(
    (moduleName: string): boolean => {
      // If no products loaded yet, default to showing everything
      if (products.length === 0) return true;

      for (const p of products) {
        if (p.featureRestrictions?.disabledModules?.includes(moduleName)) {
          return false;
        }
      }
      return true;
    },
    [products],
  );

  return { products, isModuleEnabled, loading };
}
