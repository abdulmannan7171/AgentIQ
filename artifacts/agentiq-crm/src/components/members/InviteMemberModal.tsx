/**
 * InviteMemberModal — Radix Dialog for inviting a new member to an agency or account.
 * Supports role selection and collapsible permission overrides panel.
 */

import { useState, useCallback } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Select from "@radix-ui/react-select";
import { X, ChevronDown, ChevronRight, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { PERMISSIONS, PERMISSION_GROUPS } from "@workspace/api-zod";
import type { Permission } from "@workspace/api-zod";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

type AgencyRole = "owner" | "admin" | "manager" | "viewer";
type AccountRole = "admin" | "manager" | "agent" | "viewer";

// Role default grants — mirrors server-side for live preview
const AGENCY_ROLE_GRANTS: Record<AgencyRole, Set<string>> = {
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

const ACCOUNT_ROLE_GRANTS: Record<AccountRole, Set<string>> = {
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

type OverrideState = "inherit" | "grant" | "revoke";

function resolveEffective(
  role: string,
  overrides: Record<string, OverrideState>,
  roleGrants: Set<string>,
): Set<string> {
  const effective = new Set(roleGrants);
  for (const [perm, state] of Object.entries(overrides)) {
    if (state === "grant") effective.add(perm);
    else if (state === "revoke") effective.delete(perm);
  }
  return effective;
}

interface InviteMemberModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: "agency" | "account";
  agencyId?: number;
  accountId?: number;
  onSuccess: () => void;
}

export function InviteMemberModal({
  open,
  onOpenChange,
  scope,
  agencyId,
  accountId,
  onSuccess,
}: InviteMemberModalProps) {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>(scope === "agency" ? "viewer" : "viewer");
  const [overrides, setOverrides] = useState<Record<string, OverrideState>>({});
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [emailError, setEmailError] = useState("");

  const agencyRoles: AgencyRole[] = ["owner", "admin", "manager", "viewer"];
  const accountRoles: AccountRole[] = ["admin", "manager", "agent", "viewer"];
  const roles = scope === "agency" ? agencyRoles : accountRoles;

  const roleGrants: Set<string> =
    scope === "agency"
      ? (AGENCY_ROLE_GRANTS[role as AgencyRole] ?? new Set())
      : (ACCOUNT_ROLE_GRANTS[role as AccountRole] ?? new Set());

  const effective = resolveEffective(role, overrides, roleGrants);

  const permissionsOverride: Record<string, boolean> = {};
  for (const [perm, state] of Object.entries(overrides)) {
    if (state !== "inherit") permissionsOverride[perm] = state === "grant";
  }

  const handleSubmit = useCallback(async () => {
    setEmailError("");
    if (!email.trim() || !email.includes("@")) {
      setEmailError("Please enter a valid email address.");
      return;
    }
    setSubmitting(true);
    try {
      const path = scope === "agency"
        ? `/agencies/${agencyId}/members`
        : `/accounts/${accountId}/members`;
      await apiFetch(path, {
        method: "POST",
        body: JSON.stringify({ email: email.trim().toLowerCase(), role, permissionsOverride }),
      });
      toast({ title: "Invite sent", description: `${email} has been invited.` });
      onSuccess();
      onOpenChange(false);
      setEmail("");
      setRole("viewer");
      setOverrides({});
      setAdvancedOpen(false);
    } catch (err) {
      toast({
        title: "Failed to invite",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  }, [email, role, permissionsOverride, scope, agencyId, accountId, onSuccess, onOpenChange, toast]);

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

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-xl z-50 w-full max-w-2xl max-h-[90vh] overflow-y-auto outline-none">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-blue-600" />
              <Dialog.Title className="text-base font-semibold text-gray-900">
                Invite Member
              </Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button className="p-1.5 rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-[1fr_240px] gap-6">
            {/* Left: form */}
            <div className="space-y-4">
              {/* Email */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setEmailError(""); }}
                  placeholder="colleague@company.com"
                  className={cn(
                    "w-full h-9 px-3 rounded-md border text-sm outline-none transition-colors",
                    emailError ? "border-red-400 focus:ring-1 focus:ring-red-400" : "border-gray-200 focus:ring-1 focus:ring-blue-400"
                  )}
                />
                {emailError && <p className="text-xs text-red-500 mt-1">{emailError}</p>}
              </div>

              {/* Role */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                <Select.Root value={role} onValueChange={setRole}>
                  <Select.Trigger className="flex items-center justify-between w-full h-9 px-3 rounded-md border border-gray-200 text-sm bg-white hover:border-gray-300 focus:outline-none focus:ring-1 focus:ring-blue-400">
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

              {/* Advanced permission overrides */}
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((o) => !o)}
                  className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <span>Advanced: Permission Overrides</span>
                  {advancedOpen ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                </button>
                {advancedOpen && (
                  <div className="border-t border-gray-100 p-4 space-y-4">
                    <p className="text-xs text-gray-500">
                      Override individual permissions. Gray = inherits from role, green = granted, red = revoked.
                    </p>
                    {Object.entries(PERMISSION_GROUPS).map(([group, perms]) => (
                      <div key={group}>
                        <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2">{group}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(perms as Permission[]).map((perm) => {
                            const state = overrides[perm] ?? "inherit";
                            const roleHas = roleGrants.has(perm);
                            return (
                              <button
                                key={perm}
                                type="button"
                                onClick={() => cycleOverride(perm)}
                                title={`Role default: ${roleHas ? "granted" : "denied"}. Click to cycle: inherit → grant → revoke`}
                                className={cn(
                                  "px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors",
                                  state === "inherit" && "bg-gray-50 text-gray-600 border-gray-200",
                                  state === "grant" && "bg-green-50 text-green-700 border-green-300",
                                  state === "revoke" && "bg-red-50 text-red-600 border-red-300",
                                )}
                              >
                                {perm.split(":")[1]}
                                {state === "inherit" && roleHas && <span className="ml-1 opacity-40">✓</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: live preview */}
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-100">
              <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">This user will be able to:</div>
              <div className="space-y-1">
                {Array.from(effective).sort().map((p) => (
                  <div key={p} className="text-xs text-gray-700 flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500 shrink-0" />
                    {p}
                  </div>
                ))}
                {effective.size === 0 && (
                  <div className="text-xs text-gray-400 italic">No permissions</div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50">
            <Dialog.Close asChild>
              <button className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 rounded-md hover:bg-gray-100 transition-colors">
                Cancel
              </button>
            </Dialog.Close>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {submitting ? "Sending…" : "Send Invite"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
