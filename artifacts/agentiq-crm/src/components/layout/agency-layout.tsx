import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Rocket,
  Settings,
  Map,
  Palette,
  ChevronLeft,
  Zap,
  Shield,
  CreditCard,
  Globe,
  Building2,
  Camera,
  Package,
  Gift,
  BookOpen,
  Handshake,
  GraduationCap,
  Lightbulb,
  Star,
  User,
  Building,
  UsersRound,
  ClipboardList,
  Key,
  Plug,
  ChevronDown,
  BadgeDollarSign,
  Users,
  ArrowLeftRight,
  X,
  Check,
} from "lucide-react";
import { useAuth } from "@/lib/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";
import { useAgency, type AgencyInfo } from "@/contexts/agency-context";
import { UserMenu } from "@/components/layout/user-menu";
import { apiFetch } from "@/lib/api";

interface AgencyLayoutProps {
  children: React.ReactNode;
  agencyId: number;
  noPadding?: boolean;
}

function NavItem({
  href,
  label,
  icon: Icon,
  badge,
  badgeVariant = "default",
  comingSoon,
}: {
  href: string;
  label: string;
  icon: React.ElementType;
  badge?: string | number;
  badgeVariant?: "default" | "alert";
  comingSoon?: boolean;
}) {
  const [location] = useLocation();
  const isActive = location === href || location.startsWith(href + "/") || (location === href);

  if (comingSoon) {
    return (
      <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm text-gray-400 cursor-not-allowed select-none">
        <Icon className="w-4 h-4 shrink-0 text-gray-300" />
        <span className="flex-1 truncate">{label}</span>
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500 font-medium border border-gray-200 leading-none">Soon</span>
      </div>
    );
  }

  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
        isActive
          ? "bg-blue-50 text-blue-700 shadow-sm"
          : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
      )}
    >
      <Icon className={cn("w-4 h-4 shrink-0", isActive ? "text-blue-600" : "text-gray-400")} />
      <span className="flex-1 truncate">{label}</span>
      {badge !== undefined && (
        <span className={cn(
          "text-xs px-1.5 py-0.5 rounded-full font-semibold leading-none",
          badgeVariant === "alert" ? "bg-red-100 text-red-600" : isActive ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500"
        )}>{badge}</span>
      )}
    </Link>
  );
}

function NavGroup({ label, children, collapsible = false, defaultOpen = true }: {
  label: string;
  children: React.ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="mb-3">
      <button
        onClick={() => collapsible && setOpen(o => !o)}
        className={cn("flex items-center justify-between w-full text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1 px-3", collapsible && "cursor-pointer hover:text-gray-600")}
      >
        {label}
        {collapsible && <ChevronDown className={cn("w-3 h-3 transition-transform", !open && "-rotate-90")} />}
      </button>
      {(!collapsible || open) && <div className="flex flex-col gap-0.5">{children}</div>}
    </div>
  );
}

interface AccountInfo {
  id: number;
  name: string;
  niche: string;
  agencyId?: number | null;
}

function SwitchAgencyModal({
  open,
  onClose,
  currentAgencyId,
}: {
  open: boolean;
  onClose: () => void;
  currentAgencyId: number;
}) {
  const { agencies: memberAgencies, accounts: memberAccounts, isSuperAdmin } = useAuth();
  const [, navigate] = useLocation();

  // All accessible agencies
  const [agencyList, setAgencyList] = useState<AgencyInfo[]>([]);
  // Sub-accounts keyed by agencyId (loaded lazily for superadmin, pre-loaded for members)
  const [accountsByAgency, setAccountsByAgency] = useState<Record<number, AccountInfo[]>>({});
  // Which agency row is currently expanded
  const [expandedAgencyId, setExpandedAgencyId] = useState<number | null>(currentAgencyId);
  const [loadingAgencies, setLoadingAgencies] = useState(false);
  const [loadingAccountsFor, setLoadingAccountsFor] = useState<Set<number>>(new Set());

  // Reset and fetch on open
  useEffect(() => {
    if (!open) return;
    setLoadingAgencies(true);
    setAccountsByAgency({});
    setExpandedAgencyId(currentAgencyId);

    const agencyLoad: Promise<AgencyInfo[]> = isSuperAdmin
      ? apiFetch<AgencyInfo[]>("/admin/agencies")
      : memberAgencies.length > 0
        ? Promise.all(memberAgencies.map((m) => apiFetch<AgencyInfo>(`/admin/agencies/${m.agencyId}`)))
        : Promise.resolve([]);

    agencyLoad
      .then((list) => {
        setAgencyList(list);

        // For non-superadmin pre-load all member accounts and group by agencyId
        if (!isSuperAdmin && memberAccounts.length > 0) {
          return Promise.all(
            memberAccounts.map((m) => apiFetch<AccountInfo>(`/accounts/${m.accountId}`))
          ).then((details) => {
            const grouped: Record<number, AccountInfo[]> = {};
            for (const acc of details) {
              const aid = acc.agencyId ?? -1;
              (grouped[aid] ??= []).push(acc);
            }
            setAccountsByAgency(grouped);
          });
        }

        // For superadmin, pre-load accounts for the currently expanded agency
        if (isSuperAdmin && currentAgencyId) {
          return apiFetch<AccountInfo[]>(`/accounts?agencyId=${currentAgencyId}`).then(
            (accounts) => setAccountsByAgency({ [currentAgencyId]: accounts })
          );
        }
        return;
      })
      .catch(() => setAgencyList([]))
      .finally(() => setLoadingAgencies(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function handleToggleAgency(agencyId: number) {
    if (expandedAgencyId === agencyId) {
      setExpandedAgencyId(null);
      return;
    }
    setExpandedAgencyId(agencyId);
    // Superadmin: fetch accounts for this agency on demand
    if (isSuperAdmin && accountsByAgency[agencyId] === undefined) {
      setLoadingAccountsFor((prev) => new Set(prev).add(agencyId));
      try {
        const accounts = await apiFetch<AccountInfo[]>(`/accounts?agencyId=${agencyId}`);
        setAccountsByAgency((prev) => ({ ...prev, [agencyId]: accounts }));
      } catch {
        setAccountsByAgency((prev) => ({ ...prev, [agencyId]: [] }));
      } finally {
        setLoadingAccountsFor((prev) => {
          const next = new Set(prev);
          next.delete(agencyId);
          return next;
        });
      }
    }
  }

  function handleGoToAgency(agencyId: number) {
    onClose();
    navigate(`/agency/${agencyId}/dashboard`);
  }

  function handleGoToAccount(accountId: number) {
    onClose();
    navigate(`/accounts/${accountId}`);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <div className="text-sm font-semibold text-gray-900">Switch Account</div>
            <div className="text-xs text-gray-500 mt-0.5">Select an agency or sub-account</div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-104 overflow-y-auto py-2 px-2 space-y-1">
          {loadingAgencies ? (
            <div className="flex items-center justify-center py-10 text-sm text-gray-400">
              Loading...
            </div>
          ) : agencyList.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-sm text-gray-400">
              No accessible agencies found
            </div>
          ) : (
            agencyList.map((agency) => {
              const isCurrent = agency.id === currentAgencyId;
              const isExpanded = expandedAgencyId === agency.id;
              const subAccounts = accountsByAgency[agency.id] ?? [];
              const isLoadingAccounts = loadingAccountsFor.has(agency.id);

              return (
                <div
                  key={agency.id}
                  className="rounded-lg border border-gray-100 overflow-hidden"
                >
                  {/* Agency row */}
                  <div
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2.5 transition-colors",
                      isCurrent ? "bg-blue-50" : "bg-white hover:bg-gray-50"
                    )}
                  >
                    {/* Avatar */}
                    <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0 text-white text-xs font-bold select-none">
                      {agency.name.slice(0, 2).toUpperCase()}
                    </div>

                    {/* Name — click navigates to agency */}
                    <button
                      className="flex-1 min-w-0 text-left"
                      onClick={() => handleGoToAgency(agency.id)}
                    >
                      <div className={cn("text-sm font-medium truncate", isCurrent ? "text-blue-700" : "text-gray-900")}>
                        {agency.name}
                      </div>
                      <div className="text-xs text-gray-400 capitalize mt-0.5">{agency.plan} plan</div>
                    </button>

                    {isCurrent && <Check className="w-4 h-4 text-blue-500 shrink-0" />}

                    {/* Expand chevron */}
                    <button
                      onClick={() => handleToggleAgency(agency.id)}
                      className={cn(
                        "w-6 h-6 flex items-center justify-center rounded transition-colors shrink-0",
                        isExpanded
                          ? "text-blue-600 bg-blue-100"
                          : "text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                      )}
                      title={isExpanded ? "Collapse sub-accounts" : "Expand sub-accounts"}
                    >
                      <ChevronDown
                        className={cn(
                          "w-3.5 h-3.5 transition-transform duration-200",
                          isExpanded && "rotate-180"
                        )}
                      />
                    </button>
                  </div>

                  {/* Sub-accounts — accordion */}
                  <div
                    className={cn(
                      "overflow-hidden transition-all duration-200 ease-in-out",
                      isExpanded ? "max-h-60" : "max-h-0"
                    )}
                  >
                    <div className="border-t border-gray-100 bg-gray-50 overflow-y-auto max-h-60">
                      {isLoadingAccounts ? (
                        <div className="flex items-center justify-center py-4 text-xs text-gray-400">
                          Loading sub-accounts…
                        </div>
                      ) : subAccounts.length === 0 ? (
                        <div className="py-3 px-4 text-xs text-gray-400 italic">
                          No sub-accounts found
                        </div>
                      ) : (
                        subAccounts.map((account) => (
                          <button
                            key={account.id}
                            onClick={() => handleGoToAccount(account.id)}
                            className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-gray-100 active:bg-gray-200 transition-colors text-left"
                          >
                            {/* Indent line */}
                            <div className="w-px h-5 bg-gray-300 shrink-0 ml-1" />
                            <div className="w-6 h-6 rounded-md bg-violet-500 flex items-center justify-center shrink-0 text-white text-[10px] font-bold select-none">
                              {account.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-medium text-gray-800 truncate">{account.name}</div>
                              <div className="text-[10px] text-gray-500 capitalize">{account.niche.replace(/_/g, " ")}</div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function AgencyLayout({ children, agencyId, noPadding }: AgencyLayoutProps) {
  const [location] = useLocation();
  const { agency, loading } = useAgency();
  const { hasPermission, isSuperAdmin, agencies: memberAgencies, accounts: memberAccounts } = useAuth();
  const [switchOpen, setSwitchOpen] = useState(false);
  const showSwitch = isSuperAdmin || memberAgencies.length > 1 || memberAccounts.length > 1;
  const canReadMembers = isSuperAdmin || hasPermission("members:read", { agencyId });
  // Admin portal is visible only to superadmins and agency owners/admins
  const canAccessAdmin = isSuperAdmin || memberAgencies.some((m) => ["owner", "admin"].includes(m.role));

  const base = `/agency/${agencyId}`;

  const SETTINGS_SUFFIXES = [
    "profile", "company", "white-label", "stripe",
    "audit-logs", "billing", "phone-integration", "email-services", "settings", "authorization",
    "settings/members", "settings/products", "settings/usage", "settings/permissions",
  ];
  const isSettingsPath = SETTINGS_SUFFIXES.some(s =>
    location === `${base}/${s}` || location.startsWith(`${base}/${s}/`)
  );
  const [settingsMode, setSettingsMode] = useState(isSettingsPath);

  useEffect(() => {
    if (isSettingsPath) setSettingsMode(true);
  }, [isSettingsPath]);

  const agencyName = loading ? "Loading..." : (agency?.name ?? "Agency");
  const agencyPlan = agency?.plan ?? "starter";
  const ownerInitials = agency ? agency.ownerName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) : "AG";

  return (
    <div className="h-[100dvh] flex flex-col md:flex-row bg-gray-50 text-gray-900 overflow-hidden">
      <aside className="w-full md:w-56 border-r border-gray-200 bg-white flex flex-col shrink-0 shadow-sm">
        {/* Logo */}
        <div className="h-14 flex items-center px-4 border-b border-gray-100 gap-2">
          {showSwitch && (
            <button
              onClick={() => setSwitchOpen(true)}
              title="Switch Agency"
              className="w-7 h-7 rounded-md flex items-center justify-center text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors shrink-0"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center shadow-sm shrink-0">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-base tracking-tight text-gray-900 truncate">AgentIQ</span>
          </div>
        </div>

        {settingsMode ? (
          <div className="flex-1 py-4 px-2 flex flex-col overflow-y-auto">
            <button
              onClick={() => setSettingsMode(false)}
              className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800 transition-colors px-3 py-2 mb-3 rounded-md hover:bg-gray-50"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="font-medium">Back</span>
            </button>
            <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2 px-3">Settings</div>
            <div className="flex flex-col gap-0.5">
              <NavItem href={`${base}/profile`} label="My Profile" icon={User} />
              <NavItem href={`${base}/company`} label="Company" icon={Building} />
              {canReadMembers && <NavItem href={`${base}/settings/members`} label="Members" icon={Users} />}
              <NavItem href={`${base}/authorization`} label="Authorization" icon={Key} />
              <NavItem href={`${base}/settings/products`} label="Products" icon={Package} />
              <NavItem href={`${base}/settings/usage`} label="Usage" icon={LayoutDashboard} />
              <NavItem href={`${base}/settings/permissions`} label="Permissions" icon={Shield} />
              <NavItem href={`${base}/white-label`} label="White Label" icon={Palette} />
              <NavItem href={`${base}/stripe`} label="Stripe" icon={CreditCard} />
              <NavItem href={`${base}/audit-logs`} label="Audit Logs" icon={ClipboardList} />
              <NavItem href={`${base}/billing`} label="Billing" icon={Key} comingSoon />
              <NavItem href={`${base}/phone-integration`} label="Phone Integration" icon={Plug} comingSoon />
              <NavItem href={`${base}/email-services`} label="Email Services" icon={Globe} comingSoon />
            </div>
          </div>
        ) : (
          <div className="flex-1 py-4 px-2 flex flex-col overflow-y-auto">
            <NavGroup label="Agency">
              <NavItem href={`${base}/launchpad`} label="Launchpad" icon={Rocket} />
              <NavItem href={`${base}/dashboard`} label="Dashboard" icon={LayoutDashboard} />
              <NavItem href={`${base}/manage-accounts`} label="Accounts" icon={Building2} />
              <NavItem href={`${base}/prospecting`} label="Prospecting" icon={Map} comingSoon />
            </NavGroup>

            <NavGroup label="Tools" collapsible defaultOpen={false}>
              <NavItem href={`${base}/snapshots`} label="Snapshots" icon={Camera} comingSoon />
              <NavItem href={`${base}/saas-configurator`} label="SaaS Configurator" icon={BadgeDollarSign} comingSoon />
              <NavItem href={`${base}/add-ons`} label="Add-Ons" icon={Package} comingSoon />
              <NavItem href={`${base}/affiliate-portal`} label="Affiliate Portal" icon={Gift} comingSoon />
              <NavItem href={`${base}/templates`} label="Templates Library" icon={BookOpen} comingSoon />
              <NavItem href={`${base}/partners`} label="Partners" icon={Handshake} comingSoon />
            </NavGroup>

            <NavGroup label="Learn" collapsible defaultOpen={false}>
              <NavItem href={`${base}/knowledge`} label="Knowledge Base" icon={BookOpen} comingSoon />
              <NavItem href={`${base}/saas-education`} label="SaaS Education" icon={GraduationCap} comingSoon />
              <NavItem href={`${base}/ideas`} label="Ideas" icon={Lightbulb} comingSoon />
              <NavItem href={`${base}/swag`} label="AgentIQ Swag" icon={Star} comingSoon />
            </NavGroup>

            <div className="mt-auto pt-2">
              <button
                onClick={() => setSettingsMode(true)}
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all w-full"
              >
                <Settings className="w-4 h-4 shrink-0 text-gray-400" />
                <span className="flex-1 text-left truncate">Settings</span>
              </button>
            </div>
          </div>
        )}

        {/* Agency info card */}
        <div className="border-t border-gray-100 px-3 py-3">
          <div className="rounded-lg bg-blue-50 border border-blue-100 px-3 py-2.5">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-gray-900 truncate">{agencyName}</div>
                <div className="text-[11px] text-gray-500 mt-0.5 capitalize">{agencyPlan} plan</div>
              </div>
              <span className="text-[10px] bg-blue-600 text-white px-1.5 py-0.5 rounded font-bold uppercase shrink-0 ml-2">
                {agencyPlan.slice(0, 3)}
              </span>
            </div>
          </div>
        </div>
      </aside>

      <SwitchAgencyModal
        open={switchOpen}
        onClose={() => setSwitchOpen(false)}
        currentAgencyId={agencyId}
      />

      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 flex items-center justify-between px-6 border-b border-gray-200 bg-white shrink-0">
          <div className="flex items-center gap-2 text-sm">
            <Globe className="w-4 h-4 text-gray-400" />
            <span className="font-semibold text-gray-800">{agencyName}</span>
            <span className="text-gray-300">·</span>
            <span className="text-gray-400 text-xs">Agency Owner</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/products" className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gray-100 text-gray-600 text-xs font-medium hover:bg-gray-200 transition-colors border border-gray-200">
              <Package className="w-3 h-3" />
              Products
            </Link>
            {canAccessAdmin && (
              <Link href="/admin/agencies" className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gray-100 text-gray-600 text-xs font-medium hover:bg-gray-200 transition-colors border border-gray-200">
                <Shield className="w-3 h-3" />
                Admin
              </Link>
            )}
            <UserMenu avatarColor="bg-blue-600" />
          </div>
        </header>

        <div className={`flex-1 overflow-y-auto ${noPadding ? "" : "p-6"}`}>
          {children}
        </div>
      </main>
    </div>
  );
}
