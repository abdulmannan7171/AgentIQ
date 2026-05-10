/**
 * AgencyAuthorization — full user management + RBAC control panel for an agency.
 *
 * Tabs:
 *   Members    — list/invite/create/remove members, set roles
 *   Permissions — per-user fine-grained permission overrides
 *   Audit      — recent auth + member actions
 */

import { useState, useEffect, useCallback } from "react";
import { useAgency } from "@/contexts/agency-context";
import { useAuth } from "@/lib/auth/AuthProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import {
  Users,
  ShieldCheck,
  ClipboardList,
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
  Shield,
  Mail,
  Copy,
  Eye,
  CheckCircle,
  Clock,
  RefreshCw,
  UserPlus,
  KeyRound,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Member {
  id: number;
  userId: number;
  role: string;
  permissions: Record<string, boolean>;
  isAccepted: boolean;
  inviteEmail: string;
  createdAt: string;
  user?: {
    email: string;
    firstName: string;
    lastName: string;
    isTemporaryPassword: boolean;
  };
}

interface AuditLog {
  id: number;
  userId: number | null;
  action: string;
  entityType: string;
  entityId: string;
  description: string | null;
  ipAddress: string;
  createdAt: string;
}

const AGENCY_ROLES = ["owner", "admin", "manager", "viewer"] as const;
type AgencyRole = (typeof AGENCY_ROLES)[number];

// ── Permission categories for the override panel ──────────────────────────────
const PERMISSION_GROUPS = [
  {
    label: "Contacts",
    perms: ["contacts:read", "contacts:write", "contacts:delete", "contacts:export"],
  },
  {
    label: "Pipeline",
    perms: ["pipeline:read", "pipeline:write", "pipeline:delete"],
  },
  {
    label: "Flows",
    perms: ["flows:read", "flows:write", "flows:delete", "flows:execute"],
  },
  {
    label: "Inbox",
    perms: ["inbox:read", "inbox:write"],
  },
  {
    label: "Calendar",
    perms: ["calendar:read", "calendar:write"],
  },
  {
    label: "Integrations",
    perms: ["integrations:read", "integrations:write"],
  },
  {
    label: "Social",
    perms: ["social:read", "social:write"],
  },
  {
    label: "Reports & Reviews",
    perms: ["reports:read", "reviews:read", "reviews:write"],
  },
  {
    label: "Forms",
    perms: ["forms:read", "forms:write"],
  },
  {
    label: "Team & Billing",
    perms: ["members:read", "members:write", "members:delete", "billing:read", "audit:read"],
  },
];

// Role defaults (mirrors backend permissions.ts for UI display)
const ROLE_DEFAULT_PERMS: Record<string, Set<string>> = {
  owner: new Set([
    "contacts:read","contacts:write","contacts:delete","contacts:export",
    "pipeline:read","pipeline:write","pipeline:delete",
    "flows:read","flows:write","flows:delete","flows:execute",
    "inbox:read","inbox:write","calendar:read","calendar:write",
    "integrations:read","integrations:write","social:read","social:write",
    "reports:read","reviews:read","reviews:write","forms:read","forms:write",
    "members:read","members:write","members:delete","billing:read","billing:manage","audit:read","admin:all",
  ]),
  admin: new Set([
    "contacts:read","contacts:write","contacts:delete","contacts:export",
    "pipeline:read","pipeline:write","pipeline:delete",
    "flows:read","flows:write","flows:delete","flows:execute",
    "inbox:read","inbox:write","calendar:read","calendar:write",
    "integrations:read","integrations:write","social:read","social:write",
    "reports:read","reviews:read","reviews:write","forms:read","forms:write",
    "members:read","members:write","billing:read","audit:read",
  ]),
  manager: new Set([
    "contacts:read","contacts:write","pipeline:read","pipeline:write",
    "flows:read","flows:write","flows:execute","inbox:read","inbox:write",
    "calendar:read","calendar:write","integrations:read","social:read","social:write",
    "reports:read","reviews:read","reviews:write","forms:read","forms:write","members:read",
  ]),
  viewer: new Set([
    "contacts:read","pipeline:read","flows:read","inbox:read",
    "calendar:read","social:read","reports:read","reviews:read","forms:read","members:read",
  ]),
};

function roleColor(role: string) {
  switch (role) {
    case "owner": return "bg-purple-100 text-purple-700 border-purple-200";
    case "admin": return "bg-blue-100 text-blue-700 border-blue-200";
    case "manager": return "bg-green-100 text-green-700 border-green-200";
    default: return "bg-gray-100 text-gray-600 border-gray-200";
  }
}

function memberInitials(m: Member) {
  if (m.user) {
    return `${m.user.firstName[0] ?? ""}${m.user.lastName[0] ?? ""}`.toUpperCase();
  }
  return (m.inviteEmail[0] ?? "?").toUpperCase();
}

function memberDisplayName(m: Member) {
  if (m.user) return `${m.user.firstName} ${m.user.lastName}`;
  return m.inviteEmail;
}

// ── Main component ────────────────────────────────────────────────────────────

export function AgencyAuthorization() {
  const { agency } = useAgency();
  const { getAccessToken, isSuperAdmin, hasAgencyRole } = useAuth();
  const { toast } = useToast();

  const agencyId = agency?.id;
  const canManage = isSuperAdmin || (agencyId ? hasAgencyRole(agencyId, ["owner", "admin"]) : false);

  const [activeTab, setActiveTab] = useState<"members" | "permissions" | "audit">("members");
  const [members, setMembers] = useState<Member[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(true);
  const [search, setSearch] = useState("");

  // Dialogs
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [permsOpen, setPermsOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);

  // Invite form
  const [inviteForm, setInviteForm] = useState({
    email: "",
    firstName: "",
    lastName: "",
    role: "manager" as AgencyRole,
    createUser: false,
    tempPassword: "",
  });
  const [inviteLoading, setInviteLoading] = useState(false);
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);

  // Edit form
  const [editRole, setEditRole] = useState<AgencyRole>("viewer");
  const [editLoading, setEditLoading] = useState(false);

  // Permission overrides
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [permsLoading, setPermsLoading] = useState(false);

  // ── Data fetching ──────────────────────────────────────────────────────────

  const authHeader = useCallback((): Record<string, string> => {
    const t = getAccessToken();
    return t ? { Authorization: `Bearer ${t}` } : {};
  }, [getAccessToken]);

  const loadMembers = useCallback(async () => {
    if (!agencyId) return;
    setIsLoadingMembers(true);
    try {
      const resp = await fetch(`/api/agencies/${agencyId}/members`, {
        headers: authHeader(),
      });
      if (!resp.ok) throw new Error("Failed to load members");
      const data = await resp.json() as Member[];
      setMembers(data);
    } catch {
      toast({ title: "Error", description: "Could not load members", variant: "destructive" });
    } finally {
      setIsLoadingMembers(false);
    }
  }, [agencyId, authHeader, toast]);

  const loadAuditLogs = useCallback(async () => {
    if (!agencyId) return;
    try {
      const resp = await fetch(`/api/audit-logs?agencyId=${agencyId}&limit=50`, {
        headers: authHeader(),
      });
      if (!resp.ok) return;
      const data = await resp.json() as { logs: AuditLog[] };
      setAuditLogs(data.logs);
    } catch {
      // Silently ignore
    }
  }, [agencyId, authHeader]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  useEffect(() => {
    if (activeTab === "audit") loadAuditLogs();
  }, [activeTab, loadAuditLogs]);

  // ── Invite / Create user ───────────────────────────────────────────────────

  async function handleInvite() {
    if (!agencyId) return;
    setInviteLoading(true);
    setCreatedPassword(null);
    try {
      if (inviteForm.createUser) {
        // Create a new user account + add to agency
        const resp = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeader() },
          body: JSON.stringify({
            email: inviteForm.email.trim().toLowerCase(),
            firstName: inviteForm.firstName.trim(),
            lastName: inviteForm.lastName.trim(),
            systemRole: "user",
            temporaryPassword: inviteForm.tempPassword || undefined,
            agencyId,
            agencyRole: inviteForm.role,
          }),
        });
        const data = await resp.json() as { id?: number; temporaryPassword?: string; error?: string };
        if (!resp.ok) throw new Error(data.error ?? "Failed to create user");
        setCreatedPassword(data.temporaryPassword ?? null);
        await loadMembers();
        toast({ title: "User created", description: `${inviteForm.email} has been created and added to the agency.` });
      } else {
        // Invite existing / pending user
        const resp = await fetch(`/api/agencies/${agencyId}/members`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeader() },
          body: JSON.stringify({ email: inviteForm.email.trim().toLowerCase(), role: inviteForm.role }),
        });
        const data = await resp.json() as { error?: string };
        if (!resp.ok) throw new Error(data.error ?? "Failed to invite member");
        await loadMembers();
        toast({ title: "Invitation sent", description: `${inviteForm.email} has been invited.` });
        setInviteOpen(false);
      }
      setInviteForm({ email: "", firstName: "", lastName: "", role: "manager", createUser: false, tempPassword: "" });
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Operation failed", variant: "destructive" });
    } finally {
      setInviteLoading(false);
    }
  }

  // ── Update role ────────────────────────────────────────────────────────────

  async function handleEditRole() {
    if (!agencyId || !selectedMember) return;
    setEditLoading(true);
    try {
      const resp = await fetch(`/api/agencies/${agencyId}/members/${selectedMember.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({ role: editRole }),
      });
      const data = await resp.json() as { error?: string };
      if (!resp.ok) throw new Error(data.error ?? "Failed to update role");
      await loadMembers();
      setEditOpen(false);
      toast({ title: "Role updated", description: `${memberDisplayName(selectedMember)}'s role has been changed to ${editRole}.` });
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Update failed", variant: "destructive" });
    } finally {
      setEditLoading(false);
    }
  }

  // ── Save permission overrides ──────────────────────────────────────────────

  async function handleSavePerms() {
    if (!agencyId || !selectedMember) return;
    setPermsLoading(true);
    try {
      const resp = await fetch(`/api/agencies/${agencyId}/members/${selectedMember.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({ permissions: overrides }),
      });
      const data = await resp.json() as { error?: string };
      if (!resp.ok) throw new Error(data.error ?? "Failed to save permissions");
      await loadMembers();
      setPermsOpen(false);
      toast({ title: "Permissions saved", description: "Permission overrides have been updated." });
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Save failed", variant: "destructive" });
    } finally {
      setPermsLoading(false);
    }
  }

  // ── Remove member ──────────────────────────────────────────────────────────

  async function handleRemove(member: Member) {
    if (!agencyId) return;
    try {
      const resp = await fetch(`/api/agencies/${agencyId}/members/${member.id}`, {
        method: "DELETE",
        headers: authHeader(),
      });
      const data = await resp.json() as { error?: string };
      if (!resp.ok) throw new Error(data.error ?? "Failed to remove member");
      await loadMembers();
      toast({ title: "Member removed", description: `${memberDisplayName(member)} has been removed.` });
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "Remove failed", variant: "destructive" });
    }
  }

  // ── Open permission editor ─────────────────────────────────────────────────

  function openPerms(member: Member) {
    setSelectedMember(member);
    setOverrides((member.permissions as Record<string, boolean>) ?? {});
    setPermsOpen(true);
  }

  function openEdit(member: Member) {
    setSelectedMember(member);
    setEditRole(member.role as AgencyRole);
    setEditOpen(true);
  }

  // ── Effective permission resolver ──────────────────────────────────────────

  function effectivePerms(member: Member): Set<string> {
    const base = new Set(ROLE_DEFAULT_PERMS[member.role] ?? []);
    const ov = (member.permissions as Record<string, boolean>) ?? {};
    for (const [p, granted] of Object.entries(ov)) {
      if (granted) base.add(p);
      else base.delete(p);
    }
    return base;
  }

  // ── Filter ────────────────────────────────────────────────────────────────

  const filtered = members.filter((m) => {
    const q = search.toLowerCase();
    return (
      memberDisplayName(m).toLowerCase().includes(q) ||
      m.inviteEmail.toLowerCase().includes(q) ||
      m.role.toLowerCase().includes(q)
    );
  });

  // ── Render ────────────────────────────────────────────────────────────────

  const TABS = [
    { key: "members", label: "Members", icon: Users },
    { key: "permissions", label: "Permissions", icon: ShieldCheck },
    { key: "audit", label: "Audit Log", icon: ClipboardList },
  ] as const;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Authorization</h1>
          <p className="text-muted-foreground mt-1">
            Manage users, roles, and access control for this agency.
          </p>
        </div>
        {canManage && (
          <Button onClick={() => { setCreatedPassword(null); setInviteOpen(true); }} className="gap-2">
            <UserPlus className="w-4 h-4" />
            Add member
          </Button>
        )}
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 border-b border-border">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px",
              activeTab === key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* ── Members tab ─────────────────────────────────────────────────────── */}
      {activeTab === "members" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Input
              placeholder="Search by name, email or role..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-sm"
            />
            <span className="text-sm text-muted-foreground">{filtered.length} member{filtered.length !== 1 ? "s" : ""}</span>
            <Button variant="ghost" size="icon" onClick={loadMembers} title="Refresh">
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              {isLoadingMembers ? (
                <div className="py-12 text-center text-sm text-muted-foreground">Loading members...</div>
              ) : filtered.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">No members found.</div>
              ) : (
                <div className="divide-y divide-border">
                  {filtered.map((member) => (
                    <div key={member.id} className="flex items-center justify-between px-6 py-4 hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-sm font-bold text-white shrink-0">
                          {memberInitials(member)}
                        </div>
                        <div>
                          <div className="font-medium text-sm flex items-center gap-2">
                            {memberDisplayName(member)}
                            {member.user?.isTemporaryPassword && (
                              <span title="Temporary password — user must reset on first login" className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 border border-amber-200">
                                <KeyRound className="w-2.5 h-2.5" />
                                Temp password
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Mail className="w-3 h-3" />
                            {member.inviteEmail}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className={cn("capitalize text-xs", roleColor(member.role))}>
                          {member.role === "owner" && <Shield className="w-2.5 h-2.5 mr-1" />}
                          {member.role}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs flex items-center gap-1",
                            member.isAccepted
                              ? "text-green-700 border-green-200 bg-green-50"
                              : "text-amber-700 border-amber-200 bg-amber-50"
                          )}
                        >
                          {member.isAccepted ? <CheckCircle className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
                          {member.isAccepted ? "Active" : "Pending"}
                        </Badge>

                        {canManage && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openEdit(member)} className="gap-2">
                                <Pencil className="w-3.5 h-3.5" />
                                Change role
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openPerms(member)} className="gap-2">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Override permissions
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => handleRemove(member)}
                                className="gap-2 text-destructive focus:text-destructive"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove member
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Permissions tab ──────────────────────────────────────────────────── */}
      {activeTab === "permissions" && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Effective permissions per member. Green = granted by role or override. Override icons show manual grants (+) or revocations (−).
          </p>
          {members.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">No members.</div>
          ) : (
            members.map((member) => {
              const eff = effectivePerms(member);
              const ov = (member.permissions as Record<string, boolean>) ?? {};
              return (
                <Card key={member.id}>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold text-white">
                          {memberInitials(member)}
                        </div>
                        <span>{memberDisplayName(member)}</span>
                        <Badge variant="outline" className={cn("capitalize text-xs", roleColor(member.role))}>
                          {member.role}
                        </Badge>
                      </div>
                      {canManage && (
                        <Button variant="ghost" size="sm" className="gap-1.5 h-7" onClick={() => openPerms(member)}>
                          <Pencil className="w-3 h-3" />
                          Edit overrides
                        </Button>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {PERMISSION_GROUPS.map((group) => (
                        <div key={group.label}>
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">{group.label}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {group.perms.map((perm) => {
                              const granted = eff.has(perm);
                              const hasOverride = perm in ov;
                              const overrideGrant = ov[perm];
                              return (
                                <span
                                  key={perm}
                                  className={cn(
                                    "inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border font-mono",
                                    granted
                                      ? "bg-green-50 text-green-700 border-green-200"
                                      : "bg-gray-50 text-gray-400 border-gray-200 line-through"
                                  )}
                                >
                                  {hasOverride && (
                                    <span className={cn("font-bold", overrideGrant ? "text-blue-600" : "text-red-500")}>
                                      {overrideGrant ? "+" : "−"}
                                    </span>
                                  )}
                                  {perm.split(":")[1]}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* ── Audit tab ────────────────────────────────────────────────────────── */}
      {activeTab === "audit" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ClipboardList className="w-4 h-4" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {auditLogs.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">No audit records found.</div>
            ) : (
              <div className="divide-y divide-border">
                {auditLogs.map((log) => (
                  <div key={log.id} className="px-6 py-3 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">{log.action}</code>
                        <span className="text-xs text-muted-foreground">{log.entityType} #{log.entityId}</span>
                        {log.description && (
                          <span className="text-xs text-muted-foreground truncate">{log.description}</span>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-2">
                        <span>{log.ipAddress}</span>
                        {log.userId && <span>user #{log.userId}</span>}
                      </div>
                    </div>
                    <span className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Invite / Create user dialog ──────────────────────────────────────── */}
      <Sheet open={inviteOpen} onOpenChange={(o) => { if (!o) { setCreatedPassword(null); } setInviteOpen(o); }}>
        <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>Add member</SheetTitle>
          </SheetHeader>

          {createdPassword ? (
            <div className="space-y-4">
              <div className="rounded-md bg-green-50 border border-green-200 p-4 space-y-3">
                <p className="text-sm font-semibold text-green-800 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  User created successfully
                </p>
                <div>
                  <p className="text-xs text-green-700 mb-1.5">Temporary password (shown once — share securely):</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-sm font-mono bg-white border border-green-200 rounded px-3 py-2 text-green-900">
                      {createdPassword}
                    </code>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-9 w-9 shrink-0"
                      onClick={() => { navigator.clipboard.writeText(createdPassword); toast({ title: "Copied" }); }}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                  <p className="text-[11px] text-green-600 mt-1.5">
                    The user will be required to change this password on first login.
                  </p>
                </div>
              </div>
              <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
                <Button onClick={() => { setCreatedPassword(null); setInviteOpen(false); }}>Done</Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <div className="flex items-center justify-between">
                <Label>Create new user account</Label>
                <Switch
                  checked={inviteForm.createUser}
                  onCheckedChange={(v) => setInviteForm((f) => ({ ...f, createUser: v }))}
                />
              </div>

              {inviteForm.createUser && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>First name</Label>
                    <Input
                      placeholder="Jane"
                      value={inviteForm.firstName}
                      onChange={(e) => setInviteForm((f) => ({ ...f, firstName: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Last name</Label>
                    <Input
                      placeholder="Smith"
                      value={inviteForm.lastName}
                      onChange={(e) => setInviteForm((f) => ({ ...f, lastName: e.target.value }))}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Email address</Label>
                <Input
                  type="email"
                  placeholder="user@company.com"
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Agency role</Label>
                <Select value={inviteForm.role} onValueChange={(v) => setInviteForm((f) => ({ ...f, role: v as AgencyRole }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {AGENCY_ROLES.map((r) => (
                      <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {inviteForm.createUser && (
                <div className="space-y-1.5">
                  <Label>Temporary password <span className="text-muted-foreground font-normal">(optional — auto-generated if empty)</span></Label>
                  <Input
                    type="text"
                    placeholder="Leave blank to auto-generate"
                    value={inviteForm.tempPassword}
                    onChange={(e) => setInviteForm((f) => ({ ...f, tempPassword: e.target.value }))}
                  />
                </div>
              )}

              <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
                <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
                <Button
                  onClick={handleInvite}
                  disabled={inviteLoading || !inviteForm.email || (inviteForm.createUser && (!inviteForm.firstName || !inviteForm.lastName))}
                >
                  {inviteLoading ? "..." : inviteForm.createUser ? "Create & add" : "Send invite"}
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* ── Edit role dialog ─────────────────────────────────────────────────── */}
      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent className="w-[400px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>Change role — {selectedMember ? memberDisplayName(selectedMember) : ""}</SheetTitle>
          </SheetHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>New role</Label>
              <Select value={editRole} onValueChange={(v) => setEditRole(v as AgencyRole)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {AGENCY_ROLES.map((r) => (
                    <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selectedMember && (
              <div className="rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                Role grants {ROLE_DEFAULT_PERMS[editRole]?.size ?? 0} base permissions.
                Existing overrides will be preserved.
              </div>
            )}
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={handleEditRole} disabled={editLoading}>
              {editLoading ? "Saving..." : "Save"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Permission overrides dialog ──────────────────────────────────────── */}
      <Sheet open={permsOpen} onOpenChange={setPermsOpen}>
        <SheetContent className="w-[640px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              Permission overrides — {selectedMember ? memberDisplayName(selectedMember) : ""}
            </SheetTitle>
          </SheetHeader>

          {selectedMember && (
            <div className="space-y-1 mb-2">
              <div className="rounded-md bg-blue-50 border border-blue-100 px-3 py-2 text-xs text-blue-800">
                Base role: <strong className="capitalize">{selectedMember.role}</strong>.
                Toggles here override the role's default grants.
                Enabled = force-grant even if role doesn't include it.
                Disabled = force-revoke even if role includes it.
                Leave unchanged to follow the role default.
              </div>
            </div>
          )}

          <div className="space-y-5">
            {PERMISSION_GROUPS.map((group) => {
              const roleBase = ROLE_DEFAULT_PERMS[selectedMember?.role ?? "viewer"] ?? new Set();
              return (
                <div key={group.label}>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">{group.label}</p>
                  <div className="space-y-2">
                    {group.perms.map((perm) => {
                      const roleDefault = roleBase.has(perm);
                      const hasOverride = perm in overrides;
                      const overrideVal = overrides[perm];
                      const effective = hasOverride ? overrideVal : roleDefault;

                      return (
                        <div key={perm} className="flex items-center justify-between py-1">
                          <div className="flex items-center gap-2">
                            <code className="text-xs font-mono text-muted-foreground">{perm}</code>
                            {hasOverride && (
                              <Badge variant="outline" className={cn("text-[10px]", overrideVal ? "text-blue-600 border-blue-200 bg-blue-50" : "text-red-600 border-red-200 bg-red-50")}>
                                {overrideVal ? "overridden on" : "overridden off"}
                              </Badge>
                            )}
                            {!hasOverride && (
                              <span className="text-[10px] text-muted-foreground">{roleDefault ? "role default: on" : "role default: off"}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {hasOverride && (
                              <button
                                onClick={() => {
                                  const n = { ...overrides };
                                  delete n[perm];
                                  setOverrides(n);
                                }}
                                className="text-[10px] text-muted-foreground hover:text-foreground underline"
                              >
                                Reset
                              </button>
                            )}
                            <Switch
                              checked={!!effective}
                              onCheckedChange={(v) => {
                                if (v === roleDefault) {
                                  // Remove override (follow role default)
                                  const n = { ...overrides };
                                  delete n[perm];
                                  setOverrides(n);
                                } else {
                                  setOverrides((o) => ({ ...o, [perm]: v }));
                                }
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setPermsOpen(false)}>Cancel</Button>
            <Button onClick={handleSavePerms} disabled={permsLoading}>
              {permsLoading ? "Saving..." : "Save overrides"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
