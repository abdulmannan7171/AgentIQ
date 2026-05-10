import { useEffect, useState } from "react";
import { Building2, TrendingUp, Activity, ArrowRight, Plus, CheckCircle2, AlertCircle, Clock } from "lucide-react";
import { Link, useLocation } from "wouter";
import { apiFetch } from "@/lib/api";
import { format } from "date-fns";

interface Agency {
  id: number; name: string; slug: string; ownerName: string;
  plan: string; status: string; createdAt: string;
}

const STATUS_META: Record<string, { color: string; icon: React.ElementType; dot: string }> = {
  active:    { color: "text-green-700 bg-green-50 border-green-200", icon: CheckCircle2, dot: "bg-green-500" },
  suspended: { color: "text-red-700 bg-red-50 border-red-200",       icon: AlertCircle,  dot: "bg-red-500" },
  trial:     { color: "text-amber-700 bg-amber-50 border-amber-200", icon: Clock,         dot: "bg-amber-400" },
};

const PLAN_COLORS: Record<string, string> = {
  starter:    "text-gray-600 bg-gray-100",
  pro:        "text-blue-700 bg-blue-100",
  enterprise: "text-purple-700 bg-purple-100",
};

export function AdminOverview() {
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [loading, setLoading] = useState(true);
  const [, navigate] = useLocation();

  useEffect(() => {
    apiFetch<Agency[]>("/admin/agencies")
      .then(data => { setAgencies(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const active = agencies.filter(a => a.status === "active").length;
  const trial  = agencies.filter(a => a.status === "trial").length;
  const plans  = [...new Set(agencies.map(a => a.plan))].length;

  const stats = [
    { label: "Total Agencies",  value: agencies.length, icon: Building2,   color: "bg-indigo-50 text-indigo-600", border: "border-indigo-100" },
    { label: "Active",          value: active,           icon: CheckCircle2, color: "bg-green-50 text-green-600",  border: "border-green-100"  },
    { label: "On Trial",        value: trial,            icon: Clock,        color: "bg-amber-50 text-amber-600",  border: "border-amber-100"  },
    { label: "Plan Types",      value: plans,            icon: TrendingUp,   color: "bg-blue-50 text-blue-600",    border: "border-blue-100"   },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">Platform Overview</h1>
          <p className="text-gray-500 text-sm mt-0.5">Monitor and manage all agencies from one place.</p>
        </div>
        <button
          onClick={() => navigate("/admin/manage-agencies")}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> New Agency
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map(s => (
          <div key={s.label} className={`rounded-xl border ${s.border} bg-white p-4 flex flex-col gap-2`}>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${s.color}`}>
              <s.icon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-2xl font-bold text-gray-900">{loading ? "—" : s.value}</div>
              <div className="text-xs text-gray-500">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent agencies */}
      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-gray-400" />
            <h2 className="text-sm font-semibold text-gray-700">Recent Agencies</h2>
          </div>
          <Link href="/admin/manage-agencies" className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700 font-medium transition-colors">
            View all <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {loading ? (
          <div className="flex flex-col divide-y divide-gray-50">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-5 py-3.5 animate-pulse">
                <div className="w-8 h-8 rounded-lg bg-gray-100 shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 bg-gray-100 rounded w-2/5" />
                  <div className="h-2.5 bg-gray-100 rounded w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : agencies.length === 0 ? (
          <div className="flex flex-col items-center py-12 gap-3">
            <Building2 className="w-8 h-8 text-gray-200" />
            <p className="text-sm text-gray-400">No agencies yet</p>
            <button
              onClick={() => navigate("/admin/manage-agencies")}
              className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-medium hover:bg-indigo-100 transition-colors"
            >
              Create first agency
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {agencies.slice(0, 6).map(a => {
              const sm = STATUS_META[a.status] ?? STATUS_META.active;
              const pc = PLAN_COLORS[a.plan] ?? PLAN_COLORS.starter;
              return (
                <button
                  key={a.id}
                  onClick={() => navigate(`/products/crm/agency/${a.id}/dashboard`)}
                  className="w-full flex items-center gap-3 px-5 py-3 hover:bg-gray-50 transition-colors text-left group"
                >
                  <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center shrink-0 font-bold text-indigo-600 text-xs">
                    {a.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-gray-900 truncate group-hover:text-indigo-700 transition-colors">{a.name}</div>
                    <div className="text-xs text-gray-400 truncate">{a.ownerName} · {format(new Date(a.createdAt), "MMM d, yyyy")}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold capitalize ${pc}`}>{a.plan}</span>
                    <div className={`w-2 h-2 rounded-full ${sm.dot}`} title={a.status} />
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
