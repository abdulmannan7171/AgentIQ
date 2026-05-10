/**
 * ProductRouter — generic router that resolves a product manifest
 * by slug and renders the lazy-loaded product component.
 *
 * Used in App.tsx:
 *   <Route path="/products/:productSlug" nest>
 *     {params => <ProductRouter productSlug={params.productSlug} />}
 *   </Route>
 *
 * The product component receives Wouter routing scoped to its base path
 * (thanks to the `nest` prop on the parent Route).
 */

import { Suspense } from "react";
import { getManifest } from "./manifests";
import { ProductProvider } from "@/contexts/product-context";
import NotFound from "@/pages/not-found";

function ProductSkeleton() {
  return (
    <div className="flex items-center justify-center h-screen bg-background">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-muted-foreground/20 border-t-primary" />
        <p className="text-sm text-muted-foreground">Loading product...</p>
      </div>
    </div>
  );
}

interface ProductRouterProps {
  productSlug: string;
}

export function ProductRouter({ productSlug }: ProductRouterProps) {
  const manifest = getManifest(productSlug);

  if (!manifest) {
    return <NotFound />;
  }

  return (
    <ProductProvider manifest={manifest}>
      <Suspense fallback={<ProductSkeleton />}>
        <manifest.component />
      </Suspense>
    </ProductProvider>
  );
}
