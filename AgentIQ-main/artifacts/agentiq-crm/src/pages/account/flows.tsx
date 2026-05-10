import { useState } from "react";
import { useListFlows } from "@workspace/api-client-react";
import { Link, useParams } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  Workflow,
  Plus,
  FolderPlus,
  Search,
  MoreHorizontal,
  Folder,
  ChevronRight,
  ChevronDown,
  Copy,
  Trash2,
  Clock,
  Users,
  Activity,
  Pencil,
  Play,
  Pause,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

interface FolderItem {
  id: number;
  name: string;
  expanded: boolean;
}

export function AccountFlows({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: flows, isLoading } = useListFlows(accountId, {
    query: { enabled: !!accountId, queryKey: ["flows", accountId] },
  });

  const [search, setSearch] = useState("");
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [newFlowName, setNewFlowName] = useState("");
  const [newFolderName, setNewFolderName] = useState("");

  const createMutation = useMutation({
    mutationFn: async (name: string) => {
      return apiFetch<any>(`/flows`, {
        method: "POST",
        body: JSON.stringify({ name, accountId, description: "", isActive: false }),
      });
    },
    onSuccess: (flow) => {
      queryClient.invalidateQueries({ queryKey: ["flows", accountId] });
      toast({ title: "Flow created", description: `"${flow.name}" is ready to configure.` });
      setCreateDialogOpen(false);
      setNewFlowName("");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create flow.", variant: "destructive" });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      return apiFetch<any>(`/flows/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["flows", accountId] });
    },
  });

  const filteredFlows = (flows ?? []).filter(f =>
    f.name.toLowerCase().includes(search.toLowerCase())
  );

  const ungrouped = filteredFlows;

  function handleAddFolder() {
    if (!newFolderName.trim()) return;
    setFolders(fs => [...fs, { id: Date.now(), name: newFolderName.trim(), expanded: true }]);
    toast({ title: "Folder created", description: `"${newFolderName}" folder has been added.` });
    setFolderDialogOpen(false);
    setNewFolderName("");
  }

  if (isLoading) {
    return <div className="p-8 text-muted-foreground text-sm">Loading flows...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Flows</h1>
          <p className="text-muted-foreground mt-1">Build automated workflows that run on autopilot.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2" onClick={() => setFolderDialogOpen(true)}>
            <FolderPlus className="w-4 h-4" />
            Add Folder
          </Button>
          <Button className="gap-2" onClick={() => setCreateDialogOpen(true)}>
            <Plus className="w-4 h-4" />
            Create Flow
          </Button>
        </div>
      </div>

      <div className="relative max-w-xs">
        <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
        <Input
          placeholder="Search flows..."
          className="pl-9"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Folders */}
      {folders.map(folder => (
        <div key={folder.id}>
          <button
            className="flex items-center gap-2 w-full text-left py-2 px-1 hover:text-gray-900 text-gray-600 transition-colors"
            onClick={() => setFolders(fs => fs.map(f => f.id === folder.id ? { ...f, expanded: !f.expanded } : f))}
          >
            {folder.expanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
            <Folder className="w-4 h-4 text-blue-500" />
            <span className="text-sm font-medium">{folder.name}</span>
            <span className="text-xs text-muted-foreground ml-1">— 0 flows</span>
          </button>
          {folder.expanded && (
            <div className="ml-8 mb-2 py-4 border-l-2 border-dashed border-gray-200 pl-4 text-xs text-muted-foreground">
              No flows in this folder. Create one and drag it here.
            </div>
          )}
        </div>
      ))}

      {/* Flow List */}
      <div>
        {folders.length > 0 && (
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">All Flows</div>
        )}

        {ungrouped.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <Workflow className="w-10 h-10 text-gray-200 mx-auto mb-3" />
              <p className="text-sm font-medium text-muted-foreground">No flows yet</p>
              <p className="text-xs text-muted-foreground mt-1">Create your first automation to start nurturing leads on autopilot.</p>
              <Button className="mt-4 gap-2" onClick={() => setCreateDialogOpen(true)}>
                <Plus className="w-4 h-4" /> Create Flow
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="border rounded-lg divide-y divide-border bg-white">
            <div className="grid grid-cols-12 px-4 py-2.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide bg-muted/30">
              <div className="col-span-4">Name</div>
              <div className="col-span-2 text-center">Status</div>
              <div className="col-span-2 text-center">Total Enrolled</div>
              <div className="col-span-1 text-center">Active</div>
              <div className="col-span-1 text-center">Created</div>
              <div className="col-span-2 text-right">Last Updated</div>
            </div>
            {ungrouped.map(flow => (
              <div key={flow.id} className="grid grid-cols-12 px-4 py-3.5 items-center hover:bg-muted/20 transition-colors group">
                <div className="col-span-4 flex items-center gap-3 min-w-0">
                  <div className={`w-2 h-2 rounded-full shrink-0 ${flow.isActive ? "bg-green-500" : "bg-gray-300"}`} />
                  <div className="min-w-0">
                    <Link
                      href={`/accounts/${accountId}/flows/${flow.id}/builder`}
                      className="font-medium text-sm hover:text-blue-600 transition-colors truncate block"
                    >
                      {flow.name}
                    </Link>
                    {flow.description && (
                      <div className="text-xs text-muted-foreground truncate">{flow.description}</div>
                    )}
                  </div>
                </div>
                <div className="col-span-2 flex justify-center">
                  <Switch
                    checked={flow.isActive}
                    onCheckedChange={v => toggleMutation.mutate({ id: flow.id, isActive: v })}
                  />
                </div>
                <div className="col-span-2 text-center">
                  <div className="flex items-center justify-center gap-1 text-sm">
                    <Users className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="font-medium">{flow.triggersThisMonth ?? 0}</span>
                  </div>
                </div>
                <div className="col-span-1 text-center">
                  <div className="flex items-center justify-center gap-1 text-sm">
                    <Activity className="w-3.5 h-3.5 text-green-500" />
                    <span className="font-medium text-green-600">{flow.isActive ? (flow.triggersThisMonth ?? 0) : 0}</span>
                  </div>
                </div>
                <div className="col-span-1 text-center">
                  <span className="text-xs text-muted-foreground">
                    {flow.createdAt ? new Date(flow.createdAt).toLocaleDateString() : "—"}
                  </span>
                </div>
                <div className="col-span-2 flex items-center justify-end gap-2">
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(flow.updatedAt || flow.createdAt || Date.now()).toLocaleDateString()}
                  </span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/accounts/${accountId}/flows/${flow.id}/builder`} className="gap-2 flex items-center">
                          <Pencil className="w-3.5 h-3.5" /> Open Builder
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => toggleMutation.mutate({ id: flow.id, isActive: !flow.isActive })} className="gap-2">
                        {flow.isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        {flow.isActive ? "Pause" : "Activate"}
                      </DropdownMenuItem>
                      <DropdownMenuItem className="gap-2">
                        <Copy className="w-3.5 h-3.5" /> Duplicate
                      </DropdownMenuItem>
                      <DropdownMenuItem className="gap-2 text-destructive focus:text-destructive">
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Flow Dialog */}
      <Sheet open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <SheetContent className="w-[520px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>Create Flow</SheetTitle>
          </SheetHeader>
          <div className="py-2 space-y-1.5">
            <Label>Flow Name</Label>
            <Input
              placeholder="e.g. New Lead Welcome Sequence"
              value={newFlowName}
              onChange={e => setNewFlowName(e.target.value)}
              onKeyDown={e => e.key === "Enter" && createMutation.mutate(newFlowName)}
              autoFocus
            />
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => createMutation.mutate(newFlowName)} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Create & Open Builder"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Create Folder Dialog */}
      <Sheet open={folderDialogOpen} onOpenChange={setFolderDialogOpen}>
        <SheetContent className="w-[520px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>New Folder</SheetTitle>
          </SheetHeader>
          <div className="py-2 space-y-1.5">
            <Label>Folder Name</Label>
            <Input
              placeholder="e.g. Lead Nurturing"
              value={newFolderName}
              onChange={e => setNewFolderName(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleAddFolder()}
              autoFocus
            />
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setFolderDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleAddFolder}>Create Folder</Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
