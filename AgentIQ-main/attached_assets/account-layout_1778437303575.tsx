import { useState, ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import {
  // Workspace
  LayoutDashboard,
  MessageSquare,
  KanbanSquare,
  Users,
  Calendar,
  TrendingUp,
  // Automation
  Zap,
  Bot,
  // Marketing
  Share2,
  Mail,
  // Commerce (new)
  CreditCard,
  Layers,
  ClipboardList,
  // Content (new)
  BookOpen,
  FileText,
  Image,
  // Sites
  WrapText,
  Globe,
  // Insights
  Star,
  BarChart2,
  Plug,
  // AI (new)
  Mic,
  MessageCircle,
  // Settings
  Settings,
  // Settings nav
  Building2,
  Receipt,
  UserCog,
  UserCheck,
  CalendarCog,
  AtSign,
  Phone,
  MessageCircleMore,
  Boxes,
  SlidersHorizontal,
  Link2,
  ExternalLink,
  Tag,
  FlaskConical,
  ScrollText,
  Palette,
  // Layout
  ChevronLeft,
  ChevronRight,
  Lock,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

interface NavItemDef {
  label: string;
  icon: React.ElementType;
  path: string;
  comingSoon?: boolean;
  nicheOnly?: 'medspa' | 'hvac';
}

interface NavSectionDef {
  label: string;
  items: NavItemDef[];
}

interface AccountLayoutProps {
  accountId: number;
  children: ReactNode;
  accountType?: 'hvac' | 'medspa' | 'custom';
}

// ─── Nav Definitions ─────────────────────────────────────────────────────────

function buildMainNav(base: string): NavSectionDef[] {
  return [
    {
      label: 'Workspace',
      items: [
        { label: 'Dashboard',      icon: LayoutDashboard, path: `${base}` },
        { label: 'Inbox',          icon: MessageSquare,   path: `${base}/inbox` },
        { label: 'Pipeline',       icon: KanbanSquare,    path: `${base}/pipeline` },
        { label: 'Opportunities',  icon: TrendingUp,      path: `${base}/opportunities` },
        { label: 'Contacts',       icon: Users,           path: `${base}/contacts` },
        { label: 'Calendar',       icon: Calendar,        path: `${base}/calendar` },
        { label: 'Memberships',    icon: UserCheck,       path: `${base}/memberships` },
      ],
    },
    {
      label: 'Automation',
      items: [
        { label: 'Flows',    icon: Zap, path: `${base}/flows` },
        { label: 'Pulse AI', icon: Bot, path: `${base}/pulse` },
      ],
    },
    {
      label: 'Marketing',
      items: [
        { label: 'Social Planner',    icon: Share2, path: `${base}/social-planner` },
        { label: 'Email Templates',   icon: Mail,   path: `${base}/email-templates` },
      ],
    },
    {
      label: 'Commerce',
      items: [
        { label: 'Payments',  icon: CreditCard,   path: `${base}/payments`,  comingSoon: true },
        { label: 'Funnels',   icon: Layers,        path: `${base}/funnels` },
        { label: 'Surveys',   icon: ClipboardList, path: `${base}/surveys` },
      ],
    },
    {
      label: 'Content',
      items: [
        { label: 'Courses',       icon: BookOpen, path: `${base}/courses` },
        { label: 'Communities',   icon: Users,    path: `${base}/communities` },
        { label: 'Blog',          icon: FileText, path: `${base}/blog`,  comingSoon: true },
        { label: 'Media Library', icon: Image,    path: `${base}/media`, comingSoon: true },
      ],
    },
    {
      label: 'Sites',
      items: [
        { label: 'Forms',    icon: WrapText, path: `${base}/forms` },
        { label: 'Websites', icon: Globe,    path: `${base}/websites`, comingSoon: true },
      ],
    },
    {
      label: 'Insights',
      items: [
        { label: 'Reputation',   icon: Star,     path: `${base}/reviews` },
        { label: 'Reports',      icon: BarChart2, path: `${base}/reports` },
        { label: 'Integrations', icon: Plug,      path: `${base}/integrations` },
      ],
    },
    {
      label: 'AI',
      items: [
        { label: 'Conversation AI', icon: MessageCircle, path: `${base}/conversation-ai`, comingSoon: true },
        { label: 'Voice AI',        icon: Mic,           path: `${base}/voice-ai`,        comingSoon: true },
      ],
    },
  ];
}

function buildSettingsNav(base: string): NavSectionDef[] {
  return [
    {
      label: 'My Business',
      items: [
        { label: 'Business Profile',         icon: Building2,    path: `${base}/settings/business-profile` },
        { label: 'Billing',                  icon: Receipt,      path: `${base}/settings/billing`,        comingSoon: true },
        { label: 'My Staff',                 icon: UserCog,      path: `${base}/my-staff` },
        { label: 'Members',                  icon: Users,        path: `${base}/settings/members` },
        { label: 'Opportunities & Pipelines',icon: KanbanSquare, path: `${base}/settings/pipelines`,      comingSoon: true },
      ],
    },
    {
      label: 'Business Services',
      items: [
        { label: 'Calendars',      icon: CalendarCog,     path: `${base}/settings/calendar` },
        { label: 'Email Services', icon: AtSign,          path: `${base}/settings/email`,    comingSoon: true },
        { label: 'Phone System',   icon: Phone,           path: `${base}/settings/phone`,    comingSoon: true },
        { label: 'WhatsApp',       icon: MessageCircleMore, path: `${base}/settings/whatsapp`, comingSoon: true },
      ],
    },
    {
      label: 'Other Settings',
      items: [
        { label: 'Objects',              icon: Boxes,          path: `${base}/settings/objects`,      comingSoon: true },
        { label: 'Custom Fields',        icon: SlidersHorizontal, path: `${base}/custom-fields` },
        { label: 'Custom Values',        icon: SlidersHorizontal, path: `${base}/custom-values` },
        { label: 'Private Integrations', icon: Link2,          path: `${base}/private-integrations` },
        { label: 'Manage Scoring',       icon: BarChart2,      path: `${base}/settings/scoring`,     comingSoon: true },
        { label: 'Domains & Redirects',  icon: ExternalLink,   path: `${base}/settings/domains`,     comingSoon: true },
        { label: 'External Tracking',    icon: ExternalLink,   path: `${base}/settings/tracking`,    comingSoon: true },
        { label: 'Integrations',         icon: Plug,           path: `${base}/integrations` },
        { label: 'Tags',                 icon: Tag,            path: `${base}/tags` },
        { label: 'Labs',                 icon: FlaskConical,   path: `${base}/settings/labs`,        comingSoon: true },
        { label: 'Audit Logs',           icon: ScrollText,     path: `${base}/audit-logs` },
        { label: 'Brand Boards',         icon: Palette,        path: `${base}/settings/brand-boards`,  comingSoon: true },
      ],
    },
  ];
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function NavSection({ section, currentPath, collapsed }: {
  section: NavSectionDef;
  currentPath: string;
  collapsed: boolean;
}) {
  return (
    <div className="mb-1">
      {!collapsed && (
        <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 px-3 pt-4 pb-1 select-none">
          {section.label}
        </p>
      )}
      {collapsed && <div className="pt-3" />}
      {section.items.map((item) => (
        <NavItemRow key={item.path} item={item} currentPath={currentPath} collapsed={collapsed} />
      ))}
    </div>
  );
}

function NavItemRow({ item, currentPath, collapsed }: {
  item: NavItemDef;
  currentPath: string;
  collapsed: boolean;
}) {
  const Icon = item.icon;
  const isActive = currentPath === item.path || (
    item.path !== '/' && currentPath.startsWith(item.path + '/')
  );

  if (item.comingSoon) {
    return (
      <div
        title={collapsed ? `${item.label} (coming soon)` : undefined}
        className={`
          flex items-center gap-2.5 px-3 py-2 rounded-lg mx-1 my-0.5
          text-gray-400 cursor-not-allowed select-none
          ${collapsed ? 'justify-center' : ''}
        `}
      >
        <Icon className="w-4 h-4 flex-shrink-0" />
        {!collapsed && (
          <>
            <span className="text-sm flex-1">{item.label}</span>
            <span className="text-[9px] font-semibold uppercase tracking-wide bg-gray-100 text-gray-400 px-1.5 py-0.5 rounded">
              Soon
            </span>
          </>
        )}
        {collapsed && <Lock className="w-2.5 h-2.5 absolute opacity-50" />}
      </div>
    );
  }

  return (
    <Link href={item.path}>
      <a
        title={collapsed ? item.label : undefined}
        className={`
          flex items-center gap-2.5 px-3 py-2 rounded-lg mx-1 my-0.5
          text-sm transition-colors duration-100 group
          ${collapsed ? 'justify-center' : ''}
          ${isActive
            ? 'bg-indigo-50 text-indigo-700 font-medium'
            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
          }
        `}
      >
        <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-indigo-600' : 'text-gray-400 group-hover:text-gray-600'}`} />
        {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
      </a>
    </Link>
  );
}

// ─── Main Layout ─────────────────────────────────────────────────────────────

export default function AccountLayout({
  accountId,
  children,
  accountType = 'custom',
}: AccountLayoutProps) {
  const [location] = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [settingsMode, setSettingsMode] = useState(false);

  const base = `/accounts/${accountId}`;
  const isInSettings = location.startsWith(`${base}/settings`) ||
    location.startsWith(`${base}/my-staff`) ||
    location.startsWith(`${base}/custom-fields`) ||
    location.startsWith(`${base}/custom-values`) ||
    location.startsWith(`${base}/private-integrations`) ||
    location.startsWith(`${base}/tags`) ||
    location.startsWith(`${base}/audit-logs`);

  // Auto-switch to settings mode when navigating to settings routes
  const inSettingsMode = settingsMode || isInSettings;

  const mainNav = buildMainNav(base);
  const settingsNav = buildSettingsNav(base);
  const activeNav = inSettingsMode ? settingsNav : mainNav;

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* ── Sidebar ── */}
      <aside
        className={`
          flex flex-col bg-white border-r border-gray-200
          transition-all duration-200 ease-in-out flex-shrink-0
          ${collapsed ? 'w-14' : 'w-56'}
        `}
      >
        {/* Header */}
        <div className={`flex items-center border-b border-gray-100 h-14 flex-shrink-0 ${collapsed ? 'justify-center px-2' : 'px-4 gap-2'}`}>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">Account #{accountId}</p>
              <p className="text-[10px] text-gray-400 capitalize">{accountType}</p>
            </div>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="w-6 h-6 flex items-center justify-center rounded hover:bg-gray-100 transition-colors flex-shrink-0"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed
              ? <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
              : <ChevronLeft className="w-3.5 h-3.5 text-gray-400" />
            }
          </button>
        </div>

        {/* Settings mode toggle bar */}
        {inSettingsMode && !collapsed && (
          <div className="px-3 pt-3">
            <button
              onClick={() => setSettingsMode(false)}
              className="flex items-center gap-2 text-xs text-indigo-600 hover:text-indigo-800 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Back to workspace
            </button>
          </div>
        )}

        {/* Nav scroll area */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-1 scrollbar-thin">
          {activeNav.map((section) => (
            <NavSection
              key={section.label}
              section={section}
              currentPath={location}
              collapsed={collapsed}
            />
          ))}
        </nav>

        {/* Settings toggle at bottom */}
        <div className="border-t border-gray-100 p-2">
          <button
            onClick={() => setSettingsMode((s) => !s)}
            className={`
              w-full flex items-center gap-2.5 px-3 py-2 rounded-lg
              text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition-colors
              ${collapsed ? 'justify-center' : ''}
              ${inSettingsMode ? 'bg-gray-100 text-gray-900' : ''}
            `}
            title={collapsed ? 'Settings' : undefined}
          >
            <Settings className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <span>Settings</span>}
          </button>
        </div>
      </aside>

      {/* ── Main content ── */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
