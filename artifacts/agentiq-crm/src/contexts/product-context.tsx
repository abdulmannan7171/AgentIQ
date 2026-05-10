/**
 * ProductProvider — React context that provides product state to product pages.
 *
 * Wraps a product's component tree with:
 *   - The product manifest (nav, permissions, icon, etc.)
 *   - The active agency context (for multi-agency users)
 *   - Enabled modules and feature restrictions
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import type { ProductManifest } from "@/products/manifests/types";
import { useAuth } from "@/lib/auth/AuthProvider";

export interface ActiveAgency {
  id: number;
  name: string;
}

interface ProductContextValue {
  manifest: ProductManifest;
  /** The agency the user is currently working in for this product */
  activeAgency: ActiveAgency | null;
  setActiveAgency: (agency: ActiveAgency) => void;
  /** Module slugs that are enabled for the active agency */
  enabledModules: string[];
  /** Feature restrictions for the active agency + product */
  featureRestrictions: Record<string, unknown>;
  /** Whether a specific module is enabled */
  isModuleEnabled: (moduleSlug: string) => boolean;
  /** Loading state */
  loading: boolean;
}

const ProductContext = createContext<ProductContextValue | null>(null);

interface ProductProviderProps {
  manifest: ProductManifest;
  children: ReactNode;
}

export function ProductProvider({ manifest, children }: ProductProviderProps) {
  const { agencies } = useAuth();
  const [activeAgency, setActiveAgency] = useState<ActiveAgency | null>(null);
  const [enabledModules, setEnabledModules] = useState<string[]>([]);
  const [featureRestrictions, setFeatureRestrictions] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(false);

  // Auto-select agency if user only belongs to one
  useEffect(() => {
    if (!activeAgency && agencies.length === 1) {
      // Fetch agency name
      fetch(`/api/admin/agencies/${agencies[0].agencyId}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("access_token") ?? ""}`,
        },
      })
        .then((r) => r.json())
        .then((data) => {
          if (data?.id) {
            setActiveAgency({ id: data.id, name: data.name });
          }
        })
        .catch(() => {
          // Fallback: use agencyId with no name
          setActiveAgency({ id: agencies[0].agencyId, name: `Agency #${agencies[0].agencyId}` });
        });
    }
  }, [agencies, activeAgency]);

  // Fetch product assignment details when active agency changes
  useEffect(() => {
    if (!activeAgency) return;

    setLoading(true);
    fetch(`/api/admin/agencies/${activeAgency.id}/products`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem("access_token") ?? ""}`,
      },
    })
      .then((r) => r.json())
      .then((products: Array<{ slug: string; assigned: boolean; isEnabled: boolean; featureRestrictions?: Record<string, unknown> }>) => {
        const match = products.find(
          (p) => p.slug === manifest.slug && p.assigned && p.isEnabled,
        );
        if (match) {
          setFeatureRestrictions(match.featureRestrictions ?? {});
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    // Fetch enabled modules
    fetch(`/api/admin/agencies/${activeAgency.id}/products`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem("access_token") ?? ""}`,
      },
    })
      .then((r) => r.json())
      .then((products: Array<{ slug: string; id: number; assigned: boolean; assignmentId: number | null }>) => {
        const match = products.find((p) => p.slug === manifest.slug && p.assigned);
        if (match?.assignmentId) {
          return fetch(
            `/api/admin/agencies/${activeAgency.id}/products/${match.id}/modules`,
            {
              headers: {
                Authorization: `Bearer ${localStorage.getItem("access_token") ?? ""}`,
              },
            },
          ).then((r) => r.json());
        }
        return [];
      })
      .then((modules: Array<{ moduleSlug: string; isEnabled: boolean }>) => {
        if (Array.isArray(modules)) {
          setEnabledModules(modules.filter((m) => m.isEnabled).map((m) => m.moduleSlug));
        }
      })
      .catch(() => {});
  }, [activeAgency, manifest.slug]);

  function isModuleEnabled(moduleSlug: string): boolean {
    // If no modules are configured, allow everything (backward compat)
    if (enabledModules.length === 0) return true;
    return enabledModules.includes(moduleSlug);
  }

  return (
    <ProductContext.Provider
      value={{
        manifest,
        activeAgency,
        setActiveAgency,
        enabledModules,
        featureRestrictions,
        isModuleEnabled,
        loading,
      }}
    >
      {children}
    </ProductContext.Provider>
  );
}

export function useProductContext(): ProductContextValue {
  const ctx = useContext(ProductContext);
  if (!ctx) {
    throw new Error("useProductContext must be used within a ProductProvider");
  }
  return ctx;
}
