import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus, Search, MoreHorizontal, Trash2, Edit3, Package, FileText,
  RefreshCw, DollarSign, CreditCard, TrendingUp, Users,
  CheckCircle2, Clock, AlertCircle, XCircle, Send, Check,
  Loader2, Ban, Play, Pause, Receipt,
} from "lucide-react";
import { format, isAfter } from "date-fns";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Product {
  id: number; accountId: number; name: string; description: string;
  type: "one_time" | "subscription" | "free"; price: number; currency: string;
  billingInterval?: string; stripePriceId?: string; stripeProductId?: string;
  taxEnabled: boolean; taxRate: number; isActive: boolean; imageUrl?: string;
  createdAt: string;
}

interface LineItem {
  id: string; name: string; description?: string; qty: number; unitPrice: number;
  taxRate?: number; total: number;
}

interface Invoice {
  id: number; accountId: number; invoiceNumber: string;
  contactId?: number; contactName: string; contactEmail?: string;
  lineItems: LineItem[]; subtotal: number; taxAmount: number;
  discountAmount: number; total: number; currency: string;
  status: "draft" | "sent" | "paid" | "overdue" | "void"; dueDate?: string;
  paidAt?: string; sentAt?: string; notes?: string;
  stripeInvoiceId?: string; paymentLink?: string; createdAt: string;
}

interface Subscription {
  id: number; accountId: number; contactId?: number;
  contactName: string; contactEmail?: string;
  productId?: number; productName: string;
  amount: number; currency: string; interval: string;
  status: "active" | "paused" | "cancelled" | "past_due";
  stripeSubscriptionId?: string; stripeCustomerId?: string;
  currentPeriodStart?: string; currentPeriodEnd?: string;
  cancelledAt?: string; pausedAt?: string; createdAt: string;
}

interface PaymentStats {
  totalRevenue: number; outstandingRevenue: number; mrr: number;
  activeSubscriptions: number; invoiceCount: number;
  paidInvoices: number; overdueInvoices: number;
}

interface Contact { id: number; name: string; email?: string; }

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n);
}

const INVOICE_STATUS: Record<string, { label: string; cls: string; icon: React.ElementType }> = {
  draft:   { label: "Draft",   cls: "bg-gray-100 text-gray-600 border-gray-200",    icon: FileText },
  sent:    { label: "Sent",    cls: "bg-blue-50 text-blue-700 border-blue-200",     icon: Send },
  paid:    { label: "Paid",    cls: "bg-green-50 text-green-700 border-green-200",  icon: CheckCircle2 },
  overdue: { label: "Overdue", cls: "bg-red-50 text-red-700 border-red-200",        icon: AlertCircle },
  void:    { label: "Void",    cls: "bg-gray-100 text-gray-400 border-gray-200",    icon: XCircle },
};

const SUB_STATUS: Record<string, { label: string; cls: string }> = {
  active:    { label: "Active",    cls: "bg-green-50 text-green-700 border-green-200" },
  paused:    { label: "Paused",    cls: "bg-amber-50 text-amber-700 border-amber-200" },
  cancelled: { label: "Cancelled", cls: "bg-gray-100 text-gray-500 border-gray-200" },
  past_due:  { label: "Past Due",  cls: "bg-red-50 text-red-700 border-red-200" },
};

function StatCard({ label, value, sub, icon: Icon, color }: { label: string; value: string; sub?: string; icon: React.ElementType; color: string }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
          {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// PRODUCTS TAB
// ─────────────────────────────────────────────────────────────────────────────

function ProductModal({ product, onClose, onSave }: { product: Product | null; onClose: () => void; onSave: (data: Partial<Product>) => void }) {
  const [form, setForm] = useState({
    name: product?.name ?? "",
    description: product?.description ?? "",
    type: product?.type ?? "one_time",
    price: String(product?.price ?? 0),
    currency: product?.currency ?? "USD",
    billingInterval: product?.billingInterval ?? "monthly",
    taxEnabled: product?.taxEnabled ?? false,
    taxRate: String(product?.taxRate ?? 0),
    stripePriceId: product?.stripePriceId ?? "",
    stripeProductId: product?.stripeProductId ?? "",
    isActive: product?.isActive ?? true,
  });
  const { toast } = useToast();
  const u = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = () => {
    if (!form.name.trim()) { toast({ title: "Name required", variant: "destructive" }); return; }
    onSave({
      name: form.name, description: form.description, type: form.type as any,
      price: parseFloat(form.price) || 0, currency: form.currency,
      billingInterval: form.type === "subscription" ? form.billingInterval : undefined,
      taxEnabled: form.taxEnabled, taxRate: parseFloat(form.taxRate) || 0,
      stripePriceId: form.stripePriceId || undefined, stripeProductId: form.stripeProductId || undefined,
      isActive: form.isActive,
    });
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent className="w-[480px] sm:max-w-[480px] flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle>{product ? "Edit Product" : "New Product"}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <Label>Product Name *</Label>
            <Input className="mt-1" value={form.name} onChange={e => u("name", e.target.value)} placeholder="e.g. Monthly Retainer" />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea className="mt-1 resize-none" rows={2} value={form.description} onChange={e => u("description", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Type</Label>
              <Select value={form.type} onValueChange={v => u("type", v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="one_time">One-Time</SelectItem>
                  <SelectItem value="subscription">Subscription</SelectItem>
                  <SelectItem value="free">Free</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Currency</Label>
              <Select value={form.currency} onValueChange={v => u("currency", v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["USD", "EUR", "GBP", "AED", "CAD", "AUD"].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          {form.type !== "free" && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Price</Label>
                <div className="relative mt-1">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                  <Input className="pl-7" type="number" min="0" step="0.01" value={form.price} onChange={e => u("price", e.target.value)} />
                </div>
              </div>
              {form.type === "subscription" && (
                <div>
                  <Label>Billing Interval</Label>
                  <Select value={form.billingInterval} onValueChange={v => u("billingInterval", v)}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="yearly">Yearly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
            <Checkbox checked={form.taxEnabled} onCheckedChange={v => u("taxEnabled", Boolean(v))} id="tax" />
            <label htmlFor="tax" className="text-sm text-gray-700 cursor-pointer flex-1">Enable Tax</label>
            {form.taxEnabled && (
              <div className="flex items-center gap-1">
                <Input className="w-16 h-7 text-sm text-right" type="number" min="0" max="100" value={form.taxRate} onChange={e => u("taxRate", e.target.value)} />
                <span className="text-sm text-gray-500">%</span>
              </div>
            )}
          </div>
          <div className="border-t border-gray-100 pt-3 space-y-3">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Stripe Integration (Optional)</p>
            <div>
              <Label className="text-xs">Stripe Product ID</Label>
              <Input className="mt-1 font-mono text-xs" placeholder="prod_xxxx" value={form.stripeProductId} onChange={e => u("stripeProductId", e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Stripe Price ID</Label>
              <Input className="mt-1 font-mono text-xs" placeholder="price_xxxx" value={form.stripePriceId} onChange={e => u("stripePriceId", e.target.value)} />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Checkbox checked={form.isActive} onCheckedChange={v => u("isActive", Boolean(v))} id="active" />
            <label htmlFor="active" className="text-sm text-gray-700 cursor-pointer">Active (visible for sale)</label>
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}>{product ? "Save Changes" : "Create Product"}</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ProductsTab({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<Product | null | "new">(null);
  const [filterType, setFilterType] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    try { setProducts(await apiFetch<Product[]>(`/accounts/${accountId}/payments/products`)); }
    catch { toast({ title: "Failed to load products", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { load(); }, [load]);

  const saveProduct = async (data: Partial<Product>) => {
    try {
      if (modal && modal !== "new") {
        const updated = await apiFetch<Product>(`/accounts/${accountId}/payments/products/${(modal as Product).id}`, { method: "PATCH", body: JSON.stringify(data) });
        setProducts(p => p.map(x => x.id === updated.id ? updated : x));
        toast({ title: "Product updated" });
      } else {
        const created = await apiFetch<Product>(`/accounts/${accountId}/payments/products`, { method: "POST", body: JSON.stringify(data) });
        setProducts(p => [created, ...p]);
        toast({ title: "Product created" });
      }
      setModal(null);
    } catch { toast({ title: "Failed to save", variant: "destructive" }); }
  };

  const deleteProduct = async (id: number) => {
    try {
      await apiFetch(`/accounts/${accountId}/payments/products/${id}`, { method: "DELETE" });
      setProducts(p => p.filter(x => x.id !== id));
      toast({ title: "Product deleted" });
    } catch { toast({ title: "Failed to delete", variant: "destructive" }); }
  };

  const TYPE_BADGE: Record<string, string> = {
    one_time:     "bg-blue-50 text-blue-700 border-blue-200",
    subscription: "bg-violet-50 text-violet-700 border-violet-200",
    free:         "bg-green-50 text-green-700 border-green-200",
  };
  const TYPE_LABEL: Record<string, string> = { one_time: "One-Time", subscription: "Subscription", free: "Free" };

  const filtered = products.filter(p => {
    if (filterType !== "all" && p.type !== filterType) return false;
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <Input className="pl-8 h-8 text-sm" placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="h-8 text-sm w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="one_time">One-Time</SelectItem>
            <SelectItem value="subscription">Subscription</SelectItem>
            <SelectItem value="free">Free</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" onClick={() => setModal("new")} className="h-8 ml-auto">
          <Plus className="w-4 h-4 mr-1.5" />New Product
        </Button>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center"><Package className="w-7 h-7 text-gray-400" /></div>
          <div>
            <p className="font-semibold text-gray-700">{search ? "No products match" : "No products yet"}</p>
            <p className="text-sm text-gray-500 mt-0.5">Create your first product to start invoicing</p>
          </div>
          <Button size="sm" onClick={() => setModal("new")}><Plus className="w-4 h-4 mr-1.5" />Create Product</Button>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                {["Product", "Type", "Price", "Tax", "Stripe", "Status", ""].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(p => (
                <tr key={p.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-gray-900">{p.name}</div>
                    {p.description && <div className="text-xs text-gray-400 mt-0.5 line-clamp-1">{p.description}</div>}
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge className={cn("text-[10px] border", TYPE_BADGE[p.type])}>{TYPE_LABEL[p.type]}</Badge>
                    {p.type === "subscription" && p.billingInterval && <div className="text-[10px] text-gray-400 mt-0.5 capitalize">{p.billingInterval}</div>}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-gray-800">{p.type === "free" ? "Free" : fmt(p.price, p.currency)}</td>
                  <td className="px-4 py-3.5 text-xs text-gray-500">{p.taxEnabled ? `${p.taxRate}%` : "—"}</td>
                  <td className="px-4 py-3.5">
                    {p.stripeProductId
                      ? <span className="text-[10px] font-mono text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">{p.stripeProductId.slice(0, 12)}…</span>
                      : <span className="text-xs text-gray-300">Not linked</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge className={cn("text-[10px] border", p.isActive ? "bg-green-50 text-green-700 border-green-200" : "bg-gray-100 text-gray-500 border-gray-200")}>
                      {p.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7"><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setModal(p)}><Edit3 className="w-4 h-4 mr-2" />Edit</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-red-600" onClick={() => deleteProduct(p.id)}><Trash2 className="w-4 h-4 mr-2" />Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modal !== null && <ProductModal product={modal === "new" ? null : modal as Product} onClose={() => setModal(null)} onSave={saveProduct} />}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// INVOICES TAB
// ─────────────────────────────────────────────────────────────────────────────

function newLineItem(): LineItem { return { id: Date.now().toString(), name: "", qty: 1, unitPrice: 0, taxRate: 0, total: 0 }; }

function InvoiceSheet({ invoice, accountId, onClose, onSave }: { invoice: Invoice | null; accountId: number; onClose: () => void; onSave: (data: Partial<Invoice>) => void }) {
  const { toast } = useToast();
  const [contactSearch, setContactSearch] = useState(invoice?.contactName ?? "");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [lineItems, setLineItems] = useState<LineItem[]>(invoice?.lineItems ?? [newLineItem()]);
  const [dueDate, setDueDate] = useState(invoice?.dueDate ?? "");
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  const [currency, setCurrency] = useState(invoice?.currency ?? "USD");
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => { apiFetch<Product[]>(`/accounts/${accountId}/payments/products`).then(setProducts).catch(() => {}); }, [accountId]);
  useEffect(() => {
    if (contactSearch.length < 2) { setContacts([]); return; }
    apiFetch<Contact[]>(`/accounts/${accountId}/contacts?search=${encodeURIComponent(contactSearch)}&limit=8`).then(setContacts).catch(() => {});
  }, [contactSearch, accountId]);

  const calcItem = (item: LineItem): LineItem => ({ ...item, total: item.qty * item.unitPrice });
  const updateItem = (id: string, k: keyof LineItem, v: any) => setLineItems(prev => prev.map(i => i.id === id ? calcItem({ ...i, [k]: v }) : i));
  const removeItem = (id: string) => setLineItems(prev => prev.filter(i => i.id !== id));
  const addProduct = (p: Product) => setLineItems(prev => [...prev, calcItem({ id: Date.now().toString(), name: p.name, description: p.description, qty: 1, unitPrice: p.price, taxRate: p.taxEnabled ? p.taxRate : 0, total: p.price })]);

  const subtotal = lineItems.reduce((s, i) => s + i.total, 0);
  const taxAmount = lineItems.reduce((s, i) => s + i.total * ((i.taxRate ?? 0) / 100), 0);
  const total = subtotal + taxAmount;

  const handleSave = () => {
    const name = selectedContact?.name ?? invoice?.contactName ?? contactSearch;
    if (!name.trim()) { toast({ title: "Contact name required", variant: "destructive" }); return; }
    if (!lineItems.length) { toast({ title: "Add at least one line item", variant: "destructive" }); return; }
    onSave({ contactId: selectedContact?.id ?? invoice?.contactId, contactName: name, contactEmail: selectedContact?.email ?? invoice?.contactEmail, lineItems, dueDate: dueDate || undefined, notes: notes || undefined, currency });
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent className="w-[600px] flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle>{invoice ? `Edit ${invoice.invoiceNumber}` : "New Invoice"}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Bill To *</Label>
            <div className="relative mt-1">
              <Input value={contactSearch} onChange={e => { setContactSearch(e.target.value); setSelectedContact(null); }} placeholder="Search contacts..." />
              {contacts.length > 0 && !selectedContact && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-10 overflow-hidden">
                  {contacts.map(c => (
                    <button key={c.id} className="w-full text-left px-3 py-2.5 hover:bg-gray-50 transition-colors text-sm"
                      onClick={() => { setSelectedContact(c); setContactSearch(c.name); setContacts([]); }}>
                      <div className="font-medium text-gray-900">{c.name}</div>
                      {c.email && <div className="text-xs text-gray-400">{c.email}</div>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Due Date</Label>
              <Input className="mt-1" type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Currency</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{["USD", "EUR", "GBP", "AED", "CAD", "AUD"].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Line Items</Label>
              <div className="flex gap-2">
                {products.length > 0 && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button size="sm" variant="outline" className="h-7 text-xs"><Package className="w-3 h-3 mr-1" />Add Product</Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="max-h-48 overflow-y-auto">
                      {products.filter(p => p.isActive && p.type !== "free").map(p => (
                        <DropdownMenuItem key={p.id} onClick={() => addProduct(p)}>
                          <span className="flex-1">{p.name}</span><span className="ml-3 text-gray-500">{fmt(p.price)}</span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setLineItems(p => [...p, newLineItem()])}>
                  <Plus className="w-3 h-3 mr-1" />Add Item
                </Button>
              </div>
            </div>
            <div className="space-y-2 border border-gray-200 rounded-xl overflow-hidden">
              <div className="grid grid-cols-[1fr_60px_90px_60px_28px] gap-2 px-3 py-2 bg-gray-50 text-[10px] font-semibold text-gray-500 uppercase tracking-wide border-b border-gray-200">
                <span>Item</span><span>Qty</span><span>Unit Price</span><span>Tax %</span><span />
              </div>
              {lineItems.map(item => (
                <div key={item.id} className="grid grid-cols-[1fr_60px_90px_60px_28px] gap-2 px-3 py-2 items-center">
                  <Input className="h-7 text-sm border-0 shadow-none p-0 focus-visible:ring-0 bg-transparent" placeholder="Item name" value={item.name} onChange={e => updateItem(item.id, "name", e.target.value)} />
                  <Input className="h-7 text-sm text-center" type="number" min="1" value={item.qty} onChange={e => updateItem(item.id, "qty", Number(e.target.value))} />
                  <div className="relative"><span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-gray-400">$</span>
                    <Input className="h-7 text-sm pl-5" type="number" min="0" step="0.01" value={item.unitPrice} onChange={e => updateItem(item.id, "unitPrice", Number(e.target.value))} />
                  </div>
                  <Input className="h-7 text-sm" type="number" min="0" max="100" value={item.taxRate ?? 0} onChange={e => updateItem(item.id, "taxRate", Number(e.target.value))} />
                  <button onClick={() => removeItem(item.id)} className="text-gray-300 hover:text-red-500 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
              {lineItems.length === 0 && <div className="px-3 py-6 text-center text-xs text-gray-400">No items yet</div>}
            </div>
            <div className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>{fmt(subtotal, currency)}</span></div>
              {taxAmount > 0 && <div className="flex justify-between text-gray-500"><span>Tax</span><span>{fmt(taxAmount, currency)}</span></div>}
              <div className="flex justify-between font-bold text-gray-900 border-t border-gray-200 pt-1.5 text-base"><span>Total</span><span>{fmt(total, currency)}</span></div>
            </div>
          </div>
          <div>
            <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Notes</Label>
            <Textarea className="mt-1 resize-none" rows={2} placeholder="Payment terms, thank you message..." value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
        </div>
        <div className="px-6 py-4 border-t flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}>{invoice ? "Save Changes" : "Create Invoice"}</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function InvoicesTab({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [sheet, setSheet] = useState<Invoice | null | "new">(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setInvoices(await apiFetch<Invoice[]>(`/accounts/${accountId}/payments/invoices`)); }
    catch { toast({ title: "Failed to load invoices", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { load(); }, [load]);

  const saveInvoice = async (data: Partial<Invoice>) => {
    try {
      if (sheet && sheet !== "new") {
        const updated = await apiFetch<Invoice>(`/accounts/${accountId}/payments/invoices/${(sheet as Invoice).id}`, { method: "PATCH", body: JSON.stringify(data) });
        setInvoices(p => p.map(x => x.id === updated.id ? updated : x));
        toast({ title: "Invoice updated" });
      } else {
        const created = await apiFetch<Invoice>(`/accounts/${accountId}/payments/invoices`, { method: "POST", body: JSON.stringify(data) });
        setInvoices(p => [created, ...p]);
        toast({ title: "Invoice created" });
      }
      setSheet(null);
    } catch { toast({ title: "Failed to save", variant: "destructive" }); }
  };

  const updateStatus = async (id: number, status: string) => {
    try {
      if (status === "sent") {
        const res = await apiFetch<{ invoice: Invoice }>(`/accounts/${accountId}/payments/invoices/${id}/send`, { method: "POST" });
        setInvoices(p => p.map(x => x.id === id ? res.invoice : x));
        toast({ title: "Invoice sent" });
      } else if (status === "paid") {
        const updated = await apiFetch<Invoice>(`/accounts/${accountId}/payments/invoices/${id}/mark-paid`, { method: "POST" });
        setInvoices(p => p.map(x => x.id === id ? updated : x));
        toast({ title: "Invoice marked as paid" });
      } else {
        const updated = await apiFetch<Invoice>(`/accounts/${accountId}/payments/invoices/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
        setInvoices(p => p.map(x => x.id === id ? updated : x));
      }
    } catch { toast({ title: "Action failed", variant: "destructive" }); }
  };

  const deleteInvoice = async (id: number) => {
    try {
      await apiFetch(`/accounts/${accountId}/payments/invoices/${id}`, { method: "DELETE" });
      setInvoices(p => p.filter(x => x.id !== id));
      toast({ title: "Invoice deleted" });
    } catch { toast({ title: "Failed to delete", variant: "destructive" }); }
  };

  const filtered = invoices.filter(inv => {
    if (filterStatus !== "all" && inv.status !== filterStatus) return false;
    if (search && !`${inv.invoiceNumber} ${inv.contactName}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <Input className="pl-8 h-8 text-sm" placeholder="Search invoices..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="h-8 text-sm w-32"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {Object.keys(INVOICE_STATUS).map(s => <SelectItem key={s} value={s}>{INVOICE_STATUS[s].label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button size="sm" onClick={() => setSheet("new")} className="h-8 ml-auto"><Plus className="w-4 h-4 mr-1.5" />New Invoice</Button>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center"><Receipt className="w-7 h-7 text-gray-400" /></div>
          <div>
            <p className="font-semibold text-gray-700">{search || filterStatus !== "all" ? "No invoices match" : "No invoices yet"}</p>
            <p className="text-sm text-gray-500 mt-0.5">Create your first invoice to get paid faster</p>
          </div>
          <Button size="sm" onClick={() => setSheet("new")}><Plus className="w-4 h-4 mr-1.5" />Create Invoice</Button>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                {["Invoice", "Contact", "Amount", "Due Date", "Status", ""].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(inv => {
                const sc = INVOICE_STATUS[inv.status];
                const Icon = sc.icon;
                const isOverdue = inv.status === "sent" && inv.dueDate && isAfter(new Date(), new Date(inv.dueDate));
                return (
                  <tr key={inv.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors cursor-pointer" onClick={() => setSheet(inv)}>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-gray-900 font-mono text-sm">{inv.invoiceNumber}</div>
                      <div className="text-xs text-gray-400 mt-0.5">{format(new Date(inv.createdAt), "MMM d, yyyy")}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-gray-800">{inv.contactName}</div>
                      {inv.contactEmail && <div className="text-xs text-gray-400">{inv.contactEmail}</div>}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-gray-900">{fmt(inv.total, inv.currency)}</td>
                    <td className="px-4 py-3.5 text-xs text-gray-500">
                      {inv.dueDate ? <span className={cn(isOverdue && inv.status !== "paid" ? "text-red-600 font-medium" : "")}>{format(new Date(inv.dueDate), "MMM d, yyyy")}</span> : "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge className={cn("text-[10px] border gap-1", sc.cls)}><Icon className="w-2.5 h-2.5" />{sc.label}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right" onClick={e => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7"><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setSheet(inv)}><Edit3 className="w-4 h-4 mr-2" />Edit</DropdownMenuItem>
                          {inv.status === "draft" && <DropdownMenuItem onClick={() => updateStatus(inv.id, "sent")}><Send className="w-4 h-4 mr-2" />Send Invoice</DropdownMenuItem>}
                          {["sent", "overdue"].includes(inv.status) && <DropdownMenuItem onClick={() => updateStatus(inv.id, "paid")}><Check className="w-4 h-4 mr-2" />Mark Paid</DropdownMenuItem>}
                          {["draft", "sent"].includes(inv.status) && <DropdownMenuItem onClick={() => updateStatus(inv.id, "void")}><XCircle className="w-4 h-4 mr-2" />Void</DropdownMenuItem>}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-red-600" onClick={() => deleteInvoice(inv.id)}><Trash2 className="w-4 h-4 mr-2" />Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {sheet !== null && <InvoiceSheet invoice={sheet === "new" ? null : sheet as Invoice} accountId={accountId} onClose={() => setSheet(null)} onSave={saveInvoice} />}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SUBSCRIPTIONS TAB
// ─────────────────────────────────────────────────────────────────────────────

function SubscriptionsTab({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [, navigate] = useLocation();

  const load = useCallback(async () => {
    setLoading(true);
    try { setSubs(await apiFetch<Subscription[]>(`/accounts/${accountId}/payments/subscriptions`)); }
    catch { toast({ title: "Failed to load subscriptions", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { load(); }, [load]);

  const updateSub = async (id: number, status: "active" | "paused" | "cancelled") => {
    try {
      const updated = await apiFetch<Subscription>(`/accounts/${accountId}/payments/subscriptions/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      setSubs(p => p.map(x => x.id === id ? updated : x));
      toast({ title: `Subscription ${status}` });
    } catch { toast({ title: "Action failed", variant: "destructive" }); }
  };

  const filtered = subs.filter(s => {
    if (filterStatus !== "all" && s.status !== filterStatus) return false;
    if (search && !`${s.contactName} ${s.productName}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const mrr = subs.filter(s => s.status === "active" && s.interval === "monthly").reduce((acc, s) => acc + s.amount, 0);
  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 p-3 bg-violet-50 border border-violet-200 rounded-xl text-sm">
        <TrendingUp className="w-4 h-4 text-violet-600" />
        <span className="text-violet-700">Monthly Recurring Revenue (active subscriptions): </span>
        <span className="font-bold text-violet-900">{fmt(mrr)}</span>
      </div>
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <Input className="pl-8 h-8 text-sm" placeholder="Search subscriptions..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="h-8 text-sm w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            {Object.keys(SUB_STATUS).map(s => <SelectItem key={s} value={s}>{SUB_STATUS[s].label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center"><RefreshCw className="w-7 h-7 text-gray-400" /></div>
          <div>
            <p className="font-semibold text-gray-700">No subscriptions {filterStatus !== "all" ? `with status "${filterStatus}"` : "yet"}</p>
            <p className="text-sm text-gray-500 mt-0.5">Subscriptions appear here when clients subscribe to recurring products</p>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                {["Contact", "Product", "Amount", "Period", "Status", ""].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(sub => {
                const sc = SUB_STATUS[sub.status];
                return (
                  <tr key={sub.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-gray-900">{sub.contactName}</div>
                      {sub.contactEmail && <div className="text-xs text-gray-400">{sub.contactEmail}</div>}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="text-gray-700">{sub.productName}</div>
                      <div className="text-xs text-gray-400 capitalize">{sub.interval}</div>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-gray-800">
                      {fmt(sub.amount, sub.currency)}<span className="text-xs font-normal text-gray-400">/{sub.interval === "monthly" ? "mo" : sub.interval === "yearly" ? "yr" : "wk"}</span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-gray-500">
                      {sub.currentPeriodEnd ? <div>Renews {format(new Date(sub.currentPeriodEnd), "MMM d, yyyy")}</div> : <div className="text-gray-300">—</div>}
                      {sub.cancelledAt && <div className="text-red-500">Cancelled {format(new Date(sub.cancelledAt), "MMM d")}</div>}
                    </td>
                    <td className="px-4 py-3.5"><Badge className={cn("text-[10px] border", sc.cls)}>{sc.label}</Badge></td>
                    <td className="px-4 py-3.5 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7"><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {sub.contactId && <DropdownMenuItem onClick={() => navigate(`/accounts/${accountId}/contacts/${sub.contactId}`)}><Users className="w-4 h-4 mr-2" />View Contact</DropdownMenuItem>}
                          {sub.status === "active"  && <DropdownMenuItem onClick={() => updateSub(sub.id, "paused")}><Pause className="w-4 h-4 mr-2" />Pause</DropdownMenuItem>}
                          {sub.status === "paused"  && <DropdownMenuItem onClick={() => updateSub(sub.id, "active")}><Play className="w-4 h-4 mr-2" />Resume</DropdownMenuItem>}
                          {sub.status !== "cancelled" && (
                            <><DropdownMenuSeparator /><DropdownMenuItem className="text-red-600" onClick={() => updateSub(sub.id, "cancelled")}><Ban className="w-4 h-4 mr-2" />Cancel</DropdownMenuItem></>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ROOT PAYMENTS PAGE
// ─────────────────────────────────────────────────────────────────────────────

export function AccountPayments({ accountId }: { accountId: number }) {
  const [tab, setTab] = useState("invoices");
  const [stats, setStats] = useState<PaymentStats | null>(null);

  useEffect(() => {
    apiFetch<PaymentStats>(`/accounts/${accountId}/payments/stats`).then(setStats).catch(() => {});
  }, [accountId]);

  return (
    <div className="h-full flex flex-col">
      <div className="px-6 py-4 border-b bg-white shrink-0">
        <h1 className="text-xl font-bold text-gray-900">Payments</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage products, invoices, and subscriptions</p>
      </div>
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 px-6 py-4 border-b bg-gray-50/50 shrink-0">
          <StatCard label="Total Revenue"   value={fmt(stats.totalRevenue)}          sub={`${stats.paidInvoices} paid invoices`}   icon={DollarSign}  color="bg-green-100 text-green-700" />
          <StatCard label="Outstanding"     value={fmt(stats.outstandingRevenue)}    sub={`${stats.overdueInvoices} overdue`}       icon={Clock}       color="bg-amber-100 text-amber-700" />
          <StatCard label="Monthly MRR"     value={fmt(stats.mrr)}                   sub="Active subscriptions"                     icon={TrendingUp}  color="bg-violet-100 text-violet-700" />
          <StatCard label="Subscriptions"   value={String(stats.activeSubscriptions)} sub="Currently active"                        icon={RefreshCw}   color="bg-blue-100 text-blue-700" />
        </div>
      )}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="px-6 pt-4 border-b bg-white shrink-0">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="h-8">
              <TabsTrigger value="invoices" className="text-xs">Invoices</TabsTrigger>
              <TabsTrigger value="subscriptions" className="text-xs">Subscriptions</TabsTrigger>
              <TabsTrigger value="products" className="text-xs">Products Catalog</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <div className="flex-1 overflow-y-auto p-6">
          {tab === "products"       && <ProductsTab accountId={accountId} />}
          {tab === "invoices"       && <InvoicesTab accountId={accountId} />}
          {tab === "subscriptions"  && <SubscriptionsTab accountId={accountId} />}
        </div>
      </div>
    </div>
  );
}
