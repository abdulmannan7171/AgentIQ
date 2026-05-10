/**
 * MembersTable — reusable table for all three tier Members pages.
 */

import { MoreHorizontal, Users } from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { MemberForEdit } from "./EditPermissionsDrawer";

export interface MemberRow {
  memberId: number;
  userId: number;
  name: string;
  email: string;
  role: string;
  permissions: Record<string, boolean>;
  status: "active" | "pending" | "inactive";
  lastActive?: string | null;
  scopeLabel?: string;
}

interface MembersTableProps {
  members: MemberRow[];
  isLoading: boolean;
  canWrite: boolean;
  canDelete: boolean;
  onEditPermissions: (member: MemberForEdit) => void;
  onRemove: (memberId: number, name: string) => void;
  onRevokeSessions?: (userId: number, name: string) => void;
}

const ROLE_STYLES: Record<string, string> = {
  owner: "bg-purple-100 text-purple-700 border-purple-200",
  admin: "bg-blue-100 text-blue-700 border-blue-200",
  manager: "bg-teal-100 text-teal-700 border-teal-200",
  agent: "bg-amber-100 text-amber-700 border-amber-200",
  viewer: "bg-gray-100 text-gray-600 border-gray-200",
  superadmin: "bg-indigo-100 text-indigo-700 border-indigo-200",
};

const STATUS_STYLES: Record<string, string> = {
  active: "bg-green-50 text-green-700 border-green-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  inactive: "bg-gray-100 text-gray-500 border-gray-200",
};

function InitialsAvatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((n) => n[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
  return (
    <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center shrink-0">
      <span className="text-white text-xs font-semibold">{initials || "?"}</span>
    </div>
  );
}

function SkeletonRow() {
  return (
    <tr>
      <td className="px-4 py-3"><div className="flex items-center gap-3"><Skeleton className="w-8 h-8 rounded-full" /><div><Skeleton className="h-3 w-28 mb-1" /><Skeleton className="h-2.5 w-36" /></div></div></td>
      <td className="px-4 py-3"><Skeleton className="h-5 w-16 rounded-full" /></td>
      <td className="px-4 py-3"><Skeleton className="h-3 w-24" /></td>
      <td className="px-4 py-3"><Skeleton className="h-3 w-16" /></td>
      <td className="px-4 py-3"><Skeleton className="h-5 w-14 rounded-full" /></td>
      <td className="px-4 py-3"><Skeleton className="w-6 h-6 rounded" /></td>
    </tr>
  );
}

export function MembersTable({
  members,
  isLoading,
  canWrite,
  canDelete,
  onEditPermissions,
  onRemove,
  onRevokeSessions,
}: MembersTableProps) {
  if (!isLoading && members.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-4">
          <Users className="w-7 h-7 text-gray-400" />
        </div>
        <div className="text-base font-semibold text-gray-700">No members yet</div>
        <div className="text-sm text-gray-400 mt-1">Invite a team member to get started.</div>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-200">
            <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">User</th>
            <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Role</th>
            <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">Scope</th>
            <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden lg:table-cell">Last Active</th>
            <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {isLoading
            ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
            : members.map((m) => (
                <tr key={m.memberId} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <InitialsAvatar name={m.name} />
                      <div>
                        <div className="font-medium text-gray-900 text-sm">{m.name}</div>
                        <div className="text-xs text-gray-400">{m.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border capitalize",
                      ROLE_STYLES[m.role] ?? ROLE_STYLES.viewer,
                    )}>
                      {m.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell text-xs text-gray-500">
                    {m.scopeLabel ?? "—"}
                  </td>
                  <td className="px-4 py-3 hidden lg:table-cell text-xs text-gray-400">
                    {m.lastActive ? new Date(m.lastActive).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border capitalize",
                      STATUS_STYLES[m.status] ?? STATUS_STYLES.inactive,
                    )}>
                      {m.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger asChild>
                        <button className="p-1.5 rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content
                          align="end"
                          className="bg-white border border-gray-200 rounded-lg shadow-lg p-1 min-w-[160px] z-50"
                        >
                          <DropdownMenu.Item
                            disabled={!canWrite}
                            onSelect={() => onEditPermissions({
                              memberId: m.memberId,
                              userId: m.userId,
                              name: m.name,
                              email: m.email,
                              role: m.role,
                              permissions: m.permissions,
                            })}
                            className={cn(
                              "flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer outline-none",
                              canWrite ? "text-gray-700 hover:bg-gray-50" : "text-gray-300 cursor-not-allowed"
                            )}
                          >
                            Edit Role & Permissions
                          </DropdownMenu.Item>
                          {onRevokeSessions && (
                            <DropdownMenu.Item
                              onSelect={() => onRevokeSessions(m.userId, m.name)}
                              className="flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer outline-none text-gray-700 hover:bg-gray-50"
                            >
                              Revoke Sessions
                            </DropdownMenu.Item>
                          )}
                          <DropdownMenu.Separator className="my-1 border-t border-gray-100" />
                          <DropdownMenu.Item
                            disabled={!canDelete}
                            onSelect={() => onRemove(m.memberId, m.name)}
                            className={cn(
                              "flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer outline-none",
                              canDelete ? "text-red-600 hover:bg-red-50" : "text-gray-300 cursor-not-allowed"
                            )}
                          >
                            Remove Member
                          </DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu.Portal>
                    </DropdownMenu.Root>
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}
