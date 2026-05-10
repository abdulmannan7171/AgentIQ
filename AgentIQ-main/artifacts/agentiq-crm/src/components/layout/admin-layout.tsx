import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  Building2,
  Settings,
  LayoutDashboard,
  Zap,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Shield,
  Users,
  Package,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { UserMenu } from "@/components/layout/user-menu";

interface AdminLayoutProps { children: React.ReactNode; }

function NavItem({
  href,
  label,
  icon: Icon,
  exact = false,
}: {
  href: string;
  label: string;
  icon: React.ElementType;
  exact?: boolean;
}) {
  const [location] = useLocation();
  const isActive = exact
    ? location === href
    : location === href || (href !== "/admin" && location.startsWith(href));

  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
        isActive
          ? "bg-indigo-50 text-indigo-700"
          : "text-gray-600 hover:bg-gray-50 hover:text-gray-900",
      )}
    >
      <Icon
        className={cn(
          "w-4 h-4 shrink-0",
          isActive ? "text-indigo-600" : "text-gray-400",
        )}
      />
      {label}
    </Link>
  );
}

function SettingsGroup() {
  const [location] = useLocation();
  const isMembersActive = location.startsWith("/admin/settings/members");
  const isSettingsActive = location === "/admin/settings";
  // Auto-open when already on a settings sub-page
  const [open, setOpen] = useState(isMembersActive);

  // When a nested child is active (but not Settings itself), use dark grey to
  // signal "parent of selected item". Only use indigo when Settings is directly active.
  const parentStyle = isSettingsActive
    ? "bg-indigo-50 text-indigo-700"
    : isMembersActive
      ? "bg-gray-100 text-gray-700"
      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900";

  const iconStyle = isSettingsActive
    ? "text-indigo-600"
    : isMembersActive
      ? "text-gray-500"
      : "text-gray-400";

  return (
    <div className="flex flex-col gap-0.5">
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "w-full flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
          parentStyle,
        )}
      >
        <Settings
          className={cn("w-4 h-4 shrink-0", iconStyle)}
        />
        <span className="flex-1 text-left">Settings</span>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 transition-transform duration-150",
            isSettingsActive ? "text-indigo-400" : "text-gray-400",
            open ? "rotate-0" : "-rotate-90",
          )}
        />
      </button>
      {open && (
        <div className="ml-3 border-l border-gray-100 pl-2 flex flex-col gap-0.5">
          <NavItem href="/admin/settings/members" label="Members" icon={Users} />
        </div>
      )}
    </div>
  );
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="h-dvh flex flex-col md:flex-row bg-gray-50 text-gray-900 overflow-hidden">
      {/* ── Sidebar ── */}
      <aside
        className={cn(
          "border-r border-gray-200 bg-white flex flex-col shrink-0 shadow-sm relative transition-[width] duration-200",
          collapsed ? "w-0 overflow-hidden" : "w-full md:w-56",
        )}
      >
        {/* Logo */}
        <div className="h-14 flex items-center px-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="font-bold text-sm tracking-tight text-gray-900 leading-none">AgentIQ</div>
              <div className="text-[10px] text-indigo-600 font-semibold mt-0.5">Admin Portal</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <div className="flex-1 py-4 px-2 overflow-y-auto">
          <div className="flex flex-col gap-0.5">
            <NavItem href="/admin" label="Overview" icon={LayoutDashboard} exact />
            <NavItem href="/admin/manage-agencies" label="Manage Agencies" icon={Building2} />
            <NavItem href="/admin/manage-products" label="Manage Products" icon={Package} />
            <SettingsGroup />
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-100 px-3 py-3 shrink-0">
          <Link
            href="/admin/manage-agencies"
            className="flex items-center gap-2 text-xs text-gray-500 hover:text-gray-700 transition-colors"
          >
            <Zap className="w-3.5 h-3.5 text-blue-500" />
            <span>All Agencies</span>
            <ChevronRight className="w-3 h-3 ml-auto" />
          </Link>
        </div>

        {/* D-shape collapse toggle — on the right edge of the sidebar */}
        <button
          onClick={() => setCollapsed(true)}
          title="Collapse sidebar"
          className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-5 h-10 bg-white border border-gray-200 rounded-r-full shadow-sm hover:bg-indigo-50 hover:border-indigo-300 transition-colors z-20 flex items-center justify-center"
        >
          <ChevronLeft className="w-3 h-3 text-gray-400" />
        </button>
      </aside>

      {/* Expand dot — visible only when sidebar is collapsed */}
      {collapsed && (
        <button
          onClick={() => setCollapsed(false)}
          title="Expand sidebar"
          className="fixed left-0 top-1/2 -translate-y-1/2 w-4.5 h-10 bg-white border border-l-0 border-gray-200 rounded-r-full shadow-sm hover:bg-indigo-50 hover:border-indigo-300 transition-colors z-30 flex items-center justify-center"
        >
          <ChevronRight className="w-3 h-3 text-gray-400" />
        </button>
      )}

      {/* ── Main ── */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 flex items-center justify-between px-6 border-b border-gray-200 bg-white shrink-0">
          <div className="flex items-center gap-2 text-sm">
            <Shield className="w-4 h-4 text-indigo-500" />
            <span className="font-semibold text-gray-800">Admin Portal</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/admin/manage-products"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
            >
              <Package className="w-4 h-4 text-indigo-500" />
              Products
            </Link>
            <UserMenu avatarColor="bg-indigo-600" />
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </main>
    </div>
  );
}
