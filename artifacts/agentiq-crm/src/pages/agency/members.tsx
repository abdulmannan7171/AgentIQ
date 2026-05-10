/**
 * Agency Members page — /agency/:agencyId/settings/members
 *
 * Lists all agency_members rows for this agency. Requires members:read.
 */

import { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus, Search, RefreshCw } from "lucide-react";
import * as Select from "@radix-ui/react-select";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthProvider";
import { InviteMemberModal } from "@/components/members/InviteMemberModal";
import { EditPermissionsDrawer, type MemberForEdit } from "@/components/members/EditPermissionsDrawer";
import { MembersTable, type MemberRow } from "@/components/members/MembersTable";
import { useToast } from "@/hooks/use-toast";
import { useAgency } from "@/contexts/agency-context";

interface RawMember {
  id: number;
  userId: number;
  role: string;
  permissions: Record<string, boolean>;
  isAccepted: boolean;
  inviteEmail: string | null;
  createdAt: string;
  // joined from users table via second fetch
  firstName?: string;
  lastName?: string;
  email?: string;
  status?: string;
  lastLoginAt?: string | null;
}

function useAgencyMembers(agencyId: number) {
  return useQuery<MemberRow[]>({
    queryKey: ["agency-members", agencyId],
    queryFn: async () => {
      const raw = await apiFetch<RawMember[]>(`/agencies/${agencyId}/members`);
      return raw.map((m): MemberRow => ({
        memberId: m.id,
        userId: m.userId,
        name: m.firstName && m.lastName ? `${m.firstName} ${m.lastName}` : (m.inviteEmail ?? `User #${m.userId}`),
        email: m.email ?? m.inviteEmail ?? "",
        role: m.role,
        permissions: m.permissions ?? {},
        status: !m.isAccepted ? "pending" : (m.status === "active" ? "active" : "inactive"),
        lastActive: m.lastLoginAt,
        scopeLabel: "Agency",
      }));
    },
    staleTime: 30_000,
  });
}

interface StatsCardProps { label: string; value: number | string; }
function StatsCard({ label, value }: StatsCardProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl px-5 py-4 flex items-center gap-4 shadow-sm">
      <div>
        <div className="text-2xl font-bold text-gray-900">{value}</div>
        <div className="text-xs text-gray-500 mt-0.5">{label}</div>
      </div>
    </div>
  );
}

interface AgencyMembersPageProps { agencyId: number; }

export function AgencyMembersPage({ agencyId }: AgencyMembersPageProps) {
  const { agency } = useAgency();
  const { hasPermission, isSuperAdmin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const canWrite = isSuperAdmin || hasPermission("members:write", { agencyId });
  const canDelete = isSuperAdmin || hasPermission("members:delete", { agencyId });

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editMember, setEditMember] = useState<MemberForEdit | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const { data: members = [], isLoading, refetch } = useAgencyMembers(agencyId);

  const filtered = members.filter((m) => {
    const q = search.toLowerCase();
    if (q && !m.name.toLowerCase().includes(q) && !m.email.toLowerCase().includes(q)) return false;
    if (roleFilter !== "all" && m.role !== roleFilter) return false;
    if (statusFilter !== "all" && m.status !== statusFilter) return false;
    return true;
  });

  // Stats
  const admins = members.filter((m) => m.role === "admin" || m.role === "owner").length;
  const managers = members.filter((m) => m.role === "manager").length;
  const viewers = members.filter((m) => m.role === "viewer").length;

  const handleRemove = useCallback(async (memberId: number, name: string) => {
    if (!confirm(`Remove ${name} from this agency?`)) return;
    try {
      await apiFetch(`/agencies/${agencyId}/members/${memberId}`, { method: "DELETE" });
      toast({ title: "Member removed" });
      queryClient.invalidateQueries({ queryKey: ["agency-members", agencyId] });
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    }
  }, [agencyId, queryClient, toast]);

  const handleRevokeSessions = useCallback(async (userId: number, name: string) => {
    if (!confirm(`Revoke all sessions for ${name}?`)) return;
    try {
      await apiFetch(`/admin/users/${userId}/revoke-sessions`, { method: "POST" });
      toast({ title: "Sessions revoked" });
    } catch (err) {
      toast({ title: "Failed", description: err instanceof Error ? err.message : "Error", variant: "destructive" });
    }
  }, [toast]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Agency Members</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Manage who can access {agency?.name ?? "this agency"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="p-2 rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            disabled={!canWrite}
            onClick={() => setInviteOpen(true)}
            title={canWrite ? "Invite member" : "You don't have permission to invite members"}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
              canWrite
                ? "bg-blue-600 text-white hover:bg-blue-700"
                : "bg-gray-100 text-gray-400 cursor-not-allowed"
            )}
          >
            <UserPlus className="w-4 h-4" />
            Invite Member
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatsCard label="Members" value={members.length} />
        <StatsCard label="Admins" value={admins} />
        <StatsCard label="Managers" value={managers} />
        <StatsCard label="Viewers" value={viewers} />
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search members…"
            className="w-full h-9 pl-9 pr-3 rounded-md border border-gray-200 text-sm outline-none focus:ring-1 focus:ring-blue-400"
          />
        </div>

        <Select.Root value={roleFilter} onValueChange={setRoleFilter}>
          <Select.Trigger className="flex items-center gap-2 h-9 px-3 rounded-md border border-gray-200 text-sm bg-white focus:outline-none min-w-[110px]">
            <Select.Value placeholder="Role" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content className="bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
              <Select.Viewport className="p-1">
                {["all", "owner", "admin", "manager", "viewer"].map((r) => (
                  <Select.Item key={r} value={r} className="flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer hover:bg-gray-50 outline-none data-[highlighted]:bg-blue-50 data-[highlighted]:text-blue-700 capitalize">
                    <Select.ItemText>{r === "all" ? "All roles" : r}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>

        <Select.Root value={statusFilter} onValueChange={setStatusFilter}>
          <Select.Trigger className="flex items-center gap-2 h-9 px-3 rounded-md border border-gray-200 text-sm bg-white focus:outline-none min-w-[120px]">
            <Select.Value placeholder="Status" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content className="bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
              <Select.Viewport className="p-1">
                {["all", "active", "pending", "inactive"].map((s) => (
                  <Select.Item key={s} value={s} className="flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer hover:bg-gray-50 outline-none data-[highlighted]:bg-blue-50 data-[highlighted]:text-blue-700 capitalize">
                    <Select.ItemText>{s === "all" ? "All statuses" : s}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>
      </div>

      {/* Table */}
      <MembersTable
        members={filtered}
        isLoading={isLoading}
        canWrite={canWrite}
        canDelete={canDelete}
        onEditPermissions={(m) => { setEditMember(m); setEditOpen(true); }}
        onRemove={handleRemove}
        onRevokeSessions={isSuperAdmin ? handleRevokeSessions : undefined}
      />

      <InviteMemberModal
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        scope="agency"
        agencyId={agencyId}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ["agency-members", agencyId] })}
      />

      <EditPermissionsDrawer
        open={editOpen}
        onOpenChange={setEditOpen}
        member={editMember}
        scope="agency"
        agencyId={agencyId}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ["agency-members", agencyId] })}
      />
    </div>
  );
}
