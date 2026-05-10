/**
 * ProductSidebar — manifest-driven sidebar that renders navigation
 * items from the product manifest, filtered by user permissions
 * and enabled modules.
 */

import { Link, useLocation } from "wouter";
import {
  ChevronDown,
  ChevronLeft,
  ArrowLeftRight,
  Settings,
  type LucideIcon,
} from "lucide-react";
import * as LucideIcons from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { useProductContext } from "@/contexts/product-context";
import type { ProductNavItem } from "@/products/manifests/types";

/**
 * Resolve a Lucide icon by name string.
 * Falls back to Settings icon if not found.
 */
function getIcon(name: string): LucideIcon {
  // Convert kebab-case to PascalCase
  const pascal = name
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  const icon = (LucideIcons as Record<string, unknown>)[pascal] as LucideIcon | undefined;
  return icon ?? Settings;
}

function NavItem({
  item,
  basePath,
}: {
  item: ProductNavItem;
  basePath: string;
}) {
  const [location] = useLocation();
  const fullPath = basePath + item.path;
  const isActive =
    location === fullPath ||
    (item.path !== "/" && location.startsWith(fullPath + "/")) ||
    (item.path === "/" && location === basePath);

  const Icon = getIcon(item.icon);

  if (item.children && item.children.length > 0) {
    return <NavGroup item={item} basePath={basePath} />;
  }

  return (
    <Link
      href={fullPath}
      className={cn(
        "flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
        isActive
          ? "bg-accent/10 text-accent-foreground"
          : "text-gray-600 hover:bg-gray-50 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-200",
      )}
    >
      <Icon
        className={cn(
          "w-4 h-4 shrink-0",
          isActive ? "text-primary" : "text-gray-400 dark:text-gray-500",
        )}
      />
      {item.label}
    </Link>
  );
}

function NavGroup({
  item,
  basePath,
}: {
  item: ProductNavItem;
  basePath: string;
}) {
  const [location] = useLocation();
  const fullPath = basePath + item.path;
  const isChildActive = item.children?.some(
    (child) => location === basePath + child.path || location.startsWith(basePath + child.path + "/"),
  );
  const [open, setOpen] = useState(!!isChildActive);

  const Icon = getIcon(item.icon);
  const isActive = location === fullPath || location.startsWith(fullPath + "/");

  const parentStyle = isActive
    ? "bg-accent/10 text-accent-foreground"
    : isChildActive
      ? "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-200";

  return (
    <div className="flex flex-col gap-0.5">
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          "flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all w-full text-left",
          parentStyle,
        )}
      >
        <Icon className="w-4 h-4 shrink-0 text-gray-400" />
        <span className="flex-1 truncate">{item.label}</span>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 text-gray-400 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open && item.children && (
        <div className="ml-4 pl-3 border-l border-gray-200 dark:border-gray-700 flex flex-col gap-0.5">
          {item.children.map((child) => (
            <NavItem
              key={child.path}
              item={child as ProductNavItem}
              basePath={basePath}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductSidebar() {
  const { manifest, activeAgency, isModuleEnabled } = useProductContext();
  const accentColor = manifest.color;

  // Filter nav items by module enablement
  const visibleNav = manifest.navItems.filter((item) => {
    if (item.requiredModule && !isModuleEnabled(item.requiredModule)) return false;
    return true;
  });

  const visibleSettings = (manifest.settingsNavItems ?? []).filter((item) => {
    if (item.requiredModule && !isModuleEnabled(item.requiredModule)) return false;
    return true;
  });

  const ProductIcon = getIcon(manifest.icon);

  return (
    <aside className="w-60 border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 flex flex-col h-full shrink-0">
      {/* Product header */}
      <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: accentColor + "15" }}
          >
            <ProductIcon className="w-4 h-4" style={{ color: accentColor }} />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold truncate">{manifest.name}</h2>
            {activeAgency && (
              <p className="text-xs text-muted-foreground truncate">{activeAgency.name}</p>
            )}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-0.5">
        {visibleNav.map((item) => (
          <NavItem key={item.path} item={item} basePath={manifest.basePath} />
        ))}

        {visibleSettings.length > 0 && (
          <>
            <div className="mt-4 mb-1 px-3">
              <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                Settings
              </span>
            </div>
            {visibleSettings.map((item) => (
              <NavItem key={item.path} item={item} basePath={manifest.basePath} />
            ))}
          </>
        )}
      </nav>

      {/* Footer */}
      <div className="px-3 py-3 border-t border-gray-200 dark:border-gray-800 flex flex-col gap-1">
        <Link
          href="/products"
          className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm text-gray-500 hover:bg-gray-50 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-300 transition-all"
        >
          <ArrowLeftRight className="w-4 h-4" />
          Switch Product
        </Link>
      </div>
    </aside>
  );
}
