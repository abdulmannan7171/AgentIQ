/**
 * Create User page — /admin/users/new
 *
 * Superadmin form implementing the full RBAC model from AUTH.md §4–§12:
 *
 * Role → DB writes:
 *   Superadmin      → users.system_role = "superadmin"
 *   Agency Owner    → users.system_role = "user" + agency_members(role="owner")  [agency required]
 *   Agency Admin    → users.system_role = "user" + agency_members(role="admin")  [agency required]
 *   Account User    → users.system_role = "user" + account_members[]             [≥1 account required]
 *
 * Each account_members row supports:
 *   - role                  — admin / manager / agent / viewer
 *   - permissions (JSONB)   — deltas from role default (only overrides stored)
 *   - visible_pipeline_ids  — null = all; [1,3] = scoped
 *   - visible_contact_tags  — null = all; ["vip"] = scoped
 */

import { useState, useMemo } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  UserPlus,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  X,
  Settings2,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth/AuthProvider";
import { cn } from "@/lib/utils";
import {
  PERMISSION_GROUPS,
  ACCOUNT_ROLE_GRANTS,
} from "@workspace/api-zod";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Agency {
  id: number;
  name: string;
  slug: string;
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

interface CreateUserResult {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  systemRole: string;
  temporaryPassword: string;
}

type UiRole = "superadmin" | "agency_owner" | "agency_admin" | "user";
type AccountRole = "admin" | "manager" | "agent" | "viewer";

interface AccountAssignment {
  agencyId: number | null;
  agencyName: string;
  accountId: number;
  accountName: string;
  accountRole: AccountRole;
  /** Only delta overrides — keys absent = inherit from role default */
  permissionOverrides: Record<string, boolean>;
  /** null = all pipelines; array = scoped to listed IDs */
  visiblePipelineIds: number[] | null;
  /** null = all tags; array = scoped to listed tags */
  visibleContactTags: string[] | null;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const UI_ROLES: { value: UiRole; label: string; description: string }[] = [
  {
    value: "superadmin",
    label: "Superadmin",
    description:
      "Full platform access — bypasses all permission checks. No agency or account assignment needed.",
  },
  {
    value: "agency_owner",
    label: "Agency Owner",
    description:
      "Owns an agency. Full access to all accounts under the agency. Requires agency selection.",
  },
  {
    value: "agency_admin",
    label: "Agency Admin",
    description:
      "Admin access within an agency. All permissions except billing management. Requires agency selection.",
  },
  {
    value: "user",
    label: "Account User",
    description:
      "Assigned directly to one or more accounts. Permissions depend on account-level role (Admin, Manager, Agent, or Viewer). No agency-inherited access.",
  },
];

const ACCOUNT_ROLES: { value: AccountRole; label: string }[] = [
  { value: "admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "agent", label: "Agent" },
  { value: "viewer", label: "Viewer" },
];

/** Pre-built Sets for O(1) role-default lookup */
const ROLE_GRANT_SETS: Record<AccountRole, Set<string>> = {
  admin: new Set(ACCOUNT_ROLE_GRANTS.admin ?? []),
  manager: new Set(ACCOUNT_ROLE_GRANTS.manager ?? []),
  agent: new Set(ACCOUNT_ROLE_GRANTS.agent ?? []),
  viewer: new Set(ACCOUNT_ROLE_GRANTS.viewer ?? []),
};

// ── Small helpers ─────────────────────────────────────────────────────────────

function Field({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
        {note && (
          <span className="ml-1.5 text-xs text-gray-400 font-normal">{note}</span>
        )}
      </label>
      {children}
    </div>
  );
}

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

// ── Role selector card ─────────────────────────────────────────────────────────

function RoleCard({
  role,
  selected,
  onSelect,
}: {
  role: (typeof UI_ROLES)[0];
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "w-full text-left px-3.5 py-3 rounded-lg border text-sm transition-all",
        selected
          ? "border-indigo-400 bg-indigo-50 ring-1 ring-indigo-300"
          : "border-gray-200 hover:border-gray-300 hover:bg-gray-50",
      )}
    >
      <div
        className={cn(
          "font-medium",
          selected ? "text-indigo-700" : "text-gray-800",
        )}
      >
        {role.label}
      </div>
      <div className="text-xs text-gray-500 mt-0.5">{role.description}</div>
    </button>
  );
}

// ── Permission label helper ────────────────────────────────────────────────────

function permLabel(perm: string): string {
  return perm.split(":")[1] ?? perm;
}

// ── Permission checkbox ────────────────────────────────────────────────────────
//
// Three visual states:
//   • Inherited-checked  : role grants it, no override  → gray check
//   • Override-granted   : explicit true override        → blue check
//   • Override-revoked   : explicit false override       → red strikethrough
//   • Inherited-unchecked: role doesn't grant, no override → plain unchecked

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
        {isChecked && (
          <Check
            className={cn(
              "w-2 h-2",
              isExplicit && override === true ? "text-white" : "text-white",
            )}
          />
        )}
      </span>
      {permLabel(perm)}
    </button>
  );
}

// ── Assignment row (expandable) ───────────────────────────────────────────────

interface AssignmentRowProps {
  assignment: AccountAssignment;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onRemove: () => void;
  onUpdate: (updates: Partial<AccountAssignment>) => void;
}

function AssignmentRow({
  assignment,
  isExpanded,
  onToggleExpand,
  onRemove,
  onUpdate,
}: AssignmentRowProps) {
  const roleGrantSet = useMemo(
    () => ROLE_GRANT_SETS[assignment.accountRole] ?? new Set<string>(),
    [assignment.accountRole],
  );

  const { data: pipelines = [] } = useQuery<Pipeline[]>({
    queryKey: ["account-pipelines", assignment.accountId],
    queryFn: () =>
      apiFetch(`/accounts/${assignment.accountId}/pipelines`),
    staleTime: 60_000,
    enabled: isExpanded,
  });

  const { data: tags = [] } = useQuery<string[]>({
    queryKey: ["account-tags", assignment.accountId],
    queryFn: () => apiFetch(`/accounts/${assignment.accountId}/tags`),
    staleTime: 60_000,
    enabled: isExpanded,
  });

  function handlePermClick(perm: string) {
    const overrides = { ...assignment.permissionOverrides };
    if (overrides[perm] !== undefined) {
      // Remove override → revert to role default
      delete overrides[perm];
    } else {
      // Add override opposite to role default
      overrides[perm] = !roleGrantSet.has(perm);
    }
    onUpdate({ permissionOverrides: overrides });
  }

  function handleRoleChange(newRole: AccountRole) {
    const newGrantSet = ROLE_GRANT_SETS[newRole] ?? new Set<string>();
    // Clean up overrides that match the new role's default (they're now redundant)
    const cleanedOverrides: Record<string, boolean> = {};
    for (const [perm, value] of Object.entries(assignment.permissionOverrides)) {
      if (value !== newGrantSet.has(perm)) {
        cleanedOverrides[perm] = value;
      }
    }
    onUpdate({ accountRole: newRole, permissionOverrides: cleanedOverrides });
  }

  function togglePipelineId(id: number) {
    const current = assignment.visiblePipelineIds ?? [];
    const next = current.includes(id)
      ? current.filter((x) => x !== id)
      : [...current, id];
    onUpdate({ visiblePipelineIds: next.length ? next : null });
  }

  function toggleTag(tag: string) {
    const current = assignment.visibleContactTags ?? [];
    const next = current.includes(tag)
      ? current.filter((x) => x !== tag)
      : [...current, tag];
    onUpdate({ visibleContactTags: next.length ? next : null });
  }

  const overrideCount = Object.keys(assignment.permissionOverrides).length;
  const pipelineScopeCount = assignment.visiblePipelineIds?.length ?? 0;
  const tagScopeCount = assignment.visibleContactTags?.length ?? 0;

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      {/* Collapsed header */}
      <div className="flex items-center gap-2 px-3 py-2.5 bg-white">
        <div className="min-w-0 flex-1">
          <span className="text-sm font-medium text-gray-800">
            {assignment.accountName}
          </span>
          {assignment.agencyName && (
            <span className="text-xs text-gray-400 ml-2">
              {assignment.agencyName}
            </span>
          )}
          {overrideCount > 0 && (
            <span className="ml-2 text-xs px-1.5 py-0.5 bg-indigo-100 text-indigo-700 rounded">
              {overrideCount} override{overrideCount !== 1 ? "s" : ""}
            </span>
          )}
          {(pipelineScopeCount > 0 || tagScopeCount > 0) && (
            <span className="ml-1 text-xs px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded">
              scoped
            </span>
          )}
        </div>
        <div className="shrink-0 w-28">
          <select
            value={assignment.accountRole}
            onChange={(e) => handleRoleChange(e.target.value as AccountRole)}
            className="w-full h-7 px-2 text-xs rounded border border-gray-200 bg-white appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-400"
          >
            {ACCOUNT_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={onToggleExpand}
          title={isExpanded ? "Collapse" : "Expand to set overrides"}
          className="p-1 rounded text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors shrink-0"
        >
          {isExpanded ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <Settings2 className="w-4 h-4" />
          )}
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Expanded detail */}
      {isExpanded && (
        <div className="border-t border-gray-100 bg-gray-50 p-4 space-y-5">
          {/* Permission overrides */}
          <div>
            <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">
              Permission Overrides
            </div>
            <p className="text-xs text-gray-400 mb-3">
              Gray = role default. Blue = explicitly granted. Red strikethrough =
              explicitly revoked. Click any permission to override; click again to
              revert.
            </p>
            <div className="space-y-2">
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
                        override={assignment.permissionOverrides[perm]}
                        onClick={() => handlePermClick(perm)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Visibility scoping */}
          <div>
            <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">
              Visibility Scoping
            </div>

            {/* Pipeline scoping */}
            <div className="mb-3">
              <div className="text-xs font-medium text-gray-600 mb-1">
                Restrict to specific pipelines{" "}
                <span className="text-gray-400 font-normal">
                  (leave blank for all)
                </span>
              </div>
              {pipelines.length === 0 ? (
                <p className="text-xs text-gray-400">No pipelines found.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {pipelines.map((p) => {
                    const selected = (
                      assignment.visiblePipelineIds ?? []
                    ).includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePipelineId(p.id)}
                        className={cn(
                          "text-xs px-2 py-0.5 rounded-full border transition-colors",
                          selected
                            ? "bg-indigo-100 border-indigo-400 text-indigo-700"
                            : "bg-white border-gray-200 text-gray-500 hover:border-gray-400",
                        )}
                      >
                        {selected && (
                          <Check className="w-3 h-3 inline mr-0.5 -mt-0.5" />
                        )}
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Tag scoping */}
            <div>
              <div className="text-xs font-medium text-gray-600 mb-1">
                Restrict to specific contact tags{" "}
                <span className="text-gray-400 font-normal">
                  (leave blank for all)
                </span>
              </div>
              {tags.length === 0 ? (
                <p className="text-xs text-gray-400">
                  No tags found for this account.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => {
                    const selected = (
                      assignment.visibleContactTags ?? []
                    ).includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={cn(
                          "text-xs px-2 py-0.5 rounded-full border transition-colors",
                          selected
                            ? "bg-amber-100 border-amber-400 text-amber-700"
                            : "bg-white border-gray-200 text-gray-500 hover:border-gray-400",
                        )}
                      >
                        {selected && (
                          <Check className="w-3 h-3 inline mr-0.5 -mt-0.5" />
                        )}
                        {tag}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Success panel ─────────────────────────────────────────────────────────────

function SuccessPanel({
  password,
  userId,
}: {
  password: string;
  userId: number;
}) {
  const [, navigate] = useLocation();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(password);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-lg space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-green-100 flex items-center justify-center shrink-0">
          <Check className="w-5 h-5 text-green-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">User created</h1>
          <p className="text-sm text-gray-500">
            Save the temporary password — it will not be shown again.
          </p>
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-3">
        <div className="text-sm font-medium text-amber-800">
          Temporary password
        </div>
        <div className="flex items-center gap-2">
          <code className="flex-1 px-3 py-2 bg-white border border-amber-200 rounded-lg text-sm font-mono text-gray-900 select-all break-all">
            {password}
          </code>
          <button
            onClick={handleCopy}
            className="p-2 rounded-lg border border-amber-200 bg-white text-amber-700 hover:bg-amber-50 transition-colors shrink-0"
            title="Copy password"
          >
            {copied ? (
              <Check className="w-4 h-4 text-green-600" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
        <p className="text-xs text-amber-700">
          The user will be prompted to change this on first login.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(`/admin/users/${userId}`)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
        >
          View user profile
        </button>
        <Link
          href="/admin/settings/members"
          className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
        >
          Back to Members
        </Link>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

export function CreateUserPage() {
  const { toast } = useToast();
  const { isSuperAdmin } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<{
    password: string;
    userId: number;
  } | null>(null);

  // Basic info
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [role, setRole] = useState<UiRole>("user");
  const [temporaryPassword, setTemporaryPassword] = useState("");

  // Agency assignment (owner / admin / manager roles)
  const [selectedAgencyId, setSelectedAgencyId] = useState<number | null>(null);

  // For agency roles: optional account assignments
  const [showAgencyAccountSection, setShowAgencyAccountSection] = useState(false);

  // Account assignments (user role — required; agency roles — optional via toggle)
  const [assignments, setAssignments] = useState<AccountAssignment[]>([]);
  const [expandedIndexes, setExpandedIndexes] = useState<Set<number>>(new Set());

  // Pending "add account" form
  const [pendingAgencyId, setPendingAgencyId] = useState<number | null>(null);
  const [pendingAccountId, setPendingAccountId] = useState<number | null>(null);
  const [pendingAccountRole, setPendingAccountRole] =
    useState<AccountRole>("viewer");

  // ── Data fetching ──────────────────────────────────────────────────────────

  const { data: agencies = [] } = useQuery<Agency[]>({
    queryKey: ["admin-agencies-list"],
    queryFn: () => apiFetch("/admin/agencies"),
    staleTime: 60_000,
  });

  // Accounts filtered by agency (for pending add form)
  const { data: pendingAccounts = [], isLoading: pendingAccountsLoading } =
    useQuery<Account[]>({
      queryKey: ["accounts-for-pending-agency", pendingAgencyId],
      queryFn: () => apiFetch(`/accounts?agencyId=${pendingAgencyId}`),
      enabled: pendingAgencyId !== null,
      staleTime: 30_000,
    });

  // ── Guards ─────────────────────────────────────────────────────────────────

  if (!isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center gap-3">
        <div className="text-sm text-gray-500">
          You do not have access to this page.
        </div>
      </div>
    );
  }

  if (created) {
    return <SuccessPanel password={created.password} userId={created.userId} />;
  }

  // ── Derived state ──────────────────────────────────────────────────────────

  const isAgencyRole =
    role === "agency_owner" ||
    role === "agency_admin";
  const isUserRole = role === "user";
  const isSuperadminRole = role === "superadmin";

  const showAccountSection =
    isUserRole || (isAgencyRole && showAgencyAccountSection);

  // ── Handlers ───────────────────────────────────────────────────────────────

  function handleRoleChange(newRole: UiRole) {
    setRole(newRole);
    if (newRole === "superadmin") {
      setSelectedAgencyId(null);
      setAssignments([]);
      setExpandedIndexes(new Set());
      setPendingAgencyId(null);
      setPendingAccountId(null);
      setShowAgencyAccountSection(false);
    } else if (newRole === "user") {
      setSelectedAgencyId(null);
      setShowAgencyAccountSection(false);
    } else {
      // agency role — clear account assignments (user can re-toggle)
      setAssignments([]);
      setExpandedIndexes(new Set());
      setShowAgencyAccountSection(false);
    }
  }

  function handlePendingAgencyChange(agencyId: number | null) {
    setPendingAgencyId(agencyId);
    setPendingAccountId(null);
  }

  function addAssignment() {
    if (!pendingAccountId) return;
    const agency = agencies.find((a) => a.id === pendingAgencyId) ?? null;
    const account = pendingAccounts.find((a) => a.id === pendingAccountId);
    if (!account) return;
    if (assignments.some((a) => a.accountId === pendingAccountId)) return;
    setAssignments((prev) => [
      ...prev,
      {
        agencyId: pendingAgencyId,
        agencyName: agency?.name ?? "",
        accountId: pendingAccountId,
        accountName: account.name,
        accountRole: pendingAccountRole,
        permissionOverrides: {},
        visiblePipelineIds: null,
        visibleContactTags: null,
      },
    ]);
    setPendingAccountId(null);
    setPendingAccountRole("viewer");
  }

  function removeAssignment(index: number) {
    setAssignments((prev) => prev.filter((_, i) => i !== index));
    setExpandedIndexes((prev) => {
      const next = new Set<number>();
      prev.forEach((i) => {
        if (i < index) next.add(i);
        else if (i > index) next.add(i - 1);
      });
      return next;
    });
  }

  function updateAssignment(index: number, updates: Partial<AccountAssignment>) {
    setAssignments((prev) => {
      const next = [...prev];
      const current = next[index];
      if (!current) return prev;

      const merged = { ...current, ...updates };

      // If role changed, clean up overrides that are now redundant
      if (updates.accountRole !== undefined) {
        const newGrantSet =
          ROLE_GRANT_SETS[updates.accountRole] ?? new Set<string>();
        const cleanedOverrides: Record<string, boolean> = {};
        for (const [perm, value] of Object.entries(merged.permissionOverrides)) {
          if (value !== newGrantSet.has(perm)) {
            cleanedOverrides[perm] = value;
          }
        }
        merged.permissionOverrides = cleanedOverrides;
      }

      next[index] = merged;
      return next;
    });
  }

  function toggleExpanded(index: number) {
    setExpandedIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  // ── Payload builder ────────────────────────────────────────────────────────

  function mapAgencyRole(uiRole: UiRole): "owner" | "admin" | null {
    if (uiRole === "agency_owner") return "owner";
    if (uiRole === "agency_admin") return "admin";
    return null;
  }

  function buildPayload() {
    const payload: Record<string, unknown> = {
      email,
      firstName,
      lastName,
    };
    if (temporaryPassword.length >= 8)
      payload["temporaryPassword"] = temporaryPassword;

    if (role === "superadmin") {
      payload["systemRole"] = "superadmin";
    } else {
      payload["systemRole"] = "user";
      if (isAgencyRole && selectedAgencyId) {
        payload["agencyId"] = selectedAgencyId;
        payload["agencyRole"] = mapAgencyRole(role);
      }
      if (assignments.length > 0) {
        payload["accountAssignments"] = assignments.map((a) => ({
          accountId: a.accountId,
          accountRole: a.accountRole,
          permissionOverrides: Object.keys(a.permissionOverrides).length
            ? a.permissionOverrides
            : undefined,
          visiblePipelineIds: a.visiblePipelineIds,
          visibleContactTags: a.visibleContactTags,
        }));
      }
    }
    return payload;
  }

  // ── Submit ─────────────────────────────────────────────────────────────────

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (isAgencyRole && !selectedAgencyId) {
      toast({
        title: "Agency required",
        description: "Please select an agency for this role.",
        variant: "destructive",
      });
      return;
    }
    if (isUserRole && assignments.length === 0) {
      toast({
        title: "Account assignment required",
        description: "A User must be assigned to at least one account.",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiFetch<CreateUserResult>("/admin/users", {
        method: "POST",
        body: JSON.stringify(buildPayload()),
      });
      setCreated({ password: result.temporaryPassword, userId: result.id });
      toast({ title: "User created successfully" });
    } catch (err) {
      toast({
        title: "Failed to create user",
        description: err instanceof Error ? err.message : "Unexpected error",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="max-w-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/admin/settings/members"
          className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Create User</h1>
          <p className="text-sm text-gray-500">
            Add a new platform user and assign them to an agency or account.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ── Section 1: Basic info ── */}
        <section className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
            Basic Information
          </h2>

          <Field label="Email address">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              className={inputCls()}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="First name">
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className={inputCls()}
              />
            </Field>
            <Field label="Last name">
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className={inputCls()}
              />
            </Field>
          </div>

          <Field
            label="Temporary password"
            note="(auto-generated if blank or less than 8 chars)"
          >
            <input
              type="text"
              value={temporaryPassword}
              onChange={(e) => setTemporaryPassword(e.target.value)}
              placeholder="Leave blank to auto-generate"
              className={inputCls("font-mono")}
            />
          </Field>
        </section>

        {/* ── Section 2: Role ── */}
        <section className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
            Role
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {UI_ROLES.map((r) => (
              <RoleCard
                key={r.value}
                role={r}
                selected={role === r.value}
                onSelect={() => handleRoleChange(r.value)}
              />
            ))}
          </div>
          {isSuperadminRole && (
            <div className="px-3 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Superadmin access bypasses all permission checks. This user can
              access every agency and account on the platform.
            </div>
          )}
        </section>

        {/* ── Section 3: Agency assignment (agency roles) ── */}
        {isAgencyRole && (
          <section className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                Agency Assignment
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Required for this role. The user will inherit access to all
                accounts under the selected agency.
              </p>
            </div>

            <Field label="Agency *">
              <SelectNative
                value={selectedAgencyId?.toString() ?? ""}
                onChange={(v) =>
                  setSelectedAgencyId(v ? parseInt(v) : null)
                }
                placeholder="Select an agency…"
              >
                {agencies.map((a) => (
                  <option key={a.id} value={a.id.toString()}>
                    {a.name}
                  </option>
                ))}
              </SelectNative>
            </Field>

            {isAgencyRole && !selectedAgencyId && (
              <p className="text-xs text-red-500">
                An agency is required for this role.
              </p>
            )}

            {/* Optional: assign to specific accounts */}
            {selectedAgencyId && (
              <div className="pt-1 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowAgencyAccountSection((v) => !v);
                    if (showAgencyAccountSection) {
                      setAssignments([]);
                      setExpandedIndexes(new Set());
                    }
                  }}
                  className="flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-800 font-medium mt-3"
                >
                  {showAgencyAccountSection ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  {showAgencyAccountSection
                    ? "Remove specific account assignments"
                    : "Also assign to specific accounts (optional)"}
                </button>
                <p className="text-xs text-gray-400 mt-0.5 ml-5.5">
                  Agency roles already inherit access to all accounts. Use this
                  only to set per-account permission overrides or visibility
                  scoping.
                </p>
              </div>
            )}
          </section>
        )}

        {/* ── Section 4: Account assignment ── */}
        {showAccountSection && (
          <section className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                Account Assignment
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                {isUserRole
                  ? "This user must be assigned to at least one account."
                  : "Optional — set permission overrides for specific accounts."}
              </p>
            </div>

            {/* Assigned list */}
            {assignments.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                  Assigned accounts
                </div>
                {assignments.map((a, i) => (
                  <AssignmentRow
                    key={`${a.accountId}-${i}`}
                    assignment={a}
                    isExpanded={expandedIndexes.has(i)}
                    onToggleExpand={() => toggleExpanded(i)}
                    onRemove={() => removeAssignment(i)}
                    onUpdate={(updates) => updateAssignment(i, updates)}
                  />
                ))}
              </div>
            )}

            {/* Add assignment form */}
            <div className="border border-dashed border-gray-200 rounded-lg p-4 space-y-3">
              <div className="text-xs text-gray-500 font-medium">
                {assignments.length === 0
                  ? "Add an account assignment"
                  : "Add another account"}
              </div>

              <Field label="Filter by Agency">
                <SelectNative
                  value={pendingAgencyId?.toString() ?? ""}
                  onChange={(v) =>
                    handlePendingAgencyChange(v ? parseInt(v) : null)
                  }
                  placeholder="Select an agency…"
                >
                  {agencies.map((a) => (
                    <option key={a.id} value={a.id.toString()}>
                      {a.name}
                    </option>
                  ))}
                </SelectNative>
              </Field>

              <Field
                label={
                  !pendingAgencyId
                    ? "Account (select an agency first)"
                    : "Account *"
                }
              >
                <SelectNative
                  value={pendingAccountId?.toString() ?? ""}
                  onChange={(v) =>
                    setPendingAccountId(v ? parseInt(v) : null)
                  }
                  placeholder={
                    !pendingAgencyId
                      ? "Select an agency first…"
                      : pendingAccountsLoading
                      ? "Loading…"
                      : "Select an account…"
                  }
                  disabled={
                    !pendingAgencyId ||
                    pendingAccountsLoading ||
                    pendingAccounts.length === 0
                  }
                >
                  {pendingAccounts
                    .filter(
                      (a) => !assignments.some((asgn) => asgn.accountId === a.id),
                    )
                    .map((a) => (
                      <option key={a.id} value={a.id.toString()}>
                        {a.name}
                      </option>
                    ))}
                </SelectNative>
                {pendingAgencyId &&
                  !pendingAccountsLoading &&
                  pendingAccounts.length === 0 && (
                    <p className="text-xs text-gray-400 mt-1.5">
                      No accounts found for this agency.
                    </p>
                  )}
              </Field>

              {pendingAccountId && (
                <Field label="Account role">
                  <SelectNative
                    value={pendingAccountRole}
                    onChange={(v) =>
                      setPendingAccountRole(v as AccountRole)
                    }
                  >
                    {ACCOUNT_ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </SelectNative>
                </Field>
              )}

              {pendingAccountId && (
                <button
                  type="button"
                  onClick={addAssignment}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors border border-indigo-200"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add account
                </button>
              )}
            </div>

            {isUserRole && assignments.length === 0 && (
              <p className="text-xs text-red-500">
                At least one account assignment is required for the Account User
                role.
              </p>
            )}
          </section>
        )}

        {/* ── Actions ── */}
        <div className="flex items-center justify-end gap-3 pb-4">
          <Link
            href="/admin/settings/members"
            className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className={cn(
              "flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors",
              submitting && "opacity-60 cursor-not-allowed",
            )}
          >
            <UserPlus className="w-4 h-4" />
            {submitting ? "Creating…" : "Create User"}
          </button>
        </div>
      </form>
    </div>
  );
}
