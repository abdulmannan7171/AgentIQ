/**
 * AdminProductDetail — /admin/manage-products/:productId
 *
 * Tabbed detail page for managing a single product:
 *   1. Overview — name, slug, description, icon, color, category, active toggle
 *   2. Modules — manage product module definitions
 *   3. Permissions — manage product permission declarations
 *   4. Agency Assignments — toggle assignments per agency with drill-in
 *   5. Status — usage stats, assigned agency count
 */

import { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  Loader2,
  Plus,
  Trash2,
  Pencil,
  Save,
  Shield,
  Package,
  Building2,
  BarChart3,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";

interface ProductDetail {
  id: number;
  slug: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  category: string;
  requiredProducts: string[];
  defaultModules: Array<{
    slug: string;
    name: string;
    description: string;
    icon: string;
    isDefault: boolean;
    requiredModules: string[];
  }>;
  modules: string[];
  isActive: boolean;
  sortOrder: number;
  permissionCount: number;
  assignedAgencyCount: number;
}

interface ProductPermission {
  id: number;
  productId: number;
  permissionKey: string;
  name: string;
  description: string;
  category: string;
  isDefault: boolean;
}

interface AgencyAssignment {
  id: number;
  slug: string;
  name: string;
  assigned: boolean;
  isEnabled: boolean;
  assignmentId: number | null;
}

// ── Overview Tab ─────────────────────────────────────────────────────────────

function OverviewTab({ product, onUpdate }: { product: ProductDetail; onUpdate: (p: ProductDetail) => void }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: product.name,
    description: product.description,
    icon: product.icon,
    color: product.color,
    category: product.category,
    sortOrder: product.sortOrder,
    isActive: product.isActive,
  });

  function setField<K extends keyof typeof form>(key: K, val: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      const updated = await apiFetch<ProductDetail>(`/admin/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify(form),
      });
      onUpdate({ ...product, ...updated });
      toast({ title: "Product updated" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Name</Label>
          <Input value={form.name} onChange={(e) => setField("name", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Slug</Label>
          <Input value={product.slug} disabled className="font-mono text-sm bg-muted" />
          <p className="text-[11px] text-muted-foreground">Cannot be changed after creation</p>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Description</Label>
        <Input value={form.description} onChange={(e) => setField("description", e.target.value)} />
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label>Icon (Lucide)</Label>
          <Input value={form.icon} onChange={(e) => setField("icon", e.target.value)} className="font-mono text-sm" />
        </div>
        <div className="space-y-1.5">
          <Label>Accent Color</Label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={form.color}
              onChange={(e) => setField("color", e.target.value)}
              className="h-9 w-12 cursor-pointer rounded-md border border-border p-0.5 bg-transparent"
            />
            <Input value={form.color} onChange={(e) => setField("color", e.target.value)} className="font-mono text-sm" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Category</Label>
          <Input value={form.category} onChange={(e) => setField("category", e.target.value)} className="text-sm" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Sort Order</Label>
          <Input type="number" value={form.sortOrder} onChange={(e) => setField("sortOrder", parseInt(e.target.value) || 0)} />
        </div>
        <div className="flex items-end gap-2 pb-0.5">
          <Switch checked={form.isActive} onCheckedChange={(v) => setField("isActive", v)} />
          <Label className="cursor-pointer">Active</Label>
        </div>
      </div>

      <div className="pt-2">
        <Button onClick={handleSave} disabled={saving} className="gap-1.5">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Save Changes
        </Button>
      </div>
    </div>
  );
}

// ── Modules Tab ──────────────────────────────────────────────────────────────

function ModulesTab({ product, onUpdate }: { product: ProductDetail; onUpdate: (p: ProductDetail) => void }) {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [moduleForm, setModuleForm] = useState({ slug: "", name: "", description: "", icon: "box", isDefault: true });
  const [saving, setSaving] = useState(false);

  async function handleAddModule() {
    if (!moduleForm.slug || !moduleForm.name) {
      toast({ title: "Slug and name are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const newModules = [...product.defaultModules, { ...moduleForm, requiredModules: [] }];
      const updated = await apiFetch<ProductDetail>(`/admin/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({ defaultModules: newModules }),
      });
      onUpdate({ ...product, ...updated });
      setShowForm(false);
      setModuleForm({ slug: "", name: "", description: "", icon: "box", isDefault: true });
      toast({ title: "Module added" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveModule(slug: string) {
    try {
      const newModules = product.defaultModules.filter((m) => m.slug !== slug);
      const updated = await apiFetch<ProductDetail>(`/admin/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({ defaultModules: newModules }),
      });
      onUpdate({ ...product, ...updated });
      toast({ title: "Module removed" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    }
  }

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Define which modules this product offers. Modules can be individually enabled/disabled per agency.
        </p>
        <Button size="sm" onClick={() => setShowForm(true)} className="gap-1.5">
          <Plus size={14} />
          Add Module
        </Button>
      </div>

      {product.defaultModules.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No modules defined yet. Add the first one.
        </div>
      ) : (
        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Slug</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Name</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Description</th>
                <th className="px-4 py-2.5 text-center text-xs font-medium text-muted-foreground">Default</th>
                <th className="px-4 py-2.5 text-right text-xs font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {product.defaultModules.map((m) => (
                <tr key={m.slug} className="border-b last:border-0 hover:bg-muted/10">
                  <td className="px-4 py-3"><code className="text-xs bg-muted px-1.5 py-0.5 rounded">{m.slug}</code></td>
                  <td className="px-4 py-3 font-medium">{m.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{m.description || "---"}</td>
                  <td className="px-4 py-3 text-center">
                    <Badge variant={m.isDefault ? "default" : "outline"} className="text-[10px]">
                      {m.isDefault ? "Yes" : "No"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleRemoveModule(m.slug)}>
                      <Trash2 size={13} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Sheet open={showForm} onOpenChange={setShowForm}>
        <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0"><SheetTitle>Add Module</SheetTitle></SheetHeader>
          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Name</Label>
                <Input value={moduleForm.name} onChange={(e) => setModuleForm((f) => ({ ...f, name: e.target.value }))} placeholder="Inventory" />
              </div>
              <div className="space-y-1.5">
                <Label>Slug</Label>
                <Input value={moduleForm.slug} onChange={(e) => setModuleForm((f) => ({ ...f, slug: e.target.value }))} placeholder="inventory" className="font-mono" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={moduleForm.description} onChange={(e) => setModuleForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Icon</Label>
                <Input value={moduleForm.icon} onChange={(e) => setModuleForm((f) => ({ ...f, icon: e.target.value }))} className="font-mono" />
              </div>
              <div className="flex items-end gap-2 pb-0.5">
                <Switch checked={moduleForm.isDefault} onCheckedChange={(v) => setModuleForm((f) => ({ ...f, isDefault: v }))} />
                <Label>Enabled by default</Label>
              </div>
            </div>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={handleAddModule} disabled={saving} className="gap-1.5">
              {saving && <Loader2 size={13} className="animate-spin" />}
              Add Module
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ── Permissions Tab ──────────────────────────────────────────────────────────

function PermissionsTab({ product }: { product: ProductDetail }) {
  const { toast } = useToast();
  const [perms, setPerms] = useState<ProductPermission[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ permissionKey: "", name: "", description: "", category: "general", isDefault: true });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPerms(await apiFetch<ProductPermission[]>(`/admin/products/${product.id}/permissions`));
    } catch { setPerms([]); }
    finally { setLoading(false); }
  }, [product.id]);

  useEffect(() => { load(); }, [load]);

  async function handleAdd() {
    if (!form.permissionKey || !form.name) {
      toast({ title: "Key and name are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/admin/products/${product.id}/permissions`, {
        method: "POST",
        body: JSON.stringify(form),
      });
      await load();
      setShowForm(false);
      setForm({ permissionKey: "", name: "", description: "", category: "general", isDefault: true });
      toast({ title: "Permission added" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally { setSaving(false); }
  }

  async function handleDelete(key: string) {
    try {
      await apiFetch(`/admin/products/${product.id}/permissions/${key}`, { method: "DELETE" });
      await load();
      toast({ title: "Permission removed" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    }
  }

  // Group by category
  const grouped = perms.reduce<Record<string, ProductPermission[]>>((acc, p) => {
    (acc[p.category] ??= []).push(p);
    return acc;
  }, {});

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Declare product-scoped permissions. These can be granted/denied per user.
        </p>
        <Button size="sm" onClick={() => setShowForm(true)} className="gap-1.5">
          <Plus size={14} />
          Add Permission
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 gap-2 text-muted-foreground">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Loading...</span>
        </div>
      ) : perms.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No permissions declared yet.
        </div>
      ) : (
        Object.entries(grouped).map(([cat, items]) => (
          <div key={cat} className="space-y-2">
            <h3 className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">{cat}</h3>
            <div className="rounded-lg border overflow-hidden">
              <table className="w-full text-sm">
                <tbody>
                  {items.map((p) => (
                    <tr key={p.id} className="border-b last:border-0 hover:bg-muted/10">
                      <td className="px-4 py-2.5"><code className="text-xs bg-muted px-1.5 py-0.5 rounded">{p.permissionKey}</code></td>
                      <td className="px-4 py-2.5 font-medium">{p.name}</td>
                      <td className="px-4 py-2.5 text-muted-foreground text-xs">{p.description || "---"}</td>
                      <td className="px-4 py-2.5 text-center">
                        <Badge variant={p.isDefault ? "default" : "outline"} className="text-[10px]">
                          {p.isDefault ? "Default" : "Opt-in"}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(p.permissionKey)}>
                          <Trash2 size={13} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}

      <Sheet open={showForm} onOpenChange={setShowForm}>
        <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0"><SheetTitle>Add Permission</SheetTitle></SheetHeader>
          <div className="grid gap-3 py-2">
            <div className="space-y-1.5">
              <Label>Permission Key</Label>
              <Input value={form.permissionKey} onChange={(e) => setForm((f) => ({ ...f, permissionKey: e.target.value }))} placeholder={`${product.slug}:resource:action`} className="font-mono" />
              <p className="text-[11px] text-muted-foreground">Format: product:resource:action (e.g. crm:contacts:read)</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Display Name</Label>
                <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Read Contacts" />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Input value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} placeholder="general" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={form.isDefault} onCheckedChange={(v) => setForm((f) => ({ ...f, isDefault: v }))} />
              <Label>Granted by default</Label>
            </div>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={handleAdd} disabled={saving} className="gap-1.5">
              {saving && <Loader2 size={13} className="animate-spin" />}
              Add
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ── Agencies Tab ─────────────────────────────────────────────────────────────

function AgenciesTab({ product }: { product: ProductDetail }) {
  const { toast } = useToast();
  const [agencies, setAgencies] = useState<AgencyAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const allAgencies = await apiFetch<Array<{ id: number; slug: string; name: string }>>("/admin/agencies");
        // For each agency, check if this product is assigned
        const withStatus = await Promise.all(
          allAgencies.map(async (a) => {
            try {
              const prods = await apiFetch<Array<{ id: number; assigned: boolean; isEnabled: boolean; assignmentId: number | null }>>(
                `/admin/agencies/${a.id}/products`,
              );
              const match = prods.find((p) => p.id === product.id);
              return {
                ...a,
                assigned: match?.assigned ?? false,
                isEnabled: match?.isEnabled ?? false,
                assignmentId: match?.assignmentId ?? null,
              };
            } catch {
              return { ...a, assigned: false, isEnabled: false, assignmentId: null };
            }
          }),
        );
        setAgencies(withStatus);
      } catch {
        setAgencies([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [product.id]);

  async function toggleAssignment(agency: AgencyAssignment) {
    setSavingId(agency.id);
    try {
      if (agency.assigned) {
        await apiFetch(`/admin/agencies/${agency.id}/products/${product.id}`, {
          method: "PUT",
          body: JSON.stringify({ isEnabled: !agency.isEnabled }),
        });
        setAgencies((as) =>
          as.map((a) => (a.id === agency.id ? { ...a, isEnabled: !a.isEnabled } : a)),
        );
      } else {
        await apiFetch(`/admin/agencies/${agency.id}/products/${product.id}`, {
          method: "PUT",
          body: JSON.stringify({ isEnabled: true }),
        });
        setAgencies((as) =>
          as.map((a) => (a.id === agency.id ? { ...a, assigned: true, isEnabled: true } : a)),
        );
      }
      toast({ title: "Assignment updated" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setSavingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 gap-2 text-muted-foreground">
        <Loader2 size={16} className="animate-spin" />
        <span className="text-sm">Loading agencies...</span>
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <p className="text-sm text-muted-foreground mb-4">
        Toggle product access for each agency. When enabled, the agency's users can access this product.
      </p>
      {agencies.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No agencies exist yet.
        </div>
      ) : (
        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">Agency</th>
                <th className="px-4 py-2.5 text-center text-xs font-medium text-muted-foreground">Assigned</th>
                <th className="px-4 py-2.5 text-center text-xs font-medium text-muted-foreground">Enabled</th>
              </tr>
            </thead>
            <tbody>
              {agencies.map((a) => (
                <tr key={a.id} className="border-b last:border-0 hover:bg-muted/10">
                  <td className="px-4 py-3">
                    <div className="font-medium">{a.name}</div>
                    <code className="text-[10px] text-muted-foreground">{a.slug}</code>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge variant={a.assigned ? "default" : "outline"} className="text-[10px]">
                      {a.assigned ? "Yes" : "No"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Switch
                      checked={a.assigned && a.isEnabled}
                      disabled={savingId === a.id}
                      onCheckedChange={() => toggleAssignment(a)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Status Tab ───────────────────────────────────────────────────────────────

function StatusTab({ product }: { product: ProductDetail }) {
  return (
    <div className="max-w-2xl space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-lg border p-4 text-center">
          <p className="text-2xl font-bold">{product.assignedAgencyCount}</p>
          <p className="text-xs text-muted-foreground mt-1">Assigned Agencies</p>
        </div>
        <div className="rounded-lg border p-4 text-center">
          <p className="text-2xl font-bold">{product.permissionCount}</p>
          <p className="text-xs text-muted-foreground mt-1">Permissions Declared</p>
        </div>
        <div className="rounded-lg border p-4 text-center">
          <p className="text-2xl font-bold">{product.defaultModules.length}</p>
          <p className="text-xs text-muted-foreground mt-1">Modules Defined</p>
        </div>
      </div>

      <Separator />

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">Product Info</h3>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <span className="text-muted-foreground">Slug:</span>{" "}
            <code className="bg-muted px-1.5 py-0.5 rounded text-xs">{product.slug}</code>
          </div>
          <div>
            <span className="text-muted-foreground">Category:</span>{" "}
            <Badge variant="secondary" className="text-xs">{product.category}</Badge>
          </div>
          <div>
            <span className="text-muted-foreground">Status:</span>{" "}
            <Badge variant={product.isActive ? "default" : "destructive"} className="text-xs">
              {product.isActive ? "Active" : "Inactive"}
            </Badge>
          </div>
          <div>
            <span className="text-muted-foreground">Sort Order:</span> {product.sortOrder}
          </div>
        </div>
      </div>

      {product.requiredProducts.length > 0 && (
        <>
          <Separator />
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Required Products</h3>
            <div className="flex gap-2">
              {product.requiredProducts.map((slug) => (
                <Badge key={slug} variant="outline">{slug}</Badge>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export function AdminProductDetail({ productId }: { productId: number }) {
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        setProduct(await apiFetch<ProductDetail>(`/admin/products/${productId}`));
      } catch {
        setProduct(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [productId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground">
        <Loader2 size={16} className="animate-spin" />
        <span className="text-sm">Loading product...</span>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="text-center py-16">
        <p className="text-sm text-muted-foreground">Product not found.</p>
        <Link href="/admin/manage-products" className="text-sm text-primary mt-2 inline-block">
          Back to Products
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link href="/admin/manage-products" className="text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft size={18} />
        </Link>
        <div className="flex items-center gap-3">
          <div
            className="h-10 w-10 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: product.color + "20" }}
          >
            <Package size={20} style={{ color: product.color }} />
          </div>
          <div>
            <h1 className="text-xl font-bold">{product.name}</h1>
            <p className="text-sm text-muted-foreground">{product.description || product.slug}</p>
          </div>
        </div>
        <Badge
          variant={product.isActive ? "default" : "destructive"}
          className="ml-auto"
        >
          {product.isActive ? "Active" : "Inactive"}
        </Badge>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="mb-6">
          <TabsTrigger value="overview" className="gap-1.5">
            <Settings size={13} />
            Overview
          </TabsTrigger>
          <TabsTrigger value="modules" className="gap-1.5">
            <Package size={13} />
            Modules
          </TabsTrigger>
          <TabsTrigger value="permissions" className="gap-1.5">
            <Shield size={13} />
            Permissions
          </TabsTrigger>
          <TabsTrigger value="agencies" className="gap-1.5">
            <Building2 size={13} />
            Agencies
          </TabsTrigger>
          <TabsTrigger value="status" className="gap-1.5">
            <BarChart3 size={13} />
            Status
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab product={product} onUpdate={setProduct} />
        </TabsContent>
        <TabsContent value="modules">
          <ModulesTab product={product} onUpdate={setProduct} />
        </TabsContent>
        <TabsContent value="permissions">
          <PermissionsTab product={product} />
        </TabsContent>
        <TabsContent value="agencies">
          <AgenciesTab product={product} />
        </TabsContent>
        <TabsContent value="status">
          <StatusTab product={product} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
