/**
 * PosCustomers — Search and view CRM contacts from the POS module.
 * Connected to GET /api/pos/customers/search
 * Read-only bridge — POS never writes to CRM contacts.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Users, Search, RefreshCw, Phone, Mail, Building2,
  User, AlertCircle, ExternalLink,
} from "lucide-react";
import { PosLayout } from "@/components/layout/pos-layout";

interface CustomerContact {
  id: number;
  name: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  businessName: string | null;
  accountId: number;
  accountName?: string;
  score?: string;
  tags?: string[];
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
  return res.json() as Promise<T>;
}

function initials(name: string) {
  return name.split(" ").map(n => n[0] ?? "").join("").slice(0, 2).toUpperCase();
}

const SCORE_COLORS: Record<string, string> = {
  hot:  "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  warm: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  cool: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
};

const AVATAR_COLORS = [
  "from-emerald-500 to-teal-600",
  "from-blue-500 to-indigo-600",
  "from-violet-500 to-purple-600",
  "from-orange-500 to-amber-600",
  "from-pink-500 to-rose-600",
];

export function PosCustomers() {
  const [query, setQuery]         = useState("");
  const [customers, setCustomers] = useState<CustomerContact[]>([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const [searched, setSearched]   = useState(false);
  const [selected, setSelected]   = useState<CustomerContact | null>(null);
  const debounceRef               = useRef<ReturnType<typeof setTimeout>>();

  const search = useCallback(async (q: string) => {
    if (!q.trim() || q.trim().length < 2) { setCustomers([]); setSearched(false); return; }
    setLoading(true); setError(null);
    try {
      const params = new URLSearchParams({ q: q.trim() });
      const data   = await apiFetch<CustomerContact[]>(`/pos/customers/search?${params}`);
      setCustomers(data);
      setSearched(true);
    } catch (e: unknown) {
      setError((e as Error).message ?? "Search failed");
      setCustomers([]);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(query), 350);
    return () => clearTimeout(debounceRef.current);
  }, [query, search]);

  return (
    <PosLayout pageTitle="Customers" pageSubtitle="Search CRM contacts to attach to orders">
      <div className="space-y-5">
        {/* Info banner */}
        <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 text-sm text-blue-700 dark:text-blue-300">
          <ExternalLink size={16} className="shrink-0 mt-0.5" />
          <span>
            Customers are pulled from your CRM contacts. Search to find a contact and link them to a POS order.
            To manage contacts, go to the CRM module.
          </span>
        </div>

        {/* Search */}
        <div className="relative max-w-lg">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search by name, email, or phone (min 2 chars)…"
            className="w-full pl-10 pr-4 py-3 text-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-700 dark:text-slate-200 shadow-sm"
          />
          {loading && <RefreshCw size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 animate-spin" />}
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-sm">
            <AlertCircle size={16} />{error}
          </div>
        )}

        {/* Empty states */}
        {!searched && !loading && (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <Users size={40} className="mb-3 opacity-20" />
            <p className="font-medium text-slate-500 dark:text-slate-400">Search for a customer</p>
            <p className="text-xs mt-1 text-slate-400">Type a name, email, or phone number above</p>
          </div>
        )}

        {searched && !loading && customers.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-slate-400">
            <User size={32} className="mb-3 opacity-30" />
            <p className="font-medium">No customers found</p>
            <p className="text-xs mt-1">Try a different name or phone number</p>
          </div>
        )}

        {/* Results grid */}
        {customers.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {customers.map(customer => {
              const avatarColor = AVATAR_COLORS[customer.id % AVATAR_COLORS.length];
              const isSelected  = selected?.id === customer.id;
              return (
                <button
                  key={customer.id}
                  onClick={() => setSelected(isSelected ? null : customer)}
                  className={`text-left bg-white dark:bg-slate-900 rounded-2xl border-2 p-4 hover:shadow-md transition-all ${
                    isSelected
                      ? "border-emerald-500"
                      : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-11 h-11 rounded-full bg-gradient-to-br ${avatarColor} flex items-center justify-center text-white text-sm font-bold shrink-0`}>
                      {initials(customer.name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{customer.name}</p>
                        {customer.score && SCORE_COLORS[customer.score] && (
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${SCORE_COLORS[customer.score]}`}>
                            {customer.score.toUpperCase()}
                          </span>
                        )}
                      </div>
                      {customer.businessName && (
                        <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          <Building2 size={11} /><span className="truncate">{customer.businessName}</span>
                        </div>
                      )}
                      <div className="flex flex-col gap-0.5 mt-2">
                        {customer.email && (
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <Mail size={11} className="shrink-0" />
                            <span className="truncate">{customer.email}</span>
                          </div>
                        )}
                        {customer.phone && (
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <Phone size={11} className="shrink-0" />
                            <span>{customer.phone}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {customer.tags && customer.tags.length > 0 && (
                    <div className="flex gap-1.5 flex-wrap mt-3">
                      {customer.tags.slice(0, 3).map(tag => (
                        <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                          {tag}
                        </span>
                      ))}
                      {customer.tags.length > 3 && (
                        <span className="text-[10px] text-slate-400">+{customer.tags.length - 3}</span>
                      )}
                    </div>
                  )}

                  {isSelected && (
                    <div className="mt-3 pt-3 border-t border-emerald-100 dark:border-emerald-900">
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        Selected — attach to current order in the register
                      </p>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </PosLayout>
  );
}
