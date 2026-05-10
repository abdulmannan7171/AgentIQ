import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Plus, Search, LayoutGrid, List, ChevronDown, Trash2, Edit3,
  DollarSign, User, Calendar, Tag, Clock, Trophy, XCircle,
  RotateCcw, Settings, MoreHorizontal, ArrowRight,
  Loader2, Building, PhoneCall, Globe, Users, TrendingUp,
  ChevronsUpDown, Check, Filter, SlidersHorizontal, Eye,
  ArrowUpDown, Download, Upload, RefreshCw, Zap, Target,
  PieChart, BarChart3, Percent,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    headers: { "Content-Type": "application/json", ...opts?.headers },
    credentials: "include",
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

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
interface Contact { id: number; name: string; email?: string; phone?: string; }

const STAGE_COLORS = [
  "#6366F1","#3B82F6","#06B6D4","#10B981","#F59E0B",
  "#F97316","#EF4444","#EC4899","#8B5CF6","#84CC16",
];
const SOURCES = ["Website","Referral","Google Ads","Facebook","Direct","Cold Call","Email","Partner","Other"];

function fmtValue(v: number) {
  if (v >= 1_000_000) return `$${(v/1_000_000).toFixed(1)}M`;
  if (v >= 1000) return `$${(v/1000).toFixed(v%1000===0?0:1)}k`;
  return `$${v.toLocaleString()}`;
}

function statusBadge(status: string) {
  if (status === "won") return <Badge className="bg-green-100 text-green-700 border-green-200 text-[10px] px-1.5 py-0 gap-0.5 font-medium"><Trophy className="w-2.5 h-2.5" /> Won</Badge>;
  if (status === "lost") return <Badge className="bg-red-100 text-red-700 border-red-200 text-[10px] px-1.5 py-0 gap-0.5 font-medium"><XCircle className="w-2.5 h-2.5" /> Lost</Badge>;
  return <Badge className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] px-1.5 py-0 font-medium">Open</Badge>;
}

function initials(name: string) {
  return name.split(" ").map(n=>n[0]).join("").substring(0,2).toUpperCase();
}

function DealCard({ deal, onDragStart, onClick }: { deal: Deal; onDragStart: (id: number) => void; onClick: () => void }) {
  return (
    <div
      draggable
      onDragStart={() => onDragStart(deal.id)}
      onClick={onClick}
      className={`bg-white rounded-xl border shadow-sm cursor-pointer hover:shadow-md transition-all select-none group ${deal.status==="won"?"border-green-200 bg-green-50/30":deal.status==="lost"?"border-red-200 bg-red-50/20 opacity-80":"border-gray-200 hover:border-blue-200"}`}
    >
      <div className="p-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="font-medium text-sm leading-snug line-clamp-2 text-gray-900 flex-1">{deal.title}</div>
          <div className="text-sm font-bold text-gray-800 whitespace-nowrap shrink-0">{fmtValue(deal.value)}</div>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[9px] font-bold flex-shrink-0">{initials(deal.contactName)}</div>
          <span className="truncate">{deal.contactName}</span>
        </div>
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-2">
            {statusBadge(deal.status)}
            {deal.source && <span className="text-[10px] text-gray-400">{deal.source}</span>}
          </div>
          <div className="flex items-center gap-2 text-[10px] text-gray-400">
            <Clock className="w-2.5 h-2.5" />{deal.daysInStage}d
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

function PipelineConfigurator({ pipeline, onSave, onClose }: {
  pipeline: PipelineRecord | null;
  onSave: (name: string, stages: Omit<PipelineStage,"order">[]) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(pipeline?.name ?? "New Pipeline");
  const [stages, setStages] = useState<Array<{id:string;name:string;color:string}>>(
    pipeline?.stages.map(s=>({id:s.id,name:s.name,color:s.color})) ??
    [{id:"s1",name:"Lead",color:"#6366F1"},{id:"s2",name:"Qualified",color:"#3B82F6"},{id:"s3",name:"Proposal",color:"#10B981"},{id:"s4",name:"Negotiation",color:"#F59E0B"},{id:"s5",name:"Closed Won",color:"#22C55E"}]
  );

  const addStage = () => {
    const idx = stages.length % STAGE_COLORS.length;
    setStages(prev => [...prev, {id:`s${Date.now()}`,name:"New Stage",color:STAGE_COLORS[idx]}]);
  };
  const updateStage = (i: number, key: "name"|"color", val: string) => {
    setStages(prev => prev.map((s,j)=>j===i?{...s,[key]:val}:s));
  };
  const removeStage = (i: number) => setStages(prev=>prev.filter((_,j)=>j!==i));

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent className="w-[540px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0"><SheetTitle>{pipeline?"Edit Pipeline":"Create Pipeline"}</SheetTitle></SheetHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label>Pipeline Name</Label>
            <Input value={name} onChange={e=>setName(e.target.value)} className="mt-1" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Stages</Label>
              <Button size="sm" variant="outline" onClick={addStage}><Plus className="w-3 h-3 mr-1" />Add Stage</Button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {stages.map((s,i)=>(
                <div key={s.id} className="flex items-center gap-2">
                  <input type="color" value={s.color} onChange={e=>updateStage(i,"color",e.target.value)} className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent" />
                  <Input value={s.name} onChange={e=>updateStage(i,"name",e.target.value)} className="flex-1 h-8 text-sm" />
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-gray-400 hover:text-red-500" onClick={()=>removeStage(i)}><Trash2 className="w-3.5 h-3.5"/></Button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={()=>onSave(name, stages)}>Save Pipeline</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DealSheet({ deal, accountId, pipelines, onClose, onSave, onDelete }: {
  deal: Deal | null;
  accountId: number;
  pipelines: PipelineRecord[];
  onClose: () => void;
  onSave: (data: Partial<Deal>) => void;
  onDelete: (id: number) => void;
}) {
  const [form, setForm] = useState<Partial<Deal>>(deal ?? {
    title:"",contactName:"",value:0,stage:"",status:"open",source:"",assignedTo:"",notes:"",
  });
  const [contactSearch, setContactSearch] = useState("");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactOpen, setContactOpen] = useState(false);
  const { toast } = useToast();

  const pipeline = pipelines.find(p=>p.id === (deal?.pipelineId ?? pipelines[0]?.id));
  const stages = pipeline?.stages ?? [];

  useEffect(()=>{
    if (contactSearch.length < 2) { setContacts([]); return; }
    apiFetch<Contact[]>(`/contacts?accountId=${accountId}&search=${encodeURIComponent(contactSearch)}&limit=10`)
      .then(setContacts).catch(()=>{});
  },[contactSearch, accountId]);

  const update = (k: keyof Deal, v: any) => setForm(f=>({...f,[k]:v}));

  const handleSave = () => {
    if (!form.title?.trim()) { toast({title:"Title required",variant:"destructive"}); return; }
    onSave(form);
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent className="w-[540px] overflow-y-auto p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50">
          <SheetTitle>{deal ? "Edit Opportunity" : "New Opportunity"}</SheetTitle>
        </SheetHeader>
        <div className="p-6 space-y-5">
          <div>
            <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Opportunity Name *</Label>
            <Input className="mt-1" placeholder="e.g. HVAC Installation - Smith Residence" value={form.title??""} onChange={e=>update("title",e.target.value)} />
          </div>
          <div>
            <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Contact</Label>
            <Popover open={contactOpen} onOpenChange={setContactOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full mt-1 justify-between font-normal">
                  {form.contactName || "Search contacts..."}
                  <ChevronsUpDown className="w-4 h-4 text-gray-400" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[400px] p-0">
                <Command>
                  <CommandInput placeholder="Search by name, email..." value={contactSearch} onValueChange={setContactSearch} />
                  <CommandList>
                    <CommandEmpty>No contacts found.</CommandEmpty>
                    <CommandGroup>
                      {contacts.map(c=>(
                        <CommandItem key={c.id} value={c.name} onSelect={()=>{ update("contactName",c.name); update("contactId",c.id); setContactOpen(false); }}>
                          <Check className={cn("w-4 h-4 mr-2",form.contactId===c.id?"opacity-100":"opacity-0")} />
                          <div>
                            <div className="font-medium text-sm">{c.name}</div>
                            {c.email && <div className="text-xs text-gray-400">{c.email}</div>}
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Value</Label>
              <div className="relative mt-1">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                <Input className="pl-7" type="number" value={form.value??0} onChange={e=>update("value",parseFloat(e.target.value)||0)} />
              </div>
            </div>
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</Label>
              <Select value={form.status??"open"} onValueChange={v=>update("status",v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="won">Won</SelectItem>
                  <SelectItem value="lost">Lost</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Pipeline Stage</Label>
            <Select value={form.stage??""} onValueChange={v=>update("stage",v)}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Select stage" /></SelectTrigger>
              <SelectContent>
                {stages.map(s=>(
                  <SelectItem key={s.id} value={s.id}>
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{backgroundColor:s.color}} />
                      {s.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Lead Source</Label>
              <Select value={form.source||"none"} onValueChange={v=>update("source",v==="none"?"":v)}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select source" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {SOURCES.map(s=><SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Assigned To</Label>
              <Input className="mt-1" placeholder="User name or email" value={form.assignedTo??""} onChange={e=>update("assignedTo",e.target.value)} />
            </div>
          </div>
          {form.status==="lost" && (
            <div>
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Lost Reason</Label>
              <Textarea className="mt-1 resize-none" rows={2} placeholder="Why was this deal lost?" value={form.lostReason??""} onChange={e=>update("lostReason",e.target.value)} />
            </div>
          )}
          <div>
            <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Notes</Label>
            <Textarea className="mt-1 resize-none" rows={3} placeholder="Additional notes..." value={form.notes??""} onChange={e=>update("notes",e.target.value)} />
          </div>
        </div>
        <div className="px-6 pb-6 flex items-center justify-between gap-2 border-t pt-4">
          {deal && (
            <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-700 hover:bg-red-50" onClick={()=>{onDelete(deal.id);onClose();}}>
              <Trash2 className="w-4 h-4 mr-1.5" />Delete
            </Button>
          )}
          <div className="flex gap-2 ml-auto">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={handleSave}>{deal?"Save Changes":"Create Opportunity"}</Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function AccountOpportunities({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [pipelines, setPipelines] = useState<PipelineRecord[]>([]);
  const [activePipeline, setActivePipeline] = useState<number|null>(null);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"kanban"|"list">("kanban");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all"|"open"|"won"|"lost">("all");
  const [sortField, setSortField] = useState<"value"|"daysInStage"|"createdAt">("createdAt");
  const [dragId, setDragId] = useState<number|null>(null);
  const [dragOver, setDragOver] = useState<string|null>(null);
  const [editPipeline, setEditPipeline] = useState<PipelineRecord|null|"new">(null);
  const [dealSheet, setDealSheet] = useState<Deal|null|"new">(null);
  const [showStats, setShowStats] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pls, dls] = await Promise.all([
        apiFetch<PipelineRecord[]>(`/pipeline?accountId=${accountId}`),
        apiFetch<Deal[]>(`/pipeline/deals?accountId=${accountId}`),
      ]);
      setPipelines(pls);
      setDeals(dls);
      if (!activePipeline && pls.length) setActivePipeline(pls.find(p=>p.isDefault)?.id ?? pls[0].id);
    } catch {
      toast({title:"Failed to load",variant:"destructive"});
    } finally { setLoading(false); }
  }, [accountId]);

  useEffect(()=>{ load(); },[load]);

  const pipeline = pipelines.find(p=>p.id===activePipeline);
  const stages = pipeline?.stages.slice().sort((a,b)=>a.order-b.order) ?? [];

  const filteredDeals = deals.filter(d => {
    if (d.pipelineId !== activePipeline) return false;
    if (filterStatus !== "all" && d.status !== filterStatus) return false;
    if (search && !`${d.title} ${d.contactName}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const dealsByStage = (stageId: string) => filteredDeals.filter(d=>d.stage===stageId).sort((a,b)=>{
    if (sortField==="value") return b.value-a.value;
    if (sortField==="daysInStage") return b.daysInStage-a.daysInStage;
    return new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime();
  });

  const stageValue = (stageId: string) => dealsByStage(stageId).reduce((s,d)=>s+(d.status==="open"?d.value:0),0);
  const totalOpenValue = filteredDeals.filter(d=>d.status==="open").reduce((s,d)=>s+d.value,0);
  const wonValue = filteredDeals.filter(d=>d.status==="won").reduce((s,d)=>s+d.value,0);
  const wonCount = filteredDeals.filter(d=>d.status==="won").length;
  const openCount = filteredDeals.filter(d=>d.status==="open").length;
  const convRate = filteredDeals.length ? Math.round(wonCount/filteredDeals.length*100) : 0;

  const handleDrop = async (stageId: string) => {
    if (!dragId) return;
    const deal = deals.find(d=>d.id===dragId);
    if (!deal || deal.stage===stageId) { setDragId(null); setDragOver(null); return; }
    try {
      await apiFetch(`/pipeline/deals/${dragId}`,{method:"PATCH",body:JSON.stringify({stage:stageId})});
      setDeals(prev=>prev.map(d=>d.id===dragId?{...d,stage:stageId,daysInStage:0}:d));
    } catch { toast({title:"Failed to move deal",variant:"destructive"}); }
    setDragId(null); setDragOver(null);
  };

  const saveDeal = async (data: Partial<Deal>) => {
    try {
      if (dealSheet && dealSheet !== "new" && (dealSheet as Deal).id) {
        const updated = await apiFetch<Deal>(`/pipeline/deals/${(dealSheet as Deal).id}`,{method:"PATCH",body:JSON.stringify(data)});
        setDeals(prev=>prev.map(d=>d.id===updated.id?updated:d));
        toast({title:"Opportunity updated"});
      } else {
        const created = await apiFetch<Deal>(`/pipeline/deals`,{method:"POST",body:JSON.stringify({...data,accountId,pipelineId:activePipeline,tags:[]})});
        setDeals(prev=>[created,...prev]);
        toast({title:"Opportunity created"});
      }
      setDealSheet(null);
    } catch { toast({title:"Failed to save",variant:"destructive"}); }
  };

  const deleteDeal = async (id: number) => {
    try {
      await apiFetch(`/pipeline/deals/${id}`,{method:"DELETE"});
      setDeals(prev=>prev.filter(d=>d.id!==id));
      toast({title:"Opportunity deleted"});
    } catch { toast({title:"Failed to delete",variant:"destructive"}); }
  };

  const savePipeline = async (name: string, stages: Omit<PipelineStage,"order">[]) => {
    try {
      const stagesWithOrder = stages.map((s,i)=>({...s,order:i}));
      if (editPipeline && editPipeline !== "new") {
        const updated = await apiFetch<PipelineRecord>(`/pipeline/${(editPipeline as PipelineRecord).id}`,{method:"PATCH",body:JSON.stringify({name,stages:stagesWithOrder})});
        setPipelines(prev=>prev.map(p=>p.id===updated.id?updated:p));
        toast({title:"Pipeline updated"});
      } else {
        const created = await apiFetch<PipelineRecord>(`/pipeline`,{method:"POST",body:JSON.stringify({name,stages:stagesWithOrder,accountId,isDefault:pipelines.length===0})});
        setPipelines(prev=>[...prev,created]);
        setActivePipeline(created.id);
        toast({title:"Pipeline created"});
      }
      setEditPipeline(null);
    } catch { toast({title:"Failed to save pipeline",variant:"destructive"}); }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b bg-white shrink-0">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-gray-900">Opportunities</h1>
          <Select value={String(activePipeline??"")} onValueChange={v=>setActivePipeline(Number(v))}>
            <SelectTrigger className="h-8 text-sm border-gray-200 bg-gray-50 font-medium w-48">
              <SelectValue placeholder="Select pipeline" />
            </SelectTrigger>
            <SelectContent>
              {pipelines.map(p=><SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-400"><Settings className="w-4 h-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={()=>setEditPipeline(pipeline??null)}><Edit3 className="w-4 h-4 mr-2"/>Edit Pipeline</DropdownMenuItem>
              <DropdownMenuItem onClick={()=>setEditPipeline("new")}><Plus className="w-4 h-4 mr-2"/>New Pipeline</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <Input className="pl-8 h-8 w-56 text-sm" placeholder="Search opportunities..." value={search} onChange={e=>setSearch(e.target.value)} />
          </div>
          <Select value={filterStatus} onValueChange={v=>setFilterStatus(v as any)}>
            <SelectTrigger className="h-8 text-sm w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="won">Won</SelectItem>
              <SelectItem value="lost">Lost</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortField} onValueChange={v=>setSortField(v as any)}>
            <SelectTrigger className="h-8 text-sm w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt">Latest First</SelectItem>
              <SelectItem value="value">Highest Value</SelectItem>
              <SelectItem value="daysInStage">Days in Stage</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex border rounded-lg overflow-hidden">
            <button onClick={()=>setView("kanban")} className={cn("px-3 py-1.5 text-sm flex items-center gap-1.5 transition-colors",view==="kanban"?"bg-gray-900 text-white":"text-gray-500 hover:bg-gray-50")}>
              <LayoutGrid className="w-3.5 h-3.5" />Board
            </button>
            <button onClick={()=>setView("list")} className={cn("px-3 py-1.5 text-sm flex items-center gap-1.5 transition-colors",view==="list"?"bg-gray-900 text-white":"text-gray-500 hover:bg-gray-50")}>
              <List className="w-3.5 h-3.5" />List
            </button>
          </div>
          <Button size="sm" onClick={()=>setDealSheet("new")} className="h-8">
            <Plus className="w-4 h-4 mr-1.5" />New
          </Button>
        </div>
      </div>

      {/* Stats Bar */}
      {showStats && (
        <div className="flex items-center gap-6 px-6 py-3 bg-gray-50 border-b text-sm shrink-0">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-blue-500" />
            <span className="text-gray-500">Pipeline Value:</span>
            <span className="font-bold text-gray-900">{fmtValue(totalOpenValue)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-green-500" />
            <span className="text-gray-500">Won:</span>
            <span className="font-bold text-green-700">{fmtValue(wonValue)} ({wonCount})</span>
          </div>
          <div className="flex items-center gap-2">
            <Percent className="w-4 h-4 text-violet-500" />
            <span className="text-gray-500">Conversion:</span>
            <span className="font-bold text-gray-900">{convRate}%</span>
          </div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-orange-500" />
            <span className="text-gray-500">Open Deals:</span>
            <span className="font-bold text-gray-900">{openCount}</span>
          </div>
        </div>
      )}

      {/* Content */}
      {!pipeline ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center">
            <TrendingUp className="w-8 h-8 text-gray-400" />
          </div>
          <div>
            <p className="font-semibold text-gray-700">No pipelines yet</p>
            <p className="text-sm text-gray-500 mt-1">Create your first pipeline to start tracking opportunities</p>
          </div>
          <Button onClick={()=>setEditPipeline("new")}><Plus className="w-4 h-4 mr-2"/>Create Pipeline</Button>
        </div>
      ) : view === "kanban" ? (
        <div className="flex-1 overflow-x-auto p-6">
          <div className="flex gap-4 h-full" style={{minWidth:`${stages.length*280+40}px`}}>
            {stages.map(stage=>{
              const stageDeals = dealsByStage(stage.id);
              const val = stageValue(stage.id);
              const isDragTarget = dragOver===stage.id;
              return (
                <div
                  key={stage.id}
                  className={cn("flex flex-col w-64 rounded-2xl transition-all",isDragTarget?"bg-blue-50 ring-2 ring-blue-400":"bg-gray-50/80")}
                  onDragOver={e=>{e.preventDefault();setDragOver(stage.id);}}
                  onDragLeave={()=>setDragOver(null)}
                  onDrop={()=>handleDrop(stage.id)}
                >
                  <div className="flex items-center justify-between px-3.5 py-3 border-b border-gray-200">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{backgroundColor:stage.color}} />
                      <span className="font-semibold text-sm text-gray-800">{stage.name}</span>
                      <span className="text-xs text-gray-400 bg-white border border-gray-200 rounded-full px-1.5 py-0.5 font-medium">{stageDeals.length}</span>
                    </div>
                    <span className="text-xs font-semibold text-gray-500">{fmtValue(val)}</span>
                  </div>
                  <div className="flex-1 p-2 space-y-2 overflow-y-auto min-h-[200px]">
                    {stageDeals.map(deal=>(
                      <DealCard key={deal.id} deal={deal} onDragStart={id=>{setDragId(id);}} onClick={()=>setDealSheet(deal)} />
                    ))}
                    {stageDeals.length===0 && (
                      <div className="flex items-center justify-center h-20 text-xs text-gray-400">Drop here</div>
                    )}
                  </div>
                  <div className="p-2 border-t border-gray-200">
                    <button
                      onClick={()=>setDealSheet("new")}
                      className="w-full flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-700 py-1.5 px-2 rounded-lg hover:bg-white transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />Add opportunity
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/50">
                  <th className="text-left font-semibold text-gray-500 px-4 py-3 text-xs uppercase tracking-wide">Opportunity</th>
                  <th className="text-left font-semibold text-gray-500 px-4 py-3 text-xs uppercase tracking-wide">Contact</th>
                  <th className="text-left font-semibold text-gray-500 px-4 py-3 text-xs uppercase tracking-wide">Stage</th>
                  <th className="text-right font-semibold text-gray-500 px-4 py-3 text-xs uppercase tracking-wide">Value</th>
                  <th className="text-left font-semibold text-gray-500 px-4 py-3 text-xs uppercase tracking-wide">Status</th>
                  <th className="text-left font-semibold text-gray-500 px-4 py-3 text-xs uppercase tracking-wide">Source</th>
                  <th className="text-right font-semibold text-gray-500 px-4 py-3 text-xs uppercase tracking-wide"></th>
                </tr>
              </thead>
              <tbody>
                {filteredDeals.length===0 && (
                  <tr><td colSpan={7} className="text-center py-12 text-gray-400">No opportunities found</td></tr>
                )}
                {filteredDeals.map(deal=>{
                  const stage = stages.find(s=>s.id===deal.stage);
                  return (
                    <tr key={deal.id} className="border-b border-gray-50 hover:bg-gray-50/50 cursor-pointer" onClick={()=>setDealSheet(deal)}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">{deal.title}</div>
                        <div className="text-xs text-gray-400">{deal.daysInStage}d in stage</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[9px] font-bold">{initials(deal.contactName)}</div>
                          <span className="text-gray-700">{deal.contactName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {stage && (
                          <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full" style={{backgroundColor:stage.color}} />
                            <span className="text-gray-600 text-xs">{stage.name}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-gray-800">{fmtValue(deal.value)}</td>
                      <td className="px-4 py-3">{statusBadge(deal.status)}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{deal.source||"—"}</td>
                      <td className="px-4 py-3 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={e=>e.stopPropagation()}>
                            <Button variant="ghost" size="icon" className="h-7 w-7"><MoreHorizontal className="w-4 h-4"/></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={e=>{e.stopPropagation();setDealSheet(deal);}}>Edit</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-red-600" onClick={e=>{e.stopPropagation();deleteDeal(deal.id);}}>Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals */}
      {editPipeline !== null && (
        <PipelineConfigurator
          pipeline={editPipeline==="new"?null:editPipeline}
          onSave={savePipeline}
          onClose={()=>setEditPipeline(null)}
        />
      )}
      {dealSheet !== null && (
        <DealSheet
          deal={dealSheet==="new"?null:dealSheet as Deal}
          accountId={accountId}
          pipelines={pipelines}
          onClose={()=>setDealSheet(null)}
          onSave={saveDeal}
          onDelete={deleteDeal}
        />
      )}
    </div>
  );
}