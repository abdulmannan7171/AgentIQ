import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Trash2, Pencil, MoreHorizontal, Copy, Check, Key, Shield,
  ChevronRight, RefreshCw, AlertTriangle, Eye, EyeOff, Info,
  CheckCircle2, Clock, Zap, Users, MessageSquare, Calendar,
  KanbanSquare, ClipboardList, Workflow, BarChart2, Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

type ScopeCategory = "contacts" | "conversations" | "opportunities" | "calendar" | "forms" | "workflows" | "users" | "reports" | "locations";

interface Scope {
  key: string;
  label: string;
  description: string;
  category: ScopeCategory;
  access: "read" | "write";
}

interface PrivateIntegration {
  id: number;
  name: string;
  description: string;
  scopes: string[];
  token: string;          // full token (never shown again after creation)
  maskedToken: string;    // display-safe version
  status: "active" | "rotating";
  rotationExpiresAt?: Date;  // when old token expires during rotation window
  newToken?: string;         // the new token during rotation
  createdAt: Date;
  lastUsedAt?: Date;
}

// ─── Scope Definitions ────────────────────────────────────────────────────────

const SCOPE_CATEGORIES: { id: ScopeCategory; label: string; icon: React.ReactNode; color: string }[] = [
  { id: "contacts",      label: "Contacts",      icon: <Users className="w-4 h-4" />,        color: "blue" },
  { id: "conversations", label: "Conversations", icon: <MessageSquare className="w-4 h-4" />, color: "violet" },
  { id: "opportunities", label: "Opportunities", icon: <KanbanSquare className="w-4 h-4" />,  color: "amber" },
  { id: "calendar",      label: "Calendar",      icon: <Calendar className="w-4 h-4" />,       color: "emerald" },
  { id: "forms",         label: "Forms",         icon: <ClipboardList className="w-4 h-4" />,  color: "rose" },
  { id: "workflows",     label: "Workflows",     icon: <Workflow className="w-4 h-4" />,       color: "orange" },
  { id: "users",         label: "Users",         icon: <Users className="w-4 h-4" />,          color: "cyan" },
  { id: "reports",       label: "Reports",       icon: <BarChart2 className="w-4 h-4" />,      color: "indigo" },
  { id: "locations",     label: "Locations",     icon: <Settings className="w-4 h-4" />,       color: "gray" },
];

const SCOPES: Scope[] = [
  { key: "contacts.readonly",      label: "Contacts: Read",         description: "View contact records, notes, and tags",      category: "contacts",      access: "read" },
  { key: "contacts.write",         label: "Contacts: Write",        description: "Create and update contacts",                 category: "contacts",      access: "write" },
  { key: "conversations.readonly", label: "Conversations: Read",    description: "Read conversations and messages",            category: "conversations", access: "read" },
  { key: "conversations.write",    label: "Conversations: Write",   description: "Send messages and update conversations",     category: "conversations", access: "write" },
  { key: "opportunities.readonly", label: "Opportunities: Read",    description: "View pipeline stages and deal data",         category: "opportunities", access: "read" },
  { key: "opportunities.write",    label: "Opportunities: Write",   description: "Create and update opportunities",            category: "opportunities", access: "write" },
  { key: "calendar.readonly",      label: "Calendar: Read",         description: "View appointments and calendar slots",       category: "calendar",      access: "read" },
  { key: "calendar.write",         label: "Calendar: Write",        description: "Create and update appointments",             category: "calendar",      access: "write" },
  { key: "forms.readonly",         label: "Forms: Read",            description: "View form definitions and submissions",      category: "forms",         access: "read" },
  { key: "forms.write",            label: "Forms: Write",           description: "Create and update forms",                   category: "forms",         access: "write" },
  { key: "workflows.readonly",     label: "Workflows: Read",        description: "View workflow definitions and enrollments",  category: "workflows",     access: "read" },
  { key: "workflows.write",        label: "Workflows: Write",       description: "Trigger and manage workflows",              category: "workflows",     access: "write" },
  { key: "users.readonly",         label: "Users: Read",            description: "View account users and roles",              category: "users",         access: "read" },
  { key: "reports.readonly",       label: "Reports: Read",          description: "Read analytics and reporting data",         category: "reports",       access: "read" },
  { key: "locations.readonly",     label: "Locations: Read",        description: "View sub-account location data",            category: "locations",     access: "read" },
  { key: "locations.write",        label: "Locations: Write",       description: "Update sub-account location settings",      category: "locations",     access: "write" },
];

const CAT_COLOR: Record<string, { bg: string; text: string; border: string }> = {
  blue:    { bg: "bg-blue-50",    text: "text-blue-700",    border: "border-blue-200" },
  violet:  { bg: "bg-violet-50",  text: "text-violet-700",  border: "border-violet-200" },
  amber:   { bg: "bg-amber-50",   text: "text-amber-700",   border: "border-amber-200" },
  emerald: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
  rose:    { bg: "bg-rose-50",    text: "text-rose-700",    border: "border-rose-200" },
  orange:  { bg: "bg-orange-50",  text: "text-orange-700",  border: "border-orange-200" },
  cyan:    { bg: "bg-cyan-50",    text: "text-cyan-700",    border: "border-cyan-200" },
  indigo:  { bg: "bg-indigo-50",  text: "text-indigo-700",  border: "border-indigo-200" },
  gray:    { bg: "bg-gray-100",   text: "text-gray-600",    border: "border-gray-200" },
};

// ─── Token Helpers ────────────────────────────────────────────────────────────

function generateToken(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let token = "pi_";
  for (let i = 0; i < 48; i++) token += chars[Math.floor(Math.random() * chars.length)];
  return token;
}

function maskToken(token: string): string {
  if (token.length <= 10) return token;
  return token.slice(0, 7) + "•".repeat(28) + token.slice(-6);
}

function daysRemaining(date: Date): number {
  return Math.max(0, Math.ceil((date.getTime() - Date.now()) / 86400000));
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// ─── Seed Data ────────────────────────────────────────────────────────────────

const TOKEN_A = generateToken();
const TOKEN_B = generateToken();

const INITIAL: PrivateIntegration[] = [
  {
    id: 1,
    name: "Zapier Connector",
    description: "Used to sync new contacts from Zapier automations into the CRM.",
    scopes: ["contacts.readonly", "contacts.write", "conversations.readonly"],
    token: TOKEN_A,
    maskedToken: maskToken(TOKEN_A),
    status: "active",
    createdAt: new Date(Date.now() - 30 * 86400000),
    lastUsedAt: new Date(Date.now() - 2 * 3600000),
  },
  {
    id: 2,
    name: "Reporting Dashboard",
    description: "External BI tool that reads pipeline and reporting data for weekly dashboards.",
    scopes: ["opportunities.readonly", "reports.readonly", "contacts.readonly"],
    token: TOKEN_B,
    maskedToken: maskToken(TOKEN_B),
    status: "rotating",
    rotationExpiresAt: new Date(Date.now() + 5 * 86400000),
    newToken: generateToken(),
    createdAt: new Date(Date.now() - 90 * 86400000),
    lastUsedAt: new Date(Date.now() - 86400000),
  },
];

// ─── Components ───────────────────────────────────────────────────────────────

function CopyBtn({ text, label, className }: { text: string; label?: string; className?: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  function handleCopy(e: React.MouseEvent) {
    e.stopPropagation();
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    toast({ title: "Copied!", description: label ?? "Copied to clipboard." });
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <button onClick={handleCopy} className={cn("flex items-center gap-1.5 transition-colors", className)}>
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
      {label && <span className="text-xs">{copied ? "Copied!" : label}</span>}
    </button>
  );
}

function ScopeTag({ scopeKey }: { scopeKey: string }) {
  const scope = SCOPES.find(s => s.key === scopeKey);
  if (!scope) return null;
  const cat = SCOPE_CATEGORIES.find(c => c.id === scope.category);
  const col = cat ? CAT_COLOR[cat.color] : CAT_COLOR.gray;
  return (
    <span className={cn("text-[11px] font-semibold px-2 py-0.5 rounded-full border", col.bg, col.text, col.border)}>
      {scope.label}
    </span>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

type DialogMode = "create" | "edit" | "rotate" | "token" | "delete" | "rotation-info" | null;

interface IntegForm { name: string; description: string; scopes: string[] }

export function AccountPrivateIntegrations({ accountId: _accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [integrations, setIntegrations] = useState<PrivateIntegration[]>(INITIAL);
  const [dialog, setDialog] = useState<DialogMode>(null);
  const [target, setTarget] = useState<PrivateIntegration | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState<IntegForm>({ name: "", description: "", scopes: [] });
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string>("");
  const [tokenVisible, setTokenVisible] = useState(false);
  const [rotateMode, setRotateMode] = useState<"later" | "now">("later");

  // ── Open helpers ──────────────────────────────────────────────────────────

  function openCreate() {
    setForm({ name: "", description: "", scopes: [] });
    setStep(1);
    setDialog("create");
  }

  function openEdit(integ: PrivateIntegration) {
    setTarget(integ);
    setForm({ name: integ.name, description: integ.description, scopes: [...integ.scopes] });
    setStep(1);
    setDialog("edit");
  }

  function openRotate(integ: PrivateIntegration) {
    setTarget(integ);
    setRotateMode("later");
    setDialog("rotate");
  }

  function openDelete(integ: PrivateIntegration) {
    setTarget(integ);
    setDialog("delete");
  }

  function openRotationInfo(integ: PrivateIntegration) {
    setTarget(integ);
    setDialog("rotation-info");
  }

  function close() { setDialog(null); setTarget(null); setTokenVisible(false); }

  // ── Scope toggle ──────────────────────────────────────────────────────────

  function toggleScope(key: string) {
    setForm(f => ({
      ...f,
      scopes: f.scopes.includes(key) ? f.scopes.filter(s => s !== key) : [...f.scopes, key],
    }));
  }

  // ── Create ────────────────────────────────────────────────────────────────

  function handleCreate() {
    if (!form.name.trim()) { toast({ title: "Name required", variant: "destructive" }); return; }
    if (form.scopes.length === 0) { toast({ title: "Select at least one scope", variant: "destructive" }); return; }
    const tok = generateToken();
    const integ: PrivateIntegration = {
      id: Date.now(),
      name: form.name,
      description: form.description,
      scopes: form.scopes,
      token: tok,
      maskedToken: maskToken(tok),
      status: "active",
      createdAt: new Date(),
    };
    setIntegrations(list => [...list, integ]);
    setNewlyCreatedToken(tok);
    setTokenVisible(false);
    setStep(3);
  }

  // ── Edit ──────────────────────────────────────────────────────────────────

  function handleEdit() {
    if (!target) return;
    if (!form.name.trim()) { toast({ title: "Name required", variant: "destructive" }); return; }
    if (form.scopes.length === 0) { toast({ title: "Select at least one scope", variant: "destructive" }); return; }
    setIntegrations(list => list.map(i => i.id === target.id
      ? { ...i, name: form.name, description: form.description, scopes: form.scopes }
      : i
    ));
    toast({ title: "Integration updated", description: "Name, description, and scopes have been saved. Your token is unchanged." });
    close();
  }

  // ── Rotate ────────────────────────────────────────────────────────────────

  function handleRotate() {
    if (!target) return;
    const newTok = generateToken();
    if (rotateMode === "later") {
      setIntegrations(list => list.map(i => i.id === target.id
        ? { ...i, status: "rotating", rotationExpiresAt: new Date(Date.now() + 7 * 86400000), newToken: newTok }
        : i
      ));
      setNewlyCreatedToken(newTok);
    } else {
      // expire now — replace immediately
      setIntegrations(list => list.map(i => i.id === target.id
        ? { ...i, status: "active", token: newTok, maskedToken: maskToken(newTok), rotationExpiresAt: undefined, newToken: undefined }
        : i
      ));
      setNewlyCreatedToken(newTok);
    }
    setTokenVisible(false);
    setDialog("token");
  }

  // ── Rotation management ───────────────────────────────────────────────────

  function handleCancelRotation() {
    if (!target) return;
    setIntegrations(list => list.map(i => i.id === target.id
      ? { ...i, status: "active", rotationExpiresAt: undefined, newToken: undefined }
      : i
    ));
    toast({ title: "Rotation cancelled", description: "The old token remains active." });
    close();
  }

  function handleExpireNow() {
    if (!target) return;
    setIntegrations(list => list.map(i => i.id === target.id
      ? { ...i, status: "active", token: i.newToken ?? i.token, maskedToken: maskToken(i.newToken ?? i.token), rotationExpiresAt: undefined, newToken: undefined }
      : i
    ));
    toast({ title: "Old token expired", description: "Only the new token is now active." });
    close();
  }

  // ── Delete ────────────────────────────────────────────────────────────────

  function handleDelete() {
    if (!target) return;
    setIntegrations(list => list.filter(i => i.id !== target.id));
    toast({ title: "Integration deleted", description: `"${target.name}" has been permanently removed.` });
    close();
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-1">
        <span>Settings</span>
        <ChevronRight className="w-3 h-3" />
        <span className="text-gray-700 font-medium">Private Integrations</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Private Integrations</h1>
          <p className="text-sm text-gray-500 mt-0.5">Generate scoped API tokens for connecting third-party apps and developer tools.</p>
        </div>
        <Button onClick={openCreate} className="gap-2 h-9">
          <Plus className="w-4 h-4" /> Create Integration
        </Button>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-3 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3.5">
        <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
        <div className="text-xs text-blue-700 leading-relaxed space-y-0.5">
          <p>Private Integration tokens are used in the <code className="bg-blue-100 px-1 rounded font-mono">Authorization</code> header of API v2.0 requests.</p>
          <p>Each token has its own set of scopes — grant only the permissions your integration needs. <span className="font-semibold">Rotate tokens every 90 days</span> for best security.</p>
        </div>
      </div>

      {/* Integration list */}
      {integrations.length === 0 ? (
        <div className="py-20 text-center bg-white border border-dashed border-gray-200 rounded-xl">
          <Key className="w-12 h-12 mx-auto mb-3 text-gray-200" />
          <p className="text-sm font-semibold text-gray-600">No integrations yet</p>
          <p className="text-xs text-gray-400 mt-1 mb-4">Create your first private integration to generate a scoped API token.</p>
          <Button onClick={openCreate} size="sm" className="gap-2">
            <Plus className="w-4 h-4" /> Create Integration
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {integrations.map(integ => (
            <IntegrationCard
              key={integ.id}
              integ={integ}
              onEdit={openEdit}
              onRotate={openRotate}
              onDelete={openDelete}
              onRotationInfo={openRotationInfo}
            />
          ))}
        </div>
      )}

      {/* Security tip */}
      <div className="flex items-start gap-3 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3.5">
        <Shield className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
        <div className="text-xs text-amber-800 leading-relaxed">
          <span className="font-semibold">Security best practice:</span> Rotate your Private Integration tokens every 90 days. Never share tokens publicly or commit them to version control. If a token is compromised, rotate it immediately with "Expire Now".
        </div>
      </div>

      {/* ── Create / Edit Dialog ── */}
      <Sheet open={dialog === "create" || dialog === "edit"} onOpenChange={open => !open && close()}>
        <SheetContent className="w-[540px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle className="text-base font-bold">
              {dialog === "edit" ? "Edit Integration" : "New Private Integration"}
            </SheetTitle>
            {dialog === "create" && (
              <div className="flex items-center gap-2 mt-3">
                {[1, 2].map(s => (
                  <div key={s} className="flex items-center gap-1">
                    <div className={cn("w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-all", step >= s ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-400")}>
                      {step > s ? <Check className="w-3 h-3" /> : s}
                    </div>
                    <span className={cn("text-xs font-medium", step >= s ? "text-gray-700" : "text-gray-400")}>
                      {s === 1 ? "Details" : "Scopes"}
                    </span>
                    {s < 2 && <ChevronRight className="w-3 h-3 text-gray-300" />}
                  </div>
                ))}
              </div>
            )}
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {/* Step 1: Name & description */}
            {((dialog === "create" && step === 1) || dialog === "edit") && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Name <span className="text-red-500">*</span></Label>
                  <Input placeholder="e.g. Zapier Connector" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoFocus />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Description <span className="text-gray-400 font-normal">(optional)</span></Label>
                  <Textarea
                    placeholder="What is this integration used for?"
                    value={form.description}
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    rows={3} className="resize-none text-sm"
                  />
                </div>
                {dialog === "edit" && (
                  <div className="bg-amber-50 border border-amber-100 rounded-xl px-3.5 py-3 text-xs text-amber-700">
                    Updating name, description, or scopes does <strong>not</strong> regenerate the token. The existing token continues to work.
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Scopes */}
            {(dialog === "create" && step === 2) || dialog === "edit" ? (
              dialog === "create" && step === 2 ? (
                <ScopePicker scopes={form.scopes} onToggle={toggleScope} />
              ) : (
                <div className="mt-4 space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Scopes / Permissions</Label>
                  <ScopePicker scopes={form.scopes} onToggle={toggleScope} />
                </div>
              )
            ) : null}
          </div>

          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <div className="flex items-center justify-between w-full">
              <Button variant="outline" onClick={() => {
                if (dialog === "create" && step === 2) setStep(1);
                else close();
              }}>
                {dialog === "create" && step === 2 ? "Back" : "Cancel"}
              </Button>
              {dialog === "create" && step === 1 && (
                <Button onClick={() => {
                  if (!form.name.trim()) { toast({ title: "Name required", variant: "destructive" }); return; }
                  setStep(2);
                }}>Next: Select Scopes</Button>
              )}
              {dialog === "create" && step === 2 && (
                <Button onClick={handleCreate}>Generate Token</Button>
              )}
              {dialog === "edit" && (
                <Button onClick={handleEdit}>Save Changes</Button>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Token Reveal Dialog (after create or rotate) ── */}
      <Sheet open={dialog === "token"} onOpenChange={open => { if (!open) { close(); } }}>
        <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle className="flex items-center gap-2">
              <Key className="w-4 h-4 text-emerald-600" />
              Your Integration Token
            </SheetTitle>
          </SheetHeader>
          <div className="space-y-4 py-1">
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
              <p className="text-xs text-amber-800 leading-relaxed font-medium">
                Copy this token now. You will <strong>not</strong> be able to see it again after closing this dialog.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 bg-gray-900 text-gray-100 rounded-xl px-4 py-3 font-mono text-xs break-all">
                <span className="flex-1 select-all">
                  {tokenVisible ? newlyCreatedToken : maskToken(newlyCreatedToken)}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => setTokenVisible(v => !v)} className="p-1 rounded hover:bg-white/10 text-gray-400 hover:text-white transition-colors">
                    {tokenVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <CopyBtn text={newlyCreatedToken} className="p-1 rounded hover:bg-white/10 text-gray-400 hover:text-white" />
                </div>
              </div>
              <Button variant="outline" className="w-full gap-2 h-9" onClick={() => {
                navigator.clipboard.writeText(newlyCreatedToken).catch(() => {});
                toast({ title: "Token copied!", description: "Store it somewhere safe — it won't be shown again." });
              }}>
                <Copy className="w-4 h-4" /> Copy Token
              </Button>
            </div>
            <p className="text-[11px] text-gray-400 leading-relaxed">
              Use this token in the <code className="bg-gray-100 px-1 py-0.5 rounded font-mono">Authorization</code> header of your API requests. Treat it like a password.
            </p>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button onClick={close} className="w-full">I've copied my token</Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Rotate Token Dialog ── */}
      <Sheet open={dialog === "rotate"} onOpenChange={open => !open && close()}>
        <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-blue-600" /> Rotate Token
            </SheetTitle>
          </SheetHeader>
          <div className="space-y-4 py-1">
            <p className="text-sm text-gray-600">Choose how to handle the token rotation for <span className="font-semibold">"{target?.name}"</span>.</p>
            <div className="space-y-2">
              <button
                onClick={() => setRotateMode("later")}
                className={cn("w-full text-left rounded-xl border-2 px-4 py-3.5 transition-all", rotateMode === "later" ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-gray-300")}
              >
                <div className="flex items-center gap-3">
                  <div className={cn("p-2 rounded-lg shrink-0", rotateMode === "later" ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-500")}>
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-gray-800">Rotate — expire old token in 7 days</div>
                    <div className="text-xs text-gray-500 mt-0.5">Both old and new tokens work for 7 days. Use this when your developer needs time to update the token.</div>
                  </div>
                </div>
              </button>
              <button
                onClick={() => setRotateMode("now")}
                className={cn("w-full text-left rounded-xl border-2 px-4 py-3.5 transition-all", rotateMode === "now" ? "border-red-500 bg-red-50" : "border-gray-200 hover:border-gray-300")}
              >
                <div className="flex items-center gap-3">
                  <div className={cn("p-2 rounded-lg shrink-0", rotateMode === "now" ? "bg-red-100 text-red-600" : "bg-gray-100 text-gray-500")}>
                    <Zap className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-gray-800">Rotate — expire old token immediately</div>
                    <div className="text-xs text-gray-500 mt-0.5">The old token stops working instantly. Use this if the token is compromised.</div>
                  </div>
                </div>
              </button>
            </div>
            {rotateMode === "now" && (
              <div className="bg-red-50 border border-red-100 rounded-xl px-3.5 py-3 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                <p className="text-xs text-red-700 leading-relaxed">Any app using the current token will stop working immediately. Make sure you're ready to update it.</p>
              </div>
            )}
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={close}>Cancel</Button>
            <Button variant={rotateMode === "now" ? "destructive" : "default"} onClick={handleRotate}>
              Continue — Rotate Token
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Rotation Status Dialog ── */}
      <Sheet open={dialog === "rotation-info"} onOpenChange={open => !open && close()}>
        <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-amber-500" /> Token Rotation in Progress
            </SheetTitle>
          </SheetHeader>
          <div className="space-y-4 py-1">
            <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 text-xs text-amber-800 leading-relaxed">
              <strong>"{target?.name}"</strong> has a token rotation in progress. Both the old and new tokens are active for another <strong>{target?.rotationExpiresAt ? daysRemaining(target.rotationExpiresAt) : 0} day(s)</strong>.
            </div>
            <p className="text-sm text-gray-600">What would you like to do?</p>
            <div className="flex flex-col gap-2">
              <Button variant="outline" className="w-full justify-start gap-2" onClick={handleCancelRotation}>
                <RefreshCw className="w-4 h-4 text-gray-500" /> Cancel rotation — keep old token
              </Button>
              <Button variant="destructive" className="w-full justify-start gap-2" onClick={handleExpireNow}>
                <Zap className="w-4 h-4" /> Expire old token now
              </Button>
            </div>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={close}>Close</Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Delete Dialog ── */}
      <Sheet open={dialog === "delete"} onOpenChange={open => !open && close()}>
        <SheetContent className="w-[400px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0"><SheetTitle>Delete Integration?</SheetTitle></SheetHeader>
          <div className="py-2 space-y-2">
            <p className="text-sm text-gray-600">
              Permanently delete <span className="font-semibold">"{target?.name}"</span>?
            </p>
            <div className="bg-red-50 border border-red-100 rounded-xl px-3.5 py-3 text-xs text-red-700 leading-relaxed">
              The token will stop working immediately. Any apps or services using this token will lose access.
            </div>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={close}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete}>Delete Integration</Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ─── Integration Card ─────────────────────────────────────────────────────────

function IntegrationCard({ integ, onEdit, onRotate, onDelete, onRotationInfo }: {
  integ: PrivateIntegration;
  onEdit: (i: PrivateIntegration) => void;
  onRotate: (i: PrivateIntegration) => void;
  onDelete: (i: PrivateIntegration) => void;
  onRotationInfo: (i: PrivateIntegration) => void;
}) {
  const [tokenVisible, setTokenVisible] = useState(false);
  const { toast } = useToast();

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-4 flex items-start gap-4">
        {/* Icon */}
        <div className="p-2.5 bg-gray-100 rounded-xl shrink-0">
          <Key className="w-5 h-5 text-gray-500" />
        </div>

        {/* Main info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-semibold text-gray-900 text-sm">{integ.name}</span>
            {integ.status === "active" ? (
              <span className="flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3 h-3" /> Active
              </span>
            ) : (
              <button
                onClick={() => onRotationInfo(integ)}
                className="flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                Rotating — {integ.rotationExpiresAt ? daysRemaining(integ.rotationExpiresAt) : 0}d left
              </button>
            )}
          </div>
          {integ.description && (
            <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{integ.description}</p>
          )}

          {/* Token row */}
          <div className="flex items-center gap-2 mt-2.5 bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
            <code className="text-[11px] font-mono text-gray-500 flex-1 select-all">
              {tokenVisible ? integ.token : integ.maskedToken}
            </code>
            <button onClick={() => setTokenVisible(v => !v)} className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition-colors" title={tokenVisible ? "Hide" : "Show"}>
              {tokenVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
            <button onClick={() => {
              navigator.clipboard.writeText(integ.token).catch(() => {});
              toast({ title: "Token copied!" });
            }} className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-200 transition-colors" title="Copy token">
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Scopes */}
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {integ.scopes.slice(0, 5).map(s => <ScopeTag key={s} scopeKey={s} />)}
            {integ.scopes.length > 5 && (
              <span className="text-[11px] text-gray-400 px-2 py-0.5 bg-gray-100 rounded-full">+{integ.scopes.length - 5} more</span>
            )}
          </div>
        </div>

        {/* Meta + menu */}
        <div className="flex flex-col items-end gap-2 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => onEdit(integ)} className="gap-2 cursor-pointer">
                <Pencil className="w-3.5 h-3.5" /> Edit Integration
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onRotate(integ)} className="gap-2 cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" /> Rotate Token
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onDelete(integ)} className="gap-2 text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="text-right">
            <div className="text-[11px] text-gray-400">Created {formatDate(integ.createdAt)}</div>
            {integ.lastUsedAt && (
              <div className="text-[11px] text-gray-400">Used {formatDate(integ.lastUsedAt)}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Scope Picker ─────────────────────────────────────────────────────────────

function ScopePicker({ scopes, onToggle }: { scopes: string[]; onToggle: (k: string) => void }) {
  return (
    <div className="space-y-4">
      <p className="text-xs text-gray-500">Select only the permissions this integration needs. Fewer scopes = better security.</p>
      {SCOPE_CATEGORIES.map(cat => {
        const catScopes = SCOPES.filter(s => s.category === cat.id);
        const allSelected = catScopes.every(s => scopes.includes(s.key));
        const col = CAT_COLOR[cat.color];
        return (
          <div key={cat.id}>
            <div className={cn("flex items-center gap-2.5 px-3 py-2 rounded-xl border mb-2", col.bg, col.border)}>
              <span className={cn("p-1.5 rounded-lg", col.bg, col.text)}>{cat.icon}</span>
              <span className={cn("text-xs font-bold flex-1", col.text)}>{cat.label}</span>
              <button
                className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors", col.bg, col.text, col.border, "hover:opacity-80")}
                onClick={() => {
                  if (allSelected) catScopes.forEach(s => scopes.includes(s.key) && onToggle(s.key));
                  else catScopes.forEach(s => !scopes.includes(s.key) && onToggle(s.key));
                }}
              >
                {allSelected ? "Deselect all" : "Select all"}
              </button>
            </div>
            <div className="space-y-1.5 pl-1">
              {catScopes.map(s => (
                <label key={s.key} className="flex items-start gap-3 cursor-pointer group">
                  <Switch
                    checked={scopes.includes(s.key)}
                    onCheckedChange={() => onToggle(s.key)}
                    className="mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-gray-800 group-hover:text-gray-900">{s.label}</div>
                    <div className="text-[11px] text-gray-400">{s.description}</div>
                  </div>
                  <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded-full border shrink-0 mt-0.5", s.access === "read" ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-orange-50 text-orange-600 border-orange-200")}>
                    {s.access}
                  </span>
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
