import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Download, ChevronLeft, ChevronRight, Eye } from "lucide-react";

interface AuditLog {
  id: number;
  user: string;
  module: string;
  action: "Created" | "Updated" | "Deleted";
  description: string;
  timestamp: string;
  details: Record<string, string>;
}

const MOCK_LOGS: AuditLog[] = [
  { id: 1, user: "Alex Morgan", module: "Accounts", action: "Created", description: "Created sub-account: Houston HVAC Co.", timestamp: "2025-04-08 09:14:32", details: { Account: "Houston HVAC Co.", Plan: "Pro", Status: "Active" } },
  { id: 2, user: "Jordan Lee", module: "Contacts", action: "Updated", description: "Updated contact: John Smith — phone changed", timestamp: "2025-04-08 08:52:10", details: { Contact: "John Smith", Field: "Phone", Before: "(555) 000-0000", After: "(555) 123-4567" } },
  { id: 3, user: "Alex Morgan", module: "Flows", action: "Created", description: "Created flow: HVAC Summer Campaign", timestamp: "2025-04-07 16:30:00", details: { Flow: "HVAC Summer Campaign", Trigger: "Contact Created", Steps: "4" } },
  { id: 4, user: "Sam Rivera", module: "Team", action: "Updated", description: "Updated permissions for Jordan Lee", timestamp: "2025-04-07 14:45:22", details: { User: "Jordan Lee", Change: "Role updated to Admin" } },
  { id: 5, user: "Alex Morgan", module: "Accounts", action: "Updated", description: "Updated plan for Luminary Med Spa to Enterprise", timestamp: "2025-04-06 11:20:05", details: { Account: "Luminary Med Spa", Before: "Pro", After: "Enterprise" } },
  { id: 6, user: "Jordan Lee", module: "Contacts", action: "Deleted", description: "Deleted contact: Old Lead #1042", timestamp: "2025-04-06 10:05:44", details: { Contact: "Old Lead #1042", Reason: "Duplicate entry" } },
  { id: 7, user: "Alex Morgan", module: "Company", action: "Updated", description: "Updated company settings — white label domain changed", timestamp: "2025-04-05 17:30:11", details: { Field: "White Label Domain", Before: "(none)", After: "app.apexmarketing.co" } },
  { id: 8, user: "Sam Rivera", module: "Flows", action: "Updated", description: "Updated flow: Med Spa Follow-up — added SMS step", timestamp: "2025-04-04 13:15:30", details: { Flow: "Med Spa Follow-up", Change: "Added SMS action at step 3" } },
];

const ACTION_COLORS = {
  Created: "text-green-700 bg-green-50 border-green-200",
  Updated: "text-blue-700 bg-blue-50 border-blue-200",
  Deleted: "text-red-700 bg-red-50 border-red-200",
};

export function AgencyAuditLogs() {
  const [moduleFilter, setModuleFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [userFilter, setUserFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const filtered = MOCK_LOGS.filter(log => {
    if (moduleFilter !== "all" && log.module !== moduleFilter) return false;
    if (actionFilter !== "all" && log.action !== actionFilter) return false;
    if (userFilter !== "all" && log.user !== userFilter) return false;
    if (search && !log.description.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  function openLog(log: AuditLog) {
    setSelectedLog(log);
    setDrawerOpen(true);
  }

  function navigateLog(dir: 1 | -1) {
    if (!selectedLog) return;
    const idx = filtered.findIndex(l => l.id === selectedLog.id);
    const next = filtered[idx + dir];
    if (next) setSelectedLog(next);
  }

  function handleExport() {
    const csv = [
      ["Timestamp", "User", "Module", "Action", "Description"].join(","),
      ...filtered.map(l => [l.timestamp, l.user, l.module, l.action, `"${l.description}"`].join(","))
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-logs-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const modules = [...new Set(MOCK_LOGS.map(l => l.module))];
  const users = [...new Set(MOCK_LOGS.map(l => l.user))];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Audit Logs</h1>
          <p className="text-muted-foreground mt-1">Track all changes made across your agency account.</p>
        </div>
        <Button variant="outline" onClick={handleExport} className="gap-2">
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Search logs..."
          className="max-w-xs"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <Select value={moduleFilter} onValueChange={setModuleFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Module" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Modules</SelectItem>
            {modules.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={actionFilter} onValueChange={setActionFilter}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Action" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Actions</SelectItem>
            <SelectItem value="Created">Created</SelectItem>
            <SelectItem value="Updated">Updated</SelectItem>
            <SelectItem value="Deleted">Deleted</SelectItem>
          </SelectContent>
        </Select>
        <Select value={userFilter} onValueChange={setUserFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="User" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Users</SelectItem>
            {users.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base">Activity Log</CardTitle>
          <span className="text-xs text-muted-foreground">{filtered.length} entries · retained 90 days</span>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border">
            {filtered.map(log => (
              <div
                key={log.id}
                className="flex items-center justify-between px-6 py-3 hover:bg-muted/30 cursor-pointer transition-colors"
                onClick={() => openLog(log)}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <Badge variant="outline" className={`text-[11px] shrink-0 ${ACTION_COLORS[log.action]}`}>
                    {log.action}
                  </Badge>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{log.description}</div>
                    <div className="text-xs text-muted-foreground">
                      {log.user} · {log.module}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs text-muted-foreground hidden sm:block">{log.timestamp}</span>
                  <Button variant="ghost" size="icon" className="h-7 w-7">
                    <Eye className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="text-center py-12 text-muted-foreground text-sm">No audit logs match your filters.</div>
            )}
          </div>
        </CardContent>
      </Card>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="right" className="w-full sm:w-96">
          <SheetHeader>
            <SheetTitle>Log Details</SheetTitle>
          </SheetHeader>
          {selectedLog && (
            <div className="mt-4 space-y-4">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className={ACTION_COLORS[selectedLog.action]}>{selectedLog.action}</Badge>
                <span className="text-sm text-muted-foreground">{selectedLog.module}</span>
              </div>
              <p className="text-sm font-medium">{selectedLog.description}</p>
              <div className="text-xs text-muted-foreground space-y-1">
                <div><span className="font-medium text-foreground">User:</span> {selectedLog.user}</div>
                <div><span className="font-medium text-foreground">Time:</span> {selectedLog.timestamp}</div>
              </div>

              <div className="border rounded-lg divide-y">
                {Object.entries(selectedLog.details).map(([k, v]) => (
                  <div key={k} className="flex justify-between px-3 py-2 text-xs">
                    <span className="text-muted-foreground font-medium">{k}</span>
                    <span className="font-medium text-right max-w-[60%] truncate">{v}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigateLog(-1)}
                  disabled={filtered.findIndex(l => l.id === selectedLog.id) === 0}
                  className="gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Previous
                </Button>
                <span className="text-xs text-muted-foreground">
                  {filtered.findIndex(l => l.id === selectedLog.id) + 1} of {filtered.length}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigateLog(1)}
                  disabled={filtered.findIndex(l => l.id === selectedLog.id) === filtered.length - 1}
                  className="gap-1"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
