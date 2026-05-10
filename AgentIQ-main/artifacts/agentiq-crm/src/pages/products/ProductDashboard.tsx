import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth/AuthProvider";
import { type Product } from "@/products/productRegistry";
import { apiFetch } from "@/lib/api";
import {
  LogOut, Box, Loader2, Building2, ChevronRight,
  Shield, Zap, Package, LayoutGrid,
} from "lucide-react";
import { UserMenu } from "@/components/layout/user-menu";

function ProductCard({ product, onLaunch }: { product: Product; onLaunch: () => void }) {
  const isCrm = product.slug === "crm";
  return (
    <button
      onClick={onLaunch}
      className="group relative flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
    >
      <div
        className="absolute inset-x-0 top-0 h-0.5 rounded-t-xl opacity-60 transition-opacity group-hover:opacity-100"
        style={{ backgroundColor: product.color }}
      />
      <div className="flex items-start gap-3">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm shrink-0"
          style={{ backgroundColor: product.color }}
        >
          <Box size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-semibold text-gray-900 leading-tight">{product.name}</h2>
            {isCrm && (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                Primary
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-gray-500 leading-relaxed line-clamp-2">{product.description}</p>
        </div>
      </div>
      {product.modules.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {product.modules.map((mod) => (
            <span key={mod} className="rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-500 capitalize">
              {mod}
            </span>
          ))}
        </div>
      )}
      <div className="mt-auto flex items-center gap-1.5 text-xs font-semibold pt-3 border-t border-gray-100" style={{ color: product.color }}>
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
      setProducts(await apiFetch<Product[]>("/products"));
    } catch (e) {
      setError((e as Error).message ?? "Failed to load products");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top nav */}
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Zap size={14} className="text-white" />
            </div>
            <span className="text-sm font-bold text-gray-900">AgentIQ</span>
            <span className="text-gray-300 text-sm">·</span>
            <span className="text-xs text-gray-400 font-medium">Products</span>
          </div>
          <div className="flex items-center gap-2">
            {isSuperAdmin && (
              <button
                onClick={() => navigate("/admin/manage-agencies")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors border border-gray-200"
              >
                <Shield size={13} className="text-indigo-500" />
                Admin
              </button>
            )}
            {user && (
              <span className="hidden sm:block text-xs text-gray-500 font-medium">
                {user.firstName} {user.lastName}
              </span>
            )}
            <UserMenu avatarColor="bg-indigo-600" />
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition-colors"
            >
              <LogOut size={13} />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10 space-y-8">
        {/* Hero CTA banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-500 p-6 shadow-md">
          <div className="absolute -top-8 -right-8 w-40 h-40 rounded-full bg-white/5" />
          <div className="absolute bottom-0 right-24 w-24 h-24 rounded-full bg-white/5" />
          <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-blue-100 text-[11px] font-semibold uppercase tracking-wide mb-1.5">
                <Zap className="h-3.5 w-3.5" />
                CRM — Core Product
              </div>
              <h1 className="text-xl font-bold text-white">Open your CRM workspace</h1>
              <p className="mt-1 text-sm text-blue-100">Manage agencies, accounts, leads and automations in one place.</p>
            </div>
            <button
              onClick={() => navigate("/products/crm")}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-indigo-700 text-sm font-semibold hover:bg-blue-50 transition-colors shadow-sm shrink-0"
            >
              Open CRM
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Products grid */}
        <div>
          <div className="flex items-center gap-2 mb-5">
            <LayoutGrid size={16} className="text-gray-400" />
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">All Products</h2>
            {!loading && (
              <span className="ml-1 text-xs text-gray-400">{products.length} available</span>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20 text-gray-400 gap-2">
              <Loader2 size={18} className="animate-spin" />
              <span className="text-sm">Loading products…</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
              <p className="text-sm text-red-600">{error}</p>
              <button onClick={load} className="mt-3 px-3 py-1.5 rounded-md border border-red-200 text-xs text-red-600 hover:bg-red-100 transition-colors">
                Retry
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
              <Package size={28} className="mx-auto mb-3 text-gray-300" />
              <p className="text-sm font-medium text-gray-600">No products available</p>
              <p className="mt-1 text-xs text-gray-400">Contact your administrator to get access.</p>
              {isSuperAdmin && (
                <button
                  onClick={() => navigate("/admin/manage-products")}
                  className="mt-4 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition-colors"
                >
                  Manage Products
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onLaunch={() => navigate(`/products/${product.slug}`)}
                />
              ))}
            </div>
          )}
        </div>

        {isSuperAdmin && (
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Quick Admin Access</h3>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "Manage Agencies", icon: Building2, href: "/admin/manage-agencies" },
                { label: "Manage Products", icon: Package, href: "/admin/manage-products" },
                { label: "Admin Overview", icon: Shield, href: "/admin" },
              ].map(({ label, icon: Icon, href }) => (
                <button
                  key={href}
                  onClick={() => navigate(href)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
                >
                  <Icon size={13} className="text-indigo-500" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
