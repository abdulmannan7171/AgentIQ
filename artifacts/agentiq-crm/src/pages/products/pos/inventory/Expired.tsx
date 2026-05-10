/**
 * Expired — catalog items where metadata.expiryDate is past or within 30 days.
 * Fetches GET /api/pos/catalog and filters client-side.
 * All color classes include dark: variants for theme support.
 */

import { useState, useEffect, useCallback } from "react";
import { AlertTriangle, Calendar, RefreshCw, Package } from "lucide-react";
import { PosLayout } from "@/components/layout/pos-layout";
import { useAuth } from "@/lib/auth/AuthProvider";

// ── Types ─────────────────────────────────────────────────────────────────────

interface CatalogItemMetadata {
  stockQuantity?: number;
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

type ExpiryStatus = "expired" | "expiring_soon";
const SOON_DAYS = 30;

function getExpiryStatus(expiryDate: string): ExpiryStatus | null {
  const expiry = new Date(expiryDate);
  const now = new Date();
  if (expiry < now) return "expired";
  const daysLeft = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (daysLeft <= SOON_DAYS) return "expiring_soon";
  return null;
}

function daysUntilExpiry(expiryDate: string): number {
  return Math.ceil((new Date(expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function ExpiryBadge({ status, days }: { status: ExpiryStatus; days: number }) {
  if (status === "expired") {
    return (
      <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300">
        Expired {Math.abs(days)}d ago
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
      Expires in {days}d
    </span>
  );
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

// ── Expired page ──────────────────────────────────────────────────────────────

export function Expired() {
  const { agencies } = useAuth();
  const agencyId = agencies[0]?.agencyId;

  const [allItems, setAllItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"all" | "expired" | "expiring_soon">("all");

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

  const expiryItems = allItems
    .filter((item) => !!item.metadata.expiryDate)
    .map((item) => {
      const status = getExpiryStatus(item.metadata.expiryDate!);
      const days = daysUntilExpiry(item.metadata.expiryDate!);
      return { item, status, days };
    })
    .filter((r): r is { item: CatalogItem; status: ExpiryStatus; days: number } => r.status !== null)
    .sort((a, b) => a.days - b.days);

  const expiredCount      = expiryItems.filter((r) => r.status === "expired").length;
  const expiringSoonCount = expiryItems.filter((r) => r.status === "expiring_soon").length;
  const noExpiryDataCount = allItems.filter((i) => !i.metadata.expiryDate).length;

  const displayed = view === "all" ? expiryItems : expiryItems.filter((r) => r.status === view);

  return (
    <PosLayout
      pageTitle="Expired & Expiring Soon"
      pageSubtitle="Medicines past or approaching their expiry date"
    >
      <div className="p-6 space-y-5">
        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 rounded-xl px-4 py-3">
            <p className="text-xs font-medium text-red-600 dark:text-red-400">Expired</p>
            <p className="text-2xl font-bold text-red-700 dark:text-red-300 mt-0.5">{expiredCount}</p>
          </div>
          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 rounded-xl px-4 py-3">
            <p className="text-xs font-medium text-amber-600 dark:text-amber-400">Expiring within {SOON_DAYS} days</p>
            <p className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-0.5">{expiringSoonCount}</p>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">No Expiry Data</p>
            <p className="text-2xl font-bold text-slate-600 dark:text-slate-300 mt-0.5">{noExpiryDataCount}</p>
          </div>
        </div>

        {/* Info banner */}
        {noExpiryDataCount > 0 && (
          <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/50 rounded-xl px-4 py-3 flex gap-2.5 items-start">
            <Calendar size={15} className="text-blue-500 dark:text-blue-400 mt-0.5 shrink-0" />
            <p className="text-xs text-blue-700 dark:text-blue-300">
              <span className="font-medium">{noExpiryDataCount} items</span> have no expiry date recorded.
              Expiry dates are stored in item metadata and can be set when adding or editing a medicine.
            </p>
          </div>
        )}

        {/* Table */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/50">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="text-red-500" />
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Expiry Report
                {!loading && (
                  <span className="ml-2 text-xs font-normal text-slate-400 dark:text-slate-500">
                    ({displayed.length} items)
                  </span>
                )}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {/* View toggle */}
              <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
                {(["all", "expired", "expiring_soon"] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setView(v)}
                    className={`
                      px-3 py-1.5 font-medium transition-colors
                      ${view === v
                        ? "bg-slate-800 dark:bg-slate-600 text-white"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      }
                    `}
                  >
                    {v === "all" ? "All" : v === "expired" ? "Expired" : "Expiring Soon"}
                  </button>
                ))}
              </div>
              <button
                onClick={fetchItems}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                title="Refresh"
              >
                <RefreshCw size={14} className="text-slate-500 dark:text-slate-400" />
              </button>
            </div>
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
                    <th className="px-4 py-3 text-right font-medium">Stock</th>
                    <th className="px-4 py-3 text-left font-medium">Expiry Date</th>
                    <th className="px-4 py-3 text-left font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} />)
                    : displayed.length === 0
                    ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-16 text-center">
                          <Package size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-3" />
                          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                            {view === "all"
                              ? "No expired or expiring medicines found"
                              : view === "expired"
                              ? "No expired medicines"
                              : "No medicines expiring soon"}
                          </p>
                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                            Expiry data must be set on individual medicines
                          </p>
                        </td>
                      </tr>
                    )
                    : displayed.map(({ item, status, days }) => (
                      <tr
                        key={item.id}
                        className={`
                          border-b border-slate-50 dark:border-slate-700/30 last:border-0 transition-colors
                          ${status === "expired"
                            ? "bg-red-50/30 dark:bg-red-950/20 hover:bg-red-50/50 dark:hover:bg-red-950/30"
                            : "bg-amber-50/20 dark:bg-amber-950/10 hover:bg-amber-50/40 dark:hover:bg-amber-950/20"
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
                        <td className="px-4 py-3 text-right text-sm text-slate-600 dark:text-slate-300">
                          {item.metadata.stockQuantity ?? <span className="text-slate-300 dark:text-slate-600">—</span>}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                          {new Date(item.metadata.expiryDate!).toLocaleDateString("en-US", {
                            year: "numeric", month: "short", day: "numeric",
                          })}
                        </td>
                        <td className="px-4 py-3">
                          <ExpiryBadge status={status} days={days} />
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PosLayout>
  );
}
