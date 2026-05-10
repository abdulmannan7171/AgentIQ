/**
 * PosDashboard — static overview page for the PharmaCare POS.
 *
 * All data here is mock/static — no API calls.
 * Recharts colors are driven by useTheme() so they adapt to dark mode.
 */

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Package, DollarSign, AlertTriangle, Clock } from "lucide-react";
import { PosLayout } from "@/components/layout/pos-layout";
import { useTheme } from "@/lib/theme/ThemeProvider";

// ── Mock data ─────────────────────────────────────────────────────────────────

const SALES_DATA = [
  { month: "Jan", sales: 42000, revenue: 38000 },
  { month: "Feb", sales: 48000, revenue: 43000 },
  { month: "Mar", sales: 55000, revenue: 50000 },
  { month: "Apr", sales: 51000, revenue: 47000 },
  { month: "May", sales: 60000, revenue: 57000 },
  { month: "Jun", sales: 67450, revenue: 63000 },
];

const CATEGORY_DATA = [
  { name: "Analgesics",      value: 56, color: "#10b981" },
  { name: "Antibiotics",     value: 5,  color: "#6366f1" },
  { name: "Cardiovascular",  value: 18, color: "#8b5cf6" },
  { name: "Gastrointestinal",value: 12, color: "#f59e0b" },
  { name: "Antidiabetic",    value: 9,  color: "#3b82f6" },
];

const LOW_STOCK_ITEMS = [
  { name: "Amoxicillin 250mg",   brand: "BioMed Inc.", stock: 150, min: 200, status: "low" },
  { name: "Metformin 500mg",     brand: "DiabCare",    stock: 0,   min: 400, status: "out" },
  { name: "Azithromycin 500mg",  brand: "BioMed Inc.", stock: 50,  min: 150, status: "low" },
];

const RECENT_ORDERS = [
  { id: "ORD-2024-001", distributor: "MediSupply Global",    amount: "$2,750", status: "Processing" },
  { id: "ORD-2024-002", distributor: "PharmaDist Networks",  amount: "$2,400", status: "Pending"    },
  { id: "ORD-2024-003", distributor: "HealthCare Logistics", amount: "$8,500", status: "Shipped"    },
  { id: "ORD-2024-004", distributor: "MediSupply Global",    amount: "$950",   status: "Delivered"  },
];

// ── Subcomponents ─────────────────────────────────────────────────────────────

interface KpiCardProps {
  title: string;
  value: string;
  changeLabel: string;
  positive?: boolean;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
}

function KpiCard({ title, value, changeLabel, positive = true, icon: Icon, iconBg, iconColor }: KpiCardProps) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/50 p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">{title}</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-slate-100 mt-1">{value}</p>
          <p className={`text-xs mt-1 ${positive ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
            <span className="text-slate-400 dark:text-slate-500">{changeLabel}</span>
          </p>
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${iconBg}`}>
          <Icon size={20} className={iconColor} />
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    low:         "bg-amber-100  dark:bg-amber-900/40  text-amber-700  dark:text-amber-300",
    out:         "bg-red-100    dark:bg-red-900/40    text-red-700    dark:text-red-300",
    Processing:  "bg-blue-100   dark:bg-blue-900/40   text-blue-700   dark:text-blue-300",
    Pending:     "bg-slate-100  dark:bg-slate-700/60  text-slate-600  dark:text-slate-300",
    Shipped:     "bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300",
    Delivered:   "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300",
  };
  const label: Record<string, string> = { low: "Low Stock", out: "Out of Stock" };
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${map[status] ?? "bg-slate-100 text-slate-600"}`}>
      {label[status] ?? status}
    </span>
  );
}

// ── PosDashboard ──────────────────────────────────────────────────────────────

export function PosDashboard() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  // Recharts colors adapt to theme — these can't use CSS classes directly
  const gridColor      = isDark ? "#1e293b" : "#f1f5f9";   // slate-800 / slate-100
  const tickColor      = isDark ? "#64748b" : "#94a3b8";   // slate-500 / slate-400
  const tooltipBg      = isDark ? "#1e293b" : "#ffffff";
  const tooltipBorder  = isDark ? "#334155" : "#e2e8f0";
  const tooltipText    = isDark ? "#f1f5f9" : "#1e293b";

  return (
    <PosLayout
      pageTitle="Admin Dashboard"
      pageSubtitle="Overview of your pharmaceutical inventory system"
    >
      <div className="p-6 space-y-6">
        {/* KPI cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            title="Total Inventory"
            value="8,547"
            changeLabel="units across all medicines"
            icon={Package}
            iconBg="bg-emerald-50 dark:bg-emerald-900/30"
            iconColor="text-emerald-600 dark:text-emerald-400"
          />
          <KpiCard
            title="Monthly Revenue"
            value="$67,450"
            changeLabel="from 189 orders"
            icon={DollarSign}
            iconBg="bg-blue-50 dark:bg-blue-900/30"
            iconColor="text-blue-600 dark:text-blue-400"
          />
          <KpiCard
            title="Low Stock Alerts"
            value="3"
            changeLabel="items need attention"
            positive={false}
            icon={AlertTriangle}
            iconBg="bg-amber-50 dark:bg-amber-900/30"
            iconColor="text-amber-600 dark:text-amber-400"
          />
          <KpiCard
            title="Pending Orders"
            value="9"
            changeLabel="awaiting processing"
            positive={false}
            icon={Clock}
            iconBg="bg-purple-50 dark:bg-purple-900/30"
            iconColor="text-purple-600 dark:text-purple-400"
          />
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          {/* Sales overview */}
          <div className="xl:col-span-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/50 p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Sales Overview</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Monthly sales and revenue trends</p>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={SALES_DATA} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: tickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: tickColor }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: "0.5rem",
                    fontSize: 11,
                    color: tooltipText,
                  }}
                  formatter={(value: number) => [`$${value.toLocaleString()}`, undefined]}
                />
                <Line
                  type="monotone"
                  dataKey="sales"
                  name="Sales"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ fill: "#10b981", r: 3 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#6366f1"
                  strokeWidth={2}
                  strokeDasharray="4 2"
                  dot={{ fill: "#6366f1", r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
            <div className="flex gap-4 mt-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <div className="w-3 h-0.5 rounded bg-emerald-500" />
                Sales
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <div className="w-3 h-0.5 rounded bg-indigo-500" />
                Revenue
              </div>
            </div>
          </div>

          {/* Stock by category */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/50 p-5">
            <div className="mb-2">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Stock by Category</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Distribution of inventory</p>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={CATEGORY_DATA}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {CATEGORY_DATA.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: "0.5rem",
                    fontSize: 11,
                    color: tooltipText,
                  }}
                  formatter={(value: number) => [`${value}%`, ""]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-1 space-y-1">
              {CATEGORY_DATA.map((cat) => (
                <div key={cat.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: cat.color }} />
                    <span className="text-slate-600 dark:text-slate-300">{cat.name}</span>
                  </div>
                  <span className="font-medium text-slate-700 dark:text-slate-200">{cat.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Tables row */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Low Stock Alerts */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/50">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700/40 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Low Stock Alerts</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Items requiring immediate attention</p>
              </div>
              <AlertTriangle size={16} className="text-amber-500" />
            </div>
            <table className="w-full">
              <thead>
                <tr className="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-700/40">
                  <th className="px-5 py-2.5 text-left font-medium">Medicine</th>
                  <th className="px-4 py-2.5 text-right font-medium">Stock</th>
                  <th className="px-4 py-2.5 text-right font-medium">Min</th>
                  <th className="px-4 py-2.5 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {LOW_STOCK_ITEMS.map((item) => (
                  <tr key={item.name} className="border-b border-slate-50 dark:border-slate-700/30 last:border-0">
                    <td className="px-5 py-3">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{item.name}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">{item.brand}</p>
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-slate-700 dark:text-slate-300">{item.stock}</td>
                    <td className="px-4 py-3 text-right text-sm text-slate-700 dark:text-slate-300">{item.min}</td>
                    <td className="px-4 py-3 text-right"><StatusBadge status={item.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Recent Orders */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/50">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700/40 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Recent Orders</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Latest distributor orders</p>
              </div>
              <Clock size={16} className="text-slate-400 dark:text-slate-500" />
            </div>
            <table className="w-full">
              <thead>
                <tr className="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-700/40">
                  <th className="px-5 py-2.5 text-left font-medium">Order</th>
                  <th className="px-4 py-2.5 text-left font-medium">Distributor</th>
                  <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                  <th className="px-4 py-2.5 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {RECENT_ORDERS.map((order) => (
                  <tr key={order.id} className="border-b border-slate-50 dark:border-slate-700/30 last:border-0">
                    <td className="px-5 py-3 text-sm font-medium text-slate-800 dark:text-slate-100">{order.id}</td>
                    <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300">{order.distributor}</td>
                    <td className="px-4 py-3 text-right text-sm font-medium text-slate-800 dark:text-slate-100">{order.amount}</td>
                    <td className="px-4 py-3 text-right"><StatusBadge status={order.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PosLayout>
  );
}
