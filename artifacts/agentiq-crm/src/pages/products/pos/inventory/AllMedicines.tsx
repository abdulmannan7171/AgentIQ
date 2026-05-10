/**
 * AllMedicines — inventory list connected to GET /api/pos/catalog.
 *
 * Supports search, category filter, and pagination.
 * Reads stock/expiry from item.metadata when present.
 * All color classes include dark: variants for theme support.
 */

import { useState, useEffect, useCallback } from "react";
import {
  Search,
  SlidersHorizontal,
  Plus,
  RefreshCw,
  Package,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useLocation } from "wouter";
import { PosLayout } from "@/components/layout/pos-layout";
import { useAuth } from "@/lib/auth/AuthProvider";

// ── Types ─────────────────────────────────────────────────────────────────────

interface CatalogItemMetadata {
  stockQuantity?: number;
  minStockLevel?: number;
  expiryDate?: string;
  taxable?: boolean;
  taxRatePercent?: number;
  unit?: string;
}

interface CatalogItem {
  id: string;
  agencyId: number;
  name: string;
  sku: string | null;
  description: string;
  priceCents: number;
  imageUrl: string | null;
  category: string | null;
  isActive: boolean;
  deletedAt: string | null;
  metadata: CatalogItemMetadata;
  createdAt: string;
  updatedAt: string;
}

// ── API helper ────────────────────────────────────────────────────────────────

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem("access_token");
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((body as { error?: string }).error ?? res.statusText);
  }
  return res.json() as Promise<T>;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function getStockStatus(item: CatalogItem): "in_stock" | "low_stock" | "out_of_stock" | "unknown" {
  const stock = item.metadata.stockQuantity;
  const min = item.metadata.minStockLevel;
  if (stock === undefined) return "unknown";
  if (stock === 0) return "out_of_stock";
  if (min !== undefined && stock < min) return "low_stock";
  return "in_stock";
}

function StockBadge({ status }: { status: ReturnType<typeof getStockStatus> }) {
  const map = {
    in_stock:      { label: "In Stock",      cls: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300" },
    low_stock:     { label: "Low Stock",     cls: "bg-amber-100   dark:bg-amber-900/40   text-amber-700   dark:text-amber-300"   },
    out_of_stock:  { label: "Out of Stock",  cls: "bg-red-100     dark:bg-red-900/40     text-red-700     dark:text-red-300"     },
    unknown:       { label: "N/A",           cls: "bg-slate-100   dark:bg-slate-700/50   text-slate-500   dark:text-slate-400"   },
  };
  const { label, cls } = map[status];
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${cls}`}>{label}</span>;
}

// ── Skeleton row ──────────────────────────────────────────────────────────────

function SkeletonRow() {
  return (
    <tr className="border-b border-slate-100 dark:border-slate-700/30 animate-pulse">
      {[...Array(7)].map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-3.5 bg-slate-200 dark:bg-slate-700 rounded w-3/4" />
        </td>
      ))}
    </tr>
  );
}

// ── Page constants ────────────────────────────────────────────────────────────

const PAGE_SIZE = 10;

// ── AllMedicines ──────────────────────────────────────────────────────────────

export function AllMedicines() {
  const [, navigate] = useLocation();
  const { agencies } = useAuth();
  const agencyId = agencies[0]?.agencyId;

  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const categories = Array.from(
    new Set(items.map((i) => i.category).filter(Boolean) as string[]),
  ).sort();

  const fetchItems = useCallback(async () => {
    if (!agencyId) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ agencyId: String(agencyId) });
      if (search) params.set("search", search);
      if (categoryFilter !== "all") params.set("category", categoryFilter);
      const data = await apiFetch<CatalogItem[]>(`/pos/catalog?${params}`);
      setItems(data);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load medicines");
    } finally {
      setLoading(false);
    }
  }, [agencyId, search, categoryFilter]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const pagedItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const totalProducts    = items.length;
  const lowStockCount    = items.filter((i) => getStockStatus(i) === "low_stock").length;
  const outOfStockCount  = items.filter((i) => getStockStatus(i) === "out_of_stock").length;
  const totalValueCents  = items.reduce((sum, i) => sum + i.priceCents * (i.metadata.stockQuantity ?? 1), 0);

  return (
    <PosLayout
      pageTitle="Inventory Management"
      pageSubtitle="Manage your medicines, track stock levels and inventory"
    >
      <div className="p-6 space-y-5">
        {/* Mini KPI cards */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          <MiniKpi label="Total Products" value={String(totalProducts)} color="text-slate-800 dark:text-slate-100" />
          <MiniKpi label="Low Stock"      value={String(lowStockCount)}   color="text-amber-600 dark:text-amber-400" />
          <MiniKpi label="Out of Stock"   value={String(outOfStockCount)} color="text-red-600   dark:text-red-400"   />
          <MiniKpi
            label="Total Value"
            value={`$${(totalValueCents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`}
            color="text-emerald-600 dark:text-emerald-400"
          />
        </div>

        {/* Table card */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/50">
          {/* Toolbar */}
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700/40 flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 flex-1 min-w-0">
              All Medicines
            </h2>
            <p className="text-xs text-slate-400 dark:text-slate-500 hidden sm:block">
              Showing complete medicine inventory
            </p>

            {/* Search */}
            <div className="relative">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or SKU..."
                className="
                  pl-8 pr-3 py-1.5 text-sm rounded-lg w-48
                  border border-slate-200 dark:border-slate-700
                  bg-white dark:bg-slate-800
                  text-slate-700 dark:text-slate-200
                  placeholder:text-slate-400 dark:placeholder:text-slate-500
                  focus:outline-none focus:ring-2 focus:ring-emerald-500/25
                  focus:border-emerald-400 dark:focus:border-emerald-500
                "
              />
            </div>

            {/* Category filter */}
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal size={14} className="text-slate-400 dark:text-slate-500" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="
                  text-sm rounded-lg px-2.5 py-1.5
                  border border-slate-200 dark:border-slate-700
                  bg-white dark:bg-slate-800
                  text-slate-700 dark:text-slate-200
                  focus:outline-none focus:ring-2 focus:ring-emerald-500/25
                "
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <button
              onClick={fetchItems}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              title="Refresh"
            >
              <RefreshCw size={14} className="text-slate-500 dark:text-slate-400" />
            </button>
            <button
              onClick={() => navigate("/inventory/add")}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <Plus size={14} />
              Add Item
            </button>
          </div>

          {/* Error state */}
          {error && (
            <div className="px-5 py-8 text-center">
              <p className="text-sm text-red-600 dark:text-red-400 mb-3">{error}</p>
              <button onClick={fetchItems} className="text-sm text-emerald-600 dark:text-emerald-400 hover:underline font-medium">
                Retry
              </button>
            </div>
          )}

          {/* Table */}
          {!error && (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-700/40 bg-slate-50/50 dark:bg-slate-800/30">
                    <th className="px-5 py-3 text-left font-medium">Medicine</th>
                    <th className="px-4 py-3 text-left font-medium">SKU</th>
                    <th className="px-4 py-3 text-left font-medium">Category</th>
                    <th className="px-4 py-3 text-right font-medium">Price</th>
                    <th className="px-4 py-3 text-right font-medium">Stock / Min</th>
                    <th className="px-4 py-3 text-left font-medium">Expiry</th>
                    <th className="px-4 py-3 text-left font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)
                    : pagedItems.length === 0
                    ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-16 text-center">
                          <Package size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-3" />
                          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">No medicines found</p>
                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                            {search || categoryFilter !== "all"
                              ? "Try adjusting your search or filter"
                              : "Add your first medicine to get started"}
                          </p>
                        </td>
                      </tr>
                    )
                    : pagedItems.map((item) => {
                        const stockStatus = getStockStatus(item);
                        const stock = item.metadata.stockQuantity;
                        const min   = item.metadata.minStockLevel;
                        const expiry = item.metadata.expiryDate;
                        return (
                          <tr
                            key={item.id}
                            className="border-b border-slate-50 dark:border-slate-700/30 last:border-0 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="px-5 py-3">
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{item.name}</p>
                              {item.description && (
                                <p className="text-xs text-slate-400 dark:text-slate-500 truncate max-w-45">{item.description}</p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400 font-mono">
                              {item.sku ?? <span className="text-slate-300 dark:text-slate-600">—</span>}
                            </td>
                            <td className="px-4 py-3">
                              {item.category
                                ? <span className="px-2 py-0.5 rounded-full text-xs bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300">{item.category}</span>
                                : <span className="text-slate-300 dark:text-slate-600 text-sm">—</span>}
                            </td>
                            <td className="px-4 py-3 text-right text-sm font-medium text-slate-800 dark:text-slate-100">
                              {formatPrice(item.priceCents)}
                            </td>
                            <td className="px-4 py-3 text-right text-sm">
                              {stock !== undefined
                                ? (
                                  <span className={
                                    stockStatus === "out_of_stock" ? "text-red-600 dark:text-red-400 font-medium" :
                                    stockStatus === "low_stock"    ? "text-amber-600 dark:text-amber-400 font-medium" :
                                    "text-slate-700 dark:text-slate-300"
                                  }>
                                    {stock}
                                    {min !== undefined && <span className="text-slate-400 dark:text-slate-500 font-normal"> / {min}</span>}
                                  </span>
                                )
                                : <span className="text-slate-300 dark:text-slate-600">—</span>}
                            </td>
                            <td className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
                              {expiry
                                ? (
                                  <span className={new Date(expiry) < new Date() ? "text-red-600 dark:text-red-400 font-medium" : ""}>
                                    {new Date(expiry).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                                  </span>
                                )
                                : <span className="text-slate-300 dark:text-slate-600">—</span>}
                            </td>
                            <td className="px-4 py-3">
                              <StockBadge status={stockStatus} />
                            </td>
                          </tr>
                        );
                      })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {!loading && !error && items.length > PAGE_SIZE && (
            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-700/40 flex items-center justify-between">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, items.length)} of {items.length} items
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft size={14} className="text-slate-600 dark:text-slate-400" />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                  .reduce<(number | "...")[]>((acc, p, idx, arr) => {
                    if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("...");
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((p, i) =>
                    p === "..."
                      ? <span key={`ellipsis-${i}`} className="px-1 text-slate-400 dark:text-slate-500 text-xs">…</span>
                      : (
                        <button
                          key={p}
                          onClick={() => setPage(p as number)}
                          className={`
                            w-7 h-7 rounded text-xs font-medium transition-colors
                            ${page === p
                              ? "bg-emerald-500 text-white"
                              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            }
                          `}
                        >
                          {p}
                        </button>
                      ),
                  )}
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight size={14} className="text-slate-600 dark:text-slate-400" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </PosLayout>
  );
}

// ── Mini KPI card ─────────────────────────────────────────────────────────────

function MiniKpi({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/50 px-4 py-3">
      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">{label}</p>
      <p className={`text-xl font-bold mt-0.5 ${color}`}>{value}</p>
    </div>
  );
}
