import { useAuth } from "@/lib/auth/AuthProvider";
import { Lock } from "lucide-react";

interface RequirePermissionProps {
  perm: string;
  scope?: "agency" | "account" | "global";
  agencyId?: number;
  accountId?: number;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

const DefaultFallback = ({ perm }: { perm: string }) => (
  <div className="flex flex-col items-center justify-center min-h-[300px] gap-3 text-center">
    <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
      <Lock className="w-5 h-5 text-gray-400" />
    </div>
    <div>
      <div className="text-base font-semibold text-gray-800">Permission required</div>
      <div className="text-sm text-gray-400 mt-1">
        You need the <code className="bg-gray-100 px-1 rounded text-xs">{perm}</code> permission to view this.
      </div>
    </div>
  </div>
);

export function RequirePermission({
  perm,
  agencyId,
  accountId,
  children,
  fallback,
}: RequirePermissionProps) {
  const { hasPermission, isSuperAdmin } = useAuth();

  const allowed = isSuperAdmin || hasPermission(perm, { agencyId, accountId });

  if (!allowed) {
    return <>{fallback ?? <DefaultFallback perm={perm} />}</>;
  }

  return <>{children}</>;
}
