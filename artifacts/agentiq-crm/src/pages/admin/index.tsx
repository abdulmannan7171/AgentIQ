import { useEffect, useState } from "react";
import { Building2, TrendingUp, Users, Activity, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api";

interface Agency {
  id: number; name: string; slug: string; ownerName: string;
  plan: string; status: string; createdAt: string;
}

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-700 border-green-200",
  suspended: "bg-red-100 text-red-700 border-red-200",
  trial: "bg-amber-100 text-amber-700 border-amber-200",
};

export function AdminOverview() {
  const [agencies, setAgencies] = useState<Agency[]>([]);
  useEffect(() => { apiFetch<Agency[]>("/admin/agencies").then(setAgencies).catch(() => {}); }, []);

  const active = agencies.filter(a => a.status === "active").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Platform Overview</h1>
        <p className="text-gray-500 text-sm mt-1">Monitor and manage all agencies from one place.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total Agencies", value: agencies.length, icon: Building2, color: "text-indigo-600 bg-indigo-50" },
          { label: "Active", value: active, icon: Activity, color: "text-green-600 bg-green-50" },
          { label: "Plans", value: [...new Set(agencies.map(a => a.plan))].length, icon: TrendingUp, color: "text-blue-600 bg-blue-50" },
        ].map(s => (
          <Card key={s.label} className="border-gray-200 shadow-sm">
            <CardContent className="p-4 flex items-center gap-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${s.color}`}>
                <s.icon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{s.value}</div>
                <div className="text-xs text-gray-500">{s.label}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-gray-200 shadow-sm">
        <CardHeader className="pb-2 flex-row items-center justify-between">
          <CardTitle className="text-sm font-semibold text-gray-700">Recent Agencies</CardTitle>
          <Link href="/admin/agencies" className="text-xs text-indigo-600 hover:underline flex items-center gap-1">
            View all <ArrowRight className="w-3 h-3" />
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {agencies.length === 0 ? (
            <div className="flex flex-col items-center py-10 gap-2">
              <Building2 className="w-8 h-8 text-gray-300" />
              <p className="text-sm text-gray-500">No agencies yet</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {agencies.slice(0, 5).map(a => (
                <div key={a.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-gray-900 truncate">{a.name}</div>
                    <div className="text-xs text-gray-500 truncate">{a.ownerName} · /{a.slug}</div>
                  </div>
                  <Badge className={`text-xs px-1.5 py-0 border capitalize ${STATUS_COLORS[a.status] ?? ""}`}>{a.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
