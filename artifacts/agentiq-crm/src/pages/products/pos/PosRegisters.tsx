/**
 * PosRegisters — Register session management.
 * Connected to GET /api/pos/sessions, POST /api/pos/sessions/open,
 * POST /api/pos/sessions/:id/close
 */

import { useState, useEffect, useCallback } from "react";
import {
  Monitor, RefreshCw, Plus, X, ChevronLeft, ChevronRight,
  DollarSign, Clock, CheckCircle2, XCircle, AlertCircle,
  TrendingUp, ShoppingCart,
} from "lucide-react";
import { PosLayout } from "@/components/layout/pos-layout";
import { useAuth } from "@/lib/auth/AuthProvider";

interface RegisterSession {
  id: string;
  agencyId: number;
  userId: number;
  status: "open" | "closed";
  openingBalanceCents: number;
  closingBalanceCents: number | null;
  totalSalesCents: number;
  totalOrderCount: number;
  notes: string | null;
  openedAt: string;
  closedAt: string | null;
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
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((body as { error?: string }).error ?? res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

function fmt(cents: number | null) {
  if (cents == null) return "—";
  return `$${(cents / 100).toFixed(2)}`;
}

function duration(openedAt: string, closedAt: string | null) {
  const end    = closedAt ? new Date(closedAt) : new Date();
  const diffMs = end.getTime() - new Date(openedAt).getTime();
  const h      = Math.floor(diffMs / 3_600_000);
  const m      = Math.floor((diffMs % 3_600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function OpenSessionModal({ onConfirm, onClose }: {
  onConfirm: (openingBalanceCents: number, notes: string) => Promise<void>;
  onClose: () => void;
}) {
  const [opening, setOpening] = useState("0.00");
  const [notes, setNotes]     = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");

  const handleSubmit = async () => {
    const cents = Math.round(parseFloat(opening) * 100);
    if (isNaN(cents) || cents < 0) { setError("Enter a valid opening balance"); return; }
    setLoading(true);
    try { await onConfirm(cents, notes); }
    catch (e: unknown) { setError((e as Error).message); setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-sm mx-4 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-bold text-slate-900 dark:text-white">Open Register Session</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"><X size={16} className="text-slate-400" /></button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Opening Cash Balance</label>
            <div className="relative">
              <DollarSign size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="number" min="0" step="0.01" value={opening} onChange={e => setOpening(e.target.value)}
                className="w-full pl-8 pr-3 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-700 dark:text-slate-200" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Notes (optional)</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
              placeholder="Any notes for this session…"
              className="w-full px-3 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-700 dark:text-slate-200 resize-none" />
          </div>
          {error && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle size={12} />{error}</p>}
        </div>
        <div className="flex gap-3 px-6 pb-6">
          <button onClick={onClose} className="flex-1 py-2.5 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">Cancel</button>
          <button onClick={handleSubmit} disabled={loading}
            className="flex-1 py-2.5 text-sm font-semibold rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
            {loading ? <><RefreshCw size={14} className="animate-spin" />Opening…</> : "Open Session"}
          </button>
        </div>
      </div>
    </div>
  );
}

function CloseSessionModal({ session, onConfirm, onClose }: {
  session: RegisterSession;
  onConfirm: (closingBalanceCents: number, notes: string) => Promise<void>;
  onClose: () => void;
}) {
  const [closing, setClosing] = useState("0.00");
  const [notes, setNotes]     = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");

  const handleSubmit = async () => {
    const cents = Math.round(parseFloat(closing) * 100);
    if (isNaN(cents) || cents < 0) { setError("Enter a valid closing balance"); return; }
    setLoading(true);
    try { await onConfirm(cents, notes); }
    catch (e: unknown) { setError((e as Error).message); setLoading(false); }
  };

  const expected = session.openingBalanceCents + session.totalSalesCents;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-sm mx-4 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-bold text-slate-900 dark:text-white">Close Register Session</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"><X size={16} className="text-slate-400" /></button>
        </div>
        <div className="p-6 space-y-4">
          <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-500"><span>Opening Balance</span><span>{fmt(session.openingBalanceCents)}</span></div>
            <div className="flex justify-between text-emerald-600 font-medium"><span>Total Sales</span><span>+{fmt(session.totalSalesCents)}</span></div>
            <div className="flex justify-between text-slate-700 dark:text-slate-200 font-bold border-t border-slate-200 dark:border-slate-700 pt-2 mt-2">
              <span>Expected</span><span>{fmt(expected)}</span>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Actual Closing Balance</label>
            <div className="relative">
              <DollarSign size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="number" min="0" step="0.01" value={closing} onChange={e => setClosing(e.target.value)}
                className="w-full pl-8 pr-3 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-700 dark:text-slate-200" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5">Notes (optional)</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
              className="w-full px-3 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-700 dark:text-slate-200 resize-none" />
          </div>
          {error && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle size={12} />{error}</p>}
        </div>
        <div className="flex gap-3 px-6 pb-6">
          <button onClick={onClose} className="flex-1 py-2.5 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">Cancel</button>
          <button onClick={handleSubmit} disabled={loading}
            className="flex-1 py-2.5 text-sm font-semibold rounded-xl bg-red-500 hover:bg-red-600 text-white transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
            {loading ? <><RefreshCw size={14} className="animate-spin" />Closing…</> : "Close Session"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function PosRegisters() {
  const { agencies } = useAuth();
  const agencyId = agencies[0]?.agencyId;

  const [sessions, setSessions]         = useState<RegisterSession[]>([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState<string | null>(null);
  const [filter, setFilter]             = useState<"all" | "open" | "closed">("all");
  const [showOpen, setShowOpen]         = useState(false);
  const [closeTarget, setCloseTarget]   = useState<RegisterSession | null>(null);
  const [page, setPage]                 = useState(1);
  const PAGE_SIZE = 10;

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const params = new URLSearchParams();
      if (filter !== "all") params.set("status", filter);
      const data = await apiFetch<RegisterSession[]>(`/pos/sessions?${params}`);
      setSessions(data);
    } catch (e: unknown) {
      setError((e as Error).message ?? "Failed to load sessions");
    } finally { setLoading(false); }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const openSession = async (openingBalanceCents: number, notes: string) => {
    const session = await apiFetch<RegisterSession>("/pos/sessions/open", {
      method: "POST",
      body: JSON.stringify({ agencyId, openingBalanceCents, notes: notes || undefined }),
    });
    setSessions(prev => [session, ...prev]);
    setShowOpen(false);
  };

  const closeSession = async (closingBalanceCents: number, notes: string) => {
    if (!closeTarget) return;
    const updated = await apiFetch<RegisterSession>(`/pos/sessions/${closeTarget.id}/close`, {
      method: "POST",
      body: JSON.stringify({ closingBalanceCents, notes: notes || undefined }),
    });
    setSessions(prev => prev.map(s => s.id === updated.id ? updated : s));
    setCloseTarget(null);
  };

  const openSessions   = sessions.filter(s => s.status === "open");
  const filtered       = filter === "all" ? sessions : sessions.filter(s => s.status === filter);
  const totalPages     = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged          = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <PosLayout pageTitle="Registers" pageSubtitle="Manage register sessions and cash flow">
      {showOpen   && <OpenSessionModal  onConfirm={openSession}  onClose={() => setShowOpen(false)} />}
      {closeTarget && <CloseSessionModal session={closeTarget} onConfirm={closeSession} onClose={() => setCloseTarget(null)} />}

      <div className="flex flex-col gap-5">
        {/* KPI row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Open Sessions",   value: openSessions.length,                                icon: Monitor,      color: "text-emerald-600" },
            { label: "Total Sessions",  value: sessions.length,                                    icon: Clock,        color: "text-slate-600"   },
            { label: "Total Sales",     value: `$${(sessions.reduce((a,s)=>a+s.totalSalesCents,0)/100).toFixed(2)}`, icon: TrendingUp,   color: "text-blue-600"    },
            { label: "Total Orders",    value: sessions.reduce((a,s)=>a+s.totalOrderCount,0),       icon: ShoppingCart, color: "text-violet-600"  },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/50 px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center shrink-0">
                <Icon size={18} className={color} />
              </div>
              <div>
                <p className={`text-lg font-bold ${color}`}>{value}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
            {(["all", "open", "closed"] as const).map(f => (
              <button key={f} onClick={() => { setFilter(f); setPage(1); }}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors capitalize ${filter === f ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"}`}>
                {f}
              </button>
            ))}
          </div>
          <button onClick={load}
            className="flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
          <button onClick={() => setShowOpen(true)}
            className="ml-auto flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white transition-colors">
            <Plus size={14} /> Open Session
          </button>
        </div>

        {/* Sessions table */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/50 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-400">
              <RefreshCw size={20} className="animate-spin mr-2" /> Loading sessions…
            </div>
          ) : error ? (
            <div className="flex items-center justify-center py-16 text-red-500 text-sm">{error}</div>
          ) : paged.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Monitor size={32} className="mb-3 opacity-30" />
              <p className="font-medium">No sessions found</p>
              <p className="text-xs mt-1">Open a session to start selling</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                  {["Status", "Opened", "Duration", "Orders", "Sales", "Opening", "Closing", ""].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paged.map(session => (
                  <tr key={session.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3">
                      {session.status === "open"
                        ? <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600"><CheckCircle2 size={12} /> Open</span>
                        : <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400"><XCircle size={12} /> Closed</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{new Date(session.openedAt).toLocaleString()}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{duration(session.openedAt, session.closedAt)}</td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{session.totalOrderCount}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-600">{fmt(session.totalSalesCents)}</td>
                    <td className="px-4 py-3 text-slate-500">{fmt(session.openingBalanceCents)}</td>
                    <td className="px-4 py-3 text-slate-500">{fmt(session.closingBalanceCents)}</td>
                    <td className="px-4 py-3">
                      {session.status === "open" && (
                        <button onClick={() => setCloseTarget(session)}
                          className="text-xs px-2.5 py-1 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 transition-colors font-medium">
                          Close
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {!loading && paged.length > 0 && (
            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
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
      </div>
    </PosLayout>
  );
}
