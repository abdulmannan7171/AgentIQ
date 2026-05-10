/**
 * ProductLayout — generic layout wrapper for product pages.
 *
 * Reads from ProductProvider context to render:
 *   - ProductSidebar (manifest-driven navigation)
 *   - ProductHeader (product name, agency, user menu)
 *   - Main content area
 *
 * Usage inside a product router:
 *   <ProductLayout>
 *     <Switch>
 *       <Route path="/dashboard" component={Dashboard} />
 *     </Switch>
 *   </ProductLayout>
 */

import type { ReactNode } from "react";
import { ProductSidebar } from "./product-sidebar";
import { ProductHeader } from "./product-header";

interface ProductLayoutProps {
  children: ReactNode;
  /** When true, content area has no padding (for full-bleed pages) */
  fullBleed?: boolean;
}

export function ProductLayout({ children, fullBleed }: ProductLayoutProps) {
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <ProductSidebar />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <ProductHeader />
        <main
          className={
            fullBleed
              ? "flex-1 overflow-y-auto"
              : "flex-1 overflow-y-auto p-6"
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
