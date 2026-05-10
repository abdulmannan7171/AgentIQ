import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Plus, Search, MoreHorizontal, Trash2, Edit3, Copy,
  ExternalLink, Eye, TrendingUp, Users, BarChart3,
  Globe, Layers, ArrowRight, Zap, MousePointer,
  LayoutTemplate, ChevronRight, Settings, RefreshCw,
  CheckCircle2, Clock, Play, Pause,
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

interface FunnelStep {
  id: string;
  name: string;
  type: "landing" | "optin" | "sales" | "upsell" | "downsell" | "thankyou" | "webinar";
  path: string;
  visits: number;
  optins: number;
  revenue: number;
}

interface Funnel {
  id: number;
  accountId: number;
  name: string;
  description: string;
  domain?: string;
  status: "draft" | "active" | "archived";
  steps: FunnelStep[];
  totalVisits: number;
  totalOptins: number;
  totalRevenue: number;
  conversionRate: number;
  createdAt: string;
  updatedAt: string;
}

const STEP_TYPES = [
  { id: "landing", label: "Landing Page", icon: Globe, color: "text-blue-600 bg-blue-50 border-blue-200" },
  { id: "optin", label: "Opt-In Page", icon: Users, color: "text-green-600 bg-green-50 border-green-200" },
  { id: "sales", label: "Sales Page", icon: BarChart3, color: "text-violet-600 bg-violet-50 border-violet-200" },
  { id: "upsell", label: "Upsell Page", icon: TrendingUp, color: "text-orange-600 bg-orange-50 border-orange-200" },
  { id: "downsell", label: "Downsell Page", icon: ChevronRight, color: "text-amber-600 bg-amber-50 border-amber-200" },
  { id: "thankyou", label: "Thank You Page", icon: CheckCircle2, color: "text-teal-600 bg-teal-50 border-teal-200" },
  { id: "webinar", label: "Webinar Page", icon: Play, color: "text-pink-600 bg-pink-50 border-pink-200" },
];

const FUNNEL_TEMPLATES = [
  { id: "lead_gen", name: "Lead Generation", description: "Capture leads with an opt-in and thank you page", steps: ["landing","optin","thankyou"], color: "from-blue-500 to-cyan-500" },
  { id: "sales", name: "Sales Funnel", description: "Full sales flow with upsell opportunities", steps: ["landing","sales","upsell","thankyou"], color: "from-violet-500 to-purple-600" },
  { id: "webinar", name: "Webinar Funnel", description: "Drive registrations to your webinar", steps: ["landing","optin","webinar","thankyou"], color: "from-orange-500 to-pink-500" },
  { id: "blank", name: "Blank Funnel", description: "Start from scratch and build your own", steps: [], color: "from-gray-400 to-gray-500" },
];

function StepNode({ step, index, total }: { step: FunnelStep; index: number; total: number }) {
  const typeConf = STEP_TYPES.find(t=>t.id===step.type) ?? STEP_TYPES[0];
  const Icon = typeConf.icon;
  const convRate = step.visits > 0 ? Math.round(step.optins/step.visits*100) : 0;

  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-col items-center">
        <div className={cn("w-12 h-12 rounded-xl border-2 flex items-center justify-center cursor-pointer hover:shadow-md transition-shadow", typeConf.color)}>
          <Icon className="w-5 h-5" />
        </div>
        {index < total-1 && <div className="w-0.5 h-6 bg-gray-200 mt-1" />}
      </div>
      <div className="flex-1 bg-white border border-gray-200 rounded-xl p-3 hover:shadow-sm transition-shadow cursor-pointer min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-semibold text-sm text-gray-900 truncate">{step.name}</div>
            <div className="text-xs text-gray-400 mt-0.5">/{step.path}</div>
          </div>
          <Badge className={cn("text-[10px] border shrink-0", typeConf.color)}>{typeConf.label}</Badge>
        </div>
        <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
          <span className="flex items-center gap-1"><Eye className="w-3 h-3" />{step.visits.toLocaleString()} visits</span>
          <span className="flex items-center gap-1"><MousePointer className="w-3 h-3" />{convRate}% conv.</span>
          {step.revenue > 0 && <span className="text-green-600 font-medium">${step.revenue.toLocaleString()}</span>}
        </div>
      </div>
    </div>
  );
}

function FunnelCard({ funnel, onEdit, onDelete, onDuplicate }: {
  funnel: Funnel;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl hover:shadow-md transition-all overflow-hidden group">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-bold text-gray-900 truncate">{funnel.name}</h3>
              <Badge className={cn("text-[10px] border", funnel.status==="active"?"bg-green-50 text-green-700 border-green-200":funnel.status==="draft"?"bg-amber-50 text-amber-700 border-amber-200":"bg-gray-100 text-gray-500 border-gray-200")}>
                {funnel.status}
              </Badge>
            </div>
            {funnel.description && <p className="text-sm text-gray-500 line-clamp-1">{funnel.description}</p>}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}><Edit3 className="w-4 h-4 mr-2"/>Edit Funnel</DropdownMenuItem>
              <DropdownMenuItem onClick={onDuplicate}><Copy className="w-4 h-4 mr-2"/>Duplicate</DropdownMenuItem>
              <DropdownMenuItem><ExternalLink className="w-4 h-4 mr-2"/>View Live</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-red-600" onClick={onDelete}><Trash2 className="w-4 h-4 mr-2"/>Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mt-4 p-3 bg-gray-50 rounded-xl">
          <div className="text-center">
            <div className="text-lg font-bold text-gray-900">{funnel.totalVisits.toLocaleString()}</div>
            <div className="text-xs text-gray-400">Visitors</div>
          </div>
          <div className="text-center border-x border-gray-200">
            <div className="text-lg font-bold text-blue-600">{funnel.conversionRate}%</div>
            <div className="text-xs text-gray-400">Conversion</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-green-600">${funnel.totalRevenue.toLocaleString()}</div>
            <div className="text-xs text-gray-400">Revenue</div>
          </div>
        </div>

        {/* Steps preview */}
        <div className="mt-4 flex items-center gap-1.5">
          {funnel.steps.slice(0,5).map((step,i)=>{
            const typeConf = STEP_TYPES.find(t=>t.id===step.type) ?? STEP_TYPES[0];
            const Icon = typeConf.icon;
            return (
              <div key={step.id} className="flex items-center gap-1">
                <div className={cn("w-7 h-7 rounded-lg border flex items-center justify-center", typeConf.color)}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
                {i < Math.min(funnel.steps.length,5)-1 && <ArrowRight className="w-3 h-3 text-gray-300" />}
              </div>
            );
          })}
          {funnel.steps.length > 5 && <span className="text-xs text-gray-400">+{funnel.steps.length-5} more</span>}
          <span className="ml-auto text-xs text-gray-400">{funnel.steps.length} step{funnel.steps.length!==1?"s":""}</span>
        </div>
      </div>
      <div className="border-t border-gray-100 px-5 py-2.5 flex items-center justify-between bg-gray-50/50">
        <span className="text-xs text-gray-400">{funnel.domain || "No domain configured"}</span>
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onEdit}>
          <Settings className="w-3 h-3 mr-1" />Edit Steps
        </Button>
      </div>
    </div>
  );
}

// Mock data generator
function mockFunnels(accountId: number): Funnel[] {
  return [
    {
      id: 1, accountId, name: "Lead Gen — Summer Promo", description: "Capture leads for the summer promotion campaign",
      domain: "leads.mysite.com", status: "active",
      steps: [
        {id:"s1",name:"Landing Page",type:"landing",path:"",visits:2840,optins:0,revenue:0},
        {id:"s2",name:"Opt-In Form",type:"optin",path:"optin",visits:1920,optins:768,revenue:0},
        {id:"s3",name:"Thank You",type:"thankyou",path:"thank-you",visits:768,optins:0,revenue:0},
      ],
      totalVisits:2840, totalOptins:768, totalRevenue:0, conversionRate:27, createdAt:"2025-01-10T00:00:00Z", updatedAt:"2025-01-20T00:00:00Z"
    },
    {
      id: 2, accountId, name: "High-Ticket Sales Funnel", description: "Full-price service package with upsell",
      domain: "offer.mysite.com", status: "active",
      steps: [
        {id:"s1",name:"VSL Page",type:"landing",path:"",visits:1200,optins:0,revenue:0},
        {id:"s2",name:"Sales Page",type:"sales",path:"offer",visits:680,optins:240,revenue:24000},
        {id:"s3",name:"Upsell — Premium",type:"upsell",path:"upsell",visits:240,optins:72,revenue:14400},
        {id:"s4",name:"Thank You",type:"thankyou",path:"thanks",visits:240,optins:0,revenue:0},
      ],
      totalVisits:1200, totalOptins:240, totalRevenue:38400, conversionRate:20, createdAt:"2024-12-01T00:00:00Z", updatedAt:"2025-01-15T00:00:00Z"
    },
    {
      id: 3, accountId, name: "Webinar Registration", description: "Free webinar sign-up funnel",
      domain: undefined, status: "draft",
      steps: [
        {id:"s1",name:"Registration Page",type:"landing",path:"",visits:0,optins:0,revenue:0},
        {id:"s2",name:"Confirm Email",type:"optin",path:"confirm",visits:0,optins:0,revenue:0},
        {id:"s3",name:"Webinar Room",type:"webinar",path:"webinar",visits:0,optins:0,revenue:0},
      ],
      totalVisits:0, totalOptins:0, totalRevenue:0, conversionRate:0, createdAt:"2025-01-22T00:00:00Z", updatedAt:"2025-01-22T00:00:00Z"
    },
  ];
}

export function AccountFunnels({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [funnels, setFunnels] = useState<Funnel[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all"|"active"|"draft">("all");
  const [showCreate, setShowCreate] = useState(false);
  const [editFunnel, setEditFunnel] = useState<Funnel|null>(null);
  const [newFunnelName, setNewFunnelName] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("lead_gen");
  const [creating, setCreating] = useState(false);

  useEffect(()=>{
    setTimeout(()=>{ setFunnels(mockFunnels(accountId)); setLoading(false); }, 400);
  },[accountId]);

  const filtered = funnels.filter(f=>{
    if (filterStatus!=="all" && f.status!==filterStatus) return false;
    if (search && !f.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const handleCreate = () => {
    if (!newFunnelName.trim()) { toast({title:"Name required",variant:"destructive"}); return; }
    setCreating(true);
    const tmpl = FUNNEL_TEMPLATES.find(t=>t.id===selectedTemplate)!;
    setTimeout(()=>{
      const newFunnel: Funnel = {
        id: Date.now(), accountId, name: newFunnelName, description: "", status: "draft",
        steps: tmpl.steps.map((type,i)=>({
          id:`s${i+1}`, name: STEP_TYPES.find(t=>t.id===type)?.label??type, type: type as any,
          path: i===0?"":type, visits:0, optins:0, revenue:0,
        })),
        totalVisits:0, totalOptins:0, totalRevenue:0, conversionRate:0,
        createdAt:new Date().toISOString(), updatedAt:new Date().toISOString(),
      };
      setFunnels(prev=>[newFunnel,...prev]);
      setShowCreate(false); setNewFunnelName(""); setCreating(false);
      toast({title:"Funnel created", description:`"${newFunnelName}" is ready to configure.`});
    },600);
  };

  const handleDelete = (id: number) => {
    setFunnels(prev=>prev.filter(f=>f.id!==id));
    toast({title:"Funnel deleted"});
  };

  const handleDuplicate = (funnel: Funnel) => {
    const dup = {...funnel, id:Date.now(), name:`${funnel.name} (Copy)`, status:"draft" as const, totalVisits:0, totalOptins:0, totalRevenue:0, conversionRate:0};
    setFunnels(prev=>[dup,...prev]);
    toast({title:"Funnel duplicated"});
  };

  if (loading) {
    return (
      <div className="p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[...Array(3)].map((_,i)=><div key={i} className="h-48 bg-gray-100 rounded-2xl animate-pulse" />)}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b bg-white shrink-0">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Funnels</h1>
          <p className="text-sm text-gray-500 mt-0.5">Build high-converting multi-step funnels</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <Input className="pl-8 h-8 w-52 text-sm" placeholder="Search funnels..." value={search} onChange={e=>setSearch(e.target.value)} />
          </div>
          <Select value={filterStatus} onValueChange={v=>setFilterStatus(v as any)}>
            <SelectTrigger className="h-8 text-sm w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" onClick={()=>setShowCreate(true)} className="h-8">
            <Plus className="w-4 h-4 mr-1.5" />New Funnel
          </Button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex items-center gap-8 px-6 py-3 bg-gray-50 border-b text-sm shrink-0">
        <div><span className="text-gray-500">Total Funnels: </span><span className="font-bold">{funnels.length}</span></div>
        <div><span className="text-gray-500">Active: </span><span className="font-bold text-green-700">{funnels.filter(f=>f.status==="active").length}</span></div>
        <div><span className="text-gray-500">Total Visitors: </span><span className="font-bold">{funnels.reduce((s,f)=>s+f.totalVisits,0).toLocaleString()}</span></div>
        <div><span className="text-gray-500">Total Revenue: </span><span className="font-bold text-green-700">${funnels.reduce((s,f)=>s+f.totalRevenue,0).toLocaleString()}</span></div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-4 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center">
              <Layers className="w-8 h-8 text-gray-400" />
            </div>
            <div>
              <p className="font-semibold text-gray-700">{search ? "No funnels match your search" : "No funnels yet"}</p>
              <p className="text-sm text-gray-500 mt-1">Create your first funnel to start converting visitors</p>
            </div>
            {!search && <Button onClick={()=>setShowCreate(true)}><Plus className="w-4 h-4 mr-2" />Create Funnel</Button>}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filtered.map(funnel=>(
              <FunnelCard
                key={funnel.id}
                funnel={funnel}
                onEdit={()=>toast({title:"Funnel editor coming soon",description:"Full drag-and-drop funnel builder"})}
                onDelete={()=>handleDelete(funnel.id)}
                onDuplicate={()=>handleDuplicate(funnel)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Create Modal */}
      <Sheet open={showCreate} onOpenChange={setShowCreate}>
        <SheetContent className="w-[640px] sm:max-w-none flex flex-col p-0">
          <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0"><SheetTitle>Create New Funnel</SheetTitle></SheetHeader>
          <div className="space-y-5 py-2">
            <div>
              <Label>Funnel Name</Label>
              <Input className="mt-1" placeholder="e.g. Summer Lead Generation Funnel" value={newFunnelName} onChange={e=>setNewFunnelName(e.target.value)} autoFocus />
            </div>
            <div>
              <Label className="mb-3 block">Choose a Template</Label>
              <div className="grid grid-cols-2 gap-3">
                {FUNNEL_TEMPLATES.map(tmpl=>(
                  <button
                    key={tmpl.id}
                    onClick={()=>setSelectedTemplate(tmpl.id)}
                    className={cn("text-left p-4 rounded-xl border-2 transition-all",selectedTemplate===tmpl.id?"border-blue-500 bg-blue-50":"border-gray-200 hover:border-gray-300")}
                  >
                    <div className={`w-full h-1.5 rounded-full bg-gradient-to-r ${tmpl.color} mb-3`} />
                    <div className="font-semibold text-sm text-gray-900">{tmpl.name}</div>
                    <div className="text-xs text-gray-500 mt-1">{tmpl.description}</div>
                    {tmpl.steps.length > 0 && (
                      <div className="flex items-center gap-1 mt-2">
                        {tmpl.steps.map((s,i)=>(
                          <div key={i} className="flex items-center gap-0.5">
                            <span className="text-[9px] px-1.5 py-0.5 bg-white border border-gray-200 rounded-full text-gray-600">{STEP_TYPES.find(t=>t.id===s)?.label?.split(" ")[0]}</span>
                            {i<tmpl.steps.length-1 && <ArrowRight className="w-2.5 h-2.5 text-gray-300" />}
                          </div>
                        ))}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
            <Button variant="outline" onClick={()=>setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={creating}>
              {creating ? <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Creating...</> : "Create Funnel"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}