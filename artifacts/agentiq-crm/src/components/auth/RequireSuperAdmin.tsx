import { useAuth } from "@/lib/auth/AuthProvider";
import { Shield } from "lucide-react";

interface RequireSuperAdminProps {
  children: React.ReactNode;
}

export function RequireSuperAdmin({ children }: RequireSuperAdminProps) {
  const { isSuperAdmin, isLoading, isAuthenticated } = useAuth();

  if (isLoading) return null;

  if (!isAuthenticated) {
    // ProtectedRoute handles redirect to /login; this shouldn't render
    return null;
  }

  if (!isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4 text-center">
        <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center">
          <Shield className="w-7 h-7 text-red-500" />
        </div>
        <div>
          <div className="text-lg font-semibold text-gray-900">Access Restricted</div>
          <div className="text-sm text-gray-500 mt-1 max-w-xs">
            This area requires superadmin privileges. Contact your platform administrator.
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
