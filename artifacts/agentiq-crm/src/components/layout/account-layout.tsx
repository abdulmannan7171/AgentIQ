import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Users,
  MessageSquare,
  Workflow,
  Calendar,
  Star,
  BarChart3,
  Activity,
  KanbanSquare,
  ShieldAlert,
  Crown,
  Plug,
  ChevronLeft,
  Zap,
  Share2,
  Mail,
  Settings,
  UsersRound,
  SlidersHorizontal,
  Tag,
  ClipboardList,
  Key,
  Globe,
  Building2,
  Phone,
  MessageCircle,
  CreditCard,
  Box,
  FlaskConical,
  Layers,
  ExternalLink,
  Hash,
  Link2,
  Package,
  TrendingUp,
  BookOpen,
  FileQuestion,
  FileText,
  Image,
  Bot,
  Mic,
  ListFilter,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useGetAccount } from "@workspace/api-client-react";
import { useState, useEffect } from "react";
import { UserMenu } from "@/components/layout/user-menu";
import { useAuth } from "@/lib/auth/AuthProvider";

interface AccountLayoutProps {
  children: React.ReactNode;
  accountId: number;
  fullBleed?: boolean;
}

const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  hvac: { label: "HVAC", color: "bg-amber-100 text-amber-700 border-amber-200" },
  medspa: { label: "Med Spa", color: "bg-teal-100 text-teal-700 border-teal-200" },
  custom: { label: "Custom", color: "bg-gray-100 text-gray-600 border-gray-200" },
};

function NavItem({
  href,
  label,
  icon: Icon,
  base,
  comingSoon,
}: {
  href: string;
  label: string;
  icon: React.ElementType;
  base: string;
  comingSoon?: boolean;
}) {
  const [location] = useLocation();
  const isActive = location === href || (href !== base && location.startsWith(href));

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
        isActive ? "bg-blue-50 text-blue-700" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
      )}
    >
      <Icon className={cn("w-4 h-4 shrink-0", isActive ? "text-blue-600" : "text-gray-400")} />
      <span className="flex-1 truncate">{label}</span>
    </Link>
  );
}

function NavSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1 px-3">{label}</div>
      <div className="flex flex-col gap-0.5">{children}</div>
    </div>
  );
}

const SETTINGS_SUB_PATHS = [
  "/settings", "/my-staff", "/custom-fields", "/custom-values", "/private-integrations",
  "/tags", "/audit-logs", "/billing",
  "/settings/calendar", "/settings/business-profile", "/settings/members",
];

export function AccountLayout({ children, accountId, fullBleed = false }: AccountLayoutProps) {
  const { data: account, isLoading } = useGetAccount(accountId);
  const basePath = `/accounts/${accountId}`;
  const [location, setLocation] = useLocation();
  const { hasPermission, isSuperAdmin } = useAuth();
  const canReadMembers = isSuperAdmin || hasPermission("members:read", { accountId });
  const type = (account as any)?.type ?? "custom";
  const typeConf = TYPE_CONFIG[type] ?? TYPE_CONFIG.custom;

  const isSettingsPath = SETTINGS_SUB_PATHS.some(sub => location === `${basePath}${sub}` || location.startsWith(`${basePath}${sub}`));
  const [settingsMode, setSettingsMode] = useState(isSettingsPath);

  useEffect(() => {
    if (isSettingsPath) setSettingsMode(true);
  }, [isSettingsPath]);

  if (isLoading) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center text-gray-400 text-sm">Loading…</div>;
  }
  if (!account) return null;

  return (
    <div className={cn(
      "flex flex-col md:flex-row bg-gray-50 text-gray-900",
      "h-[100dvh] overflow-hidden"
    )}>
      <aside className="w-full md:w-60 border-r border-gray-200 bg-white flex flex-col shrink-0 shadow-sm">
        <div className="h-14 flex items-center gap-2.5 px-4 border-b border-gray-100">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider leading-none">{account.agencyBrand}</div>
            <div className="font-bold text-sm text-gray-900 truncate leading-tight mt-0.5">{account.name}</div>
          </div>
          <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full font-semibold border leading-none shrink-0", typeConf.color)}>
            {typeConf.label}
          </span>
        </div>

        {settingsMode ? (
          <div className="flex-1 py-3 px-2 overflow-y-auto space-y-3">
            <button
              onClick={() => { setSettingsMode(false); setLocation(basePath); }}
              className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800 transition-colors px-2 py-1.5 mb-1 rounded-md hover:bg-gray-50 w-full"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="font-medium">Back to Main</span>
            </button>

            <NavSection label="My Business">
              <NavItem href={`${basePath}/settings/business-profile`} label="Business Profile" icon={Building2} base={basePath} />
              <NavItem href={`${basePath}/billing`} label="Billing" icon={CreditCard} base={basePath} comingSoon />
              <NavItem href={`${basePath}/my-staff`} label="My Staff" icon={UsersRound} base={basePath} />
              {canReadMembers && <NavItem href={`${basePath}/settings/members`} label="Members" icon={UsersRound} base={basePath} />}
              <NavItem href={`${basePath}/settings/pipelines`} label="Opportunities & Pipelines" icon={KanbanSquare} base={basePath} comingSoon />
            </NavSection>

            <NavSection label="Business Services">
              <NavItem href={`${basePath}/settings/calendar`} label="Calendars" icon={Calendar} base={basePath} />
              <NavItem href={`${basePath}/settings/email`} label="Email Services" icon={Mail} base={basePath} comingSoon />
              <NavItem href={`${basePath}/settings/phone`} label="Phone System" icon={Phone} base={basePath} comingSoon />
              <NavItem href={`${basePath}/settings/whatsapp`} label="WhatsApp" icon={MessageCircle} base={basePath} comingSoon />
            </NavSection>

            <NavSection label="Other Settings">
              <NavItem href={`${basePath}/settings/objects`} label="Objects" icon={Box} base={basePath} comingSoon />
              <NavItem href={`${basePath}/custom-fields`} label="Custom Fields" icon={SlidersHorizontal} base={basePath} />
              <NavItem href={`${basePath}/custom-values`} label="Custom Values" icon={Hash} base={basePath} />
              <NavItem href={`${basePath}/private-integrations`} label="Private Integrations" icon={Key} base={basePath} />
              <NavItem href={`${basePath}/settings/scoring`} label="Manage Scoring" icon={Star} base={basePath} comingSoon />
              <NavItem href={`${basePath}/settings/domains`} label="Domains & Redirects" icon={Link2} base={basePath} comingSoon />
              <NavItem href={`${basePath}/settings/tracking`} label="External Tracking" icon={ExternalLink} base={basePath} comingSoon />
              <NavItem href={`${basePath}/integrations`} label="Integrations" icon={Plug} base={basePath} />
              <NavItem href={`${basePath}/tags`} label="Tags" icon={Tag} base={basePath} />
              <NavItem href={`${basePath}/settings/labs`} label="Labs" icon={FlaskConical} base={basePath} comingSoon />
              <NavItem href={`${basePath}/audit-logs`} label="Audit Logs" icon={ClipboardList} base={basePath} />
              <NavItem href={`${basePath}/settings/brand-boards`} label="Brand Boards" icon={Layers} base={basePath} comingSoon />
            </NavSection>
          </div>
        ) : (
          <div className="flex-1 py-4 px-2 overflow-y-auto space-y-4">
            <NavSection label="Workspace">
              <NavItem href={basePath} label="Dashboard" icon={LayoutDashboard} base={basePath} />
              <NavItem href={`${basePath}/inbox`} label="Inbox" icon={MessageSquare} base={basePath} />
              <NavItem href={`${basePath}/opportunities`} label="Opportunities" icon={TrendingUp} base={basePath} />
              <NavItem href={`${basePath}/pipeline`} label="Pipeline" icon={KanbanSquare} base={basePath} />
              <NavItem href={`${basePath}/contacts`} label="Contacts" icon={Users} base={basePath} />
              <NavItem href={`${basePath}/calendar`} label="Calendar" icon={Calendar} base={basePath} />
              <NavItem href={`${basePath}/memberships`} label="Memberships" icon={Crown} base={basePath} />
            </NavSection>

            <NavSection label="Automation">
              <NavItem href={`${basePath}/flows`} label="Flows" icon={Workflow} base={basePath} />
              <NavItem href={`${basePath}/pulse`} label="Pulse AI" icon={Activity} base={basePath} />
            </NavSection>

            <NavSection label="Marketing">
              <NavItem href={`${basePath}/social-planner`} label="Social Planner" icon={Share2} base={basePath} />
              <NavItem href={`${basePath}/email-templates`} label="Email Templates" icon={Mail} base={basePath} />
            </NavSection>

            <NavSection label="Commerce">
              <NavItem href={`${basePath}/payments`} label="Payments" icon={CreditCard} base={basePath} />
              <NavItem href={`${basePath}/funnels`} label="Funnels" icon={Layers} base={basePath} />
              <NavItem href={`${basePath}/surveys`} label="Surveys" icon={ClipboardList} base={basePath} />
            </NavSection>

            <NavSection label="Content">
              <NavItem href={`${basePath}/courses`} label="Courses" icon={BookOpen} base={basePath} />
              <NavItem href={`${basePath}/communities`} label="Communities" icon={UsersRound} base={basePath} />
              <NavItem href={`${basePath}/blog`} label="Blog" icon={FileText} base={basePath} comingSoon />
              <NavItem href={`${basePath}/media`} label="Media Library" icon={Image} base={basePath} comingSoon />
            </NavSection>

            <NavSection label="Sites">
              <NavItem href={`${basePath}/forms`} label="Forms" icon={ClipboardList} base={basePath} />
              <NavItem href={`${basePath}/websites`} label="Websites" icon={Globe} base={basePath} comingSoon />
            </NavSection>

            <NavSection label="AI">
              <NavItem href={`${basePath}/conversation-ai`} label="Conversation AI" icon={Bot} base={basePath} />
              <NavItem href={`${basePath}/voice-ai`} label="Voice AI" icon={Mic} base={basePath} />
              <NavItem href={`${basePath}/smart-lists`} label="Smart Lists" icon={ListFilter} base={basePath} />
            </NavSection>

            <NavSection label="Insights">
              <NavItem href={`${basePath}/reviews`} label="Reputation" icon={Star} base={basePath} />
              <NavItem href={`${basePath}/reports`} label="Reports" icon={BarChart3} base={basePath} />
              <NavItem href={`${basePath}/integrations`} label="Integrations" icon={Plug} base={basePath} />
            </NavSection>

            <div className="mt-auto pt-2">
              <button
                onClick={() => { setSettingsMode(true); setLocation(`${basePath}/settings/business-profile`); }}
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all w-full"
              >
                <Settings className="w-4 h-4 shrink-0 text-gray-400" />
                <span className="flex-1 text-left truncate">Settings</span>
              </button>
            </div>
          </div>
        )}

        <div className="border-t border-gray-100 px-3 py-2.5">
          <Link
            href={(account as any)?.agencyId ? `/agency/${(account as any).agencyId}/accounts` : "/admin/agencies"}
            className="flex items-center gap-2 text-xs text-gray-500 hover:text-gray-700 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Back to Accounts
          </Link>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 flex items-center justify-between px-6 border-b border-gray-200 bg-white shrink-0">
          <div className="flex items-center gap-2.5">
            <span className={cn("text-xs px-2 py-0.5 rounded-full font-semibold border", typeConf.color)}>
              {typeConf.label}
            </span>
            <span className="font-semibold text-gray-800 text-sm">{account.name}</span>
            {account.status === "warning" && (
              <span className="flex items-center gap-1 text-xs text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                <ShieldAlert className="w-3 h-3" /> Attention Needed
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-50 text-green-700 text-xs font-medium border border-green-200">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              Pulse Active · {account.leadsThisMonth} leads
            </div>
            <Link href="/products/crm" className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gray-100 text-gray-600 text-xs font-medium hover:bg-gray-200 transition-colors border border-gray-200">
              <Package className="w-3 h-3" />
              CRM
            </Link>
            <UserMenu avatarColor="bg-blue-600" />
          </div>
        </header>
        <div
          className={cn("flex-1 min-h-0", !fullBleed && "p-6 overflow-y-auto", fullBleed && "overflow-hidden")}
        >{children}</div>
      </main>
    </div>
  );
}
