import { Link } from "wouter";
import { ArrowLeft, Maximize2, Minimize2 } from "lucide-react";
import { useState } from "react";

/**
 * Agent Workflow Guide — embeds the static HTML carousel
 * from /docs/agent-workflow-guide.html inside an iframe.
 * Falls back to a direct link if needed.
 */
export function AgentGuidePage() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col">
        <div className="flex items-center justify-between px-4 py-2 bg-gray-900">
          <span className="text-sm text-gray-300 font-medium">
            Multi-Agent Development Guide
          </span>
          <button
            onClick={() => setIsFullscreen(false)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-300 bg-gray-800 rounded-md hover:bg-gray-700 transition-colors"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            Exit Fullscreen
          </button>
        </div>
        <iframe
          src="/docs/agent-workflow-guide.html"
          title="Agent Workflow Guide"
          className="flex-1 w-full border-0"
        />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-gray-400 mb-6">
        <Link href="/nexus" className="hover:text-gray-600 transition-colors">
          Nexus
        </Link>
        <span className="text-gray-300">/</span>
        <span className="text-gray-700 font-medium">Agent Workflow Guide</span>
      </nav>

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
          Multi-Agent Development Guide
        </h1>
        <p className="text-base text-gray-500">
          Interactive carousel presentation covering parallel Claude Code agents,
          specialist roles, execution modes, and workflow patterns for AgentIQ development.
        </p>
      </div>

      {/* Action bar */}
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/nexus"
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </Link>
        <button
          onClick={() => setIsFullscreen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-violet-600 rounded-lg hover:bg-violet-700 transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          Fullscreen
        </button>
        <a
          href="/docs/agent-workflow-guide.html"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        >
          Open in New Tab
        </a>
      </div>

      {/* Embedded guide */}
      <div className="rounded-2xl overflow-hidden border border-gray-200 shadow-lg bg-gray-900">
        <iframe
          src="/docs/agent-workflow-guide.html"
          title="Agent Workflow Guide"
          className="w-full border-0"
          style={{ height: "calc(100vh - 260px)", minHeight: "600px" }}
        />
      </div>

      {/* Quick Reference */}
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <div className="p-4 bg-white rounded-xl border border-gray-200">
          <h3 className="font-bold text-sm text-gray-900 mb-2">8 Slides</h3>
          <p className="text-xs text-gray-500">
            Title, Agent Roster, Skill Setup, Execution Modes, Orchestration, Patch Strategy, Best Practices, Cheat Sheet
          </p>
        </div>
        <div className="p-4 bg-white rounded-xl border border-gray-200">
          <h3 className="font-bold text-sm text-gray-900 mb-2">Navigation</h3>
          <p className="text-xs text-gray-500">
            Arrow keys, click dots, or swipe on touch devices. Works inside the embedded view.
          </p>
        </div>
        <div className="p-4 bg-white rounded-xl border border-gray-200">
          <h3 className="font-bold text-sm text-gray-900 mb-2">Export</h3>
          <p className="text-xs text-gray-500">
            Open in new tab, then Ctrl+P to save as PDF. The guide has print-optimized styles built in.
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center py-8 mt-8 border-t border-gray-100">
        <p className="text-xs text-gray-400">Nexus — AgentIQ Open Documentation Portal</p>
      </div>
    </div>
  );
}
