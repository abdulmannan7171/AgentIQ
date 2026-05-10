/**
 * Can — inline conditional rendering based on a permission.
 *
 * Usage:
 *   <Can perm="members:write" agencyId={id}>
 *     {(allowed) => <Button disabled={!allowed}>Invite</Button>}
 *   </Can>
 */
import { useAuth } from "@/lib/auth/AuthProvider";

interface CanProps {
  perm: string;
  agencyId?: number;
  accountId?: number;
  children: (allowed: boolean) => React.ReactNode;
}

export function Can({ perm, agencyId, accountId, children }: CanProps) {
  const { hasPermission, isSuperAdmin } = useAuth();
  const allowed = isSuperAdmin || hasPermission(perm, { agencyId, accountId });
  return <>{children(allowed)}</>;
}
