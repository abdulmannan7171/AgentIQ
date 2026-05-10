/**
 * CreateProduct — /admin/manage-products/new
 *
 * Full-page form for creating a new product with comprehensive settings:
 *   - Basic Info (name, slug, description)
 *   - Appearance (icon, accent color)
 *   - Classification (category, sort order, required products)
 *   - Modules (define default modules inline)
 *   - Settings (active status)
 */

import { useState, useCallback, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  Loader2,
  Plus,
  Trash2,
  Save,
  Box,
  Palette,
  Tags,
  Puzzle,
  Settings,
  Eye,
  ChevronDown,
  ChevronUp,
  GripVertical,
} from "lucide-react";
import * as LucideIcons from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "react-toastify";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

// ── Types ────────────────────────────────────────────────────────────────────

interface ModuleEntry {
  slug: string;
  name: string;
  description: string;
  icon: string;
  isDefault: boolean;
  requiredModules: string[];
}

interface ProductForm {
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  category: "core" | "addon" | "integration";
  sortOrder: number;
  isActive: boolean;
  requiredProducts: string[];
  defaultModules: ModuleEntry[];
}

const BLANK_FORM: ProductForm = {
  name: "",
  slug: "",
  description: "",
  icon: "box",
  color: "#6366f1",
  category: "core",
  sortOrder: 0,
  isActive: true,
  requiredProducts: [],
  defaultModules: [],
};

const CATEGORY_OPTIONS = [
  { value: "core", label: "Core", description: "Primary platform product" },
  { value: "addon", label: "Add-on", description: "Optional add-on to a core product" },
  { value: "integration", label: "Integration", description: "Third-party integration module" },
] as const;

const PRESET_COLORS = [
  "#6366f1", // Indigo
  "#8b5cf6", // Violet
  "#ec4899", // Pink
  "#ef4444", // Red
  "#f97316", // Orange
  "#eab308", // Yellow
  "#22c55e", // Green
  "#14b8a6", // Teal
  "#06b6d4", // Cyan
  "#3b82f6", // Blue
  "#6b7280", // Gray
  "#000000", // Black
];

/** Resolve a Lucide icon by kebab-case name string. */
function getIcon(name: string): LucideIcon {
  const pascal = name
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  const icon = (LucideIcons as Record<string, unknown>)[pascal] as LucideIcon | undefined;
  return icon ?? LucideIcons.Box;
}

// ── Section wrapper ──────────────────────────────────────────────────────────

function FormSection({
  icon: Icon,
  title,
  description,
  children,
  defaultOpen = true,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-lg border border-border bg-card">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between w-full px-5 py-4 text-left"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4 text-muted-foreground" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        )}
      </button>
      {open && (
        <div className="px-5 pb-5 pt-1">
          <Separator className="mb-4" />
          {children}
        </div>
      )}
    </div>
  );
}

// ── Module inline editor ─────────────────────────────────────────────────────

function ModuleEditor({
  modules,
  onChange,
}: {
  modules: ModuleEntry[];
  onChange: (modules: ModuleEntry[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<ModuleEntry>({
    slug: "",
    name: "",
    description: "",
    icon: "box",
    isDefault: true,
    requiredModules: [],
  });

  function handleAdd() {
    if (!draft.slug.trim() || !draft.name.trim()) return;
    // Auto-generate slug from name if empty
    const finalSlug = draft.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    onChange([...modules, { ...draft, slug: finalSlug }]);
    setDraft({ slug: "", name: "", description: "", icon: "box", isDefault: true, requiredModules: [] });
    setAdding(false);
  }

  function handleRemove(index: number) {
    onChange(modules.filter((_, i) => i !== index));
  }

  function handleNameChange(val: string) {
    const autoSlug = val.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    setDraft((d) => ({ ...d, name: val, slug: d.slug === "" || d.slug === autoSlugFromPrev(d.name) ? autoSlug : d.slug }));
  }

  function autoSlugFromPrev(name: string) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  }

  return (
    <div className="space-y-3">
      {modules.length > 0 && (
        <div className="rounded-md border overflow-hidden">
          {modules.map((m, i) => {
            const ModIcon = getIcon(m.icon);
            return (
              <div
                key={i}
                className="flex items-center gap-3 px-3 py-2.5 border-b last:border-0 hover:bg-muted/30 transition-colors"
              >
                <GripVertical className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0" />
                <ModIcon className="w-4 h-4 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{m.name}</span>
                    <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded text-muted-foreground">{m.slug}</code>
                  </div>
                  {m.description && (
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{m.description}</p>
                  )}
                </div>
                <Badge variant={m.isDefault ? "default" : "outline"} className="text-[10px] shrink-0">
                  {m.isDefault ? "Default ON" : "Opt-in"}
                </Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive hover:text-destructive shrink-0"
                  onClick={() => handleRemove(i)}
                >
                  <Trash2 size={13} />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {adding ? (
        <div className="rounded-md border border-dashed p-4 space-y-3 bg-muted/5">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Module Name *</Label>
              <Input
                value={draft.name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Inventory"
                className="h-8 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Slug *</Label>
              <Input
                value={draft.slug}
                onChange={(e) => setDraft((d) => ({ ...d, slug: e.target.value }))}
                placeholder="e.g. inventory"
                className="h-8 text-sm font-mono"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Description</Label>
            <Input
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
              placeholder="Short description of what this module provides"
              className="h-8 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Icon (Lucide name)</Label>
              <div className="flex items-center gap-2">
                {(() => {
                  const DraftIcon = getIcon(draft.icon);
                  return <DraftIcon className="w-4 h-4 text-muted-foreground shrink-0" />;
                })()}
                <Input
                  value={draft.icon}
                  onChange={(e) => setDraft((d) => ({ ...d, icon: e.target.value }))}
                  placeholder="box"
                  className="h-8 text-sm font-mono"
                />
              </div>
            </div>
            <div className="flex items-end gap-2 pb-0.5">
              <Switch
                checked={draft.isDefault}
                onCheckedChange={(v) => setDraft((d) => ({ ...d, isDefault: v }))}
              />
              <Label className="text-xs cursor-pointer">Enabled by default</Label>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Button size="sm" onClick={handleAdd} disabled={!draft.slug.trim() || !draft.name.trim()} className="h-7 text-xs gap-1">
              <Plus size={12} />
              Add Module
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)} className="h-7 text-xs">
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setAdding(true)}
          className="gap-1.5 text-xs"
        >
          <Plus size={13} />
          Add Module
        </Button>
      )}
    </div>
  );
}

// ── Live Preview ─────────────────────────────────────────────────────────────

function ProductPreview({ form }: { form: ProductForm }) {
  const PreviewIcon = getIcon(form.icon);

  return (
    <div className="rounded-lg border border-border p-4 space-y-4 bg-card sticky top-6">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">
        <Eye className="w-3.5 h-3.5" />
        Preview
      </div>

      {/* Product tile preview */}
      <div className="rounded-lg border border-border p-4 bg-background">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: form.color + "15" }}
          >
            <PreviewIcon className="w-5 h-5" style={{ color: form.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-semibold truncate">
              {form.name || "Product Name"}
            </h4>
            <p className="text-xs text-muted-foreground truncate">
              {form.description || "Product description"}
            </p>
          </div>
        </div>
      </div>

      {/* Meta */}
      <div className="space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Slug</span>
          <code className="bg-muted px-1.5 py-0.5 rounded">{form.slug || "---"}</code>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Category</span>
          <Badge variant="secondary" className="text-[10px] capitalize">{form.category}</Badge>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Status</span>
          <Badge variant={form.isActive ? "default" : "destructive"} className="text-[10px]">
            {form.isActive ? "Active" : "Inactive"}
          </Badge>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Modules</span>
          <span>{form.defaultModules.length}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Sort Order</span>
          <span>{form.sortOrder}</span>
        </div>
        {form.requiredProducts.length > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Prerequisites</span>
            <div className="flex gap-1">
              {form.requiredProducts.map((p) => (
                <Badge key={p} variant="outline" className="text-[10px]">{p}</Badge>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sidebar preview */}
      {form.defaultModules.length > 0 && (
        <>
          <Separator />
          <div className="space-y-1">
            <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              Module Nav Preview
            </span>
            {form.defaultModules.map((m) => {
              const MIcon = getIcon(m.icon);
              return (
                <div key={m.slug} className="flex items-center gap-2 px-2 py-1.5 rounded-md text-xs text-muted-foreground">
                  <MIcon className="w-3.5 h-3.5" />
                  {m.name}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export function CreateProductPage() {
  const [, setLocation] = useLocation();
  const [form, setForm] = useState<ProductForm>(BLANK_FORM);
  const [saving, setSaving] = useState(false);
  const [reqProductInput, setReqProductInput] = useState("");
  const [slugExists, setSlugExists] = useState(false);
  const [checkingSlug, setCheckingSlug] = useState(false);
  const slugCheckTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Fetch next sort order on mount
  useEffect(() => {
    apiFetch<{ nextSortOrder: number }>("/admin/products/next-sort-order")
      .then((data) => {
        setForm((f) => ({ ...f, sortOrder: data.nextSortOrder }));
      })
      .catch(() => {});
  }, []);

  // Debounced slug uniqueness check
  function checkSlugUniqueness(slug: string) {
    if (slugCheckTimer.current) clearTimeout(slugCheckTimer.current);
    if (!slug.trim()) {
      setSlugExists(false);
      return;
    }
    slugCheckTimer.current = setTimeout(async () => {
      setCheckingSlug(true);
      try {
        const data = await apiFetch<{ exists: boolean }>(
          `/admin/products/check-slug?slug=${encodeURIComponent(slug)}`,
        );
        setSlugExists(data.exists);
      } catch {
        setSlugExists(false);
      } finally {
        setCheckingSlug(false);
      }
    }, 400);
  }

  function setField<K extends keyof ProductForm>(key: K, val: ProductForm[K]) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  // Auto-generate slug from name
  function handleNameChange(val: string) {
    const generated = val.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    setForm((f) => {
      const prevAutoSlug = f.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const newSlug = f.slug === "" || f.slug === prevAutoSlug ? generated : f.slug;
      return { ...f, name: val, slug: newSlug };
    });
    checkSlugUniqueness(generated);
  }

  function addRequiredProduct() {
    const slug = reqProductInput.trim().toLowerCase();
    if (!slug || form.requiredProducts.includes(slug)) return;
    setField("requiredProducts", [...form.requiredProducts, slug]);
    setReqProductInput("");
  }

  function removeRequiredProduct(slug: string) {
    setField("requiredProducts", form.requiredProducts.filter((p) => p !== slug));
  }

  async function handleCreate() {
    if (!form.name.trim()) {
      toast.error("Product name is required");
      return;
    }
    if (!form.slug.trim()) {
      toast.error("Product slug is required");
      return;
    }
    if (!/^[a-z0-9-]+$/.test(form.slug)) {
      toast.error("Slug must be lowercase alphanumeric with hyphens only");
      return;
    }
    if (slugExists) {
      toast.warning(`The slug "${form.slug}" is already taken. Please choose a different one.`);
      return;
    }

    setSaving(true);
    try {
      const body = {
        slug: form.slug.trim(),
        name: form.name.trim(),
        description: form.description.trim(),
        icon: form.icon.trim() || "box",
        color: form.color,
        category: form.category,
        sortOrder: form.sortOrder,
        isActive: form.isActive,
        requiredProducts: form.requiredProducts,
        defaultModules: form.defaultModules,
        // Also populate legacy modules array from defaultModules
        modules: form.defaultModules.map((m) => m.slug),
      };

      const created = await apiFetch<{ id: number }>("/admin/products", {
        method: "POST",
        body: JSON.stringify(body),
      });

      toast.success(`"${form.name}" has been added to the catalog.`);
      setLocation(`/admin/manage-products/${created.id}`);
    } catch (e) {
      const msg = (e as Error).message;
      if (msg.includes("slug already exists")) {
        setSlugExists(true);
        toast.error(`The slug "${form.slug}" is already used by another product. Please choose a different one.`);
      } else {
        toast.error(msg || "Failed to create product. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/admin/manage-products"
          className="flex items-center justify-center w-8 h-8 rounded-md border border-border hover:bg-muted transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-foreground">Create Product</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Define a new product for the platform catalog
          </p>
        </div>
        <Button onClick={handleCreate} disabled={saving} className="gap-1.5">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Create Product
        </Button>
      </div>

      {/* Two-column layout: form + preview */}
      <div className="grid grid-cols-[1fr_280px] gap-6">
        {/* Left: form sections */}
        <div className="space-y-4">
          {/* Basic Info */}
          <FormSection
            icon={Box}
            title="Basic Information"
            description="Product identity and description"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cp-name">Product Name *</Label>
                  <Input
                    id="cp-name"
                    value={form.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. CRM, Point of Sale, Marketing Hub"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cp-slug">URL Slug *</Label>
                  <Input
                    id="cp-slug"
                    value={form.slug}
                    onChange={(e) => {
                      const val = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
                      setField("slug", val);
                      checkSlugUniqueness(val);
                    }}
                    placeholder="e.g. crm, pos, marketing"
                    className={cn("font-mono text-sm", slugExists && "border-destructive focus-visible:ring-destructive")}
                  />
                  {slugExists ? (
                    <p className="text-[11px] text-destructive font-medium">
                      This slug is already taken. Please choose a different one.
                    </p>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">
                      Used in URLs: /products/{form.slug || "slug"}
                    </p>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-desc">Description</Label>
                <Textarea
                  id="cp-desc"
                  value={form.description}
                  onChange={(e) => setField("description", e.target.value)}
                  placeholder="Short description shown on the product tile and catalog"
                  rows={3}
                  className="resize-none"
                />
              </div>
            </div>
          </FormSection>

          {/* Appearance */}
          <FormSection
            icon={Palette}
            title="Appearance"
            description="Icon and accent color used across the UI"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cp-icon">Icon</Label>
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center border border-border shrink-0"
                      style={{ backgroundColor: form.color + "15" }}
                    >
                      {(() => {
                        const PreviewIcon = getIcon(form.icon);
                        return <PreviewIcon className="w-5 h-5" style={{ color: form.color }} />;
                      })()}
                    </div>
                    <Input
                      id="cp-icon"
                      value={form.icon}
                      onChange={(e) => setField("icon", e.target.value)}
                      placeholder="box"
                      className="font-mono text-sm"
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Lucide icon name in kebab-case (e.g. shopping-cart, users, bar-chart-3)
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>Accent Color</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.color}
                      onChange={(e) => setField("color", e.target.value)}
                      className="h-9 w-14 cursor-pointer rounded-md border border-border p-0.5 bg-transparent"
                    />
                    <Input
                      value={form.color}
                      onChange={(e) => setField("color", e.target.value)}
                      placeholder="#6366f1"
                      className="font-mono text-sm"
                    />
                  </div>
                  <div className="flex gap-1.5 mt-2">
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        onClick={() => setField("color", c)}
                        className={cn(
                          "w-6 h-6 rounded-full border-2 transition-all",
                          form.color === c ? "border-foreground scale-110" : "border-transparent hover:scale-110",
                        )}
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </FormSection>

          {/* Classification */}
          <FormSection
            icon={Tags}
            title="Classification"
            description="Category, ordering, and product dependencies"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Category *</Label>
                  <Select
                    value={form.category}
                    onValueChange={(v) => setField("category", v as ProductForm["category"])}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORY_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          <div>
                            <span>{opt.label}</span>
                            <span className="ml-2 text-[10px] text-muted-foreground">{opt.description}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cp-order">Sort Order</Label>
                  <Input
                    id="cp-order"
                    type="number"
                    min={0}
                    value={form.sortOrder}
                    onChange={(e) => setField("sortOrder", parseInt(e.target.value) || 0)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Auto-assigned to next position. Lower numbers appear first.
                  </p>
                </div>
                <div className="flex items-end gap-2 pb-5">
                  <Switch
                    id="cp-active"
                    checked={form.isActive}
                    onCheckedChange={(v) => setField("isActive", v)}
                  />
                  <Label htmlFor="cp-active" className="cursor-pointer text-sm">
                    Active
                  </Label>
                  <p className="text-[11px] text-muted-foreground ml-1">
                    (visible in catalog)
                  </p>
                </div>
              </div>

              {/* Required Products */}
              <div className="space-y-2">
                <Label>Required Products (Prerequisites)</Label>
                <p className="text-[11px] text-muted-foreground">
                  Agencies must have these products assigned before this one can be enabled
                </p>
                <div className="flex items-center gap-2">
                  <Input
                    value={reqProductInput}
                    onChange={(e) => setReqProductInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addRequiredProduct(); } }}
                    placeholder="Product slug (e.g. crm)"
                    className="h-8 text-sm font-mono max-w-xs"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={addRequiredProduct}
                    disabled={!reqProductInput.trim()}
                    className="h-8 text-xs gap-1"
                  >
                    <Plus size={12} />
                    Add
                  </Button>
                </div>
                {form.requiredProducts.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {form.requiredProducts.map((slug) => (
                      <Badge key={slug} variant="secondary" className="gap-1 text-xs pr-1">
                        {slug}
                        <button
                          onClick={() => removeRequiredProduct(slug)}
                          className="ml-0.5 rounded-full hover:bg-destructive/20 p-0.5"
                        >
                          <Trash2 size={10} />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </FormSection>

          {/* Modules */}
          <FormSection
            icon={Puzzle}
            title="Default Modules"
            description="Define which modules this product offers. Modules can be individually toggled per agency."
          >
            <ModuleEditor
              modules={form.defaultModules}
              onChange={(mods) => setField("defaultModules", mods)}
            />
          </FormSection>
        </div>

        {/* Right: live preview */}
        <ProductPreview form={form} />
      </div>

      {/* Bottom action bar */}
      <div className="mt-6 pt-4 border-t border-border flex items-center justify-between">
        <Link
          href="/admin/manage-products"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          Cancel
        </Link>
        <Button onClick={handleCreate} disabled={saving} className="gap-1.5">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Create Product
        </Button>
      </div>
    </div>
  );
}
