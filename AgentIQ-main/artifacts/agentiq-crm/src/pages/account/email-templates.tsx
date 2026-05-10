import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Search, Mail, MoreHorizontal, Copy, Trash2, Pencil, Eye,
  Loader2, LayoutTemplate, Calendar, Clock,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { apiFetch } from "@/lib/api";

interface EmailTemplate {
  id: number;
  account_id: number;
  name: string;
  subject: string;
  preview_text?: string;
  status: "draft" | "active";
  created_at: string;
  updated_at: string;
}

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600 border-gray-200",
  active: "bg-green-50 text-green-700 border-green-200",
};

function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));
  } catch { return iso; }
}

export function AccountEmailTemplates({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSubject, setNewSubject] = useState("");
  const [creating, setCreating] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<EmailTemplate | null>(null);

  const load = useCallback(async () => {
    try {
      const rows = await apiFetch<EmailTemplate[]>(`/accounts/${accountId}/email-templates`);
      setTemplates(rows);
    } catch {
      toast({ title: "Failed to load templates", variant: "destructive" });
    } finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { load(); }, [load]);

  const filtered = templates.filter(t =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.subject.toLowerCase().includes(search.toLowerCase()) ||
    (t.preview_text ?? "").toLowerCase().includes(search.toLowerCase())
  );

  async function handleCreate() {
    if (!newName.trim()) {
      toast({ title: "Template name is required", variant: "destructive" });
      return;
    }
    setCreating(true);
    try {
      const t = await apiFetch<EmailTemplate>(`/accounts/${accountId}/email-templates`, {
        method: "POST",
        body: JSON.stringify({ name: newName, subject: newSubject }),
      });
      setTemplates(prev => [t, ...prev]);
      toast({ title: "Template created!", description: "Opening the email builder…" });
      setCreateOpen(false);
      setNewName(""); setNewSubject("");
      setLocation(`/accounts/${accountId}/email-templates/${t.id}/edit`);
    } catch (e: any) {
      toast({ title: "Error creating template", description: e.message, variant: "destructive" });
    } finally { setCreating(false); }
  }

  async function handleDuplicate(t: EmailTemplate) {
    try {
      const copy = await apiFetch<EmailTemplate>(`/accounts/${accountId}/email-templates/${t.id}/duplicate`, { method: "POST" });
      setTemplates(prev => [copy, ...prev]);
      toast({ title: "Template duplicated", description: `"${t.name} (Copy)" created.` });
    } catch {
      toast({ title: "Failed to duplicate", variant: "destructive" });
    }
  }

  async function handleDelete(id: number) {
    try {
      await apiFetch(`/accounts/${accountId}/email-templates/${id}`, { method: "DELETE" });
      setTemplates(prev => prev.filter(t => t.id !== id));
      toast({ title: "Template deleted" });
    } catch {
      toast({ title: "Failed to delete", variant: "destructive" });
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Email Templates</h1>
          <p className="text-muted-foreground mt-1 text-sm">Build reusable email templates with the drag-and-drop builder.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gap-2">
          <Plus className="w-4 h-4" /> New Template
        </Button>
      </div>

      {/* Search */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
          <Input placeholder="Search templates…" className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <span className="text-sm text-muted-foreground">{filtered.length} template{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Grid */}
      {!loading && filtered.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(t => (
            <Card key={t.id} className="group hover:border-blue-200 hover:shadow-sm transition-all cursor-pointer" onClick={() => setLocation(`/accounts/${accountId}/email-templates/${t.id}/edit`)}>
              <CardContent className="p-0">
                {/* Thumbnail */}
                <div className="h-36 bg-gradient-to-b from-blue-50 to-white rounded-t-lg border-b flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-2 flex flex-col gap-1 opacity-40">
                    <div className="h-3 bg-blue-400 rounded w-full" />
                    <div className="h-2 bg-gray-300 rounded w-3/4" />
                    <div className="h-2 bg-gray-200 rounded w-full" />
                    <div className="h-2 bg-gray-200 rounded w-5/6" />
                    <div className="h-2 bg-gray-200 rounded w-2/3" />
                    <div className="h-6 bg-blue-400 rounded w-24 mx-auto mt-1" />
                  </div>
                  <div className="relative z-10 flex flex-col items-center gap-1.5">
                    <div className="w-10 h-10 rounded-xl bg-white border border-blue-100 shadow-sm flex items-center justify-center">
                      <Mail className="w-5 h-5 text-blue-600" />
                    </div>
                    <span className="text-[10px] font-medium text-blue-700 bg-white/80 px-2 py-0.5 rounded-full border border-blue-100">
                      Click to open builder
                    </span>
                  </div>
                  {/* Actions */}
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="secondary" size="icon" className="h-7 w-7 shadow-sm">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setLocation(`/accounts/${accountId}/email-templates/${t.id}/edit`)} className="gap-2">
                          <Pencil className="w-3.5 h-3.5" /> Open Builder
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setPreviewTemplate(t)} className="gap-2">
                          <Eye className="w-3.5 h-3.5" /> Preview Info
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDuplicate(t)} className="gap-2">
                          <Copy className="w-3.5 h-3.5" /> Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDelete(t.id)} className="gap-2 text-destructive focus:text-destructive">
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                {/* Card body */}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="font-semibold text-sm truncate">{t.name}</h3>
                    <Badge variant="outline" className={`text-[10px] shrink-0 ${STATUS_COLORS[t.status] ?? STATUS_COLORS.draft}`}>{t.status}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground truncate mb-1">
                    {t.subject ? `Subject: ${t.subject}` : <span className="italic text-muted-foreground/60">No subject set</span>}
                  </p>
                  {t.preview_text && (
                    <p className="text-xs text-gray-400 line-clamp-1">{t.preview_text}</p>
                  )}
                  <div className="flex items-center gap-3 mt-3 pt-3 border-t border-gray-100 text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Updated {formatDate(t.updated_at)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && filtered.length === 0 && (
        <Card>
          <CardContent className="py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 border-2 border-dashed border-blue-200 flex items-center justify-center mx-auto mb-4">
              <LayoutTemplate className="w-8 h-8 text-blue-300" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              {search ? `No templates matching "${search}"` : "No email templates yet"}
            </p>
            <p className="text-xs text-muted-foreground mt-1 mb-4">
              {search ? "Try a different search term." : "Create your first template and start designing in the drag-and-drop builder."}
            </p>
            {!search && (
              <Button className="gap-2" onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4" /> Create First Template
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Preview info dialog */}
      <Sheet open={!!previewTemplate} onOpenChange={() => setPreviewTemplate(null)}>
        <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>{previewTemplate?.name}</SheetTitle>
            <p className="text-sm text-gray-500 mt-1">Template details</p>
          </SheetHeader>
          <div className="space-y-3 py-2">
            <div className="text-sm"><span className="font-medium">Subject:</span> {previewTemplate?.subject || <span className="text-muted-foreground italic">Not set</span>}</div>
            {previewTemplate?.preview_text && (
              <div className="text-sm"><span className="font-medium">Preview text:</span> {previewTemplate.preview_text}</div>
            )}
            <div className="text-xs text-muted-foreground">Created {previewTemplate && formatDate(previewTemplate.created_at)}</div>
            <p className="text-xs text-muted-foreground bg-blue-50 border border-blue-100 rounded-lg p-3">
              Use template variables like <code className="bg-white border px-1 rounded text-xs">{"{{contact.first_name}}"}</code> and <code className="bg-white border px-1 rounded text-xs">{"{{location.name}}"}</code> — they're replaced with real values when sent.
            </p>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setPreviewTemplate(null)}>Close</Button>
            <Button onClick={() => { setPreviewTemplate(null); setLocation(`/accounts/${accountId}/email-templates/${previewTemplate!.id}/edit`); }}>
              <Pencil className="w-3.5 h-3.5 mr-1.5" /> Open Builder
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Create dialog */}
      <Sheet open={createOpen} onOpenChange={setCreateOpen}>
        <SheetContent className="w-[520px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
            <SheetTitle>New Email Template</SheetTitle>
            <p className="text-sm text-gray-500 mt-1">Give your template a name and subject. You'll design it in the builder.</p>
          </SheetHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Template Name <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. Welcome Email" value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === "Enter" && handleCreate()} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label>Email Subject</Label>
              <Input placeholder="e.g. Welcome to {{location.name}}!" value={newSubject} onChange={e => setNewSubject(e.target.value)} onKeyDown={e => e.key === "Enter" && handleCreate()} />
              <p className="text-xs text-muted-foreground">You can change this in the builder too.</p>
            </div>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>Cancel</Button>
            <Button onClick={handleCreate} disabled={creating || !newName.trim()}>
              {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Plus className="w-3.5 h-3.5 mr-1.5" />}
              Create & Open Builder
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
