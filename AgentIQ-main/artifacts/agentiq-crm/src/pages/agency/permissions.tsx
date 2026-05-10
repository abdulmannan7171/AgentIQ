import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Shield, Loader2, Lock } from "lucide-react";
import { useAgency } from "@/contexts/agency-context";
import { apiFetch } from "@/lib/api";

interface ProductWithPermissions {
  id: number;
  slug: string;
  name: string;
  icon: string | null;
  color: string | null;
  isEnabled: boolean;
}

export function AgencyPermissions() {
  const { agencyId } = useAgency();
  const [products, setProducts] = useState<ProductWithPermissions[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<ProductWithPermissions[]>(`/agency/${agencyId}/products`)
      .then(setProducts)
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [agencyId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Permissions</h1>
        <p className="text-muted-foreground mt-1">View product access and permission levels for your agency.</p>
      </div>

      {/* Product Access Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="w-4 h-4" /> Product Access
          </CardTitle>
        </CardHeader>
        <CardContent>
          {products.length === 0 ? (
            <div className="text-center py-8">
              <Lock className="w-8 h-8 text-gray-200 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No products assigned to your agency.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {products.map(product => (
                <div
                  key={product.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0"
                      style={{ backgroundColor: product.color || "#6366f1" }}
                    >
                      {product.icon ? product.icon : product.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <span className="text-sm font-medium">{product.name}</span>
                      <span className="text-xs text-muted-foreground ml-2">{product.slug}</span>
                    </div>
                  </div>
                  <Badge className={product.isEnabled ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}>
                    {product.isEnabled ? "Enabled" : "Disabled"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Role Hierarchy Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Role Hierarchy</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              { role: "Owner", desc: "Full access to all agency features, settings, and member management.", color: "bg-purple-100 text-purple-700" },
              { role: "Admin", desc: "Can manage accounts, members, and most agency settings.", color: "bg-blue-100 text-blue-700" },
              { role: "Manager", desc: "Can manage assigned accounts and view reports.", color: "bg-teal-100 text-teal-700" },
              { role: "Viewer", desc: "Read-only access to agency dashboard and reports.", color: "bg-gray-100 text-gray-600" },
            ].map(r => (
              <div key={r.role} className="flex items-start gap-3 p-3 rounded-lg border border-gray-100">
                <Badge className={`${r.color} shrink-0 mt-0.5`}>{r.role}</Badge>
                <p className="text-sm text-muted-foreground">{r.desc}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
