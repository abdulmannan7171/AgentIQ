/**
 * Admin User Detail page — /admin/users/:userId
 *
 * Tabs: Overview / Memberships / Sessions / Audit Trail
 * Superadmin only.
 *
 * Memberships tab supports full CRUD:
 *   - Add agency membership (agency + role selector)
 *   - Edit agency membership role + permission overrides
 *   - Remove agency membership
 *   - Add account membership (agency filter → account + role + overrides + scoping)
 *   - Edit account membership role + permission overrides + visibility scoping
 *   - Remove account membership
 */

import { useState, useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  ChevronLeft,
  Plus,
  X,
  ChevronDown,
  Settings2,
  ChevronUp,
  Check,
  Pencil,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PERMISSION_GROUPS,
  ACCOUNT_ROLE_GRANTS,
} from "@workspace/api-zod";

// ── Types ─────────────────────────────────────────────────────────────────────

interface UserDetail {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  systemRole: string;
  status: string;
  phone: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface AgencyMembership {
  id: number;
  agencyId: number;
  agencyName: string | null;
  role: string;
  permissions: Record<string, boolean>;
  isAccepted: boolean;
  createdAt: string;
}

interface AccountMembership {
  id: number;
  accountId: number;
  accountName: string | null;
  agencyId: number | null;
  agencyName: string | null;
  role: string;
  permissions: Record<string, boolean>;
  visiblePipelineIds: number[] | null;
  visibleContactTags: string[] | null;
  isAccepted: boolean;
  createdAt: string;
}

interface Agency {
  id: number;
  name: string;
}

interface Account {
  id: number;
  name: string;
  agencyId: number | null;
}

interface Pipeline {
  id: number;
  name: string;
}

interface AuditLog {
  id: number;
  action: string;
  entityType: string;
  entityId: string | number;
  createdAt: string;
  ipAddress: string | null;
}

type Tab = "overview" | "memberships" | "sessions" | "audit";
type AgencyRole = "owner" | "admin" | "manager" | "viewer";
type AccountRole = "admin" | "manager" | "agent" | "viewer";

// ── Constants ─────────────────────────────────────────────────────────────────

const AGENCY_ROLES: { value: AgencyRole; label: string }[] = [
  { value: "owner", label: "Owner" },
  { value: "admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "viewer", label: "Viewer" },
];

const ACCOUNT_ROLES: { value: AccountRole; label: string }[] = [
  { value: "admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "agent", label: "Agent" },
  { value: "viewer", label: "Viewer" },
];

const ROLE_GRANT_SETS: Record<AccountRole, Set<string>> = {
  admin: new Set(ACCOUNT_ROLE_GRANTS.admin ?? []),
  manager: new Set(ACCOUNT_ROLE_GRANTS.manager ?? []),
  agent: new Set(ACCOUNT_ROLE_GRANTS.agent ?? []),
  viewer: new Set(ACCOUNT_ROLE_GRANTS.viewer ?? []),
};

// ── Small helpers ─────────────────────────────────────────────────────────────

function inputCls(extra = "") {
  return cn(
    "w-full h-9 px-3 rounded-md border border-gray-200 text-sm outline-none",
    "focus:ring-1 focus:ring-indigo-400 focus:border-indigo-400 bg-white",
    extra,
  );
}

function SelectNative({
  value,
  onChange,
  disabled,
  placeholder,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  placeholder?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={cn(
          inputCls("appearance-none pr-8 cursor-pointer"),
          disabled && "opacity-50 cursor-not-allowed",
        )}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
    </div>
  );
}

// ── Permission checkbox ────────────────────────────────────────────────────────

function PermCheckbox({
  perm,
  roleGranted,
  override,
  onClick,
}: {
  perm: string;
  roleGranted: boolean;
  override: boolean | undefined;
  onClick: () => void;
}) {
  const isChecked = override !== undefined ? override : roleGranted;
  const isExplicit = override !== undefined;
  const label = perm.split(":")[1] ?? perm;

  return (
    <button
      type="button"
      onClick={onClick}
      title={
        isExplicit
          ? override
            ? "Explicitly granted — click to revert to role default"
            : "Explicitly revoked — click to revert to role default"
          : roleGranted
          ? "Granted by role — click to revoke"
          : "Not granted by role — click to grant"
      }
      className={cn(
        "flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-mono transition-colors",
        isExplicit && override === true
          ? "bg-indigo-100 text-indigo-700 ring-1 ring-indigo-400"
          : isExplicit && override === false
          ? "bg-red-50 text-red-500 ring-1 ring-red-300 line-through"
          : isChecked
          ? "bg-gray-100 text-gray-700"
          : "bg-white text-gray-400 border border-gray-200",
      )}
    >
      <span
        className={cn(
          "w-3 h-3 rounded-sm border flex items-center justify-center shrink-0",
          isChecked
            ? isExplicit && override === true
              ? "bg-indigo-500 border-indigo-500"
              : "bg-gray-400 border-gray-400"
            : isExplicit && override === false
            ? "border-red-400"
            : "border-gray-300",
        )}
      >
        {isChecked && <Check className="w-2 h-2 text-white" />}
      </span>
      {label}
    </button>
  );
}

// ── Permission overrides panel ─────────────────────────────────────────────────

function PermOverridesPanel({
  accountRole,
  overrides,
  onChange,
}: {
  accountRole: AccountRole;
  overrides: Record<string, boolean>;
  onChange: (overrides: Record<string, boolean>) => void;
}) {
  const roleGrantSet = useMemo(
    () => ROLE_GRANT_SETS[accountRole] ?? new Set<string>(),
    [accountRole],
  );

  function handlePermClick(perm: string) {
    const next = { ...overrides };
    if (next[perm] !== undefined) {
      delete next[perm];
    } else {
      next[perm] = !roleGrantSet.has(perm);
    }
    onChange(next);
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-400">
        Gray = role default. Blue = explicitly granted. Red strikethrough = explicitly revoked. Click to toggle.
      </p>
      {Object.entries(PERMISSION_GROUPS).map(([group, perms]) => (
        <div key={group} className="flex items-start gap-2">
          <span className="text-xs font-medium text-gray-500 w-24 shrink-0 pt-0.5">
            {group}
          </span>
          <div className="flex flex-wrap gap-1">
            {perms.map((perm) => (
              <PermCheckbox
                key={perm}
                perm={perm}
                roleGranted={roleGrantSet.has(perm)}
                override={overrides[perm]}
                onClick={() => handlePermClick(perm)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Add Agency Membership form ─────────────────────────────────────────────────

function AddAgencyMembershipForm({
  userId,
  agencies,
  existingAgencyIds,
  onDone,
}: {
  userId: number;
  agencies: Agency[];
  existingAgencyIds: Set<number>;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [agencyId, setAgencyId] = useState<number | null>(null);
  const [role, setRole] = useState<AgencyRole>("viewer");
  const [saving, setSaving] = useState(false);

  const available = agencies.filter((a) => !existingAgencyIds.has(a.id));

  async function handleAdd() {
    if (!agencyId) return;
    setSaving(true);
    try {
      await apiFetch(`/admin/users/${userId}/agency-memberships`, {
        method: "POST",
        body: JSON.stringify({ agencyId, role }),
      });
      toast({ title: "Agency membership added" });
      queryClient.invalidateQueries({ queryKey: ["admin-user-memberships", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin-user-detail", userId] });
      onDone();
    } catch (err) {
      toast({
        title: "Failed to add membership",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  if (available.length === 0) {
    return (
      <p className="text-sm text-gray-400 italic">
        This user already has memberships in all agencies.
      </p>
    );
  }

  return (
    <div className="border border-dashed border-gray-200 rounded-lg p-4 space-y-3">
      <div className="text-xs font-medium text-gray-500">Add agency membership</div>
      <div className="grid grid-cols-2 gap-3">
        <SelectNative
          value={agencyId?.toString() ?? ""}
          onChange={(v) => setAgencyId(v ? parseInt(v) : null)}
          placeholder="Select agency…"
        >
          {available.map((a) => (
            <option key={a.id} value={a.id.toString()}>{a.name}</option>
          ))}
        </SelectNative>
        <SelectNative value={role} onChange={(v) => setRole(v as AgencyRole)}>
          {AGENCY_ROLES.map((r) => (
            <option key={r.value} value={r.value}>{r.label}</option>
          ))}
        </SelectNative>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!agencyId || saving}
          onClick={handleAdd}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          {saving ? "Adding…" : "Add"}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="px-3 py-1.5 rounded-lg text-sm text-gray-500 hover:bg-gray-100 transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// ── Edit Agency Membership form ────────────────────────────────────────────────

function EditAgencyMembershipForm({
  userId,
  membership,
  onDone,
}: {
  userId: number;
  membership: AgencyMembership;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [role, setRole] = useState<AgencyRole>(membership.role as AgencyRole);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await apiFetch(`/admin/users/${userId}/agency-memberships/${membership.id}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      toast({ title: "Agency membership updated" });
      queryClient.invalidateQueries({ queryKey: ["admin-user-memberships", userId] });
      onDone();
    } catch (err) {
      toast({
        title: "Failed to update",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-2 p-3 bg-gray-50 border border-gray-100 rounded-lg space-y-3">
      <div className="text-xs font-medium text-gray-500">Change role</div>
      <SelectNative value={role} onChange={(v) => setRole(v as AgencyRole)}>
        {AGENCY_ROLES.map((r) => (
          <option key={r.value} value={r.value}>{r.label}</option>
        ))}
      </SelectNative>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="px-3 py-1.5 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="px-3 py-1.5 rounded-lg text-sm text-gray-500 hover:bg-gray-100 transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// ── Agency Membership row ──────────────────────────────────────────────────────

function AgencyMembershipRow({
  userId,
  membership,
}: {
  userId: number;
  membership: AgencyMembership;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);

  async function handleRemove() {
    if (!confirm(`Remove agency membership for "${membership.agencyName ?? `Agency #${membership.agencyId}`}"?`)) return;
    setRemoving(true);
    try {
      await apiFetch(`/admin/users/${userId}/agency-memberships/${membership.id}`, { method: "DELETE" });
      toast({ title: "Agency membership removed" });
      queryClient.invalidateQueries({ queryKey: ["admin-user-memberships", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin-user-detail", userId] });
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
      setRemoving(false);
    }
  }

  const overrideCount = Object.keys(membership.permissions ?? {}).length;

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3 bg-white">
        <div className="flex-1 min-w-0">
          <span className="text-sm font-medium text-gray-800">
            {membership.agencyName ?? `Agency #${membership.agencyId}`}
          </span>
          <span className={cn(
            "ml-2 text-xs px-1.5 py-0.5 rounded-full border capitalize font-medium",
            "bg-purple-50 text-purple-700 border-purple-200",
          )}>
            {membership.role}
          </span>
          {overrideCount > 0 && (
            <span className="ml-1 text-xs px-1.5 py-0.5 bg-indigo-100 text-indigo-700 rounded">
              {overrideCount} override{overrideCount !== 1 ? "s" : ""}
            </span>
          )}
          {!membership.isAccepted && (
            <span className="ml-1 text-xs px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded">
              pending
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            title="Edit role"
            className="p-1.5 rounded text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRemove}
            disabled={removing}
            title="Remove membership"
            className="p-1.5 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      {editing && (
        <EditAgencyMembershipForm
          userId={userId}
          membership={membership}
          onDone={() => setEditing(false)}
        />
      )}
    </div>
  );
}

// ── Add Account Membership form ────────────────────────────────────────────────

function AddAccountMembershipForm({
  userId,
  agencies,
  existingAccountIds,
  onDone,
}: {
  userId: number;
  agencies: Agency[];
  existingAccountIds: Set<number>;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [pendingAgencyId, setPendingAgencyId] = useState<number | null>(null);
  const [accountId, setAccountId] = useState<number | null>(null);
  const [role, setRole] = useState<AccountRole>("viewer");
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [showPerms, setShowPerms] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: accounts = [], isLoading: accountsLoading } = useQuery<Account[]>({
    queryKey: ["accounts-for-agency", pendingAgencyId],
    queryFn: () => apiFetch(`/accounts?agencyId=${pendingAgencyId}`),
    enabled: pendingAgencyId !== null,
    staleTime: 30_000,
  });

  const available = accounts.filter((a) => !existingAccountIds.has(a.id));

  function handleAgencyChange(v: string) {
    setPendingAgencyId(v ? parseInt(v) : null);
    setAccountId(null);
  }

  async function handleAdd() {
    if (!accountId) return;
    setSaving(true);
    try {
      await apiFetch(`/admin/users/${userId}/account-memberships`, {
        method: "POST",
        body: JSON.stringify({
          accountId,
          role,
          permissions: Object.keys(overrides).length ? overrides : undefined,
        }),
      });
      toast({ title: "Account membership added" });
      queryClient.invalidateQueries({ queryKey: ["admin-user-memberships", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin-user-detail", userId] });
      onDone();
    } catch (err) {
      toast({
        title: "Failed to add membership",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="border border-dashed border-gray-200 rounded-lg p-4 space-y-3">
      <div className="text-xs font-medium text-gray-500">Add account membership</div>

      <div className="grid grid-cols-2 gap-3">
        <SelectNative
          value={pendingAgencyId?.toString() ?? ""}
          onChange={handleAgencyChange}
          placeholder="Filter by agency…"
        >
          {agencies.map((a) => (
            <option key={a.id} value={a.id.toString()}>{a.name}</option>
          ))}
        </SelectNative>

        <SelectNative
          value={accountId?.toString() ?? ""}
          onChange={(v) => setAccountId(v ? parseInt(v) : null)}
          placeholder={
            !pendingAgencyId ? "Select agency first…" :
            accountsLoading ? "Loading…" :
            available.length === 0 ? "No accounts available" :
            "Select account…"
          }
          disabled={!pendingAgencyId || accountsLoading || available.length === 0}
        >
          {available.map((a) => (
            <option key={a.id} value={a.id.toString()}>{a.name}</option>
          ))}
        </SelectNative>
      </div>

      {accountId && (
        <>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Role</label>
            <SelectNative value={role} onChange={(v) => setRole(v as AccountRole)}>
              {ACCOUNT_ROLES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </SelectNative>
          </div>

          <button
            type="button"
            onClick={() => setShowPerms((v) => !v)}
            className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 font-medium"
          >
            {showPerms ? <ChevronUp className="w-3.5 h-3.5" /> : <Settings2 className="w-3.5 h-3.5" />}
            {showPerms ? "Hide permission overrides" : "Set permission overrides (optional)"}
          </button>

          {showPerms && (
            <div className="border border-gray-100 rounded-lg p-3 bg-gray-50">
              <PermOverridesPanel
                accountRole={role}
                overrides={overrides}
                onChange={setOverrides}
              />
            </div>
          )}
        </>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          disabled={!accountId || saving}
          onClick={handleAdd}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          {saving ? "Adding…" : "Add"}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="px-3 py-1.5 rounded-lg text-sm text-gray-500 hover:bg-gray-100 transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// ── Edit Account Membership form ───────────────────────────────────────────────

function EditAccountMembershipForm({
  userId,
  membership,
  onDone,
}: {
  userId: number;
  membership: AccountMembership;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [role, setRole] = useState<AccountRole>(membership.role as AccountRole);
  const [overrides, setOverrides] = useState<Record<string, boolean>>(membership.permissions ?? {});
  const [visiblePipelineIds, setVisiblePipelineIds] = useState<number[] | null>(membership.visiblePipelineIds ?? null);
  const [visibleContactTags, setVisibleContactTags] = useState<string[] | null>(membership.visibleContactTags ?? null);
  const [showPerms, setShowPerms] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: pipelines = [] } = useQuery<Pipeline[]>({
    queryKey: ["account-pipelines", membership.accountId],
    queryFn: () => apiFetch(`/accounts/${membership.accountId}/pipelines`),
    staleTime: 60_000,
    enabled: showPerms,
  });

  const { data: tags = [] } = useQuery<string[]>({
    queryKey: ["account-tags", membership.accountId],
    queryFn: () => apiFetch(`/accounts/${membership.accountId}/tags`),
    staleTime: 60_000,
    enabled: showPerms,
  });

  function handleRoleChange(newRole: AccountRole) {
    const newGrantSet = ROLE_GRANT_SETS[newRole] ?? new Set<string>();
    const cleaned: Record<string, boolean> = {};
    for (const [perm, value] of Object.entries(overrides)) {
      if (value !== newGrantSet.has(perm)) cleaned[perm] = value;
    }
    setRole(newRole);
    setOverrides(cleaned);
  }

  function togglePipeline(id: number) {
    const cur = visiblePipelineIds ?? [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    setVisiblePipelineIds(next.length ? next : null);
  }

  function toggleTag(tag: string) {
    const cur = visibleContactTags ?? [];
    const next = cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag];
    setVisibleContactTags(next.length ? next : null);
  }

  async function handleSave() {
    setSaving(true);
    try {
      await apiFetch(`/admin/users/${userId}/account-memberships/${membership.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          role,
          permissions: overrides,
          visiblePipelineIds,
          visibleContactTags,
        }),
      });
      toast({ title: "Account membership updated" });
      queryClient.invalidateQueries({ queryKey: ["admin-user-memberships", userId] });
      onDone();
    } catch (err) {
      toast({
        title: "Failed to update",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  const overrideCount = Object.keys(overrides).length;

  return (
    <div className="border-t border-gray-100 bg-gray-50 p-4 space-y-4">
      {/* Role */}
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Role</label>
        <div className="w-40">
          <SelectNative value={role} onChange={(v) => handleRoleChange(v as AccountRole)}>
            {ACCOUNT_ROLES.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </SelectNative>
        </div>
      </div>

      {/* Permission overrides toggle */}
      <button
        type="button"
        onClick={() => setShowPerms((v) => !v)}
        className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 font-medium"
      >
        {showPerms ? <ChevronUp className="w-3.5 h-3.5" /> : <Settings2 className="w-3.5 h-3.5" />}
        Permission overrides
        {overrideCount > 0 && (
          <span className="ml-1 px-1.5 py-0.5 bg-indigo-100 text-indigo-700 rounded text-xs">
            {overrideCount} active
          </span>
        )}
      </button>

      {showPerms && (
        <div className="space-y-4">
          <PermOverridesPanel accountRole={role} overrides={overrides} onChange={setOverrides} />

          {/* Pipeline scoping */}
          {pipelines.length > 0 && (
            <div>
              <div className="text-xs font-medium text-gray-600 mb-1.5">
                Restrict to pipelines{" "}
                <span className="text-gray-400 font-normal">(blank = all)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pipelines.map((p) => {
                  const sel = (visiblePipelineIds ?? []).includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePipeline(p.id)}
                      className={cn(
                        "text-xs px-2 py-0.5 rounded-full border transition-colors",
                        sel
                          ? "bg-indigo-100 border-indigo-400 text-indigo-700"
                          : "bg-white border-gray-200 text-gray-500 hover:border-gray-400",
                      )}
                    >
                      {sel && <Check className="w-3 h-3 inline mr-0.5 -mt-0.5" />}
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tag scoping */}
          {tags.length > 0 && (
            <div>
              <div className="text-xs font-medium text-gray-600 mb-1.5">
                Restrict to contact tags{" "}
                <span className="text-gray-400 font-normal">(blank = all)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => {
                  const sel = (visibleContactTags ?? []).includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={cn(
                        "text-xs px-2 py-0.5 rounded-full border transition-colors",
                        sel
                          ? "bg-amber-100 border-amber-400 text-amber-700"
                          : "bg-white border-gray-200 text-gray-500 hover:border-gray-400",
                      )}
                    >
                      {sel && <Check className="w-3 h-3 inline mr-0.5 -mt-0.5" />}
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="px-4 py-1.5 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="px-3 py-1.5 rounded-lg text-sm text-gray-500 hover:bg-gray-100 transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// ── Account Membership row ─────────────────────────────────────────────────────

function AccountMembershipRow({
  userId,
  membership,
}: {
  userId: number;
  membership: AccountMembership;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);

  const overrideCount = Object.keys(membership.permissions ?? {}).length;
  const pipelineScopeCount = membership.visiblePipelineIds?.length ?? 0;
  const tagScopeCount = membership.visibleContactTags?.length ?? 0;

  async function handleRemove() {
    if (!confirm(`Remove account membership for "${membership.accountName ?? `Account #${membership.accountId}`}"?`)) return;
    setRemoving(true);
    try {
      await apiFetch(`/admin/users/${userId}/account-memberships/${membership.id}`, { method: "DELETE" });
      toast({ title: "Account membership removed" });
      queryClient.invalidateQueries({ queryKey: ["admin-user-memberships", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin-user-detail", userId] });
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
      setRemoving(false);
    }
  }

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3 bg-white">
        <div className="flex-1 min-w-0">
          <span className="text-sm font-medium text-gray-800">
            {membership.accountName ?? `Account #${membership.accountId}`}
          </span>
          <span className={cn(
            "ml-2 text-xs px-1.5 py-0.5 rounded-full border capitalize font-medium",
            "bg-blue-50 text-blue-700 border-blue-200",
          )}>
            {membership.role}
          </span>
          {membership.agencyName && (
            <span className="ml-2 text-xs text-gray-400">
              {membership.agencyName}
            </span>
          )}
          {overrideCount > 0 && (
            <span className="ml-1 text-xs px-1.5 py-0.5 bg-indigo-100 text-indigo-700 rounded">
              {overrideCount} override{overrideCount !== 1 ? "s" : ""}
            </span>
          )}
          {(pipelineScopeCount > 0 || tagScopeCount > 0) && (
            <span className="ml-1 text-xs px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded">
              scoped
            </span>
          )}
          {!membership.isAccepted && (
            <span className="ml-1 text-xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">
              pending
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            title={editing ? "Collapse" : "Edit role & permissions"}
            className="p-1.5 rounded text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
          >
            {editing ? <ChevronUp className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleRemove}
            disabled={removing}
            title="Remove membership"
            className="p-1.5 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      {editing && (
        <EditAccountMembershipForm
          userId={userId}
          membership={membership}
          onDone={() => setEditing(false)}
        />
      )}
    </div>
  );
}

// ── Memberships tab ────────────────────────────────────────────────────────────

function MembershipsTab({ userId }: { userId: number }) {
  const [showAddAgency, setShowAddAgency] = useState(false);
  const [showAddAccount, setShowAddAccount] = useState(false);

  const { data, isLoading } = useQuery<{
    agencyMemberships: AgencyMembership[];
    accountMemberships: AccountMembership[];
  }>({
    queryKey: ["admin-user-memberships", userId],
    queryFn: () => apiFetch(`/admin/users/${userId}/memberships`),
    staleTime: 30_000,
  });

  const { data: agencies = [] } = useQuery<Agency[]>({
    queryKey: ["admin-agencies-list"],
    queryFn: () => apiFetch("/admin/agencies"),
    staleTime: 60_000,
  });

  const agencyMemberships = data?.agencyMemberships ?? [];
  const accountMemberships = data?.accountMemberships ?? [];

  const existingAgencyIds = useMemo(
    () => new Set(agencyMemberships.map((m) => m.agencyId)),
    [agencyMemberships],
  );
  const existingAccountIds = useMemo(
    () => new Set(accountMemberships.map((m) => m.accountId)),
    [accountMemberships],
  );

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Agency memberships */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-700">Agency Memberships</h3>
          {!showAddAgency && (
            <button
              type="button"
              onClick={() => setShowAddAgency(true)}
              className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          )}
        </div>

        {agencyMemberships.length === 0 && !showAddAgency && (
          <p className="text-sm text-gray-400 italic">No agency memberships.</p>
        )}

        {agencyMemberships.map((m) => (
          <AgencyMembershipRow key={m.id} userId={userId} membership={m} />
        ))}

        {showAddAgency && (
          <AddAgencyMembershipForm
            userId={userId}
            agencies={agencies}
            existingAgencyIds={existingAgencyIds}
            onDone={() => setShowAddAgency(false)}
          />
        )}
      </div>

      <div className="border-t border-gray-100" />

      {/* Account memberships */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-700">Account Memberships</h3>
          {!showAddAccount && (
            <button
              type="button"
              onClick={() => setShowAddAccount(true)}
              className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          )}
        </div>

        {accountMemberships.length === 0 && !showAddAccount && (
          <p className="text-sm text-gray-400 italic">No account memberships.</p>
        )}

        {accountMemberships.map((m) => (
          <AccountMembershipRow key={m.id} userId={userId} membership={m} />
        ))}

        {showAddAccount && (
          <AddAccountMembershipForm
            userId={userId}
            agencies={agencies}
            existingAccountIds={existingAccountIds}
            onDone={() => setShowAddAccount(false)}
          />
        )}
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

interface AdminUserDetailPageProps { userId: number; }

export function AdminUserDetailPage({ userId }: AdminUserDetailPageProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("overview");

  const { data: raw, isLoading } = useQuery<{
    user: UserDetail;
    agencyMemberships: { id: number }[];
    accountMemberships: { id: number }[];
  }>({
    queryKey: ["admin-user-detail", userId],
    queryFn: () => apiFetch(`/admin/users/${userId}`),
    staleTime: 30_000,
  });

  const { data: auditData } = useQuery<{ logs: AuditLog[] }>({
    queryKey: ["admin-user-audit", userId],
    queryFn: () => apiFetch(`/audit-logs?userId=${userId}&limit=50`),
    enabled: tab === "audit",
    staleTime: 30_000,
  });

  const user = raw?.user;

  const handleToggleStatus = useCallback(async () => {
    if (!user) return;
    const newStatus = user.status === "active" ? "inactive" : "active";
    if (!confirm(`${newStatus === "inactive" ? "Deactivate" : "Reactivate"} this user?`)) return;
    try {
      await apiFetch(`/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      toast({ title: `User ${newStatus === "inactive" ? "deactivated" : "reactivated"}` });
      queryClient.invalidateQueries({ queryKey: ["admin-user-detail", userId] });
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    }
  }, [user, userId, toast, queryClient]);

  const handleRevokeSessions = useCallback(async () => {
    if (!confirm("Revoke all sessions for this user?")) return;
    try {
      await apiFetch(`/admin/users/${userId}/revoke-sessions`, { method: "POST" });
      toast({ title: "All sessions revoked" });
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    }
  }, [userId, toast]);

  if (isLoading || !user) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-6 w-40" />
        <div className="flex items-center gap-4">
          <Skeleton className="w-16 h-16 rounded-full" />
          <div><Skeleton className="h-5 w-40 mb-2" /><Skeleton className="h-3 w-56" /></div>
        </div>
      </div>
    );
  }

  const fullName = `${user.firstName} ${user.lastName}`;
  const initials = fullName.split(" ").map((n) => n[0] ?? "").join("").toUpperCase().slice(0, 2);

  return (
    <div className="space-y-6">
      {/* Back */}
      <Link href="/admin/settings/members" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors">
        <ChevronLeft className="w-4 h-4" />
        Back to Members
      </Link>

      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className={cn(
          "w-16 h-16 rounded-full flex items-center justify-center shrink-0 text-white text-xl font-bold",
          user.systemRole === "superadmin" ? "bg-indigo-600" : "bg-purple-600"
        )}>
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold text-gray-900">{fullName}</h1>
            <span className={cn(
              "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border capitalize",
              user.systemRole === "superadmin"
                ? "bg-indigo-100 text-indigo-700 border-indigo-200"
                : "bg-gray-100 text-gray-600 border-gray-200"
            )}>
              {user.systemRole}
            </span>
            <span className={cn(
              "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border capitalize",
              user.status === "active" ? "bg-green-50 text-green-700 border-green-200" : "bg-gray-100 text-gray-500 border-gray-200"
            )}>
              {user.status}
            </span>
          </div>
          <div className="text-sm text-gray-500 mt-0.5">{user.email}</div>
          <div className="text-xs text-gray-400 mt-1">
            Joined {new Date(user.createdAt).toLocaleDateString()} ·
            Last login: {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleDateString() : "Never"}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            onClick={handleRevokeSessions}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
          >
            Revoke All Sessions
          </button>
          <button
            onClick={handleToggleStatus}
            className={cn(
              "px-3 py-1.5 text-xs font-medium rounded-md border transition-colors",
              user.status === "active"
                ? "border-red-200 text-red-600 bg-red-50 hover:bg-red-100"
                : "border-green-200 text-green-600 bg-green-50 hover:bg-green-100"
            )}
          >
            {user.status === "active" ? "Deactivate" : "Activate"}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex gap-1">
          {(["overview", "memberships", "sessions", "audit"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors",
                tab === t
                  ? "border-indigo-600 text-indigo-700"
                  : "border-transparent text-gray-500 hover:text-gray-800"
              )}
            >
              {t}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab content */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { label: "Email", value: user.email },
            { label: "Phone", value: user.phone ?? "—" },
            { label: "System Role", value: user.systemRole },
            { label: "Status", value: user.status },
            { label: "Last Login", value: user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : "Never" },
            { label: "Created", value: new Date(user.createdAt).toLocaleString() },
            { label: "Updated", value: new Date(user.updatedAt).toLocaleString() },
            { label: "Agency memberships", value: raw?.agencyMemberships.length ?? 0 },
            { label: "Account memberships", value: raw?.accountMemberships.length ?? 0 },
          ].map(({ label, value }) => (
            <div key={label} className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">{label}</div>
              <div className="text-sm font-medium text-gray-900 capitalize">{String(value)}</div>
            </div>
          ))}
        </div>
      )}

      {tab === "memberships" && <MembershipsTab userId={userId} />}

      {tab === "sessions" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-700">Sessions</h3>
            <button
              onClick={handleRevokeSessions}
              className="text-xs text-red-600 hover:text-red-800 font-medium transition-colors"
            >
              Revoke all
            </button>
          </div>
          <p className="text-xs text-gray-400">Use "Revoke All Sessions" to force this user to re-authenticate on all devices.</p>
        </div>
      )}

      {tab === "audit" && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-700">Audit Trail</h3>
          {!auditData?.logs.length ? (
            <p className="text-sm text-gray-400">No audit events for this user.</p>
          ) : (
            <div className="rounded-lg border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Action</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500 uppercase">Entity</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500 uppercase hidden md:table-cell">IP</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500 uppercase">When</th>
                </tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {auditData.logs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50">
                      <td className="px-4 py-2 font-mono text-xs text-gray-700">{log.action}</td>
                      <td className="px-4 py-2 text-xs text-gray-500">{log.entityType} #{log.entityId}</td>
                      <td className="px-4 py-2 text-xs text-gray-400 hidden md:table-cell">{log.ipAddress ?? "—"}</td>
                      <td className="px-4 py-2 text-xs text-gray-400">{new Date(log.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
