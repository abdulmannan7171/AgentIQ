/**
 * PosLayout — full-screen layout for the POS / PharmaCare Inventory module.
 *
 * Renders a dark sidebar + themed main area. Completely independent from the
 * existing Agency/Account layouts — POS has its own design language.
 *
 * Dark mode: reads the global .dark class applied by ThemeProvider.
 * Sidebar uses --pos-sidebar-bg CSS variable (defined in index.css) so it
 * transitions smoothly without needing a separate dark: override.
 */

import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Truck,
  Users,
  BarChart2,
  Settings,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Bell,
  Search,
  Sun,
  Moon,
  Monitor,
} from "lucide-react";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useTheme, type ThemePreference } from "@/lib/theme/ThemeProvider";

// ── Types ─────────────────────────────────────────────────────────────────────

interface PosLayoutProps {
  children: React.ReactNode;
  pageTitle?: string;
  pageSubtitle?: string;
}

// ── Sidebar nav definition ────────────────────────────────────────────────────

interface NavItem {
  label: string;
  icon: React.ElementType;
  path: string;
  badge?: number;
  children?: { label: string; path: string }[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    path: "/dashboard",
  },
  {
    label: "Inventory",
    icon: Package,
    path: "/inventory",
    children: [
      { label: "All Items", path: "/inventory/all" },
      { label: "Add Item", path: "/inventory/add" },
      { label: "Low Stock", path: "/inventory/low-stock" },
      { label: "Expired", path: "/inventory/expired" },
    ],
  },
  { label: "Orders", icon: ShoppingCart, path: "/orders", badge: 9 },
  { label: "Distributors", icon: Truck, path: "/distributors" },
  { label: "Users", icon: Users, path: "/users" },
  { label: "Reports", icon: BarChart2, path: "/reports" },
  { label: "Settings", icon: Settings, path: "/settings" },
];

// ── Theme toggle button ───────────────────────────────────────────────────────

const PREF_META: Record<ThemePreference, { icon: React.ElementType; label: string; next: ThemePreference }> = {
  light: { icon: Sun,     label: "Light",  next: "dark"   },
  dark:  { icon: Moon,    label: "Dark",   next: "system" },
  system:{ icon: Monitor, label: "System", next: "light"  },
};

function ThemeToggle() {
  const { preference, setTheme } = useTheme();
  const meta = PREF_META[preference];
  const Icon = meta.icon;

  return (
    <button
      onClick={() => setTheme(meta.next)}
      title={`Theme: ${meta.label} — click to change`}
      className="
        relative p-2 rounded-lg transition-colors
        hover:bg-slate-100 dark:hover:bg-slate-800
        text-slate-500 dark:text-slate-400
      "
    >
      <Icon size={17} />
      <span className="sr-only">Toggle theme ({meta.label})</span>
    </button>
  );
}

// ── SidebarItem ───────────────────────────────────────────────────────────────

function SidebarItem({ item }: { item: NavItem }) {
  const [location] = useLocation();
  const isActive = location === item.path || location.startsWith(item.path + "/");
  const hasChildren = !!item.children?.length;
  const childActive = item.children?.some(
    (c) => location === c.path || location.startsWith(c.path + "/"),
  );
  const [open, setOpen] = useState<boolean>(!!childActive || !!isActive);

  const Icon = item.icon;

  if (hasChildren) {
    return (
      <div>
        <button
          onClick={() => setOpen((v) => !v)}
          className={`
            w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
            transition-colors duration-150 cursor-pointer
            ${isActive || childActive
              ? "bg-emerald-500 text-white"
              : "text-slate-400 hover:text-white hover:bg-white/5"
            }
          `}
        >
          <Icon size={18} className="shrink-0" />
          <span className="flex-1 text-left">{item.label}</span>
          {open
            ? <ChevronDown size={14} className="shrink-0 opacity-70" />
            : <ChevronRight size={14} className="shrink-0 opacity-70" />}
        </button>
        {open && (
          <div className="mt-0.5 ml-9 flex flex-col gap-0.5">
            {item.children!.map((child) => {
              const childIsActive = location === child.path;
              return (
                <Link
                  key={child.path}
                  href={child.path}
                  className={`
                    block px-3 py-2 rounded-md text-sm transition-colors duration-150
                    ${childIsActive
                      ? "text-white bg-white/10"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                    }
                  `}
                >
                  {child.label}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      href={item.path}
      className={`
        flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
        transition-colors duration-150
        ${isActive
          ? "bg-emerald-500 text-white"
          : "text-slate-400 hover:text-white hover:bg-white/5"
        }
      `}
    >
      <Icon size={18} className="shrink-0" />
      <span className="flex-1">{item.label}</span>
      {item.badge !== undefined && (
        <span className="px-1.5 py-0.5 rounded text-xs font-semibold bg-blue-500 text-white leading-none">
          {item.badge}
        </span>
      )}
    </Link>
  );
}

// ── PosLayout ─────────────────────────────────────────────────────────────────

export function PosLayout({ children, pageTitle, pageSubtitle }: PosLayoutProps) {
  const { user } = useAuth();
  const initials = user
    ? `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase()
    : "U";
  const fullName = user ? `${user.firstName} ${user.lastName}` : "User";
  const role = user?.systemRole === "superadmin" ? "Administrator" : "Staff";

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* ── Sidebar — uses CSS var so it transitions with theme ── */}
      <aside
        className="w-60 shrink-0 flex flex-col overflow-y-auto"
        style={{ backgroundColor: "var(--pos-sidebar-bg)" }}
      >
        {/* Logo */}
        <div className="px-4 py-5 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center shrink-0">
              <Package size={16} className="text-white" />
            </div>
            <div>
              <p className="text-white text-sm font-semibold leading-tight">PharmaCare</p>
              <p className="text-slate-400 text-xs leading-tight">Inventory System</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 flex flex-col gap-0.5">
          {NAV_ITEMS.map((item) => (
            <SidebarItem key={item.path} item={item} />
          ))}
        </nav>

        {/* Quick Actions */}
        <div className="px-3 py-4 border-t border-white/5">
          <p className="px-3 mb-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Quick Actions
          </p>
          <Link
            href="~/products"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <ExternalLink size={16} className="shrink-0" />
            <span>Switch Panel</span>
          </Link>
        </div>

        {/* User info */}
        <div className="px-4 py-4 border-t border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
              <span className="text-white text-xs font-semibold">{initials}</span>
            </div>
            <div className="min-w-0">
              <p className="text-white text-sm font-medium truncate">{fullName}</p>
              <p className="text-slate-400 text-xs">{role}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* ── Main area ── */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Top header */}
        <header className="
          h-14 shrink-0 flex items-center px-6 gap-4
          bg-white dark:bg-slate-900
          border-b border-slate-200 dark:border-slate-700/60
        ">
          <div className="flex-1">
            {pageTitle && (
              <div>
                <h1 className="text-base font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                  {pageTitle}
                </h1>
                {pageSubtitle && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{pageSubtitle}</p>
                )}
              </div>
            )}
          </div>

          {/* Search */}
          <div className="relative hidden sm:block">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search medicines, orders..."
              className="
                pl-9 pr-4 py-1.5 text-sm rounded-lg w-64
                bg-slate-100 dark:bg-slate-800
                border border-slate-200 dark:border-slate-700
                text-slate-700 dark:text-slate-200
                placeholder:text-slate-400 dark:placeholder:text-slate-500
                focus:outline-none focus:ring-2 focus:ring-emerald-500/30
                focus:border-emerald-400 dark:focus:border-emerald-500
              "
            />
          </div>

          {/* Theme toggle */}
          <ThemeToggle />

          {/* Notification bell */}
          <button className="relative p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            <Bell size={18} className="text-slate-500 dark:text-slate-400" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500" />
          </button>

          {/* Avatar */}
          <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
            <span className="text-white text-xs font-semibold">{initials}</span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
