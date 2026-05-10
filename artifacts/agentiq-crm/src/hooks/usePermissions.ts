/**
 * usePermissions — resolves effective permissions for the current user
 * in a specific agency or account context.
 *
 * Fetches from the server's effective-permissions endpoint and caches
 * per scope with TanStack Query.
 */

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/AuthProvider";

export interface PermissionsResult {
  permissions: Set<string>;
  has: (perm: string) => boolean;
  role: string | null;
  isSuperadmin: boolean;
  isLoading: boolean;
}

async function fetchEffectivePermissions(
  url: string,
  token: string,
): Promise<string[]> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" })) as { error: string };
    throw new Error(err.error ?? "Failed to fetch permissions");
  }
  const data = await res.json() as { permissions: string[] };
  return data.permissions;
}

export function usePermissions(scope: {
  agencyId?: number;
  accountId?: number;
}): PermissionsResult {
  const { user, agencies, accounts, isSuperAdmin, getAccessToken } = useAuth();

  const userId = user?.id;
  const token = getAccessToken();

  const url = scope.agencyId !== undefined
    ? `/api/agencies/${scope.agencyId}/members/${userId}/effective-permissions`
    : scope.accountId !== undefined
      ? `/api/accounts/${scope.accountId}/members/${userId}/effective-permissions`
      : null;

  const { data: permArray, isLoading } = useQuery<string[]>({
    queryKey: ["effective-permissions", scope.agencyId, scope.accountId, userId],
    queryFn: () => {
      if (!url || !token) return Promise.resolve([]);
      return fetchEffectivePermissions(url, token);
    },
    enabled: !!url && !!token && !!userId && !isSuperAdmin,
    staleTime: 60_000,
  });

  if (isSuperAdmin) {
    const allPerms = new Set<string>([
      "contacts:read", "contacts:write", "contacts:delete", "contacts:export",
      "pipeline:read", "pipeline:write", "pipeline:delete",
      "flows:read", "flows:write", "flows:delete", "flows:execute",
      "inbox:read", "inbox:write",
      "calendar:read", "calendar:write",
      "integrations:read", "integrations:write",
      "social:read", "social:write",
      "reports:read",
      "reviews:read", "reviews:write",
      "forms:read", "forms:write",
      "members:read", "members:write", "members:delete",
      "billing:read", "billing:manage",
      "audit:read",
      "admin:all",
    ]);
    return {
      permissions: allPerms,
      has: () => true,
      role: "superadmin",
      isSuperadmin: true,
      isLoading: false,
    };
  }

  // Find role from local membership cache for display purposes
  let role: string | null = null;
  if (scope.agencyId !== undefined) {
    const m = agencies.find((a) => a.agencyId === scope.agencyId);
    role = m?.role ?? null;
  } else if (scope.accountId !== undefined) {
    const m = accounts.find((a) => a.accountId === scope.accountId);
    role = m?.role ?? null;
  }

  const permsSet = new Set<string>(permArray ?? []);

  return {
    permissions: permsSet,
    has: (perm: string) => permsSet.has(perm),
    role,
    isSuperadmin: false,
    isLoading,
  };
}
