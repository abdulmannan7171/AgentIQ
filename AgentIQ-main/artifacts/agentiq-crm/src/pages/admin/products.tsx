/**
 * Admin Products page — /admin/products
 *
 * Two-tab layout:
 *   1. Catalog — full CRUD for the products table
 *   2. Agency Access — assign / revoke products per agency
 */

import { useState, useEffect, useCallback } from "react";
import { Link } from "wouter";
import {
  Plus,
  Trash2,
  Loader2,
  Search,
  ToggleLeft,
  ToggleRight,
  GripVertical,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthProvider";
import type { Product, ProductWithAssignment } from "@/products/productRegistry";

// ── Local types ───────────────────────────────────────────────────────────────

interface Agency {
  id: number;
  name: string;
  slug: string;
  status: string;
}

// ── Catalog tab ───────────────────────────────────────────────────────────────

function CatalogTab({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setProducts(await apiFetch<Product[]>("/admin/products"));
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/admin/products/${deleteTarget.id}`, { method: "DELETE" });
      setProducts((ps) => ps.filter((p) => p.id !== deleteTarget.id));
      toast({ title: "Product deleted" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  async function toggleActive(p: Product) {
    try {
      const updated = await apiFetch<Product>(`/admin/products/${p.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !p.isActive }),
      });
      setProducts((ps) => ps.map((x) => (x.id === updated.id ? updated : x)));
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    }
  }

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.slug.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <>
      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-5">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder="Search products…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>
        {isSuperAdmin && (
          <Link href="/admin/manage-products/new">
            <Button size="sm" className="gap-1.5">
              <Plus size={14} />
              New product
            </Button>
          </Link>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Loading…</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          {search ? "No products match your search." : (
            <div className="space-y-3">
              <p>No products yet.</p>
              {isSuperAdmin && (
                <Link href="/admin/manage-products/new">
                  <Button size="sm" variant="outline" className="gap-1.5">
                    <Plus size={14} />
                    Create the first product
                  </Button>
                </Link>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs w-6">
                  <GripVertical size={12} />
                </th>
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs">Name</th>
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs">Slug</th>
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs">Category</th>
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs">Modules</th>
                <th className="px-4 py-2.5 text-center font-medium text-muted-foreground text-xs">Order</th>
                <th className="px-4 py-2.5 text-center font-medium text-muted-foreground text-xs">Active</th>
                {isSuperAdmin && (
                  <th className="px-4 py-2.5 text-right font-medium text-muted-foreground text-xs">Actions</th>
                )}
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, idx) => (
                <tr
                  key={p.id}
                  className={`border-b border-border last:border-0 transition-colors hover:bg-muted/20 ${idx % 2 === 0 ? "" : "bg-muted/5"}`}
                >
                  <td className="px-4 py-3 text-muted-foreground/40 cursor-grab">
                    <GripVertical size={14} />
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/manage-products/${p.id}`}
                      className="flex items-center gap-2.5 group"
                    >
                      <div
                        className="h-6 w-6 rounded-md shrink-0"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="font-medium text-foreground group-hover:text-primary transition-colors">
                        {p.name}
                      </span>
                      <ExternalLink size={12} className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <code className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                      {p.slug}
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary" className="text-[10px] py-0 px-1.5 capitalize">
                      {p.category ?? "core"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {p.modules.slice(0, 3).map((m) => (
                        <Badge key={m} variant="secondary" className="text-[10px] py-0 px-1.5 capitalize">
                          {m}
                        </Badge>
                      ))}
                      {p.modules.length > 3 && (
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                          +{p.modules.length - 3}
                        </Badge>
                      )}
                      {p.modules.length === 0 && (
                        <span className="text-xs text-muted-foreground">---</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center text-xs text-muted-foreground">
                    {p.sortOrder}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {isSuperAdmin ? (
                      <button
                        onClick={() => toggleActive(p)}
                        className="inline-flex"
                        title={p.isActive ? "Deactivate" : "Activate"}
                      >
                        {p.isActive ? (
                          <ToggleRight size={20} className="text-emerald-500" />
                        ) : (
                          <ToggleLeft size={20} className="text-muted-foreground" />
                        )}
                      </button>
                    ) : (
                      p.isActive ? (
                        <ToggleRight size={20} className="text-emerald-500" />
                      ) : (
                        <ToggleLeft size={20} className="text-muted-foreground" />
                      )
                    )}
                  </td>
                  {isSuperAdmin && (
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link href={`/admin/manage-products/${p.id}`}>
                          <Button variant="ghost" size="icon" className="h-7 w-7" title="Manage product">
                            <ExternalLink size={13} />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget(p)}
                        >
                          <Trash2 size={13} />
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the product and all agency assignments for it. This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 gap-1.5"
            >
              {deleting && <Loader2 size={13} className="animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ── Agency Access tab ─────────────────────────────────────────────────────────

function AgencyAccessTab() {
  const { toast } = useToast();
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [agenciesLoading, setAgenciesLoading] = useState(true);
  const [selectedAgencyId, setSelectedAgencyId] = useState<string>("");

  const [assignments, setAssignments] = useState<ProductWithAssignment[]>([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);

  // Load agencies
  useEffect(() => {
    (async () => {
      try {
        setAgencies(await apiFetch<Agency[]>("/admin/agencies"));
      } catch {
        setAgencies([]);
      } finally {
        setAgenciesLoading(false);
      }
    })();
  }, []);

  // Load assignments when agency changes
  const loadAssignments = useCallback(async (agencyId: string) => {
    if (!agencyId) return;
    setAssignmentsLoading(true);
    try {
      setAssignments(
        await apiFetch<ProductWithAssignment[]>(`/admin/agencies/${agencyId}/products`),
      );
    } catch {
      setAssignments([]);
    } finally {
      setAssignmentsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedAgencyId) loadAssignments(selectedAgencyId);
  }, [selectedAgencyId, loadAssignments]);

  async function toggleAssignment(product: ProductWithAssignment) {
    if (!selectedAgencyId) return;
    setSavingId(product.id);
    try {
      if (product.assigned) {
        // Toggle enabled flag
        const updated = await apiFetch<{ isEnabled: boolean }>(
          `/admin/agencies/${selectedAgencyId}/products/${product.id}`,
          {
            method: "PUT",
            body: JSON.stringify({ isEnabled: !product.isEnabled }),
          },
        );
        setAssignments((as) =>
          as.map((a) =>
            a.id === product.id ? { ...a, isEnabled: updated.isEnabled } : a,
          ),
        );
      } else {
        // Assign product
        await apiFetch(`/admin/agencies/${selectedAgencyId}/products/${product.id}`, {
          method: "PUT",
          body: JSON.stringify({ isEnabled: true }),
        });
        setAssignments((as) =>
          as.map((a) =>
            a.id === product.id ? { ...a, assigned: true, isEnabled: true } : a,
          ),
        );
      }
      toast({ title: "Access updated" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setSavingId(null);
    }
  }

  async function removeAssignment(product: ProductWithAssignment) {
    if (!selectedAgencyId || !product.assigned) return;
    setSavingId(product.id);
    try {
      await apiFetch(
        `/admin/agencies/${selectedAgencyId}/products/${product.id}`,
        { method: "DELETE" },
      );
      setAssignments((as) =>
        as.map((a) =>
          a.id === product.id
            ? { ...a, assigned: false, isEnabled: false, assignmentId: null }
            : a,
        ),
      );
      toast({ title: "Access removed" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Agency picker */}
      <div className="flex items-end gap-4">
        <div className="space-y-1.5 min-w-64">
          <Label>Agency</Label>
          {agenciesLoading ? (
            <div className="h-9 flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 size={14} className="animate-spin" /> Loading agencies…
            </div>
          ) : (
            <Select value={selectedAgencyId} onValueChange={setSelectedAgencyId}>
              <SelectTrigger className="h-9">
                <SelectValue placeholder="Select an agency…" />
              </SelectTrigger>
              <SelectContent>
                {agencies.map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        {selectedAgencyId && (
          <p className="text-xs text-muted-foreground pb-1.5">
            Toggle to grant or revoke product access for this agency's users.
          </p>
        )}
      </div>

      <Separator />

      {/* Product assignment matrix */}
      {!selectedAgencyId ? (
        <div className="py-10 text-center text-sm text-muted-foreground">
          Select an agency above to manage its product access.
        </div>
      ) : assignmentsLoading ? (
        <div className="flex items-center justify-center py-12 gap-2 text-muted-foreground">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Loading…</span>
        </div>
      ) : assignments.length === 0 ? (
        <div className="py-10 text-center text-sm text-muted-foreground">
          No products in the catalog yet.
        </div>
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs">
                  Product
                </th>
                <th className="px-4 py-2.5 text-left font-medium text-muted-foreground text-xs">
                  Modules
                </th>
                <th className="px-4 py-2.5 text-center font-medium text-muted-foreground text-xs">
                  Assigned
                </th>
                <th className="px-4 py-2.5 text-center font-medium text-muted-foreground text-xs">
                  Enabled
                </th>
                <th className="px-4 py-2.5 text-right font-medium text-muted-foreground text-xs">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((p) => (
                <tr
                  key={p.id}
                  className="border-b border-border last:border-0 hover:bg-muted/10 transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="h-5 w-5 rounded shrink-0"
                        style={{ backgroundColor: p.color }}
                      />
                      <div>
                        <div className="font-medium text-foreground">{p.name}</div>
                        <code className="text-[10px] text-muted-foreground">{p.slug}</code>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {p.modules.slice(0, 3).map((m) => (
                        <Badge key={m} variant="secondary" className="text-[10px] py-0 px-1 capitalize">
                          {m}
                        </Badge>
                      ))}
                      {p.modules.length > 3 && (
                        <span className="text-[10px] text-muted-foreground">
                          +{p.modules.length - 3} more
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {p.assigned ? (
                      <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 text-[10px]">
                        Yes
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] text-muted-foreground">
                        No
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Switch
                      checked={p.assigned && p.isEnabled}
                      disabled={savingId === p.id}
                      onCheckedChange={() => toggleAssignment(p)}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {p.assigned && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs text-destructive hover:text-destructive gap-1"
                        disabled={savingId === p.id}
                        onClick={() => removeAssignment(p)}
                      >
                        {savingId === p.id ? (
                          <Loader2 size={11} className="animate-spin" />
                        ) : (
                          <Trash2 size={11} />
                        )}
                        Remove
                      </Button>
                    )}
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

// ── Page ──────────────────────────────────────────────────────────────────────

export function AdminProducts() {
  const { isSuperAdmin } = useAuth();

  return (
    <div className="max-w-5xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-foreground">Products</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isSuperAdmin
            ? "Manage the product catalog and control which agencies have access to each product."
            : "View the product catalog available on this platform."}
        </p>
      </div>

      <Tabs defaultValue="catalog">
        <TabsList className="mb-5">
          <TabsTrigger value="catalog">Catalog</TabsTrigger>
          {isSuperAdmin && <TabsTrigger value="access">Agency Access</TabsTrigger>}
        </TabsList>

        <TabsContent value="catalog">
          <CatalogTab isSuperAdmin={isSuperAdmin} />
        </TabsContent>

        {isSuperAdmin && (
          <TabsContent value="access">
            <AgencyAccessTab />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
