import { Link } from "wouter";
import {
  Rocket,
  Blocks,
  Plug,
  BookOpen,
  Users,
  Bot,
  ArrowRight,
  Search,
  Compass,
  Clock,
  Tag,
} from "lucide-react";
import { useState, useMemo } from "react";
import { nexusCategories, searchNexusDocs, allNexusDocs } from "./nexus-data";

const categoryIcons: Record<string, React.ElementType> = {
  "getting-started": Rocket,
  architecture: Blocks,
  integrations: Plug,
  guides: BookOpen,
  team: Users,
};

const categoryColors: Record<string, { bg: string; text: string; border: string; iconBg: string }> = {
  "getting-started": { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", iconBg: "bg-emerald-100" },
  architecture:      { bg: "bg-blue-50",    text: "text-blue-700",    border: "border-blue-200",    iconBg: "bg-blue-100" },
  integrations:      { bg: "bg-amber-50",   text: "text-amber-700",   border: "border-amber-200",   iconBg: "bg-amber-100" },
  guides:            { bg: "bg-violet-50",   text: "text-violet-700",  border: "border-violet-200",  iconBg: "bg-violet-100" },
  team:              { bg: "bg-rose-50",     text: "text-rose-700",    border: "border-rose-200",    iconBg: "bg-rose-100" },
};

export function NexusHome() {
  const [heroSearch, setHeroSearch] = useState("");
  const results = useMemo(() => searchNexusDocs(heroSearch), [heroSearch]);
  const showResults = heroSearch.trim().length > 0;

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      {/* ── Hero ── */}
      <div className="text-center mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-violet-700 text-xs font-semibold mb-4">
          <Compass className="w-3.5 h-3.5" />
          Open Documentation Portal
        </div>
        <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight mb-3">
          Welcome to <span className="bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent">Nexus</span>
        </h1>
        <p className="text-lg text-gray-500 max-w-xl mx-auto mb-8">
          Your central hub for AgentIQ documentation, architecture guides, integration references, and team resources.
        </p>

        {/* Search */}
        <div className="relative max-w-lg mx-auto">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-400" />
          <input
            type="text"
            placeholder="Search all documentation..."
            value={heroSearch}
            onChange={(e) => setHeroSearch(e.target.value)}
            className="w-full pl-11 pr-4 py-3 text-sm bg-white border border-gray-200 rounded-xl shadow-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400 transition-all"
          />
          {showResults && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-lg max-h-72 overflow-y-auto z-10">
              {results.length > 0 ? (
                results.map((doc) => (
                  <Link
                    key={doc.slug}
                    href={`/nexus/${doc.slug}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-50 last:border-0"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{doc.title}</p>
                      <p className="text-xs text-gray-500 truncate">{doc.description}</p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  </Link>
                ))
              ) : (
                <div className="px-4 py-6 text-center text-sm text-gray-400">
                  No docs matching "{heroSearch}"
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Agent Guide Banner ── */}
      <Link
        href="/nexus/agent-guide"
        className="group flex items-center gap-4 p-5 mb-10 bg-gradient-to-r from-violet-600 to-indigo-600 rounded-2xl text-white shadow-lg hover:shadow-xl transition-all hover:scale-[1.005]"
      >
        <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
          <Bot className="w-6 h-6" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-lg">Multi-Agent Development Guide</h3>
          <p className="text-sm text-white/75">
            Interactive carousel presentation — run parallel Claude Code agents for faster development.
          </p>
        </div>
        <ArrowRight className="w-5 h-5 opacity-60 group-hover:opacity-100 group-hover:translate-x-1 transition-all shrink-0" />
      </Link>

      {/* ── Stats Row ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        {[
          { label: "Documents", value: allNexusDocs.length, icon: BookOpen },
          { label: "Categories", value: nexusCategories.length, icon: Blocks },
          { label: "Integrations", value: "4+", icon: Plug },
          { label: "Open Source", value: "Yes", icon: Compass },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 p-4 bg-white rounded-xl border border-gray-200 shadow-sm">
            <div className="w-9 h-9 rounded-lg bg-gray-50 flex items-center justify-center">
              <stat.icon className="w-4 h-4 text-gray-500" />
            </div>
            <div>
              <p className="text-lg font-bold text-gray-900">{stat.value}</p>
              <p className="text-xs text-gray-500">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Category Cards ── */}
      <h2 className="text-xl font-bold text-gray-900 mb-4">Browse by Category</h2>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 mb-12">
        {nexusCategories.map((cat) => {
          const Icon = categoryIcons[cat.id] || BookOpen;
          const colors = categoryColors[cat.id] || categoryColors["getting-started"];
          return (
            <div key={cat.id} className={`rounded-xl border ${colors.border} ${colors.bg} p-5`}>
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-9 h-9 rounded-lg ${colors.iconBg} flex items-center justify-center`}>
                  <Icon className={`w-4.5 h-4.5 ${colors.text}`} />
                </div>
                <div>
                  <h3 className={`font-bold text-sm ${colors.text}`}>{cat.label}</h3>
                  <p className="text-xs text-gray-500">{cat.docs.length} doc{cat.docs.length !== 1 ? "s" : ""}</p>
                </div>
              </div>
              <p className="text-sm text-gray-600 mb-4">{cat.description}</p>
              <div className="flex flex-col gap-1">
                {cat.docs.map((doc) => (
                  <Link
                    key={doc.slug}
                    href={`/nexus/${doc.slug}`}
                    className="group flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-gray-700 hover:bg-white/80 transition-colors"
                  >
                    <ArrowRight className="w-3 h-3 text-gray-400 group-hover:text-gray-600 transition-colors" />
                    <span className="truncate">{doc.title}</span>
                    <span className="ml-auto flex items-center gap-1 text-[11px] text-gray-400 shrink-0">
                      <Clock className="w-3 h-3" />
                      {doc.readTime}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Recently Updated ── */}
      <h2 className="text-xl font-bold text-gray-900 mb-4">Recently Updated</h2>
      <div className="grid gap-3 md:grid-cols-2 mb-10">
        {[...allNexusDocs]
          .sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated))
          .slice(0, 6)
          .map((doc) => (
            <Link
              key={doc.slug}
              href={`/nexus/${doc.slug}`}
              className="group flex items-start gap-3 p-4 bg-white rounded-xl border border-gray-200 hover:border-violet-300 hover:shadow-sm transition-all"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 group-hover:text-violet-700 transition-colors">{doc.title}</p>
                <p className="text-xs text-gray-500 mt-0.5 truncate">{doc.description}</p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="flex items-center gap-1 text-[11px] text-gray-400">
                    <Clock className="w-3 h-3" />
                    {doc.readTime}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-gray-400">
                    <Tag className="w-3 h-3" />
                    {doc.tags.slice(0, 2).join(", ")}
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-violet-500 mt-0.5 shrink-0 transition-colors" />
            </Link>
          ))}
      </div>

      {/* ── Footer ── */}
      <div className="text-center py-8 border-t border-gray-200">
        <p className="text-xs text-gray-400">
          Nexus — AgentIQ Open Documentation Portal
        </p>
      </div>
    </div>
  );
}
