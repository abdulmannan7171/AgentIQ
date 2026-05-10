import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth/AuthProvider";
import { type Product } from "@/products/productRegistry";
import { apiFetch } from "@/lib/api";
import { LogOut, Box, Loader2, Building2, ChevronRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

function ProductIcon({ color, icon }: { color: string; icon: string }) {
  return (
    <div
      className="flex h-12 w-12 items-center justify-center rounded-xl text-white shadow-sm shrink-0"
      style={{ backgroundColor: color }}
      aria-hidden
    >
      <Box size={22} />
      <span className="sr-only">{icon}</span>
    </div>
  );
}

function ProductCard({ product, onLaunch }: { product: Product; onLaunch: () => void }) {
  const isCrm = product.slug === "crm";

  return (
    <button
      onClick={onLaunch}
      className="group relative flex flex-col gap-4 rounded-xl border border-border bg-card p-6 text-left transition-all hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{
        "--product-color": product.color,
      } as React.CSSProperties}
    >
      <div
        className="absolute inset-x-0 top-0 h-0.5 rounded-t-xl opacity-70 transition-opacity group-hover:opacity-100"
        style={{ backgroundColor: product.color }}
      />

      <div className="flex items-start gap-4">
        <ProductIcon color={product.color} icon={product.icon} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-foreground leading-tight">
              {product.name}
            </h2>
            {isCrm && (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                Main product
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground leading-relaxed line-clamp-2">
            {product.description}
          </p>
        </div>
      </div>

      {product.modules.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {product.modules.map((mod) => (
            <span
              key={mod}
              className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground capitalize"
            >
              {mod}
            </span>
          ))}
        </div>
      )}

      <div
        className="mt-auto flex items-center gap-1.5 text-xs font-semibold pt-3 border-t border-border"
        style={{ color: product.color }}
      >
        Open {product.name}
        <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
      </div>
    </button>
  );
}

export function ProductDashboard() {
  const { user, logout, isSuperAdmin } = useAuth();
  const [, navigate] = useLocation();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<Product[]>("/products");
      setProducts(data);
    } catch (e) {
      setError((e as Error).message ?? "Failed to load products");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  function handleLaunch(product: Product) {
    navigate(`/products/${product.slug}`);
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Box size={14} className="text-white" />
            </div>
            <span className="text-sm font-bold text-foreground">AgentIQ</span>
          </div>
          <div className="flex items-center gap-3">
            {isSuperAdmin && (
              <Button variant="ghost" size="sm" onClick={() => navigate("/admin/agencies")} className="gap-1.5 text-muted-foreground">
                <Building2 size={14} />
                Agencies
              </Button>
            )}
            {user && (
              <span className="hidden sm:block text-sm text-muted-foreground">
                {user.firstName} {user.lastName}
              </span>
            )}
            <Button variant="ghost" size="sm" onClick={handleLogout} className="gap-1.5 text-muted-foreground">
              <LogOut size={14} />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12 space-y-8">
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-blue-700 text-xs font-semibold uppercase tracking-wide">
                <ShieldCheck className="h-4 w-4" />
                CRM product layer
              </div>
              <h1 className="mt-2 text-2xl font-bold text-foreground">CRM</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Open agencies and accounts from the CRM product.
              </p>
            </div>
            <Button onClick={() => navigate("/products/crm")} className="gap-2 bg-blue-600 hover:bg-blue-700 text-white">
              Open CRM
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="mb-10">
          <h2 className="text-2xl font-bold text-foreground">Products</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Select a product to get started.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
            <Loader2 size={18} className="animate-spin" />
            <span className="text-sm">Loading products…</span>
          </div>
        ) : error ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={load}>
              Retry
            </Button>
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-12 text-center">
            <Box size={32} className="mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm font-medium text-foreground">No products available</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Contact your administrator to get access to a product.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onLaunch={() => handleLaunch(product)}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
