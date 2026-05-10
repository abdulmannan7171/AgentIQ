/**
 * RequireProductAccess — frontend guard that checks whether the current
 * user has access to a specific product via their agency memberships.
 *
 * Redirects to /products if the user does not have access.
 */

import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth/AuthProvider";

interface RequireProductAccessProps {
  productSlug: string;
  children: ReactNode;
}

export function RequireProductAccess({ productSlug, children }: RequireProductAccessProps) {
  const { isAuthenticated, isLoading, isSuperAdmin } = useAuth();
  const [, setLocation] = useLocation();
  const [hasAccess, setHasAccess] = useState<boolean | null>(null);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      setLocation("/login");
      return;
    }

    // Superadmins always have access
    if (isSuperAdmin) {
      setHasAccess(true);
      return;
    }

    // Check if the user can see this product
    fetch("/api/products", {
      headers: {
        Authorization: `Bearer ${localStorage.getItem("access_token") ?? ""}`,
      },
    })
      .then((r) => r.json())
      .then((products: Array<{ slug: string }>) => {
        const found = products.some((p) => p.slug === productSlug);
        if (found) {
          setHasAccess(true);
        } else {
          setHasAccess(false);
          setLocation("/products");
        }
      })
      .catch(() => {
        setHasAccess(false);
        setLocation("/products");
      });
  }, [isAuthenticated, isLoading, isSuperAdmin, productSlug, setLocation]);

  if (isLoading || hasAccess === null) {
    return null; // Loading state
  }

  if (!hasAccess) {
    return null; // Redirecting
  }

  return <>{children}</>;
}
