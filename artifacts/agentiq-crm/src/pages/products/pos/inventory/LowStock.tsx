/**
 * LowStock — catalog items where stock < min level or stock === 0.
 * Fetches GET /api/pos/catalog and filters client-side.
 * All color classes include dark: variants for theme support.
 */

import { useState, useEffect, useCallback } from "react";
import { AlertTriangle, RefreshCw, Package } from "lucide-react";
import { PosLayout } from "@/components/layout/pos-layout";
import { useAuth } from "@/lib/auth/AuthProvider";

// ── Types ─────────────────────────────────────────────────────────────────────

interface CatalogItemMetadata {
  stockQuantity?: number;
  minStockLevel?: number;
  expiryDate?: string;
}

interface CatalogItem {
  id: string;
  name: string;
  sku: string | null;
  description: string;
  priceCents: number;
  category: string | null;
  isActive: boolean;
  metadata: CatalogItemMetadata;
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

type StockSeverity = "out_of_stock" | "critical" | "low_stock";

function getSeverity(item: CatalogItem): StockSeverity | null {
  const stock = item.metadata.stockQuantity;
  const min = item.metadata.minStockLevel;
  if (stock === undefined) return null;
  if (stock === 0) return "out_of_stock";
  if (min !== undefined && stock <= min * 0.25) return "critical";
  if (min !== undefined && stock < min) return "low_stock";
  return null;
}

function SeverityBadge({ severity }: { severity: StockSeverity }) {
  const map: Record<StockSeverity, { label: string; cls: string }> = {
    out_of_stock: { label: "Out of Stock", cls: "bg-red-100    dark:bg-red-900/40    text-red-700    dark:text-red-300"    },
    critical:     { label: "Critical",     cls: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300" },
    low_stock:    { label: "Low Stock",    cls: "bg-amber-100  dark:bg-amber-900/40  text-amber-700  dark:text-amber-300"  },
  };
  const { label, cls } = map[severity];
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${cls}`}>{label}</span>;
}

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

// ── LowStock page ─────────────────────────────────────────────────────────────

export function LowStock() {
  const { agencies } = useAuth();
  const agencyId = agencies[0]?.agencyId;

  const [allItems, setAllItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchItems = useCallback(async () => {
    if (!agencyId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<CatalogItem[]>(`/pos/catalog?agencyId=${agencyId}`);
      setAllItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, [agencyId]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const lowStockItems = allItems
    .map((item) => ({ item, severity: getSeverity(item) }))
    .filter((r): r is { item: CatalogItem; severity: StockSeverity } => r.severity !== null)
    .sort((a, b) => {
      const order: Record<StockSeverity, number> = { out_of_stock: 0, critical: 1, low_stock: 2 };
      return order[a.severity] - order[b.severity];
    });

  const outCount  = lowStockItems.filter((r) => r.severity === "out_of_stock").length;
  const critCount = lowStockItems.filter((r) => r.severity === "critical").length;
  const lowCount  = lowStockItems.filter((r) => r.severity === "low_stock").length;

  return (
    <PosLayout
      pageTitle="Low Stock Alerts"
      pageSubtitle="Items requiring restocking attention"
    >
      <div className="p-6 space-y-5">
        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 rounded-xl px-4 py-3">
            <p className="text-xs font-medium text-red-600 dark:text-red-400">Out of Stock</p>
            <p className="text-2xl font-bold text-red-700 dark:text-red-300 mt-0.5">{outCount}</p>
          </div>
          <div className="bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800/50 rounded-xl px-4 py-3">
            <p className="text-xs font-medium text-orange-600 dark:text-orange-400">Critical (&lt;25% min)</p>
            <p className="text-2xl font-bold text-orange-700 dark:text-orange-300 mt-0.5">{critCount}</p>
          </div>
          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 rounded-xl px-4 py-3">
            <p className="text-xs font-medium text-amber-600 dark:text-amber-400">Low Stock</p>
            <p className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-0.5">{lowCount}</p>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/50">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-500" />
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Items Needing Attention
                {!loading && (
                  <span className="ml-2 text-xs font-normal text-slate-400 dark:text-slate-500">
                    ({lowStockItems.length} items)
                  </span>
                )}
              </h2>
            </div>
            <button
              onClick={fetchItems}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              title="Refresh"
            >
              <RefreshCw size={14} className="text-slate-500 dark:text-slate-400" />
            </button>
          </div>

          {error && (
            <div className="px-5 py-8 text-center">
              <p className="text-sm text-red-600 dark:text-red-400 mb-3">{error}</p>
              <button onClick={fetchItems} className="text-sm text-emerald-600 dark:text-emerald-400 hover:underline font-medium">
                Retry
              </button>
            </div>
          )}

          {!error && (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-700/40 bg-slate-50/50 dark:bg-slate-800/30">
                    <th className="px-5 py-3 text-left font-medium">Medicine</th>
                    <th className="px-4 py-3 text-left font-medium">SKU</th>
                    <th className="px-4 py-3 text-left font-medium">Category</th>
                    <th className="px-4 py-3 text-right font-medium">Price</th>
                    <th className="px-4 py-3 text-right font-medium">Current Stock</th>
                    <th className="px-4 py-3 text-right font-medium">Min Level</th>
                    <th className="px-4 py-3 text-left font-medium">Severity</th>
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
                    : lowStockItems.length === 0
                    ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-16 text-center">
                          <Package size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-3" />
                          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">All items are well-stocked</p>
                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">No low stock alerts at this time</p>
                        </td>
                      </tr>
                    )
                    : lowStockItems.map(({ item, severity }) => {
                        const stock = item.metadata.stockQuantity!;
                        const min = item.metadata.minStockLevel;
                        const pctOfMin = min && min > 0 ? Math.round((stock / min) * 100) : null;
                        return (
                          <tr
                            key={item.id}
                            className={`
                              border-b border-slate-50 dark:border-slate-700/30 last:border-0 transition-colors
                              ${severity === "out_of_stock"
                                ? "bg-red-50/30    dark:bg-red-950/20    hover:bg-red-50/50    dark:hover:bg-red-950/30"
                                : severity === "critical"
                                ? "bg-orange-50/30 dark:bg-orange-950/20 hover:bg-orange-50/50 dark:hover:bg-orange-950/30"
                                : "hover:bg-slate-50/50 dark:hover:bg-slate-800/40"
                              }
                            `}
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
                            <td className="px-4 py-3 text-right">
                              <span className={`text-sm font-bold ${
                                severity === "out_of_stock" ? "text-red-600 dark:text-red-400"    :
                                severity === "critical"     ? "text-orange-600 dark:text-orange-400" :
                                                              "text-amber-600 dark:text-amber-400"
                              }`}>
                                {stock}
                              </span>
                              {pctOfMin !== null && (
                                <span className="text-xs text-slate-400 dark:text-slate-500 ml-1">({pctOfMin}%)</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right text-sm text-slate-600 dark:text-slate-300">
                              {min ?? <span className="text-slate-300 dark:text-slate-600">—</span>}
                            </td>
                            <td className="px-4 py-3">
                              <SeverityBadge severity={severity} />
                            </td>
                          </tr>
                        );
                      })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PosLayout>
  );
}
