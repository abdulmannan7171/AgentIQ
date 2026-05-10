import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Search, LayoutGrid, List, ChevronDown, Trash2, Edit3,
  DollarSign, User, Calendar, Tag, Clock, Trophy, XCircle,
  RotateCcw, GripVertical, Settings, MoreHorizontal, ArrowRight,
  Loader2, Building, PhoneCall, Globe, Users, TrendingUp,
  ChevronsUpDown, Check,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface PipelineStage { id: string; name: string; color: string; order: number; }
interface PipelineRecord { id: number; accountId: number; name: string; stages: PipelineStage[]; isDefault: boolean; createdAt: string; }
interface Deal {
  id: number; accountId: number; pipelineId: number | null;
  contactId: number | null; contactName: string; title: string;
  stage: string; status: "open" | "won" | "lost";
  value: number; source?: string; assignedTo?: string;
  notes?: string; lostReason?: string; tags: string[];
  daysInStage: number; serviceType?: string;
  stageEnteredAt?: string; closedAt?: string; createdAt: string;
}

const STAGE_COLORS = [
  "#6366F1", "#3B82F6", "#06B6D4", "#10B981", "#F59E0B",
  "#F97316", "#EF4444", "#EC4899", "#8B5CF6", "#84CC16",
];

const SOURCES = ["Website", "Referral", "Google Ads", "Facebook", "Direct", "Cold Call", "Email", "Partner", "Other"];

async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

function fmtValue(v: number) {
  if (v >= 1000) return `$${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k`;
  return `$${v.toLocaleString()}`;
}

function statusBadge(status: string) {
  if (status === "won") return <Badge className="bg-green-100 text-green-700 border-green-200 text-[10px] px-1.5 py-0 gap-0.5 font-medium"><Trophy className="w-2.5 h-2.5" /> Won</Badge>;
  if (status === "lost") return <Badge className="bg-red-100 text-red-700 border-red-200 text-[10px] px-1.5 py-0 gap-0.5 font-medium"><XCircle className="w-2.5 h-2.5" /> Lost</Badge>;
  return <Badge className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] px-1.5 py-0 font-medium">Open</Badge>;
}

function initials(name: string) {
  return name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
}

// ─── DealCard ─────────────────────────────────────────────────────────────────

function DealCard({ deal, onDragStart, onClick }: { deal: Deal; onDragStart: (id: number) => void; onClick: () => void }) {
  return (
    <div
      draggable
      onDragStart={() => onDragStart(deal.id)}
      onClick={onClick}
      className={`bg-white rounded-xl border shadow-sm cursor-pointer hover:shadow-md transition-all select-none group ${deal.status === "won" ? "border-green-200 bg-green-50/30" : deal.status === "lost" ? "border-red-200 bg-red-50/20 opacity-80" : "border-gray-200 hover:border-blue-200"}`}
    >
      <div className="p-3 space-y-2.5">
        {/* Title + value */}
        <div className="flex items-start justify-between gap-2">
          <div className="font-medium text-sm leading-snug line-clamp-2 text-gray-900 flex-1">{deal.title}</div>
          <div className="text-sm font-bold text-gray-800 whitespace-nowrap shrink-0">{fmtValue(deal.value)}</div>
        </div>

        {/* Contact */}
        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[9px] font-bold flex-shrink-0">
            {initials(deal.contactName)}
          </div>
          <span className="truncate">{deal.contactName}</span>
        </div>

        {/* Footer row */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-2">
            {statusBadge(deal.status)}
            {deal.source && <span className="text-[10px] text-gray-400">{deal.source}</span>}
          </div>
          <div className="flex items-center gap-2 text-[10px] text-gray-400">
            <Clock className="w-2.5 h-2.5" />
            {deal.daysInStage}d
            {deal.assignedTo && (
              <div className="w-4 h-4 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center text-[8px] font-bold">
                {deal.assignedTo[0].toUpperCase()}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── KanbanBoard ──────────────────────────────────────────────────────────────

function KanbanBoard({ pipeline, deals, onDealDrop, onDealClick, onAddDeal }: {
  pipeline: PipelineRecord;
  deals: Deal[];
  onDealDrop: (dealId: number, stageId: string) => void;
  onDealClick: (deal: Deal) => void;
  onAddDeal: (stageId: string) => void;
}) {
  const [dragOver, setDragOver] = useState<string | null>(null);
  const dragId = useRef<number | null>(null);

  const stages = [...(pipeline.stages as PipelineStage[])].sort((a, b) => a.order - b.order);

  const stageDeals = (stageId: string) => deals.filter(d => d.stage === stageId);
  const stageValue = (stageId: string) => stageDeals(stageId).reduce((s, d) => s + (d.value || 0), 0);

  return (
    <div className="flex gap-3 h-full overflow-x-auto pb-4 px-6">
      {stages.map(stage => {
        const sd = stageDeals(stage.id);
        const isDragTarget = dragOver === stage.id;
        return (
          <div
            key={stage.id}
            className="w-72 shrink-0 flex flex-col h-full"
            onDragOver={e => { e.preventDefault(); setDragOver(stage.id); }}
            onDragLeave={() => setDragOver(null)}
            onDrop={() => {
              if (dragId.current !== null) onDealDrop(dragId.current, stage.id);
              setDragOver(null);
            }}
          >
            {/* Stage header */}
            <div className={`flex items-center justify-between mb-2 px-1 py-1.5 rounded-lg transition-colors ${isDragTarget ? "bg-blue-50" : ""}`}>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: stage.color }} />
                <span className="font-semibold text-sm text-gray-800">{stage.name}</span>
                <span className="text-xs text-gray-400 bg-gray-100 rounded-full px-1.5 py-0.5 font-medium">{sd.length}</span>
              </div>
              <div className="text-xs text-gray-500 font-medium">{fmtValue(stageValue(stage.id))}</div>
            </div>

            {/* Cards */}
            <div className={`flex-1 space-y-2 overflow-y-auto pr-0.5 min-h-24 rounded-xl transition-colors ${isDragTarget ? "bg-blue-50/60 ring-2 ring-blue-200 ring-dashed" : "bg-gray-50/80"} p-2`}>
              {sd.map(deal => (
                <DealCard
                  key={deal.id}
                  deal={deal}
                  onDragStart={id => { dragId.current = id; }}
                  onClick={() => onDealClick(deal)}
                />
              ))}
              {sd.length === 0 && !isDragTarget && (
                <div className="flex items-center justify-center h-16 text-xs text-gray-400">
                  No deals
                </div>
              )}
            </div>

            {/* Add deal button */}
            <button
              onClick={() => onAddDeal(stage.id)}
              className="mt-2 w-full flex items-center justify-center gap-1.5 text-xs text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg p-2 transition-colors border border-dashed border-gray-200 hover:border-blue-200"
            >
              <Plus className="w-3.5 h-3.5" /> Add Deal
            </button>
          </div>
        );
      })}
    </div>
  );
}

// ─── ListView ─────────────────────────────────────────────────────────────────

function ListView({ pipeline, deals, onDealClick }: { pipeline: PipelineRecord; deals: Deal[]; onDealClick: (deal: Deal) => void }) {
  const stageMap = Object.fromEntries((pipeline.stages as PipelineStage[]).map(s => [s.id, s]));

  return (
    <div className="px-6 flex flex-col gap-0 overflow-auto h-full">
      {/* Table header */}
      <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_80px_80px] gap-3 px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b sticky top-0 bg-gray-50/80 backdrop-blur-sm">
        <div>Deal</div>
        <div>Contact</div>
        <div>Stage</div>
        <div>Value</div>
        <div>Status</div>
        <div>Assigned</div>
        <div>Days</div>
      </div>

      <div className="divide-y">
        {deals.map(deal => {
          const stage = stageMap[deal.stage];
          return (
            <div
              key={deal.id}
              onClick={() => onDealClick(deal)}
              className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_80px_80px] gap-3 px-3 py-3 text-sm cursor-pointer hover:bg-blue-50/40 transition-colors items-center"
            >
              <div className="font-medium text-gray-900 truncate">{deal.title}</div>
              <div className="flex items-center gap-1.5 text-gray-600 truncate">
                <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[9px] font-bold flex-shrink-0">
                  {initials(deal.contactName)}
                </div>
                <span className="truncate">{deal.contactName}</span>
              </div>
              <div>
                {stage && (
                  <span className="flex items-center gap-1.5 text-xs">
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: stage.color }} />
                    {stage.name}
                  </span>
                )}
              </div>
              <div className="font-semibold text-gray-800">{fmtValue(deal.value)}</div>
              <div>{statusBadge(deal.status)}</div>
              <div className="text-xs text-gray-500">{deal.assignedTo || "—"}</div>
              <div className="text-xs text-gray-500">{deal.daysInStage}d</div>
            </div>
          );
        })}
        {deals.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <TrendingUp className="w-10 h-10 mb-3 text-gray-200" />
            <p className="font-medium text-gray-600">No deals found</p>
            <p className="text-sm mt-1">Try adjusting your filters or add a new deal.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── DealSheet ────────────────────────────────────────────────────────────────

function DealSheet({ deal, pipeline, open, onClose, onUpdate, onDelete }: {
  deal: Deal | null; pipeline: PipelineRecord | null; open: boolean;
  onClose: () => void; onUpdate: (deal: Deal) => void; onDelete: (id: number) => void;
}) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [showLostReason, setShowLostReason] = useState(false);
  const [lostReason, setLostReason] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState<Partial<Deal>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (deal) { setDraft({ ...deal }); setEditMode(false); setConfirmDelete(false); }
  }, [deal?.id]);

  if (!deal || !pipeline) return null;

  const stages = [...(pipeline.stages as PipelineStage[])].sort((a, b) => a.order - b.order);
  const currentStage = stages.find(s => s.id === deal.stage);

  const patch = async (updates: Partial<Deal>) => {
    setSaving(true);
    try {
      const updated = await apiFetch<Deal>(`/accounts/${deal.accountId}/opportunities/${deal.id}`, {
        method: "PATCH", body: JSON.stringify(updates),
      });
      onUpdate(updated);
      toast({ title: "Deal updated" });
      return updated;
    } catch { toast({ title: "Error", variant: "destructive" }); return null; }
    finally { setSaving(false); }
  };

  const handleSave = async () => {
    const updated = await patch({ title: draft.title, contactName: draft.contactName, value: draft.value, source: draft.source, assignedTo: draft.assignedTo, notes: draft.notes, stage: draft.stage });
    if (updated) setEditMode(false);
  };

  const handleWon = async () => {
    const updated = await patch({ status: "won" });
    if (updated) onClose();
  };

  const handleLost = async () => {
    if (!lostReason.trim()) { toast({ title: "Please enter a lost reason", variant: "destructive" }); return; }
    const updated = await patch({ status: "lost", lostReason: lostReason.trim() });
    if (updated) { setShowLostReason(false); onClose(); }
  };

  const handleReopen = () => patch({ status: "open", lostReason: undefined, closedAt: undefined });

  const handleDelete = async () => {
    setSaving(true);
    try {
      await apiFetch(`/accounts/${deal.accountId}/opportunities/${deal.id}`, { method: "DELETE" });
      onDelete(deal.id);
      onClose();
      toast({ title: "Deal deleted" });
    } catch { toast({ title: "Error", variant: "destructive" }); }
    finally { setSaving(false); }
  };

  const handleStageMove = (stageId: string) => patch({ stage: stageId });

  return (
    <>
      <Sheet open={open} onOpenChange={v => !v && onClose()}>
        <SheetContent side="right" className="w-[460px] max-w-full p-0 flex flex-col overflow-hidden">
          <SheetHeader className="px-6 py-4 border-b">
            <div className="flex items-center justify-between">
              <div>
                <SheetTitle className="text-base font-semibold">{deal.title}</SheetTitle>
                <div className="text-sm text-muted-foreground mt-0.5 flex items-center gap-1.5">
                  {currentStage && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: currentStage.color }} />}
                  {currentStage?.name || deal.stage}
                </div>
              </div>
              <div className="flex gap-1.5">
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditMode(!editMode)}>
                  <Edit3 className="w-4 h-4" />
                </Button>
                {confirmDelete ? (
                  <div className="flex gap-1">
                    <Button variant="destructive" size="sm" onClick={handleDelete} disabled={saving}>Delete</Button>
                    <Button variant="outline" size="sm" onClick={() => setConfirmDelete(false)}>Cancel</Button>
                  </div>
                ) : (
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => setConfirmDelete(true)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Status actions */}
            <div className="flex gap-2 flex-wrap">
              {deal.status === "open" && (
                <>
                  <Button size="sm" className="gap-1.5 bg-green-600 hover:bg-green-700" onClick={handleWon} disabled={saving}>
                    <Trophy className="w-3.5 h-3.5" /> Mark Won
                  </Button>
                  <Button size="sm" variant="outline" className="gap-1.5 text-red-600 border-red-200 hover:bg-red-50" onClick={() => setShowLostReason(true)}>
                    <XCircle className="w-3.5 h-3.5" /> Mark Lost
                  </Button>
                </>
              )}
              {(deal.status === "won" || deal.status === "lost") && (
                <Button size="sm" variant="outline" className="gap-1.5" onClick={handleReopen} disabled={saving}>
                  <RotateCcw className="w-3.5 h-3.5" /> Reopen
                </Button>
              )}
              {statusBadge(deal.status)}
            </div>

            {/* Lost reason input */}
            {showLostReason && (
              <div className="p-3 rounded-lg border border-red-200 bg-red-50 space-y-3">
                <Label className="text-sm font-medium text-red-800">Reason for losing this deal</Label>
                <Input value={lostReason} onChange={e => setLostReason(e.target.value)} placeholder="e.g. Budget constraints, went with competitor..." className="bg-white" autoFocus />
                <div className="flex gap-2">
                  <Button size="sm" variant="destructive" onClick={handleLost} disabled={saving || !lostReason.trim()}>Confirm Lost</Button>
                  <Button size="sm" variant="outline" onClick={() => setShowLostReason(false)}>Cancel</Button>
                </div>
              </div>
            )}

            {/* Stage pipeline progress */}
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">Pipeline Stage</div>
              <div className="flex gap-1 flex-wrap">
                {stages.map((s, i) => {
                  const isActive = deal.stage === s.id;
                  const isPast = stages.findIndex(st => st.id === deal.stage) > i;
                  return (
                    <button
                      key={s.id}
                      onClick={() => handleStageMove(s.id)}
                      className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium transition-all ${isActive ? "text-white" : isPast ? "bg-gray-100 text-gray-500 hover:bg-gray-200" : "bg-gray-50 text-gray-400 hover:bg-gray-100"}`}
                      style={isActive ? { backgroundColor: s.color } : {}}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <Separator />

            {/* Fields */}
            {editMode ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Deal Title</Label>
                  <Input value={draft.title || ""} onChange={e => setDraft(p => ({ ...p, title: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Contact Name</Label>
                  <Input value={draft.contactName || ""} onChange={e => setDraft(p => ({ ...p, contactName: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Value ($)</Label>
                  <Input type="number" value={draft.value || 0} onChange={e => setDraft(p => ({ ...p, value: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Source</Label>
                  <Select value={draft.source || "none"} onValueChange={v => setDraft(p => ({ ...p, source: v === "none" ? undefined : v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— None —</SelectItem>
                      {SOURCES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Assigned To</Label>
                  <Input value={draft.assignedTo || ""} onChange={e => setDraft(p => ({ ...p, assignedTo: e.target.value }))} placeholder="Name or email" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Notes</Label>
                  <Textarea value={draft.notes || ""} onChange={e => setDraft(p => ({ ...p, notes: e.target.value }))} rows={3} />
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={handleSave} disabled={saving}>{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}</Button>
                  <Button size="sm" variant="outline" onClick={() => { setDraft({ ...deal }); setEditMode(false); }}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs text-muted-foreground">Value</div>
                    <div className="font-bold text-lg text-gray-900">{fmtValue(deal.value)}</div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs text-muted-foreground">Days in Stage</div>
                    <div className="font-semibold text-gray-800">{deal.daysInStage} days</div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs text-muted-foreground">Contact</div>
                    <div className="text-sm font-medium flex items-center gap-1.5">
                      <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[9px] font-bold">
                        {initials(deal.contactName)}
                      </div>
                      {deal.contactName}
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs text-muted-foreground">Source</div>
                    <div className="text-sm">{deal.source || "—"}</div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs text-muted-foreground">Assigned To</div>
                    <div className="text-sm">{deal.assignedTo || "—"}</div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs text-muted-foreground">Created</div>
                    <div className="text-sm">{new Date(deal.createdAt).toLocaleDateString()}</div>
                  </div>
                </div>
                {deal.lostReason && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-100">
                    <div className="text-xs text-red-600 font-medium mb-1">Lost Reason</div>
                    <div className="text-sm text-red-800">{deal.lostReason}</div>
                  </div>
                )}
                {deal.notes && (
                  <>
                    <Separator />
                    <div>
                      <div className="text-xs text-muted-foreground mb-1.5">Notes</div>
                      <div className="text-sm text-gray-700 whitespace-pre-wrap bg-gray-50 rounded-lg p-3">{deal.notes}</div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

// ─── CreateDealDialog ─────────────────────────────────────────────────────────

function CreateDealDialog({ open, onClose, onSave, pipeline, defaultStage, accountId }: {
  open: boolean; onClose: () => void; onSave: (data: any) => void;
  pipeline: PipelineRecord | null; defaultStage?: string; accountId: number;
}) {
  const [form, setForm] = useState({ title: "", contactName: "", stage: defaultStage || "", value: "", source: "none", assignedTo: "", notes: "" });
  const [contactPickerOpen, setContactPickerOpen] = useState(false);
  const [contactId, setContactId] = useState<number | null>(null);
  const [contacts, setContacts] = useState<{ id: number; name: string; email: string | null; firstName: string | null; lastName: string | null }[]>([]);
  const [contactSearch, setContactSearch] = useState("");

  useEffect(() => {
    if (open) {
      setForm(f => ({ ...f, stage: defaultStage || (pipeline?.stages as PipelineStage[])?.[0]?.id || "" }));
      setContactId(null);
      setContactSearch("");
      setForm(f => ({ ...f, contactName: "" }));
      apiFetch<{ id: number; name: string; email: string | null; firstName: string | null; lastName: string | null }[]>(`/accounts/${accountId}/contacts`)
        .then(c => setContacts(c))
        .catch(() => {});
    }
  }, [open, defaultStage, pipeline, accountId]);

  const stages = pipeline ? [...(pipeline.stages as PipelineStage[])].sort((a, b) => a.order - b.order) : [];

  const filteredContacts = contacts.filter(c => {
    if (!contactSearch) return true;
    const q = contactSearch.toLowerCase();
    return c.name.toLowerCase().includes(q) || (c.email && c.email.toLowerCase().includes(q));
  });

  const selectContact = (c: { id: number; name: string }) => {
    setContactId(c.id);
    setForm(p => ({ ...p, contactName: c.name }));
    setContactPickerOpen(false);
    setContactSearch("");
  };

  const save = () => {
    if (!form.title.trim() || !form.contactName.trim()) return;
    onSave({ ...form, contactId, value: parseFloat(form.value) || 0, source: form.source === "none" ? null : form.source });
  };

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0"><SheetTitle>Add Deal</SheetTitle></SheetHeader>
        <div className="space-y-3 py-1">
          <div className="space-y-1.5">
            <Label>Deal Title <span className="text-red-500">*</span></Label>
            <Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="e.g. AC Replacement - Smith Residence" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label>Contact <span className="text-red-500">*</span></Label>
            <Popover open={contactPickerOpen} onOpenChange={setContactPickerOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between font-normal h-9 text-left">
                  <span className={form.contactName ? "text-foreground" : "text-muted-foreground"}>
                    {form.contactName || "Search or type a contact name..."}
                  </span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="p-0 w-[340px]" align="start">
                <Command shouldFilter={false}>
                  <CommandInput
                    placeholder="Search contacts..."
                    value={contactSearch}
                    onValueChange={v => {
                      setContactSearch(v);
                      setContactId(null);
                      setForm(p => ({ ...p, contactName: v }));
                    }}
                  />
                  <CommandList>
                    {filteredContacts.length === 0 && contactSearch && (
                      <CommandEmpty>
                        <div className="py-2 px-3 text-sm text-gray-500">
                          No existing contact found.
                          <button
                            className="block text-blue-600 mt-1 hover:underline"
                            onClick={() => {
                              setContactId(null);
                              setForm(p => ({ ...p, contactName: contactSearch }));
                              setContactPickerOpen(false);
                            }}
                          >
                            Create "{contactSearch}" as new contact
                          </button>
                        </div>
                      </CommandEmpty>
                    )}
                    <CommandGroup>
                      {filteredContacts.map(c => (
                        <CommandItem
                          key={c.id}
                          value={c.name}
                          onSelect={() => selectContact(c)}
                          className="cursor-pointer"
                        >
                          <Check className={`mr-2 h-4 w-4 shrink-0 ${contactId === c.id ? "opacity-100" : "opacity-0"}`} />
                          <div className="min-w-0">
                            <div className="font-medium truncate">{c.name}</div>
                            {c.email && <div className="text-xs text-gray-500 truncate">{c.email}</div>}
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            {contactId && <p className="text-xs text-green-600 flex items-center gap-1"><Check className="w-3 h-3" /> Linked to existing contact</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Stage</Label>
              <Select value={form.stage} onValueChange={v => setForm(p => ({ ...p, stage: v }))}>
                <SelectTrigger><SelectValue placeholder="Select stage" /></SelectTrigger>
                <SelectContent>
                  {stages.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Value ($)</Label>
              <Input type="number" value={form.value} onChange={e => setForm(p => ({ ...p, value: e.target.value }))} placeholder="0" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Source</Label>
              <Select value={form.source} onValueChange={v => setForm(p => ({ ...p, source: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— None —</SelectItem>
                  {SOURCES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Assigned To</Label>
              <Input value={form.assignedTo} onChange={e => setForm(p => ({ ...p, assignedTo: e.target.value }))} placeholder="Name or email" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} rows={2} placeholder="Optional notes..." />
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={!form.title.trim() || !form.contactName.trim() || !form.stage}>Add Deal</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── ManagePipelineDialog ─────────────────────────────────────────────────────

function ManagePipelineDialog({ open, onClose, onSave, existing }: {
  open: boolean; onClose: () => void; onSave: (data: any) => void; existing?: PipelineRecord | null;
}) {
  const [name, setName] = useState(existing?.name || "");
  const [stages, setStages] = useState<PipelineStage[]>(
    existing?.stages ? [...(existing.stages as PipelineStage[])].sort((a, b) => a.order - b.order)
    : [
      { id: "stage_1", name: "New Lead", color: "#6366F1", order: 0 },
      { id: "stage_2", name: "In Progress", color: "#3B82F6", order: 1 },
      { id: "stage_3", name: "Closed", color: "#10B981", order: 2 },
    ]
  );
  const [newStageName, setNewStageName] = useState("");

  useEffect(() => {
    if (open) {
      setName(existing?.name || "");
      setStages(existing?.stages ? [...(existing.stages as PipelineStage[])].sort((a, b) => a.order - b.order)
        : [
          { id: "stage_1", name: "New Lead", color: "#6366F1", order: 0 },
          { id: "stage_2", name: "In Progress", color: "#3B82F6", order: 1 },
          { id: "stage_3", name: "Closed", color: "#10B981", order: 2 },
        ]);
      setNewStageName("");
    }
  }, [open, existing?.id]);

  const addStage = () => {
    if (!newStageName.trim()) return;
    const id = `stage_${Date.now()}`;
    const color = STAGE_COLORS[stages.length % STAGE_COLORS.length];
    setStages(prev => [...prev, { id, name: newStageName.trim(), color, order: prev.length }]);
    setNewStageName("");
  };

  const removeStage = (id: string) => setStages(prev => prev.filter(s => s.id !== id).map((s, i) => ({ ...s, order: i })));
  const updateStageName = (id: string, name: string) => setStages(prev => prev.map(s => s.id === id ? { ...s, name } : s));
  const updateStageColor = (id: string, color: string) => setStages(prev => prev.map(s => s.id === id ? { ...s, color } : s));

  const save = () => {
    if (!name.trim() || stages.length === 0) return;
    onSave({ name: name.trim(), stages, isDefault: !existing });
  };

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0"><SheetTitle>{existing ? "Edit Pipeline" : "Create Pipeline"}</SheetTitle></SheetHeader>
        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label>Pipeline Name <span className="text-red-500">*</span></Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Sales Pipeline" autoFocus />
          </div>

          <div className="space-y-2">
            <Label>Stages ({stages.length})</Label>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {stages.map((stage, idx) => (
                <div key={stage.id} className="flex items-center gap-2">
                  <div className="flex items-center justify-center w-5 h-5 text-xs text-muted-foreground font-medium flex-shrink-0">{idx + 1}</div>
                  <div className="relative">
                    <input type="color" value={stage.color} onChange={e => updateStageColor(stage.id, e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer border border-gray-200 p-0.5" />
                  </div>
                  <Input value={stage.name} onChange={e => updateStageName(stage.id, e.target.value)} className="flex-1 h-8 text-sm" />
                  <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => removeStage(stage.id)} disabled={stages.length <= 1}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Input value={newStageName} onChange={e => setNewStageName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addStage()} placeholder="New stage name..." className="flex-1 h-8 text-sm" />
              <Button variant="outline" size="sm" onClick={addStage} disabled={!newStageName.trim()}>
                <Plus className="w-3.5 h-3.5 mr-1" /> Add
              </Button>
            </div>
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={!name.trim() || stages.length === 0}>
            {existing ? "Save Changes" : "Create Pipeline"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── AccountPipeline ──────────────────────────────────────────────────────────

export function AccountPipeline({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [pipelines, setPipelines] = useState<PipelineRecord[]>([]);
  const [selectedPipelineId, setSelectedPipelineId] = useState<number | null>(null);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"board" | "list">("board");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "won" | "lost">("all");

  const [showAddDeal, setShowAddDeal] = useState(false);
  const [addDealStage, setAddDealStage] = useState<string>("");
  const [showCreatePipeline, setShowCreatePipeline] = useState(false);
  const [editingPipeline, setEditingPipeline] = useState<PipelineRecord | null>(null);
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [showPipelineMenu, setShowPipelineMenu] = useState(false);

  const selectedPipeline = pipelines.find(p => p.id === selectedPipelineId) || null;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const pl = await apiFetch<PipelineRecord[]>(`/accounts/${accountId}/pipelines`);
      setPipelines(pl);
      const defaultPl = pl.find(p => p.isDefault) || pl[0];
      if (defaultPl) setSelectedPipelineId(prev => prev || defaultPl.id);
    } catch { toast({ title: "Failed to load pipelines", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [accountId]);

  const loadDeals = useCallback(async (pipelineId: number) => {
    try {
      const rows = await apiFetch<Deal[]>(`/accounts/${accountId}/opportunities?pipelineId=${pipelineId}`);
      setDeals(rows);
    } catch { toast({ title: "Failed to load deals", variant: "destructive" }); }
  }, [accountId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (selectedPipelineId) loadDeals(selectedPipelineId); }, [selectedPipelineId, loadDeals]);

  const filteredDeals = deals.filter(d => {
    if (statusFilter !== "all" && d.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return d.title.toLowerCase().includes(q) || d.contactName.toLowerCase().includes(q);
    }
    return true;
  });

  const handleDealDrop = async (dealId: number, stageId: string) => {
    const deal = deals.find(d => d.id === dealId);
    if (!deal || deal.stage === stageId) return;
    setDeals(prev => prev.map(d => d.id === dealId ? { ...d, stage: stageId } : d));
    try {
      const updated = await apiFetch<Deal>(`/accounts/${accountId}/opportunities/${dealId}`, {
        method: "PATCH", body: JSON.stringify({ stage: stageId }),
      });
      setDeals(prev => prev.map(d => d.id === dealId ? updated : d));
    } catch {
      setDeals(prev => prev.map(d => d.id === dealId ? { ...d, stage: deal.stage } : d));
      toast({ title: "Failed to move deal", variant: "destructive" });
    }
  };

  const handleAddDeal = async (data: any) => {
    try {
      const row = await apiFetch<Deal>(`/accounts/${accountId}/opportunities`, {
        method: "POST",
        body: JSON.stringify({ ...data, pipelineId: selectedPipelineId }),
      });
      setDeals(prev => [row, ...prev]);
      setShowAddDeal(false);
      toast({ title: "Deal added" });
    } catch { toast({ title: "Failed to add deal", variant: "destructive" }); }
  };

  const handleUpdateDeal = (updated: Deal) => {
    setDeals(prev => prev.map(d => d.id === updated.id ? updated : d));
    setSelectedDeal(updated);
  };

  const handleDeleteDeal = (id: number) => {
    setDeals(prev => prev.filter(d => d.id !== id));
    setSelectedDeal(null);
  };

  const handleCreatePipeline = async (data: any) => {
    try {
      const row = await apiFetch<PipelineRecord>(`/accounts/${accountId}/pipelines`, {
        method: "POST", body: JSON.stringify(data),
      });
      setPipelines(prev => [...prev, row]);
      setSelectedPipelineId(row.id);
      setShowCreatePipeline(false);
      toast({ title: "Pipeline created" });
    } catch { toast({ title: "Failed to create pipeline", variant: "destructive" }); }
  };

  const handleUpdatePipeline = async (data: any) => {
    if (!editingPipeline) return;
    try {
      const row = await apiFetch<PipelineRecord>(`/accounts/${accountId}/pipelines/${editingPipeline.id}`, {
        method: "PATCH", body: JSON.stringify(data),
      });
      setPipelines(prev => prev.map(p => p.id === row.id ? row : p));
      setEditingPipeline(null);
      toast({ title: "Pipeline updated" });
    } catch { toast({ title: "Failed to update pipeline", variant: "destructive" }); }
  };

  const handleDeletePipeline = async (pipelineId: number) => {
    try {
      await apiFetch(`/accounts/${accountId}/pipelines/${pipelineId}`, { method: "DELETE" });
      const remaining = pipelines.filter(p => p.id !== pipelineId);
      setPipelines(remaining);
      if (selectedPipelineId === pipelineId) {
        const next = remaining[0];
        setSelectedPipelineId(next?.id || null);
        if (next) loadDeals(next.id); else setDeals([]);
      }
      toast({ title: "Pipeline deleted" });
    } catch { toast({ title: "Failed to delete pipeline", variant: "destructive" }); }
  };

  const totalValue = filteredDeals.filter(d => d.status === "open").reduce((s, d) => s + d.value, 0);
  const wonValue = filteredDeals.filter(d => d.status === "won").reduce((s, d) => s + d.value, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="-m-6 flex flex-col h-[calc(100vh-56px)] bg-gray-50">
      {/* ── Top bar ─── */}
      <div className="flex items-center gap-3 px-6 py-3 bg-white border-b shrink-0">
        {/* Pipeline selector */}
        <div className="relative">
          <button
            onClick={() => setShowPipelineMenu(!showPipelineMenu)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border bg-white hover:bg-gray-50 transition-colors text-sm font-medium"
          >
            <div className="w-2 h-2 rounded-full bg-blue-500" />
            <span>{selectedPipeline?.name || "Select Pipeline"}</span>
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          </button>

          {showPipelineMenu && (
            <div className="absolute left-0 top-full mt-1 w-64 bg-white border rounded-xl shadow-lg z-50 py-1" onClick={e => e.stopPropagation()}>
              {pipelines.map(p => (
                <div key={p.id} className={`flex items-center gap-2 px-3 py-2 hover:bg-gray-50 cursor-pointer text-sm ${p.id === selectedPipelineId ? "bg-blue-50 text-blue-700" : ""}`}
                  onClick={() => { setSelectedPipelineId(p.id); setShowPipelineMenu(false); }}>
                  <span className="flex-1 truncate font-medium">{p.name}</span>
                  {p.isDefault && <Badge variant="secondary" className="text-[10px] px-1">Default</Badge>}
                  <button className="p-1 hover:bg-gray-200 rounded ml-auto"
                    onClick={e => { e.stopPropagation(); setEditingPipeline(p); setShowPipelineMenu(false); }}>
                    <Edit3 className="w-3.5 h-3.5 text-muted-foreground" />
                  </button>
                  <button className="p-1 hover:bg-red-100 rounded text-red-500"
                    onClick={e => { e.stopPropagation(); handleDeletePipeline(p.id); setShowPipelineMenu(false); }}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <Separator className="my-1" />
              <button onClick={() => { setShowCreatePipeline(true); setShowPipelineMenu(false); }}
                className="flex items-center gap-2 px-3 py-2 w-full text-sm text-blue-600 hover:bg-blue-50">
                <Plus className="w-4 h-4" /> Create Pipeline
              </button>
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="hidden sm:flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-blue-500" />{filteredDeals.filter(d => d.status === "open").length} open · {fmtValue(totalValue)}</span>
          {wonValue > 0 && <span className="flex items-center gap-1 text-green-600"><Trophy className="w-3 h-3" />{fmtValue(wonValue)} won</span>}
        </div>

        <div className="flex-1" />

        {/* Status filter */}
        <Select value={statusFilter} onValueChange={v => setStatusFilter(v as any)}>
          <SelectTrigger className="w-28 h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="won">Won</SelectItem>
            <SelectItem value="lost">Lost</SelectItem>
          </SelectContent>
        </Select>

        {/* Search */}
        <div className="relative w-48">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search deals…" className="pl-8 h-8 text-sm" />
        </div>

        {/* View toggle */}
        <div className="flex items-center bg-gray-100 rounded-lg p-0.5">
          <button onClick={() => setView("board")} className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 transition-all ${view === "board" ? "bg-white shadow-sm text-gray-800" : "text-gray-500"}`}>
            <LayoutGrid className="w-3.5 h-3.5" /> Board
          </button>
          <button onClick={() => setView("list")} className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 transition-all ${view === "list" ? "bg-white shadow-sm text-gray-800" : "text-gray-500"}`}>
            <List className="w-3.5 h-3.5" /> List
          </button>
        </div>

        <Button size="sm" className="gap-1.5 h-8 text-sm" onClick={() => { setAddDealStage(""); setShowAddDeal(true); }}>
          <Plus className="w-4 h-4" /> Add Deal
        </Button>
      </div>

      {/* ── Main content ─── */}
      {pipelines.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-6">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center">
            <TrendingUp className="w-8 h-8 text-blue-500" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">No Pipelines Yet</h2>
            <p className="text-muted-foreground text-sm mt-1">Create your first pipeline to start tracking deals.</p>
          </div>
          <Button className="gap-2" onClick={() => setShowCreatePipeline(true)}>
            <Plus className="w-4 h-4" /> Create Pipeline
          </Button>
        </div>
      ) : selectedPipeline ? (
        <div className="flex-1 overflow-hidden pt-3">
          {view === "board" ? (
            <KanbanBoard
              pipeline={selectedPipeline}
              deals={filteredDeals}
              onDealDrop={handleDealDrop}
              onDealClick={deal => setSelectedDeal(deal)}
              onAddDeal={stageId => { setAddDealStage(stageId); setShowAddDeal(true); }}
            />
          ) : (
            <ListView
              pipeline={selectedPipeline}
              deals={filteredDeals}
              onDealClick={deal => setSelectedDeal(deal)}
            />
          )}
        </div>
      ) : null}

      {/* Close menu on outside click */}
      {showPipelineMenu && <div className="fixed inset-0 z-40" onClick={() => setShowPipelineMenu(false)} />}

      {/* Dialogs */}
      <CreateDealDialog
        open={showAddDeal}
        onClose={() => setShowAddDeal(false)}
        onSave={handleAddDeal}
        pipeline={selectedPipeline}
        defaultStage={addDealStage}
        accountId={accountId}
      />
      <ManagePipelineDialog
        open={showCreatePipeline}
        onClose={() => setShowCreatePipeline(false)}
        onSave={handleCreatePipeline}
      />
      <ManagePipelineDialog
        open={!!editingPipeline}
        onClose={() => setEditingPipeline(null)}
        onSave={handleUpdatePipeline}
        existing={editingPipeline}
      />
      <DealSheet
        deal={selectedDeal}
        pipeline={selectedPipeline}
        open={!!selectedDeal}
        onClose={() => setSelectedDeal(null)}
        onUpdate={handleUpdateDeal}
        onDelete={handleDeleteDeal}
      />
    </div>
  );
}
