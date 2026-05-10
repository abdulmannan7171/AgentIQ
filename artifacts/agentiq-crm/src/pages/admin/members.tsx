/**
 * Admin Members page — /admin/settings/members
 *
 * SuperAdmin: platform-wide user management (all users).
 * Agency Owner / Agency Admin: member management scoped to their agencies.
 */

import { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus, Search, RefreshCw, Users, X, ChevronDown } from "lucide-react";
import { Link } from "wouter";
import * as Select from "@radix-ui/react-select";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth, type AgencyMembership } from "@/lib/auth/AuthProvider";

// ── Shared types ──────────────────────────────────────────────────────────────

interface AdminUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  systemRole: string;
  status: string;
  lastLoginAt: string | null;
  createdAt: string;
}

interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  superadmins: number;
  pendingInvites: number;
}

interface AgencyMemberRow {
  membershipId: number;
  userId: number;
  role: string;
  permissions: Record<string, boolean>;
  isAccepted: boolean;
  createdAt: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  status: string | null;
  lastLoginAt: string | null;
  // added on frontend
  agencyId: number;
  agencyName: string;
}

// ── Shared UI components ──────────────────────────────────────────────────────

interface StatsCardProps { label: string; value: number | string; }
function StatsCard({ label, value }: StatsCardProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl px-5 py-4 shadow-sm">
      <div className="text-2xl font-bold text-gray-900">{value ?? "—"}</div>
      <div className="text-xs text-gray-500 mt-0.5">{label}</div>
    </div>
  );
}

const ROLE_STYLES: Record<string, string> = {
  superadmin: "bg-indigo-100 text-indigo-700 border-indigo-200",
  owner:      "bg-purple-100 text-purple-700 border-purple-200",
  admin:      "bg-indigo-100 text-indigo-700 border-indigo-200",
  manager:    "bg-blue-100 text-blue-700 border-blue-200",
  viewer:     "bg-gray-100 text-gray-600 border-gray-200",
  user:       "bg-gray-100 text-gray-600 border-gray-200",
};

const STATUS_STYLES: Record<string, string> = {
  active:    "bg-green-50 text-green-700 border-green-200",
  inactive:  "bg-gray-100 text-gray-500 border-gray-200",
  suspended: "bg-red-50 text-red-600 border-red-200",
};

function SkeletonRow({ cols }: { cols: number }) {
  return (
    <tr>
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <Skeleton className="w-8 h-8 rounded-full" />
          <div><Skeleton className="h-3 w-28 mb-1" /><Skeleton className="h-2.5 w-36" /></div>
        </div>
      </td>
      {Array.from({ length: cols - 1 }).map((_, i) => (
        <td key={i} className="px-4 py-3"><Skeleton className="h-5 w-20 rounded-full" /></td>
      ))}
    </tr>
  );
}

function InitialsAvatar({ name, role }: { name: string; role: string }) {
  const initials = name.split(" ").map((n) => n[0] ?? "").join("").toUpperCase().slice(0, 2);
  const bg = role === "superadmin" ? "bg-indigo-600" : role === "owner" ? "bg-purple-600" : "bg-indigo-500";
  return (
    <div className={cn("w-8 h-8 rounded-full flex items-center justify-center shrink-0", bg)}>
      <span className="text-white text-xs font-semibold">{initials || "?"}</span>
    </div>
  );
}

function AccessDenied() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center gap-3">
      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
        <Users className="w-6 h-6 text-gray-400" />
      </div>
      <div className="text-sm font-medium text-gray-700">Access restricted</div>
      <div className="text-xs text-gray-400">Agency owner or admin role required to view members.</div>
    </div>
  );
}

// ── Entry point ───────────────────────────────────────────────────────────────

export function AdminMembersPage() {
  const { isSuperAdmin, agencies } = useAuth();

  const agencyOwnerAdminMemberships = agencies.filter(
    (a) => a.role === "owner" || a.role === "admin",
  );

  if (isSuperAdmin) return <SuperAdminMembersView />;
  if (agencyOwnerAdminMemberships.length > 0) {
    return <AgencyMembersView memberships={agencyOwnerAdminMemberships} />;
  }
  return <AccessDenied />;
}

// ── SuperAdmin view ───────────────────────────────────────────────────────────

function useAdminUsers(search: string) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  return useQuery<{ users: AdminUser[]; page: number; limit: number }>({
    queryKey: ["admin-users", search],
    queryFn: () => apiFetch(`/admin/users?${params.toString()}`),
    staleTime: 30_000,
  });
}

function useAdminStats() {
  return useQuery<AdminStats>({
    queryKey: ["admin-users-stats"],
    queryFn: () => apiFetch("/admin/users/stats"),
    staleTime: 60_000,
  });
}

function SuperAdminMembersView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: usersData, isLoading, refetch } = useAdminUsers(search);
  const { data: stats } = useAdminStats();

  const allUsers = usersData?.users ?? [];
  const filtered = allUsers.filter((u) => {
    if (roleFilter !== "all" && u.systemRole !== roleFilter) return false;
    if (statusFilter !== "all" && u.status !== statusFilter) return false;
    return true;
  });

  const handleToggleStatus = useCallback(async (user: AdminUser) => {
    const newStatus = user.status === "active" ? "inactive" : "active";
    if (!confirm(`${newStatus === "inactive" ? "Deactivate" : "Reactivate"} ${user.firstName} ${user.lastName}?`)) return;
    try {
      await apiFetch(`/admin/users/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      toast({ title: `User ${newStatus === "inactive" ? "deactivated" : "reactivated"}` });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users-stats"] });
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    }
  }, [toast, queryClient]);

  const handleRevokeSessions = useCallback(async (user: AdminUser) => {
    if (!confirm(`Revoke all sessions for ${user.firstName} ${user.lastName}?`)) return;
    try {
      await apiFetch(`/admin/users/${user.id}/revoke-sessions`, { method: "POST" });
      toast({ title: "Sessions revoked" });
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    }
  }, [toast]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Members</h1>
          <p className="text-sm text-gray-500 mt-0.5">Platform-wide user management</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="p-2 rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <Link
            href="/admin/users/new"
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Create User
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatsCard label="Total Users" value={stats?.totalUsers ?? "—"} />
        <StatsCard label="Active" value={stats?.activeUsers ?? "—"} />
        <StatsCard label="Superadmins" value={stats?.superadmins ?? "—"} />
        <StatsCard label="Pending Invites" value={stats?.pendingInvites ?? "—"} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-50">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users…"
            className="w-full h-9 pl-9 pr-3 rounded-md border border-gray-200 text-sm outline-none focus:ring-1 focus:ring-indigo-400"
          />
        </div>

        <Select.Root value={roleFilter} onValueChange={setRoleFilter}>
          <Select.Trigger className="flex items-center gap-2 h-9 px-3 rounded-md border border-gray-200 text-sm bg-white focus:outline-none min-w-32.5">
            <Select.Value placeholder="System role" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content className="bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
              <Select.Viewport className="p-1">
                {[{ value: "all", label: "All roles" }, { value: "superadmin", label: "Superadmin" }, { value: "user", label: "User" }].map((r) => (
                  <Select.Item key={r.value} value={r.value} className="flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer hover:bg-gray-50 outline-none data-highlighted:bg-indigo-50 data-highlighted:text-indigo-700">
                    <Select.ItemText>{r.label}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>

        <Select.Root value={statusFilter} onValueChange={setStatusFilter}>
          <Select.Trigger className="flex items-center gap-2 h-9 px-3 rounded-md border border-gray-200 text-sm bg-white focus:outline-none min-w-30">
            <Select.Value placeholder="Status" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content className="bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
              <Select.Viewport className="p-1">
                {["all", "active", "inactive", "suspended"].map((s) => (
                  <Select.Item key={s} value={s} className="flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer hover:bg-gray-50 outline-none data-highlighted:bg-indigo-50 data-highlighted:text-indigo-700 capitalize">
                    <Select.ItemText>{s === "all" ? "All statuses" : s}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </div>

      {!isLoading && filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-4">
            <Users className="w-7 h-7 text-gray-400" />
          </div>
          <div className="text-base font-semibold text-gray-700">No users found</div>
          <div className="text-sm text-gray-400 mt-1">Try adjusting your search or filters.</div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">User</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">System Role</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden lg:table-cell">Last Login</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading
                ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} cols={5} />)
                : filtered.map((u) => (
                    <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <InitialsAvatar name={`${u.firstName} ${u.lastName}`} role={u.systemRole} />
                          <div>
                            <Link href={`/admin/users/${u.id}`} className="font-medium text-gray-900 text-sm hover:text-indigo-600 transition-colors">
                              {u.firstName} {u.lastName}
                            </Link>
                            <div className="text-xs text-gray-400">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border capitalize", ROLE_STYLES[u.systemRole] ?? ROLE_STYLES.user)}>
                          {u.systemRole}
                        </span>
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell text-xs text-gray-400">
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : "Never"}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border capitalize", STATUS_STYLES[u.status] ?? STATUS_STYLES.inactive)}>
                          {u.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Link href={`/admin/users/${u.id}`} className="px-2.5 py-1 rounded-md text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-colors border border-indigo-200">
                            View
                          </Link>
                          <button onClick={() => handleRevokeSessions(u)} className="px-2.5 py-1 rounded-md text-xs font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 transition-colors border border-gray-200">
                            Revoke
                          </button>
                          <button
                            onClick={() => handleToggleStatus(u)}
                            className={cn("px-2.5 py-1 rounded-md text-xs font-medium transition-colors border",
                              u.status === "active"
                                ? "text-red-600 bg-red-50 hover:bg-red-100 border-red-200"
                                : "text-green-600 bg-green-50 hover:bg-green-100 border-green-200"
                            )}
                          >
                            {u.status === "active" ? "Deactivate" : "Activate"}
                          </button>
                        </div>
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

// ── Agency Owner / Admin view ─────────────────────────────────────────────────

interface AgencyMembersResponse {
  agencyId: number;
  agencyName: string;
  members: Omit<AgencyMemberRow, "agencyId" | "agencyName">[];
}

const AGENCY_ROLES = ["owner", "admin", "manager", "viewer"] as const;
type AgencyRole = typeof AGENCY_ROLES[number];

function AgencyMembersView({ memberships }: { memberships: AgencyMembership[] }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const agencyIds = memberships.map((m) => m.agencyId);
  const multiAgency = agencyIds.length > 1;

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [addEmail, setAddEmail] = useState("");
  const [addRole, setAddRole] = useState<AgencyRole>("manager");
  const [addAgencyId, setAddAgencyId] = useState(agencyIds[0] ?? 0);
  const [isAdding, setIsAdding] = useState(false);

  // Fetch members for all managed agencies
  const { data: agencyData, isLoading, refetch } = useQuery<AgencyMemberRow[]>({
    queryKey: ["agency-members", agencyIds],
    queryFn: async () => {
      const results = await Promise.all(
        agencyIds.map((id) => apiFetch<AgencyMembersResponse>(`/admin/agencies/${id}/members`)),
      );
      return results.flatMap((r) =>
        r.members.map((m) => ({ ...m, agencyId: r.agencyId, agencyName: r.agencyName })),
      );
    },
    staleTime: 30_000,
  });

  const allMembers = agencyData ?? [];

  // Stats computed from data
  const uniqueUserIds = new Set(allMembers.map((m) => m.userId));
  const activeCount = allMembers.filter((m) => m.status === "active").length;
  const ownerCount = allMembers.filter((m) => m.role === "owner").length;
  const pendingCount = allMembers.filter((m) => !m.isAccepted).length;

  // Filter
  const filtered = allMembers.filter((m) => {
    if (roleFilter !== "all" && m.role !== roleFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const name = `${m.firstName ?? ""} ${m.lastName ?? ""}`.toLowerCase();
      if (!name.includes(q) && !(m.email ?? "").toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const handleRoleChange = useCallback(async (member: AgencyMemberRow, newRole: string) => {
    try {
      await apiFetch(`/admin/agencies/${member.agencyId}/members/${member.membershipId}`, {
        method: "PATCH",
        body: JSON.stringify({ role: newRole }),
      });
      toast({ title: "Role updated" });
      queryClient.invalidateQueries({ queryKey: ["agency-members"] });
    } catch (err) {
      toast({ title: "Failed to update role", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    }
  }, [toast, queryClient]);

  const handleRemove = useCallback(async (member: AgencyMemberRow) => {
    const name = `${member.firstName ?? ""} ${member.lastName ?? ""}`.trim() || (member.email ?? "this member");
    if (!confirm(`Remove ${name} from ${member.agencyName}?`)) return;
    try {
      await apiFetch(`/admin/agencies/${member.agencyId}/members/${member.membershipId}`, { method: "DELETE" });
      toast({ title: "Member removed" });
      queryClient.invalidateQueries({ queryKey: ["agency-members"] });
    } catch (err) {
      toast({ title: "Failed to remove member", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    }
  }, [toast, queryClient]);

  const handleAddMember = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addEmail.trim()) return;
    setIsAdding(true);
    try {
      await apiFetch(`/admin/agencies/${addAgencyId}/members`, {
        method: "POST",
        body: JSON.stringify({ email: addEmail.trim(), role: addRole }),
      });
      toast({ title: "Member added successfully" });
      setShowAddModal(false);
      setAddEmail("");
      setAddRole("manager");
      queryClient.invalidateQueries({ queryKey: ["agency-members"] });
    } catch (err) {
      toast({ title: "Failed to add member", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    } finally {
      setIsAdding(false);
    }
  }, [addEmail, addRole, addAgencyId, toast, queryClient]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Members</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {multiAgency ? "Manage members across your agencies" : "Manage members in your agency"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => refetch()} className="p-2 rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50 transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Add Member
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatsCard label="Total Members" value={isLoading ? "—" : uniqueUserIds.size} />
        <StatsCard label="Active" value={isLoading ? "—" : activeCount} />
        <StatsCard label="Owners" value={isLoading ? "—" : ownerCount} />
        <StatsCard label="Pending" value={isLoading ? "—" : pendingCount} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-50">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search members…"
            className="w-full h-9 pl-9 pr-3 rounded-md border border-gray-200 text-sm outline-none focus:ring-1 focus:ring-indigo-400"
          />
        </div>

        <Select.Root value={roleFilter} onValueChange={setRoleFilter}>
          <Select.Trigger className="flex items-center gap-2 h-9 px-3 rounded-md border border-gray-200 text-sm bg-white focus:outline-none min-w-32">
            <Select.Value placeholder="Role" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content className="bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
              <Select.Viewport className="p-1">
                {[{ value: "all", label: "All roles" }, ...AGENCY_ROLES.map((r) => ({ value: r, label: r.charAt(0).toUpperCase() + r.slice(1) }))].map((r) => (
                  <Select.Item key={r.value} value={r.value} className="flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer hover:bg-gray-50 outline-none data-highlighted:bg-indigo-50 data-highlighted:text-indigo-700">
                    <Select.ItemText>{r.label}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </div>

      {/* Table */}
      {!isLoading && filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-4">
            <Users className="w-7 h-7 text-gray-400" />
          </div>
          <div className="text-base font-semibold text-gray-700">No members found</div>
          <div className="text-sm text-gray-400 mt-1">Try adjusting your search or filters.</div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Member</th>
                {multiAgency && (
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">Agency</th>
                )}
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Role</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden lg:table-cell">Last Login</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading
                ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} cols={multiAgency ? 6 : 5} />)
                : filtered.map((m) => (
                    <tr key={`${m.agencyId}-${m.membershipId}`} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <InitialsAvatar name={`${m.firstName ?? ""} ${m.lastName ?? ""}`} role={m.role} />
                          <div>
                            <div className="font-medium text-gray-900 text-sm">
                              {m.firstName} {m.lastName}
                            </div>
                            <div className="text-xs text-gray-400">{m.email}</div>
                          </div>
                        </div>
                      </td>
                      {multiAgency && (
                        <td className="px-4 py-3 hidden md:table-cell text-xs text-gray-500">{m.agencyName}</td>
                      )}
                      <td className="px-4 py-3">
                        <RoleSelect
                          value={m.role}
                          onChange={(newRole) => handleRoleChange(m, newRole)}
                        />
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell text-xs text-gray-400">
                        {m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleDateString() : "Never"}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border capitalize", STATUS_STYLES[m.status ?? "inactive"] ?? STATUS_STYLES.inactive)}>
                          {m.status ?? "unknown"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleRemove(m)}
                          className="px-2.5 py-1 rounded-md text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 transition-colors border border-red-200"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Member Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/30" onClick={() => setShowAddModal(false)} />
          <div className="relative bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Add Member</h2>
                <p className="text-xs text-gray-500 mt-0.5">Add an existing platform user to your agency.</p>
              </div>
              <button onClick={() => setShowAddModal(false)} className="p-1.5 rounded-md text-gray-400 hover:bg-gray-100 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddMember} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">Email address</label>
                <input
                  type="email"
                  value={addEmail}
                  onChange={(e) => setAddEmail(e.target.value)}
                  placeholder="user@example.com"
                  required
                  className="w-full h-9 px-3 rounded-md border border-gray-200 text-sm outline-none focus:ring-1 focus:ring-indigo-400"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1.5">Role</label>
                <Select.Root value={addRole} onValueChange={(v) => setAddRole(v as AgencyRole)}>
                  <Select.Trigger className="w-full flex items-center justify-between h-9 px-3 rounded-md border border-gray-200 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-indigo-400">
                    <Select.Value />
                    <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                  </Select.Trigger>
                  <Select.Portal>
                    <Select.Content className="bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
                      <Select.Viewport className="p-1">
                        {AGENCY_ROLES.map((r) => (
                          <Select.Item key={r} value={r} className="flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer hover:bg-gray-50 outline-none data-highlighted:bg-indigo-50 data-highlighted:text-indigo-700 capitalize">
                            <Select.ItemText>{r.charAt(0).toUpperCase() + r.slice(1)}</Select.ItemText>
                          </Select.Item>
                        ))}
                      </Select.Viewport>
                    </Select.Content>
                  </Select.Portal>
                </Select.Root>
              </div>

              {multiAgency && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">Agency</label>
                  <Select.Root value={String(addAgencyId)} onValueChange={(v) => setAddAgencyId(Number(v))}>
                    <Select.Trigger className="w-full flex items-center justify-between h-9 px-3 rounded-md border border-gray-200 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-indigo-400">
                      <Select.Value />
                      <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                    </Select.Trigger>
                    <Select.Portal>
                      <Select.Content className="bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
                        <Select.Viewport className="p-1">
                          {agencyData
                            ? [...new Map(agencyData.map((m) => [m.agencyId, m.agencyName])).entries()].map(([id, name]) => (
                                <Select.Item key={id} value={String(id)} className="flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer hover:bg-gray-50 outline-none data-highlighted:bg-indigo-50 data-highlighted:text-indigo-700">
                                  <Select.ItemText>{name}</Select.ItemText>
                                </Select.Item>
                              ))
                            : memberships.map((m) => (
                                <Select.Item key={m.agencyId} value={String(m.agencyId)} className="flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer hover:bg-gray-50 outline-none data-highlighted:bg-indigo-50 data-highlighted:text-indigo-700">
                                  <Select.ItemText>Agency {m.agencyId}</Select.ItemText>
                                </Select.Item>
                              ))}
                        </Select.Viewport>
                      </Select.Content>
                    </Select.Portal>
                  </Select.Root>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 border border-gray-200 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAdding}
                  className="px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                >
                  {isAdding ? "Adding…" : "Add Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Inline role select used in the agency members table
function RoleSelect({ value, onChange }: { value: string; onChange: (role: string) => void }) {
  return (
    <Select.Root value={value} onValueChange={onChange}>
      <Select.Trigger className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border cursor-pointer focus:outline-none",
        ROLE_STYLES[value] ?? ROLE_STYLES.viewer,
      )}>
        <Select.Value />
        <ChevronDown className="w-3 h-3 opacity-60" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
          <Select.Viewport className="p-1">
            {AGENCY_ROLES.map((r) => (
              <Select.Item key={r} value={r} className="flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer hover:bg-gray-50 outline-none data-highlighted:bg-indigo-50 data-highlighted:text-indigo-700 capitalize">
                <Select.ItemText>{r.charAt(0).toUpperCase() + r.slice(1)}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
