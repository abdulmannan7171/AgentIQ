import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Pencil, Trash2, MoreHorizontal, Shield, ShieldCheck, UserRound,
  Mail, Copy, ChevronRight, Search, RefreshCw, Info,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ModulePermissions {
  contacts: boolean;
  conversations: boolean;
  pipelines: boolean;
  flows: boolean;
  calendar: boolean;
  forms: boolean;
  marketing: boolean;
  reports: boolean;
  integrations: boolean;
  settings: boolean;
}

interface StaffMember {
  id: number;
  name: string;
  email: string;
  role: "admin" | "user";
  status: "active" | "pending";
  permissions: ModulePermissions;
  onlyAssignedData: boolean;
  phone?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const MODULE_PERMISSIONS: { key: keyof ModulePermissions; label: string; desc: string }[] = [
  { key: "contacts",      label: "Contacts",                  desc: "View and manage contact records" },
  { key: "conversations", label: "Conversations (Inbox)",     desc: "Access inbox and send messages" },
  { key: "pipelines",     label: "Opportunities & Pipelines", desc: "Manage deals and pipelines" },
  { key: "flows",         label: "Flows (Automation)",        desc: "Build and manage workflows" },
  { key: "calendar",      label: "Calendar",                  desc: "View and book appointments" },
  { key: "forms",         label: "Forms & Sites",             desc: "Create and edit forms" },
  { key: "marketing",     label: "Marketing",                 desc: "Email templates, social planner" },
  { key: "reports",       label: "Reports & Analytics",       desc: "View dashboards and reports" },
  { key: "integrations",  label: "Integrations",              desc: "Connect third-party services" },
  { key: "settings",      label: "Account Settings",          desc: "Modify account configuration" },
];

const ADMIN_PERMS: ModulePermissions = {
  contacts: true, conversations: true, pipelines: true, flows: true, calendar: true,
  forms: true, marketing: true, reports: true, integrations: true, settings: true,
};
const DEFAULT_USER_PERMS: ModulePermissions = {
  contacts: true, conversations: true, pipelines: false, flows: false, calendar: true,
  forms: false, marketing: false, reports: false, integrations: false, settings: false,
};

const INITIAL_STAFF: StaffMember[] = [
  {
    id: 1, name: "Mike Johnson", email: "mike@houstonhvac.com",
    role: "admin", status: "active", permissions: { ...ADMIN_PERMS },
    onlyAssignedData: false, phone: "+1 (713) 555-0101",
  },
  {
    id: 2, name: "Sara Williams", email: "sara@houstonhvac.com",
    role: "user", status: "active",
    permissions: { contacts: true, conversations: true, pipelines: true, flows: false, calendar: true, forms: false, marketing: false, reports: false, integrations: false, settings: false },
    onlyAssignedData: true, phone: "+1 (713) 555-0102",
  },
  {
    id: 3, name: "Carlos Rivera", email: "carlos@houstonhvac.com",
    role: "user", status: "pending",
    permissions: { ...DEFAULT_USER_PERMS }, onlyAssignedData: false,
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitials(name: string) {
  return name.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();
}

function getAvatarColor(name: string) {
  const colors = ["bg-blue-500", "bg-emerald-500", "bg-violet-500", "bg-amber-500", "bg-rose-500", "bg-cyan-500"];
  return colors[name.charCodeAt(0) % colors.length];
}

function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const sz = size === "sm" ? "w-8 h-8 text-xs" : size === "lg" ? "w-12 h-12 text-sm" : "w-9 h-9 text-sm";
  return (
    <div className={cn("rounded-full flex items-center justify-center font-bold text-white shrink-0", sz, getAvatarColor(name))}>
      {getInitials(name)}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface FormState {
  name: string; email: string; phone: string;
  role: "admin" | "user";
  permissions: ModulePermissions;
  onlyAssignedData: boolean;
}

const emptyForm = (): FormState => ({
  name: "", email: "", phone: "", role: "user",
  permissions: { ...DEFAULT_USER_PERMS }, onlyAssignedData: false,
});

export function AccountMyStaff({ accountId: _accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [staff, setStaff] = useState<StaffMember[]>(INITIAL_STAFF);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editTarget, setEditTarget] = useState<StaffMember | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [activeTab, setActiveTab] = useState<"info" | "permissions">("info");
  const [copyFromId, setCopyFromId] = useState<string>("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  function openAdd() {
    setIsEditing(false); setEditTarget(null);
    setForm(emptyForm()); setActiveTab("info"); setCopyFromId("");
    setDialogOpen(true);
  }

  function openEdit(m: StaffMember) {
    setIsEditing(true); setEditTarget(m);
    setForm({ name: m.name, email: m.email, phone: m.phone ?? "", role: m.role, permissions: { ...m.permissions }, onlyAssignedData: m.onlyAssignedData });
    setActiveTab("info"); setCopyFromId("");
    setDialogOpen(true);
  }

  function setField<K extends keyof FormState>(key: K, val: FormState[K]) {
    setForm(f => ({ ...f, [key]: val }));
  }

  function handleRoleChange(role: "admin" | "user") {
    setField("role", role);
    setField("permissions", role === "admin" ? { ...ADMIN_PERMS } : { ...DEFAULT_USER_PERMS });
    if (role === "admin") setField("onlyAssignedData", false);
  }

  function togglePerm(key: keyof ModulePermissions) {
    if (form.role === "admin") return;
    setField("permissions", { ...form.permissions, [key]: !form.permissions[key] });
  }

  function handleCopyPermissions() {
    const src = staff.find(s => s.id === parseInt(copyFromId));
    if (!src) return;
    setField("permissions", { ...src.permissions });
    setField("onlyAssignedData", src.onlyAssignedData);
    if (src.role !== "admin") setField("role", src.role);
    setCopyFromId("");
    toast({ title: "Permissions copied", description: `Copied from ${src.name}.` });
  }

  function handleSave() {
    if (!form.name.trim() || !form.email.trim()) {
      toast({ title: "Missing fields", description: "Name and email are required.", variant: "destructive" });
      return;
    }
    if (isEditing && editTarget) {
      setStaff(s => s.map(m => m.id === editTarget.id
        ? { ...m, name: form.name, phone: form.phone, role: form.role, permissions: form.permissions, onlyAssignedData: form.onlyAssignedData }
        : m
      ));
      toast({ title: "Staff updated", description: `${form.name}'s profile has been updated.` });
    } else {
      const existing = staff.find(s => s.email.toLowerCase() === form.email.toLowerCase());
      if (existing) {
        toast({ title: "Already a member", description: `${form.email} is already on this account.`, variant: "destructive" });
        return;
      }
      setStaff(s => [...s, {
        id: Date.now(), name: form.name, email: form.email, phone: form.phone,
        role: form.role, status: "pending", permissions: form.permissions, onlyAssignedData: form.onlyAssignedData,
      }]);
      toast({ title: "Invitation sent", description: `An invite was sent to ${form.email}.` });
    }
    setDialogOpen(false);
  }

  function handleDelete(id: number) {
    const m = staff.find(s => s.id === id);
    setStaff(s => s.filter(x => x.id !== id));
    setDeleteConfirmId(null);
    toast({ title: "Staff member removed", description: `${m?.name} has been removed from this account.` });
  }

  const filtered = staff.filter(m =>
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    m.email.toLowerCase().includes(search.toLowerCase())
  );

  const otherStaff = staff.filter(s => s.id !== editTarget?.id);

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-1">
        <span>Settings</span>
        <ChevronRight className="w-3 h-3" />
        <span className="text-gray-700 font-medium">My Staff</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">My Staff</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage team members, roles, and module permissions for this account.</p>
        </div>
        <Button onClick={openAdd} className="gap-2">
          <Plus className="w-4 h-4" /> Add Employee
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <Input className="pl-9 h-9 text-sm" placeholder="Search by name or email..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        <div className="grid grid-cols-[1fr_130px_90px_90px_44px] gap-4 px-5 py-3 bg-gray-50 border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
          <div>User</div>
          <div>Role</div>
          <div>Status</div>
          <div>Assigned Only</div>
          <div />
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 text-center text-gray-400">
            <UserRound className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm font-medium">No staff members found</p>
            <p className="text-xs mt-1">Try adjusting your search or add a new employee.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {filtered.map(m => (
              <div key={m.id} className="grid grid-cols-[1fr_130px_90px_90px_44px] gap-4 px-5 py-4 items-center hover:bg-gray-50/60 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={m.name} />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-gray-900 truncate">{m.name}</div>
                    <div className="text-xs text-gray-400 truncate">{m.email}</div>
                  </div>
                </div>

                <div>
                  {m.role === "admin" ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-violet-100 text-violet-700">
                      <ShieldCheck className="w-3.5 h-3.5" /> Admin
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-100 text-blue-700">
                      <Shield className="w-3.5 h-3.5" /> User
                    </span>
                  )}
                </div>

                <div>
                  {m.status === "active" ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" /> Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" /> Pending
                    </span>
                  )}
                </div>

                <div className="flex justify-center">
                  {m.onlyAssignedData
                    ? <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">On</span>
                    : <span className="text-[11px] text-gray-300">—</span>
                  }
                </div>

                <div className="flex justify-end">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuItem onClick={() => openEdit(m)} className="gap-2 cursor-pointer">
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </DropdownMenuItem>
                      {m.status === "pending" && (
                        <DropdownMenuItem onClick={() => toast({ title: "Invitation resent", description: `A new invite was sent to ${m.email}.` })} className="gap-2 cursor-pointer">
                          <RefreshCw className="w-3.5 h-3.5" /> Resend Invite
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => setDeleteConfirmId(m.id)} className="gap-2 cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50">
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="px-5 py-3 border-t border-gray-100 bg-gray-50/50">
          <p className="text-xs text-gray-400">{staff.length} {staff.length === 1 ? "member" : "members"} total</p>
        </div>
      </div>

      {/* Info callout */}
      <div className="flex items-start gap-3 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
        <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
        <p className="text-xs text-blue-700 leading-relaxed">
          <span className="font-semibold">Admin</span> users have full access to all modules and settings.{" "}
          <span className="font-semibold">User</span> access is limited by the permissions you configure.
          Use <span className="font-semibold">Only Assigned Data</span> to restrict visibility to contacts and opportunities assigned specifically to that user.
        </p>
      </div>

      {/* ── Add / Edit Dialog ── */}
      <Sheet open={dialogOpen} onOpenChange={setDialogOpen}>
        <SheetContent className="w-[540px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <div className="flex items-center gap-3">
              {isEditing && editTarget ? (
                <Avatar name={editTarget.name} size="lg" />
              ) : (
                <div className="w-12 h-12 rounded-full bg-gray-100 border-2 border-dashed border-gray-200 flex items-center justify-center">
                  <UserRound className="w-6 h-6 text-gray-400" />
                </div>
              )}
              <div>
                <SheetTitle className="text-base font-bold">
                  {isEditing ? editTarget?.name : "Add Employee"}
                </SheetTitle>
                <p className="text-xs text-gray-400 mt-0.5">
                  {isEditing ? editTarget?.email : "Invite a new team member to this account"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 mt-4 bg-gray-100 rounded-lg p-1 w-fit">
              {[
                { id: "info" as const, label: "User Info" },
                { id: "permissions" as const, label: "Roles & Permissions" },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "px-4 py-1.5 rounded-md text-xs font-semibold transition-all",
                    activeTab === tab.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {/* ── User Info Tab ── */}
            {activeTab === "info" && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Full Name <span className="text-red-500">*</span></Label>
                  <Input placeholder="Jane Smith" value={form.name} onChange={e => setField("name", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Email Address <span className="text-red-500">*</span></Label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <Input className="pl-9" type="email" placeholder="jane@yourcompany.com" value={form.email}
                      onChange={e => setField("email", e.target.value)} disabled={isEditing} />
                  </div>
                  {isEditing && <p className="text-[11px] text-gray-400">Email address cannot be changed after invite is sent.</p>}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Phone Number <span className="text-gray-400 font-normal">(optional)</span></Label>
                  <Input placeholder="+1 (555) 000-0000" value={form.phone} onChange={e => setField("phone", e.target.value)} />
                </div>
              </>
            )}

            {/* ── Roles & Permissions Tab ── */}
            {activeTab === "permissions" && (
              <>
                {/* Role selector */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-gray-700">Role</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["admin", "user"] as const).map(role => (
                      <button
                        key={role}
                        onClick={() => handleRoleChange(role)}
                        className={cn(
                          "flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all",
                          form.role === role
                            ? role === "admin" ? "border-violet-400 bg-violet-50" : "border-blue-400 bg-blue-50"
                            : "border-gray-200 hover:border-gray-300 bg-white"
                        )}
                      >
                        {role === "admin"
                          ? <ShieldCheck className={cn("w-5 h-5 shrink-0", form.role === "admin" ? "text-violet-600" : "text-gray-400")} />
                          : <Shield className={cn("w-5 h-5 shrink-0", form.role === "user" ? "text-blue-600" : "text-gray-400")} />
                        }
                        <div>
                          <div className={cn("text-sm font-bold capitalize", form.role === role ? (role === "admin" ? "text-violet-700" : "text-blue-700") : "text-gray-600")}>
                            {role}
                          </div>
                          <div className="text-[11px] text-gray-400">{role === "admin" ? "Full access" : "Custom access"}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                  {form.role === "admin" && (
                    <p className="text-[11px] text-gray-500 bg-violet-50 border border-violet-100 rounded-lg px-3 py-2">
                      Admins have full access to all modules. Individual module permissions do not apply.
                    </p>
                  )}
                </div>

                {/* Copy Permissions */}
                {form.role === "user" && otherStaff.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-gray-700">Copy Permissions From</Label>
                    <div className="flex gap-2">
                      <Select value={copyFromId} onValueChange={setCopyFromId}>
                        <SelectTrigger className="flex-1 h-9 text-sm">
                          <SelectValue placeholder="Choose a user..." />
                        </SelectTrigger>
                        <SelectContent>
                          {otherStaff.map(s => (
                            <SelectItem key={s.id} value={String(s.id)}>
                              <span className="flex items-center gap-2">
                                {s.name}
                                <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full font-semibold", s.role === "admin" ? "bg-violet-100 text-violet-700" : "bg-blue-100 text-blue-700")}>
                                  {s.role}
                                </span>
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button size="sm" variant="outline" disabled={!copyFromId} onClick={handleCopyPermissions} className="gap-1.5 shrink-0 h-9">
                        <Copy className="w-3.5 h-3.5" /> Copy
                      </Button>
                    </div>
                  </div>
                )}

                {/* Module Permissions */}
                {form.role === "user" && (
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-gray-700">Module Access</Label>
                    <div className="border border-gray-200 rounded-xl overflow-hidden divide-y divide-gray-100">
                      {MODULE_PERMISSIONS.map(({ key, label, desc }) => (
                        <div
                          key={key}
                          onClick={() => togglePerm(key)}
                          className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors"
                        >
                          <div className="flex-1 mr-4 min-w-0">
                            <div className="text-sm font-medium text-gray-800">{label}</div>
                            <div className="text-[11px] text-gray-400 leading-tight">{desc}</div>
                          </div>
                          <Switch
                            checked={form.permissions[key]}
                            onCheckedChange={() => togglePerm(key)}
                            disabled={form.role === "admin"}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Only Assigned Data */}
                {form.role === "user" && (
                  <div
                    className="flex items-center justify-between bg-blue-50 border border-blue-100 rounded-xl px-4 py-3.5 cursor-pointer"
                    onClick={() => setField("onlyAssignedData", !form.onlyAssignedData)}
                  >
                    <div className="flex-1 mr-4">
                      <div className="text-sm font-semibold text-gray-800">Only Assigned Data</div>
                      <div className="text-[11px] text-gray-500 mt-0.5 leading-snug">
                        User will only see contacts, opportunities, and appointments assigned to them.
                      </div>
                    </div>
                    <Switch checked={form.onlyAssignedData} onCheckedChange={v => setField("onlyAssignedData", v)} />
                  </div>
                )}
              </>
            )}
          </div>

          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <div className="flex items-center justify-between w-full">
              {activeTab === "info" ? (
                <>
                  <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                  <Button onClick={() => setActiveTab("permissions")} className="gap-1.5">
                    Roles & Permissions <ChevronRight className="w-4 h-4" />
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="outline" onClick={() => setActiveTab("info")}>Back</Button>
                  <Button onClick={handleSave}>
                    {isEditing ? "Save Changes" : "Send Invitation"}
                  </Button>
                </>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Delete Confirm Dialog ── */}
      <Sheet open={deleteConfirmId !== null} onOpenChange={open => !open && setDeleteConfirmId(null)}>
        <SheetContent className="w-[400px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>Remove Staff Member?</SheetTitle>
          </SheetHeader>
          <div className="py-1 space-y-3">
            {deleteConfirmId !== null && (() => {
              const m = staff.find(s => s.id === deleteConfirmId);
              return m ? (
                <div className="flex items-center gap-3 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
                  <Avatar name={m.name} />
                  <div>
                    <div className="text-sm font-semibold text-gray-900">{m.name}</div>
                    <div className="text-xs text-gray-500">{m.email}</div>
                  </div>
                </div>
              ) : null;
            })()}
            <p className="text-sm text-gray-600">
              This will immediately revoke their access to this account. This action cannot be undone.
            </p>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteConfirmId && handleDelete(deleteConfirmId)}>
              Remove Member
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
