/**
 * PosOrders — Order management connected to GET /api/pos/orders
 */

import { useState, useEffect, useCallback } from "react";
import {
  ShoppingCart, Search, RefreshCw, ChevronLeft, ChevronRight,
  Eye, X,
} from "lucide-react";
import { PosLayout } from "@/components/layout/pos-layout";
import { useAuth } from "@/lib/auth/AuthProvider";

interface OrderItem {
  id: string;
  catalogItemId: number;
  snapshotName: string;
  snapshotSku: string;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
  totalCents: number;
}

interface Order {
  id: number;
  agencyId: number;
  sessionId: number | null;
  contactId: number | null;
  status: "draft" | "pending_payment" | "paid" | "void" | "refunded";
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items?: OrderItem[];
}

const PAGE_SIZE = 15;

const STATUS_STYLES: Record<string, string> = {
  paid:            "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400",
  pending_payment: "bg-amber-100  text-amber-700  dark:bg-amber-900/40  dark:text-amber-400",
  draft:           "bg-slate-100  text-slate-600  dark:bg-slate-800     dark:text-slate-400",
  void:            "bg-red-100    text-red-600    dark:bg-red-900/40    dark:text-red-400",
  refunded:        "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400",
};

function fmt(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem("access_token");
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
    credentials: "include",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error ?? res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export function PosOrders() {
  const { agencies } = useAuth();
  const agencyId = agencies[0]?.agencyId;

  const [orders, setOrders]           = useState<Order[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);
  const [search, setSearch]           = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage]               = useState(1);
  const [selected, setSelected]       = useState<Order | null>(null);

  const load = useCallback(async () => {
    if (!agencyId) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ agencyId: String(agencyId) });
      if (statusFilter !== "all") params.set("status", statusFilter);
      const data = await apiFetch<Order[]>(`/pos/orders?${params}`);
      setOrders(data);
    } catch (e: unknown) {
      setError((e as Error).message ?? "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }, [agencyId, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const filtered   = orders.filter(o =>
    !search || String(o.id).includes(search) ||
    (o.notes ?? "").toLowerCase().includes(search.toLowerCase()),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged      = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleVoid = async (id: number) => {
    try {
      await apiFetch(`/pos/orders/${id}/void`, { method: "POST" });
      setOrders(prev => prev.map(o => o.id === id ? { ...o, status: "void" } : o));
      if (selected?.id === id) setSelected(prev => prev ? { ...prev, status: "void" } : null);
    } catch { /* silently ignore */ }
  };

  return (
    <PosLayout pageTitle="Orders" pageSubtitle="View and manage sales transactions">
      <div className="flex flex-col gap-4">
        {/* Toolbar */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search order ID, notes…"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-700 dark:text-slate-200"
            />
          </div>
          <select
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="all">All Status</option>
            <option value="paid">Paid</option>
            <option value="pending_payment">Pending</option>
            <option value="draft">Draft</option>
            <option value="void">Void</option>
            <option value="refunded">Refunded</option>
          </select>
          <button
            onClick={load}
            className="flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {/* Summary chips */}
        <div className="flex gap-3 flex-wrap">
          {(["paid", "pending_payment", "draft", "void"] as const).map(s => {
            const count = orders.filter(o => o.status === s).length;
            return (
              <button
                key={s}
                onClick={() => { setStatusFilter(statusFilter === s ? "all" : s); setPage(1); }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  statusFilter === s
                    ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${
                  s === "paid" ? "bg-emerald-500" :
                  s === "pending_payment" ? "bg-amber-500" :
                  s === "draft" ? "bg-slate-400" : "bg-red-400"
                }`} />
                {s === "pending_payment" ? "Pending" : s.charAt(0).toUpperCase() + s.slice(1)}: {count}
              </button>
            );
          })}
        </div>

        {/* Table */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/50 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-400">
              <RefreshCw size={20} className="animate-spin mr-2" /> Loading orders…
            </div>
          ) : error ? (
            <div className="flex items-center justify-center py-16 text-red-500 text-sm">{error}</div>
          ) : paged.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <ShoppingCart size={32} className="mb-3 opacity-30" />
              <p className="font-medium">No orders found</p>
              <p className="text-xs mt-1">Orders will appear here once created</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                  {["Order ID", "Date", "Items", "Subtotal", "Tax", "Total", "Status", ""].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paged.map(order => (
                  <tr
                    key={order.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    onClick={() => setSelected(order)}
                  >
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                      #{String(order.id).padStart(6, "0")}
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-xs">
                      {new Date(order.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{order.items?.length ?? 0} items</td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{fmt(order.subtotalCents)}</td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{fmt(order.taxCents)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">{fmt(order.totalCents)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${STATUS_STYLES[order.status] ?? STATUS_STYLES.draft}`}>
                        {order.status === "pending_payment" ? "Pending" : order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                      {(order.status === "pending_payment" || order.status === "draft") && (
                        <button onClick={() => handleVoid(order.id)} className="text-xs text-red-500 hover:text-red-700 transition-colors">Void</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Pagination */}
          {!loading && paged.length > 0 && (
            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
              </p>
              <div className="flex items-center gap-1">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors">
                  <ChevronLeft size={14} />
                </button>
                <span className="text-xs text-slate-500 px-2">{page} / {totalPages}</span>
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors">
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Order detail drawer */}
        {selected && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={() => setSelected(null)}>
            <div
              className="w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-700 h-full overflow-y-auto shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Order #{String(selected.id).padStart(6, "0")}
                </h3>
                <button onClick={() => setSelected(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                  <X size={16} className="text-slate-400" />
                </button>
              </div>
              <div className="p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_STYLES[selected.status] ?? STATUS_STYLES.draft}`}>
                    {selected.status === "pending_payment" ? "Pending" : selected.status.charAt(0).toUpperCase() + selected.status.slice(1)}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(selected.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 space-y-2 text-sm">
                  <div className="flex justify-between text-slate-500"><span>Subtotal</span><span>{fmt(selected.subtotalCents)}</span></div>
                  <div className="flex justify-between text-slate-500"><span>Discount</span><span>-{fmt(selected.discountCents)}</span></div>
                  <div className="flex justify-between text-slate-500"><span>Tax</span><span>{fmt(selected.taxCents)}</span></div>
                  <div className="flex justify-between font-bold text-slate-900 dark:text-slate-100 border-t border-slate-200 dark:border-slate-700 pt-2 mt-1">
                    <span>Total</span><span>{fmt(selected.totalCents)}</span>
                  </div>
                </div>
                {selected.notes && (
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Notes</p>
                    <p className="text-sm text-slate-700 dark:text-slate-300">{selected.notes}</p>
                  </div>
                )}
                {(selected.status === "pending_payment" || selected.status === "draft") && (
                  <button
                    onClick={() => handleVoid(selected.id)}
                    className="w-full py-2.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-sm font-medium transition-colors"
                  >
                    Void Order
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </PosLayout>
  );
}
