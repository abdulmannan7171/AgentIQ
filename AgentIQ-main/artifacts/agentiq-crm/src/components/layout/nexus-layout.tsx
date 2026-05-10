import { useState, useMemo } from "react";
import { Link, useLocation } from "wouter";
import {
  BookOpen,
  Blocks,
  Plug,
  Rocket,
  Users,
  Search,
  X,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  Compass,
  Menu,
  Bot,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { nexusCategories, searchNexusDocs, type NexusDoc } from "@/pages/nexus/nexus-data";

interface NexusLayoutProps {
  children: React.ReactNode;
}

const categoryIcons: Record<string, React.ElementType> = {
  "getting-started": Rocket,
  architecture: Blocks,
  integrations: Plug,
  guides: BookOpen,
  team: Users,
};

function SidebarContent({
  searchQuery,
  setSearchQuery,
  searchResults,
  onMobileClose,
}: {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  searchResults: NexusDoc[];
  onMobileClose?: () => void;
}) {
  const [location] = useLocation();
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    () => new Set(nexusCategories.map((c) => c.id)),
  );

  const toggleCategory = (id: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <>
      {/* Logo / Brand */}
      <div className="h-14 flex items-center justify-between px-5 border-b border-gray-100 shrink-0">
        <Link href="/nexus" className="flex items-center gap-2.5" onClick={onMobileClose}>
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center shadow-sm">
            <Compass className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="font-bold text-sm tracking-tight text-gray-900 leading-none">Nexus</div>
            <div className="text-[10px] text-violet-600 font-semibold mt-0.5">Knowledge Hub</div>
          </div>
        </Link>
        {onMobileClose && (
          <button onClick={onMobileClose} className="md:hidden p-1 text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Search */}
      <div className="px-3 py-3 border-b border-gray-100">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input
            type="text"
            placeholder="Search docs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-8 py-1.5 text-sm bg-gray-50 border border-gray-200 rounded-md placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400 transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 py-3 px-2 overflow-y-auto">
        {searchQuery ? (
          <div className="flex flex-col gap-1">
            <span className="px-3 text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
              {searchResults.length} result{searchResults.length !== 1 ? "s" : ""}
            </span>
            {searchResults.map((doc) => {
              const isActive = location === `/nexus/${doc.slug}`;
              return (
                <Link
                  key={doc.slug}
                  href={`/nexus/${doc.slug}`}
                  onClick={onMobileClose}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-all",
                    isActive
                      ? "bg-violet-50 text-violet-700 font-medium"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900",
                  )}
                >
                  <span className="truncate">{doc.title}</span>
                </Link>
              );
            })}
            {searchResults.length === 0 && (
              <p className="px-3 py-4 text-sm text-gray-400 text-center">No docs found</p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {/* Home link */}
            <Link
              href="/nexus"
              onClick={onMobileClose}
              className={cn(
                "flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                location === "/nexus"
                  ? "bg-violet-50 text-violet-700"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900",
              )}
            >
              <Compass
                className={cn(
                  "w-4 h-4 shrink-0",
                  location === "/nexus" ? "text-violet-600" : "text-gray-400",
                )}
              />
              Overview
            </Link>

            {/* Agent Guide link */}
            <Link
              href="/nexus/agent-guide"
              onClick={onMobileClose}
              className={cn(
                "flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                location === "/nexus/agent-guide"
                  ? "bg-violet-50 text-violet-700"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900",
              )}
            >
              <Bot
                className={cn(
                  "w-4 h-4 shrink-0",
                  location === "/nexus/agent-guide" ? "text-violet-600" : "text-gray-400",
                )}
              />
              Agent Workflow Guide
            </Link>

            <div className="h-px bg-gray-100 my-2 mx-2" />

            {/* Category groups */}
            {nexusCategories.map((cat) => {
              const Icon = categoryIcons[cat.id] || BookOpen;
              const isExpanded = expandedCategories.has(cat.id);
              const hasActiveChild = cat.docs.some((d) => location === `/nexus/${d.slug}`);

              return (
                <div key={cat.id} className="flex flex-col">
                  <button
                    onClick={() => toggleCategory(cat.id)}
                    className={cn(
                      "w-full flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                      hasActiveChild
                        ? "bg-gray-100 text-gray-700"
                        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900",
                    )}
                  >
                    <Icon
                      className={cn(
                        "w-4 h-4 shrink-0",
                        hasActiveChild ? "text-violet-500" : "text-gray-400",
                      )}
                    />
                    <span className="flex-1 text-left">{cat.label}</span>
                    <ChevronRight
                      className={cn(
                        "w-3 h-3 text-gray-400 transition-transform duration-150",
                        isExpanded && "rotate-90",
                      )}
                    />
                  </button>
                  {isExpanded && (
                    <div className="ml-4 border-l border-gray-100 pl-2 flex flex-col gap-0.5 mt-0.5">
                      {cat.docs.map((doc) => {
                        const isActive = location === `/nexus/${doc.slug}`;
                        return (
                          <Link
                            key={doc.slug}
                            href={`/nexus/${doc.slug}`}
                            onClick={onMobileClose}
                            className={cn(
                              "flex items-center gap-2 px-2 py-1 rounded-md text-[13px] transition-all",
                              isActive
                                ? "bg-violet-50 text-violet-700 font-medium"
                                : "text-gray-500 hover:bg-gray-50 hover:text-gray-900",
                            )}
                          >
                            {doc.title}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-gray-100 px-3 py-3 shrink-0">
        <Link
          href="/login"
          className="flex items-center gap-2 text-xs text-gray-500 hover:text-gray-700 transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5 text-violet-500" />
          <span>Back to App</span>
          <ChevronRight className="w-3 h-3 ml-auto" />
        </Link>
      </div>
    </>
  );
}

export function NexusLayout({ children }: NexusLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const searchResults = useMemo(() => searchNexusDocs(searchQuery), [searchQuery]);

  return (
    <div className="h-dvh flex flex-col md:flex-row bg-gray-50 text-gray-900 overflow-hidden">
      {/* ── Mobile sidebar overlay ── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 bg-white border-r border-gray-200 flex flex-col shadow-lg transition-transform duration-200 md:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <SidebarContent
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          searchResults={searchResults}
          onMobileClose={() => setMobileOpen(false)}
        />
      </aside>

      {/* ── Desktop sidebar ── */}
      <aside
        className={cn(
          "hidden md:flex border-r border-gray-200 bg-white flex-col shrink-0 shadow-sm relative transition-[width] duration-200",
          collapsed ? "w-0 overflow-hidden" : "w-64",
        )}
      >
        <SidebarContent
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          searchResults={searchResults}
        />
        {/* Collapse toggle */}
        <button
          onClick={() => setCollapsed(true)}
          title="Collapse sidebar"
          className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-5 h-10 bg-white border border-gray-200 rounded-r-full shadow-sm hover:bg-violet-50 hover:border-violet-300 transition-colors z-20 flex items-center justify-center"
        >
          <ChevronLeft className="w-3 h-3 text-gray-400" />
        </button>
      </aside>

      {/* Expand toggle */}
      {collapsed && (
        <button
          onClick={() => setCollapsed(false)}
          title="Expand sidebar"
          className="fixed left-0 top-1/2 -translate-y-1/2 w-4.5 h-10 bg-white border border-l-0 border-gray-200 rounded-r-full shadow-sm hover:bg-violet-50 hover:border-violet-300 transition-colors z-30 hidden md:flex items-center justify-center"
        >
          <ChevronRight className="w-3 h-3 text-gray-400" />
        </button>
      )}

      {/* ── Main ── */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 flex items-center justify-between px-6 border-b border-gray-200 bg-white shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-1 text-gray-500 hover:text-gray-700"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <Compass className="w-4 h-4 text-violet-500" />
              <span className="font-semibold text-gray-800">Nexus</span>
              <span className="text-gray-300">|</span>
              <span className="text-gray-500 text-xs">Open Documentation</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="https://github.com/your-org/AgentIQ"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              GitHub
            </a>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </main>
    </div>
  );
}
