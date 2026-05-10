import { lazy } from "react";
import type { ProductManifest } from "./types";

export const posManifest: ProductManifest = {
  slug: "pos",
  name: "Point of Sale",
  icon: "shopping-cart",
  color: "#10b981",
  basePath: "/products/pos",
  permissions: [
    "pos:access",
    "pos:inventory:read",
    "pos:inventory:write",
    "pos:orders:read",
    "pos:orders:write",
    "pos:registers:read",
    "pos:registers:write",
    "pos:payments:read",
    "pos:payments:write",
    "pos:customers:read",
    "pos:customers:write",
    "pos:reports:read",
    "pos:settings:read",
    "pos:settings:write",
  ],
  component: lazy(() => import("@/pages/products/PosProductRouter").then(m => ({ default: m.PosProductRouter }))),
  navItems: [
    { label: "Dashboard", icon: "layout-dashboard", path: "/dashboard" },
    {
      label: "Inventory",
      icon: "package",
      path: "/inventory",
      requiredPermission: "pos:inventory:read",
      requiredModule: "inventory",
      children: [
        { label: "All Items", icon: "list", path: "/inventory/all" },
        { label: "Low Stock", icon: "alert-triangle", path: "/inventory/low-stock" },
        { label: "Expired", icon: "x-circle", path: "/inventory/expired" },
        { label: "Add Item", icon: "plus", path: "/inventory/add", requiredPermission: "pos:inventory:write" },
      ],
    },
    {
      label: "Orders",
      icon: "receipt",
      path: "/orders",
      requiredPermission: "pos:orders:read",
      requiredModule: "orders",
    },
    {
      label: "Registers",
      icon: "monitor",
      path: "/registers",
      requiredPermission: "pos:registers:read",
      requiredModule: "registers",
    },
    {
      label: "Customers",
      icon: "users",
      path: "/customers",
      requiredPermission: "pos:customers:read",
      requiredModule: "customers",
    },
  ],
  settingsNavItems: [
    { label: "POS Settings", icon: "settings", path: "/settings", requiredPermission: "pos:settings:read" },
  ],
};
