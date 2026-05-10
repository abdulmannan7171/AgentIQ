/**
 * ProductHeader — top bar for product pages.
 * Displays product name with accent color, agency name, and user menu.
 */

import { Link } from "wouter";
import { Package } from "lucide-react";
import { useProductContext } from "@/contexts/product-context";
import { UserMenu } from "@/components/layout/user-menu";
import { useAuth } from "@/lib/auth/AuthProvider";

export function ProductHeader() {
  const { manifest, activeAgency } = useProductContext();
  const { isSuperAdmin } = useAuth();

  return (
    <header className="h-12 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 flex items-center justify-between px-4 shrink-0">
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
          {manifest.name}
        </span>
        {activeAgency && (
          <span className="text-xs text-muted-foreground">
            {activeAgency.name}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Link
          href="/products"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-300 dark:hover:bg-gray-800 transition-all"
        >
          <Package className="w-3.5 h-3.5" />
          Products
        </Link>
        {isSuperAdmin && (
          <Link
            href="/admin"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-300 dark:hover:bg-gray-800 transition-all"
          >
            Admin
          </Link>
        )}
        <UserMenu />
      </div>
    </header>
  );
}
