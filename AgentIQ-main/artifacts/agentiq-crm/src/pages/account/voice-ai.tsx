import { useState, useEffect, useCallback } from "react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Plus, Mic, MoreHorizontal, Trash2, Edit3, Loader2,
  Phone, Clock, Zap, CheckCircle2, XCircle, Settings,
  AlertCircle,
} from "lucide-react";

interface VoiceAgent {
  id: number; accountId: number; name: string; voiceId: string;
  language: string; greetingScript: string; systemPrompt: string;
  fallbackBehavior: string; fallbackNumber?: string; maxCallDuration: number;
  isActive: boolean; assignedPhoneNumbers: string[]; provider: string;
  providerAgentId?: string; createdAt: string; updatedAt: string;
}

const VOICES = [
  { id: "alloy", label: "Alloy (Neutral)" },
  { id: "echo", label: "Echo (Male)" },
  { id: "fable", label: "Fable (British)" },
  { id: "onyx", label: "Onyx (Deep)" },
  { id: "nova", label: "Nova (Female)" },
  { id: "shimmer", label: "Shimmer (Soft)" },
];

const LANGUAGES = [
  { id: "en", label: "English" },
  { id: "es", label: "Spanish" },
  { id: "fr", label: "French" },
  { id: "de", label: "German" },
  { id: "ar", label: "Arabic" },
  { id: "pt", label: "Portuguese" },
];

function AgentModal({ agent, onClose, onSave }: {
  agent: VoiceAgent | null;
  onClose: () => void;
  onSave: (data: Partial<VoiceAgent>) => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    name:              agent?.name             ?? "Voice Assistant",
    voiceId:           agent?.voiceId          ?? "alloy",
    language:          agent?.language         ?? "en",
    greetingScript:    agent?.greetingScript   ?? "Hello, thank you for calling. How can I help you today?",
    systemPrompt:      agent?.systemPrompt     ?? "You are a helpful customer service agent.",
    fallbackBehavior:  agent?.fallbackBehavior ?? "transfer",
    fallbackNumber:    agent?.fallbackNumber   ?? "",
    maxCallDuration:   String(agent?.maxCallDuration ?? 300),
    provider:          agent?.provider         ?? "openai",
    providerAgentId:   agent?.providerAgentId  ?? "",
  });

  const u = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = () => {
    if (!form.name.trim()) { toast({ title: "Name required", variant: "destructive" }); return; }
    onSave({
      name:             form.name,
      voiceId:          form.voiceId,
      language:         form.language,
      greetingScript:   form.greetingScript,
      systemPrompt:     form.systemPrompt,
      fallbackBehavior: form.fallbackBehavior,
      fallbackNumber:   form.fallbackNumber || undefined,
      maxCallDuration:  parseInt(form.maxCallDuration) || 300,
      provider:         form.provider,
      providerAgentId:  form.providerAgentId || undefined,
    });
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent className="w-[560px] sm:max-w-[560px] flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle>{agent ? "Edit Voice Agent" : "Create Voice Agent"}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Identity */}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <Label>Agent Name *</Label>
              <Input className="mt-1" value={form.name} onChange={e => u("name", e.target.value)} placeholder="e.g. Booking Agent" />
            </div>
            <div>
              <Label>Voice</Label>
              <Select value={form.voiceId} onValueChange={v => u("voiceId", v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{VOICES.map(v => <SelectItem key={v.id} value={v.id}>{v.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Language</Label>
              <Select value={form.language} onValueChange={v => u("language", v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{LANGUAGES.map(l => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          {/* Scripts */}
          <div>
            <Label>Greeting Script</Label>
            <Textarea className="mt-1 resize-none" rows={2} value={form.greetingScript} onChange={e => u("greetingScript", e.target.value)} placeholder="What the agent says first..." />
          </div>
          <div>
            <Label>System Prompt</Label>
            <Textarea className="mt-1 resize-none" rows={4} value={form.systemPrompt} onChange={e => u("systemPrompt", e.target.value)} placeholder="Instructions for the agent's behaviour, knowledge, and limits..." />
          </div>

          {/* Behaviour */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label>On Failure / Fallback</Label>
              <Select value={form.fallbackBehavior} onValueChange={v => u("fallbackBehavior", v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="transfer">Transfer to human</SelectItem>
                  <SelectItem value="voicemail">Go to voicemail</SelectItem>
                  <SelectItem value="hangup">Hang up</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.fallbackBehavior === "transfer" && (
              <div>
                <Label>Transfer Number</Label>
                <Input className="mt-1" type="tel" value={form.fallbackNumber} onChange={e => u("fallbackNumber", e.target.value)} placeholder="+1 555 000 0000" />
              </div>
            )}
            <div>
              <Label>Max Duration (seconds)</Label>
              <Input className="mt-1" type="number" min="60" max="3600" value={form.maxCallDuration} onChange={e => u("maxCallDuration", e.target.value)} />
            </div>
          </div>

          {/* Provider */}
          <div className="border-t border-gray-100 pt-4 grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs text-gray-500 uppercase tracking-wide">Provider</Label>
              <Select value={form.provider} onValueChange={v => u("provider", v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="openai">OpenAI</SelectItem>
                  <SelectItem value="retell">Retell AI</SelectItem>
                  <SelectItem value="synthflow">Synthflow</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-gray-500 uppercase tracking-wide">Provider Agent ID</Label>
              <Input className="mt-1 font-mono text-xs" placeholder="Optional external agent ID" value={form.providerAgentId} onChange={e => u("providerAgentId", e.target.value)} />
            </div>
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}>{agent ? "Save Changes" : "Create Agent"}</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function AccountVoiceAI({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [agents, setAgents]   = useState<VoiceAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal]     = useState<VoiceAgent | null | "new">(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setAgents(await apiFetch<VoiceAgent[]>(`/accounts/${accountId}/voice-ai/agents`)); }
    catch { toast({ title: "Failed to load agents", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { load(); }, [load]);

  const saveAgent = async (data: Partial<VoiceAgent>) => {
    try {
      if (modal && modal !== "new") {
        const updated = await apiFetch<VoiceAgent>(`/accounts/${accountId}/voice-ai/agents/${(modal as VoiceAgent).id}`, { method: "PATCH", body: JSON.stringify(data) });
        setAgents(a => a.map(x => x.id === updated.id ? updated : x));
        toast({ title: "Agent updated" });
      } else {
        const created = await apiFetch<VoiceAgent>(`/accounts/${accountId}/voice-ai/agents`, { method: "POST", body: JSON.stringify(data) });
        setAgents(a => [created, ...a]);
        toast({ title: "Agent created" });
      }
      setModal(null);
    } catch { toast({ title: "Failed to save", variant: "destructive" }); }
  };

  const toggleActive = async (agent: VoiceAgent) => {
    try {
      const updated = await apiFetch<VoiceAgent>(`/accounts/${accountId}/voice-ai/agents/${agent.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !agent.isActive }) });
      setAgents(a => a.map(x => x.id === updated.id ? updated : x));
    } catch { toast({ title: "Failed to update", variant: "destructive" }); }
  };

  const deleteAgent = async (id: number) => {
    try {
      await apiFetch(`/accounts/${accountId}/voice-ai/agents/${id}`, { method: "DELETE" });
      setAgents(a => a.filter(x => x.id !== id));
      toast({ title: "Agent deleted" });
    } catch { toast({ title: "Failed to delete", variant: "destructive" }); }
  };

  const FALLBACK_LABEL: Record<string, string> = { transfer: "Transfer", voicemail: "Voicemail", hangup: "Hang up" };

  return (
    <div className="h-full flex flex-col">
      <div className="px-6 py-4 border-b bg-white shrink-0 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Mic className="w-5 h-5 text-violet-600" /> Voice AI
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">Autonomous phone agents that handle inbound calls 24/7</p>
        </div>
        <Button onClick={() => setModal("new")}><Plus className="w-4 h-4 mr-1.5" />New Agent</Button>
      </div>

      {/* Info banner */}
      <div className="mx-6 mt-5 flex items-start gap-3 p-4 rounded-xl bg-violet-50 border border-violet-200 text-sm text-violet-700">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>Voice AI agents handle inbound calls using your configured voice and system prompt. Connect a phone number from your telephony provider to start receiving calls.</span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center py-20"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
        ) : agents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-center">
            <div className="w-16 h-16 rounded-2xl bg-violet-50 flex items-center justify-center"><Mic className="w-8 h-8 text-violet-400" /></div>
            <div>
              <p className="font-semibold text-gray-700">No voice agents yet</p>
              <p className="text-sm text-gray-500 mt-0.5">Create your first AI phone agent to handle calls automatically</p>
            </div>
            <Button onClick={() => setModal("new")}><Plus className="w-4 h-4 mr-1.5" />Create Agent</Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {agents.map(agent => (
              <div key={agent.id} className={cn("bg-white border-2 rounded-2xl p-5 space-y-4 hover:shadow-sm transition-all", agent.isActive ? "border-violet-200" : "border-gray-200")}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", agent.isActive ? "bg-violet-100" : "bg-gray-100")}>
                      <Mic className={cn("w-5 h-5", agent.isActive ? "text-violet-600" : "text-gray-400")} />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{agent.name}</p>
                      <p className="text-xs text-gray-400 capitalize">{agent.provider} · {VOICES.find(v => v.id === agent.voiceId)?.label ?? agent.voiceId}</p>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7 shrink-0"><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setModal(agent)}><Edit3 className="w-4 h-4 mr-2" />Edit</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-red-600" onClick={() => deleteAgent(agent.id)}><Trash2 className="w-4 h-4 mr-2" />Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <p className="text-xs text-gray-500 line-clamp-2 italic">"{agent.greetingScript}"</p>

                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="text-[10px] gap-1 text-gray-500">
                    <Clock className="w-2.5 h-2.5" />{Math.floor(agent.maxCallDuration / 60)}m max
                  </Badge>
                  <Badge variant="outline" className="text-[10px] gap-1 text-gray-500">
                    <Phone className="w-2.5 h-2.5" />{FALLBACK_LABEL[agent.fallbackBehavior] ?? agent.fallbackBehavior}
                  </Badge>
                  <Badge variant="outline" className="text-[10px] gap-1 text-gray-500">
                    <Settings className="w-2.5 h-2.5" />{LANGUAGES.find(l => l.id === agent.language)?.label ?? agent.language}
                  </Badge>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                  <div className="flex items-center gap-2">
                    {agent.isActive
                      ? <><CheckCircle2 className="w-3.5 h-3.5 text-green-500" /><span className="text-xs font-medium text-green-700">Active</span></>
                      : <><XCircle className="w-3.5 h-3.5 text-gray-400" /><span className="text-xs text-gray-400">Inactive</span></>
                    }
                  </div>
                  <Switch checked={agent.isActive} onCheckedChange={() => toggleActive(agent)} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modal !== null && (
        <AgentModal agent={modal === "new" ? null : modal as VoiceAgent} onClose={() => setModal(null)} onSave={saveAgent} />
      )}
    </div>
  );
}
