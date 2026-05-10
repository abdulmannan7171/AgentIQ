/**
 * useProductPermissions — hook for checking product-scoped permissions.
 *
 * Fetches the user's effective permissions for a specific product
 * within an agency context. Used by layout components to filter
 * navigation items and by pages to gate features.
 */

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth/AuthProvider";

interface UseProductPermissionsResult {
  /** Check if the user has a specific product permission */
  has: (permissionKey: string) => boolean;
  /** All effective permissions for this product */
  permissions: Set<string>;
  /** Loading state */
  loading: boolean;
}

export function useProductPermissions(
  productSlug: string,
  agencyId: number | null,
): UseProductPermissionsResult {
  const { isSuperAdmin } = useAuth();
  const [permissions, setPermissions] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Superadmins have all permissions
    if (isSuperAdmin || !agencyId) {
      setPermissions(new Set());
      return;
    }

    setLoading(true);
    const token = localStorage.getItem("access_token") ?? "";

    // Fetch product permission declarations to know all possible perms
    fetch(`/api/products/${productSlug}/permissions`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((perms: Array<{ permissionKey: string; isDefault: boolean }>) => {
        // For now, use default permissions as the baseline
        // In future, this will resolve through the full 5-layer fence
        const defaultPerms = new Set(
          perms.filter((p) => p.isDefault).map((p) => p.permissionKey),
        );
        setPermissions(defaultPerms);
      })
      .catch(() => setPermissions(new Set()))
      .finally(() => setLoading(false));
  }, [productSlug, agencyId, isSuperAdmin]);

  const has = useCallback(
    (permissionKey: string): boolean => {
      // Superadmins always pass
      if (isSuperAdmin) return true;
      // If no permissions loaded yet, allow (optimistic)
      if (permissions.size === 0) return true;
      return permissions.has(permissionKey);
    },
    [permissions, isSuperAdmin],
  );

  return { has, permissions, loading };
}
