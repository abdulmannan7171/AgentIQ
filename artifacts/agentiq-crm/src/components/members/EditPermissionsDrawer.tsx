/**
 * EditPermissionsDrawer — Radix Sheet (right-side panel) for editing
 * a member's role and permission overrides.
 */

import { useState, useEffect, useCallback } from "react";
import * as Sheet from "@radix-ui/react-dialog";
import * as Select from "@radix-ui/react-select";
import { X, ChevronDown, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { PERMISSIONS, PERMISSION_GROUPS } from "@workspace/api-zod";
import type { Permission } from "@workspace/api-zod";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

type OverrideState = "inherit" | "grant" | "revoke";

// Agency role defaults (mirrors server-side)
const AGENCY_ROLE_GRANTS: Record<string, Set<string>> = {
  owner: new Set(Object.values(PERMISSIONS)),
  admin: new Set([
    PERMISSIONS.CONTACTS_READ, PERMISSIONS.CONTACTS_WRITE, PERMISSIONS.CONTACTS_DELETE, PERMISSIONS.CONTACTS_EXPORT,
    PERMISSIONS.PIPELINE_READ, PERMISSIONS.PIPELINE_WRITE, PERMISSIONS.PIPELINE_DELETE,
    PERMISSIONS.FLOWS_READ, PERMISSIONS.FLOWS_WRITE, PERMISSIONS.FLOWS_DELETE, PERMISSIONS.FLOWS_EXECUTE,
    PERMISSIONS.INBOX_READ, PERMISSIONS.INBOX_WRITE, PERMISSIONS.CALENDAR_READ, PERMISSIONS.CALENDAR_WRITE,
    PERMISSIONS.INTEGRATIONS_READ, PERMISSIONS.INTEGRATIONS_WRITE,
    PERMISSIONS.SOCIAL_READ, PERMISSIONS.SOCIAL_WRITE, PERMISSIONS.REPORTS_READ,
    PERMISSIONS.REVIEWS_READ, PERMISSIONS.REVIEWS_WRITE, PERMISSIONS.FORMS_READ, PERMISSIONS.FORMS_WRITE,
    PERMISSIONS.MEMBERS_READ, PERMISSIONS.MEMBERS_WRITE, PERMISSIONS.BILLING_READ, PERMISSIONS.AUDIT_READ,
  ]),
  manager: new Set([
    PERMISSIONS.CONTACTS_READ, PERMISSIONS.CONTACTS_WRITE,
    PERMISSIONS.PIPELINE_READ, PERMISSIONS.PIPELINE_WRITE,
    PERMISSIONS.FLOWS_READ, PERMISSIONS.FLOWS_WRITE, PERMISSIONS.FLOWS_EXECUTE,
    PERMISSIONS.INBOX_READ, PERMISSIONS.INBOX_WRITE, PERMISSIONS.CALENDAR_READ, PERMISSIONS.CALENDAR_WRITE,
    PERMISSIONS.INTEGRATIONS_READ, PERMISSIONS.SOCIAL_READ, PERMISSIONS.SOCIAL_WRITE,
    PERMISSIONS.REPORTS_READ, PERMISSIONS.REVIEWS_READ, PERMISSIONS.REVIEWS_WRITE,
    PERMISSIONS.FORMS_READ, PERMISSIONS.FORMS_WRITE, PERMISSIONS.MEMBERS_READ,
  ]),
  viewer: new Set([
    PERMISSIONS.CONTACTS_READ, PERMISSIONS.PIPELINE_READ, PERMISSIONS.FLOWS_READ,
    PERMISSIONS.INBOX_READ, PERMISSIONS.CALENDAR_READ, PERMISSIONS.SOCIAL_READ,
    PERMISSIONS.REPORTS_READ, PERMISSIONS.REVIEWS_READ, PERMISSIONS.FORMS_READ, PERMISSIONS.MEMBERS_READ,
  ]),
};

const ACCOUNT_ROLE_GRANTS: Record<string, Set<string>> = {
  admin: new Set([
    PERMISSIONS.CONTACTS_READ, PERMISSIONS.CONTACTS_WRITE, PERMISSIONS.CONTACTS_DELETE, PERMISSIONS.CONTACTS_EXPORT,
    PERMISSIONS.PIPELINE_READ, PERMISSIONS.PIPELINE_WRITE, PERMISSIONS.PIPELINE_DELETE,
    PERMISSIONS.FLOWS_READ, PERMISSIONS.FLOWS_WRITE, PERMISSIONS.FLOWS_DELETE, PERMISSIONS.FLOWS_EXECUTE,
    PERMISSIONS.INBOX_READ, PERMISSIONS.INBOX_WRITE, PERMISSIONS.CALENDAR_READ, PERMISSIONS.CALENDAR_WRITE,
    PERMISSIONS.INTEGRATIONS_READ, PERMISSIONS.INTEGRATIONS_WRITE,
    PERMISSIONS.SOCIAL_READ, PERMISSIONS.SOCIAL_WRITE, PERMISSIONS.REPORTS_READ,
    PERMISSIONS.REVIEWS_READ, PERMISSIONS.REVIEWS_WRITE, PERMISSIONS.FORMS_READ, PERMISSIONS.FORMS_WRITE,
    PERMISSIONS.MEMBERS_READ, PERMISSIONS.MEMBERS_WRITE, PERMISSIONS.AUDIT_READ,
  ]),
  manager: new Set([
    PERMISSIONS.CONTACTS_READ, PERMISSIONS.CONTACTS_WRITE,
    PERMISSIONS.PIPELINE_READ, PERMISSIONS.PIPELINE_WRITE,
    PERMISSIONS.FLOWS_READ, PERMISSIONS.FLOWS_WRITE, PERMISSIONS.FLOWS_EXECUTE,
    PERMISSIONS.INBOX_READ, PERMISSIONS.INBOX_WRITE, PERMISSIONS.CALENDAR_READ, PERMISSIONS.CALENDAR_WRITE,
    PERMISSIONS.INTEGRATIONS_READ, PERMISSIONS.SOCIAL_READ, PERMISSIONS.SOCIAL_WRITE,
    PERMISSIONS.REPORTS_READ, PERMISSIONS.REVIEWS_READ, PERMISSIONS.REVIEWS_WRITE,
    PERMISSIONS.FORMS_READ, PERMISSIONS.FORMS_WRITE, PERMISSIONS.MEMBERS_READ,
  ]),
  agent: new Set([
    PERMISSIONS.CONTACTS_READ, PERMISSIONS.CONTACTS_WRITE,
    PERMISSIONS.PIPELINE_READ, PERMISSIONS.PIPELINE_WRITE,
    PERMISSIONS.INBOX_READ, PERMISSIONS.INBOX_WRITE,
    PERMISSIONS.CALENDAR_READ, PERMISSIONS.CALENDAR_WRITE,
    PERMISSIONS.REVIEWS_READ,
  ]),
  viewer: new Set([
    PERMISSIONS.CONTACTS_READ, PERMISSIONS.PIPELINE_READ, PERMISSIONS.FLOWS_READ,
    PERMISSIONS.INBOX_READ, PERMISSIONS.CALENDAR_READ,
    PERMISSIONS.REPORTS_READ, PERMISSIONS.REVIEWS_READ, PERMISSIONS.FORMS_READ,
  ]),
};

export interface MemberForEdit {
  memberId: number;
  userId: number;
  name: string;
  email: string;
  role: string;
  permissions: Record<string, boolean>;
}

interface EditPermissionsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: MemberForEdit | null;
  scope: "agency" | "account";
  agencyId?: number;
  accountId?: number;
  onSuccess: () => void;
}

function boolMapToOverrides(permissions: Record<string, boolean>): Record<string, OverrideState> {
  const result: Record<string, OverrideState> = {};
  for (const [k, v] of Object.entries(permissions)) {
    result[k] = v ? "grant" : "revoke";
  }
  return result;
}

export function EditPermissionsDrawer({
  open,
  onOpenChange,
  member,
  scope,
  agencyId,
  accountId,
  onSuccess,
}: EditPermissionsDrawerProps) {
  const { toast } = useToast();
  const [role, setRole] = useState("");
  const [overrides, setOverrides] = useState<Record<string, OverrideState>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (member) {
      setRole(member.role);
      setOverrides(boolMapToOverrides(member.permissions));
    }
  }, [member]);

  const agencyRoles = ["owner", "admin", "manager", "viewer"];
  const accountRoles = ["admin", "manager", "agent", "viewer"];
  const roles = scope === "agency" ? agencyRoles : accountRoles;

  const roleGrantMap = scope === "agency" ? AGENCY_ROLE_GRANTS : ACCOUNT_ROLE_GRANTS;
  const roleGrants = roleGrantMap[role] ?? new Set<string>();

  // Count overrides that differ from role default
  const diffCount = Object.entries(overrides).filter(([perm, state]) => {
    const roleDefault = roleGrants.has(perm);
    if (state === "grant" && !roleDefault) return true;
    if (state === "revoke" && roleDefault) return true;
    return false;
  }).length;

  const cycleOverride = (perm: string) => {
    setOverrides((prev) => {
      const cur = prev[perm] ?? "inherit";
      const next: OverrideState = cur === "inherit" ? "grant" : cur === "grant" ? "revoke" : "inherit";
      const copy = { ...prev };
      if (next === "inherit") delete copy[perm];
      else copy[perm] = next;
      return copy;
    });
  };

  const resetToDefaults = () => setOverrides({});

  const handleSave = useCallback(async () => {
    if (!member) return;
    setSaving(true);
    const permissionsOverride: Record<string, boolean> = {};
    for (const [perm, state] of Object.entries(overrides)) {
      if (state !== "inherit") permissionsOverride[perm] = state === "grant";
    }
    try {
      const path = scope === "agency"
        ? `/agencies/${agencyId}/members/${member.memberId}`
        : `/accounts/${accountId}/members/${member.memberId}`;
      await apiFetch(path, {
        method: "PATCH",
        body: JSON.stringify({ role, permissions: permissionsOverride }),
      });
      toast({ title: "Permissions updated" });
      onSuccess();
      onOpenChange(false);
    } catch (err) {
      toast({
        title: "Failed to save",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }, [member, role, overrides, scope, agencyId, accountId, onSuccess, onOpenChange, toast]);

  if (!member) return null;

  return (
    <Sheet.Root open={open} onOpenChange={onOpenChange}>
      <Sheet.Portal>
        <Sheet.Overlay className="fixed inset-0 bg-black/30 z-50" />
        <Sheet.Content className="fixed top-0 right-0 h-full w-full max-w-lg bg-white shadow-2xl z-50 flex flex-col outline-none">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <div>
              <Sheet.Title className="text-base font-semibold text-gray-900">Edit Permissions</Sheet.Title>
              <p className="text-xs text-gray-500 mt-0.5">{member.name} · {member.email}</p>
            </div>
            <Sheet.Close asChild>
              <button className="p-1.5 rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </Sheet.Close>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Role */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Role</label>
              <Select.Root value={role} onValueChange={(v) => { setRole(v); setOverrides({}); }}>
                <Select.Trigger className="flex items-center justify-between w-full h-9 px-3 rounded-md border border-gray-200 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-blue-400">
                  <Select.Value />
                  <Select.Icon><ChevronDown className="w-4 h-4 text-gray-400" /></Select.Icon>
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content className="bg-white border border-gray-200 rounded-lg shadow-lg z-[60] overflow-hidden">
                    <Select.Viewport className="p-1">
                      {roles.map((r) => (
                        <Select.Item
                          key={r}
                          value={r}
                          className="flex items-center px-3 py-1.5 text-sm rounded-md cursor-pointer hover:bg-gray-50 outline-none data-[highlighted]:bg-blue-50 data-[highlighted]:text-blue-700 capitalize"
                        >
                          <Select.ItemText>{r}</Select.ItemText>
                        </Select.Item>
                      ))}
                    </Select.Viewport>
                  </Select.Content>
                </Select.Portal>
              </Select.Root>
            </div>

            {/* Overrides header */}
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium text-gray-700">
                Permission overrides
                {diffCount > 0 && (
                  <span className="ml-2 text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-semibold">
                    {diffCount} override{diffCount !== 1 ? "s" : ""}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={resetToDefaults}
                className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-700 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                Reset to role defaults
              </button>
            </div>
            <p className="text-xs text-gray-400 -mt-3">
              Gray = inherits from role · Green = explicitly granted · Red = explicitly revoked
            </p>

            {/* Permission groups */}
            {Object.entries(PERMISSION_GROUPS).map(([group, perms]) => (
              <div key={group}>
                <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2">{group}</div>
                <div className="flex flex-wrap gap-1.5">
                  {(perms as Permission[]).map((perm) => {
                    const state = overrides[perm] ?? "inherit";
                    const roleHas = roleGrants.has(perm);
                    const isDiff =
                      (state === "grant" && !roleHas) ||
                      (state === "revoke" && roleHas);
                    return (
                      <button
                        key={perm}
                        type="button"
                        onClick={() => cycleOverride(perm)}
                        title={`Role default: ${roleHas ? "granted" : "denied"}. Current: ${state}`}
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors",
                          isDiff && "ring-1 ring-offset-1",
                          state === "inherit" && "bg-gray-50 text-gray-600 border-gray-200",
                          state === "grant" && "bg-green-50 text-green-700 border-green-300 ring-green-300",
                          state === "revoke" && "bg-red-50 text-red-600 border-red-300 ring-red-300",
                        )}
                      >
                        {perm}
                        {state === "inherit" && roleHas && <span className="ml-1 opacity-40">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50 shrink-0">
            <Sheet.Close asChild>
              <button className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 rounded-md hover:bg-gray-100 transition-colors">
                Cancel
              </button>
            </Sheet.Close>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </Sheet.Content>
      </Sheet.Portal>
    </Sheet.Root>
  );
}
