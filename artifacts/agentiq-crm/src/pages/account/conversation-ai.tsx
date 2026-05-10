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
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Plus, Bot, MoreHorizontal, Trash2, Edit3, Loader2,
  MessageSquare, Brain, CheckCircle2, XCircle, Zap, Globe,
  BookOpen, Link, AlertCircle, X,
} from "lucide-react";

interface KBItem { id: string; type: string; content: string; label: string; addedAt: string; }

interface ConversationBot {
  id: number; accountId: number; name: string; mode: string; channels: string[];
  systemPrompt: string; knowledgeBase: KBItem[]; responseDelay: number;
  maxTokens: number; temperature: number; handoffTriggers: string[];
  collectInfo: { field: string; question: string }[];
  bookAppointments: boolean; isActive: boolean; createdAt: string; updatedAt: string;
}

const CHANNELS = [
  { id: "sms",          label: "SMS",           icon: "💬" },
  { id: "chat_widget",  label: "Chat Widget",   icon: "🖥" },
  { id: "facebook",    label: "Facebook",       icon: "📘" },
  { id: "instagram",   label: "Instagram",      icon: "📸" },
  { id: "whatsapp",    label: "WhatsApp",       icon: "🟢" },
  { id: "email",       label: "Email",          icon: "📧" },
];

function BotModal({ bot, onClose, onSave }: {
  bot: ConversationBot | null;
  onClose: () => void;
  onSave: (data: Partial<ConversationBot>) => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    name:             bot?.name             ?? "AI Assistant",
    mode:             bot?.mode             ?? "suggestive",
    channels:         bot?.channels         ?? [] as string[],
    systemPrompt:     bot?.systemPrompt     ?? "You are a helpful customer service assistant. Answer questions professionally and helpfully.",
    responseDelay:    String(bot?.responseDelay ?? 0),
    maxTokens:        String(bot?.maxTokens ?? 500),
    temperature:      String(bot?.temperature ?? 0.7),
    handoffTriggers:  (bot?.handoffTriggers ?? []).join(", "),
    bookAppointments: bot?.bookAppointments ?? false,
  });

  const u = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const toggleChannel = (ch: string) => {
    setForm(f => ({
      ...f,
      channels: f.channels.includes(ch) ? f.channels.filter(c => c !== ch) : [...f.channels, ch],
    }));
  };

  const handleSave = () => {
    if (!form.name.trim()) { toast({ title: "Name required", variant: "destructive" }); return; }
    onSave({
      name:             form.name,
      mode:             form.mode,
      channels:         form.channels,
      systemPrompt:     form.systemPrompt,
      responseDelay:    parseInt(form.responseDelay) || 0,
      maxTokens:        parseInt(form.maxTokens) || 500,
      temperature:      parseFloat(form.temperature) || 0.7,
      handoffTriggers:  form.handoffTriggers.split(",").map(s => s.trim()).filter(Boolean),
      bookAppointments: form.bookAppointments,
    });
  };

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent className="w-[560px] sm:max-w-[560px] flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle>{bot ? "Edit Bot" : "Create Conversation Bot"}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <Label>Bot Name *</Label>
              <Input className="mt-1" value={form.name} onChange={e => u("name", e.target.value)} placeholder="e.g. Support Bot" />
            </div>
            <div>
              <Label>Mode</Label>
              <Select value={form.mode} onValueChange={v => u("mode", v)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="suggestive">Suggestive — drafts replies for human review</SelectItem>
                  <SelectItem value="autopilot">Autopilot — replies automatically</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>Channels</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {CHANNELS.map(ch => (
                <button key={ch.id} type="button"
                  onClick={() => toggleChannel(ch.id)}
                  className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                    form.channels.includes(ch.id) ? "bg-blue-50 border-blue-400 text-blue-700" : "border-gray-200 text-gray-600 hover:border-gray-300")}>
                  <span>{ch.icon}</span>{ch.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label>System Prompt</Label>
            <Textarea className="mt-1 resize-none" rows={5} value={form.systemPrompt} onChange={e => u("systemPrompt", e.target.value)}
              placeholder="Describe the bot's persona, knowledge, and how it should respond..." />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label>Response Delay (s)</Label>
              <Input className="mt-1" type="number" min="0" max="30" value={form.responseDelay} onChange={e => u("responseDelay", e.target.value)} />
              <p className="text-[10px] text-gray-400 mt-0.5">Simulates human typing time</p>
            </div>
            <div>
              <Label>Max Tokens</Label>
              <Input className="mt-1" type="number" min="50" max="4000" value={form.maxTokens} onChange={e => u("maxTokens", e.target.value)} />
            </div>
            <div>
              <Label>Temperature (0–1)</Label>
              <Input className="mt-1" type="number" min="0" max="1" step="0.1" value={form.temperature} onChange={e => u("temperature", e.target.value)} />
              <p className="text-[10px] text-gray-400 mt-0.5">Higher = more creative</p>
            </div>
          </div>

          <div>
            <Label>Human Handoff Triggers</Label>
            <Input className="mt-1" value={form.handoffTriggers} onChange={e => u("handoffTriggers", e.target.value)}
              placeholder="angry, refund, speak to human (comma-separated keywords)" />
          </div>

          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
            <Checkbox checked={form.bookAppointments} onCheckedChange={v => u("bookAppointments", Boolean(v))} id="book" />
            <label htmlFor="book" className="text-sm text-gray-700 cursor-pointer">Allow bot to book appointments from the calendar</label>
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}>{bot ? "Save Changes" : "Create Bot"}</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function KnowledgeBasePanel({ bot, accountId, onUpdate }: {
  bot: ConversationBot; accountId: number; onUpdate: (updated: ConversationBot) => void;
}) {
  const { toast } = useToast();
  const [type, setType]       = useState<"url" | "faq" | "text">("url");
  const [content, setContent] = useState("");
  const [label, setLabel]     = useState("");
  const [adding, setAdding]   = useState(false);

  const addItem = async () => {
    if (!content.trim()) return;
    setAdding(true);
    try {
      const updated = await apiFetch<ConversationBot>(
        `/accounts/${accountId}/conversation-ai/bots/${bot.id}/knowledge-base`,
        { method: "POST", body: JSON.stringify({ type, content, label: label || undefined }) }
      );
      onUpdate(updated);
      setContent(""); setLabel("");
      toast({ title: "Knowledge item added" });
    } catch { toast({ title: "Failed to add", variant: "destructive" }); }
    finally { setAdding(false); }
  };

  const removeItem = async (itemId: string) => {
    try {
      const updated = await apiFetch<ConversationBot>(
        `/accounts/${accountId}/conversation-ai/bots/${bot.id}/knowledge-base/${itemId}`,
        { method: "DELETE" }
      );
      onUpdate(updated);
    } catch { toast({ title: "Failed to remove", variant: "destructive" }); }
  };

  const kb = Array.isArray(bot.knowledgeBase) ? bot.knowledgeBase as KBItem[] : [];

  return (
    <div className="mt-4 border-t border-gray-100 pt-4 space-y-3">
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1.5">
        <BookOpen className="w-3.5 h-3.5" />Knowledge Base ({kb.length} items)
      </p>

      {kb.length > 0 && (
        <div className="space-y-1.5">
          {kb.map(item => (
            <div key={item.id} className="flex items-center gap-2 p-2.5 rounded-lg bg-gray-50 border border-gray-100">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-gray-700 truncate">{item.label}</p>
                <p className="text-[10px] text-gray-400 capitalize">{item.type}</p>
              </div>
              <button onClick={() => removeItem(item.id)} className="text-gray-300 hover:text-red-500 transition-colors shrink-0">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 items-end">
        <div>
          <Label className="text-[10px] uppercase tracking-wide text-gray-500">Type</Label>
          <Select value={type} onValueChange={v => setType(v as any)}>
            <SelectTrigger className="mt-1 h-8 text-xs w-20"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="url">URL</SelectItem>
              <SelectItem value="faq">FAQ</SelectItem>
              <SelectItem value="text">Text</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1">
          <Label className="text-[10px] uppercase tracking-wide text-gray-500">Content</Label>
          <Input className="mt-1 h-8 text-xs" value={content} onChange={e => setContent(e.target.value)}
            placeholder={type === "url" ? "https://..." : type === "faq" ? "Q: ... A: ..." : "Paste text..."} />
        </div>
        <Button size="sm" className="h-8" onClick={addItem} disabled={adding || !content.trim()}>
          {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
        </Button>
      </div>
    </div>
  );
}

export function AccountConversationAI({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [bots, setBots]       = useState<ConversationBot[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal]     = useState<ConversationBot | null | "new">(null);
  const [expanded, setExpanded] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setBots(await apiFetch<ConversationBot[]>(`/accounts/${accountId}/conversation-ai/bots`)); }
    catch { toast({ title: "Failed to load bots", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { load(); }, [load]);

  const saveBot = async (data: Partial<ConversationBot>) => {
    try {
      if (modal && modal !== "new") {
        const updated = await apiFetch<ConversationBot>(`/accounts/${accountId}/conversation-ai/bots/${(modal as ConversationBot).id}`, { method: "PATCH", body: JSON.stringify(data) });
        setBots(b => b.map(x => x.id === updated.id ? updated : x));
        toast({ title: "Bot updated" });
      } else {
        const created = await apiFetch<ConversationBot>(`/accounts/${accountId}/conversation-ai/bots`, { method: "POST", body: JSON.stringify(data) });
        setBots(b => [created, ...b]);
        toast({ title: "Bot created" });
      }
      setModal(null);
    } catch { toast({ title: "Failed to save", variant: "destructive" }); }
  };

  const toggleActive = async (bot: ConversationBot) => {
    try {
      const updated = await apiFetch<ConversationBot>(`/accounts/${accountId}/conversation-ai/bots/${bot.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !bot.isActive }) });
      setBots(b => b.map(x => x.id === updated.id ? updated : x));
    } catch { toast({ title: "Failed to update", variant: "destructive" }); }
  };

  const deleteBot = async (id: number) => {
    try {
      await apiFetch(`/accounts/${accountId}/conversation-ai/bots/${id}`, { method: "DELETE" });
      setBots(b => b.filter(x => x.id !== id));
      toast({ title: "Bot deleted" });
    } catch { toast({ title: "Failed to delete", variant: "destructive" }); }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="px-6 py-4 border-b bg-white shrink-0 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Bot className="w-5 h-5 text-blue-600" /> Conversation AI
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">Bots that handle messaging across SMS, chat, and social channels</p>
        </div>
        <Button onClick={() => setModal("new")}><Plus className="w-4 h-4 mr-1.5" />New Bot</Button>
      </div>

      <div className="mx-6 mt-5 flex items-start gap-3 p-4 rounded-xl bg-blue-50 border border-blue-100 text-sm text-blue-700">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>Conversation bots auto-respond on your connected channels. In <strong>Suggestive</strong> mode they draft replies for your team; in <strong>Autopilot</strong> they reply instantly.</span>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center py-20"><Loader2 className="w-5 h-5 animate-spin text-gray-400" /></div>
        ) : bots.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-center">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center"><Bot className="w-8 h-8 text-blue-400" /></div>
            <div>
              <p className="font-semibold text-gray-700">No bots yet</p>
              <p className="text-sm text-gray-500 mt-0.5">Create your first conversation bot to automate messaging</p>
            </div>
            <Button onClick={() => setModal("new")}><Plus className="w-4 h-4 mr-1.5" />Create Bot</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {bots.map(bot => {
              const kb = Array.isArray(bot.knowledgeBase) ? bot.knowledgeBase as KBItem[] : [];
              const isExpanded = expanded === bot.id;
              return (
                <div key={bot.id} className={cn("bg-white border-2 rounded-2xl transition-all", bot.isActive ? "border-blue-200" : "border-gray-200")}>
                  <div className="p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", bot.isActive ? "bg-blue-100" : "bg-gray-100")}>
                          <Bot className={cn("w-5 h-5", bot.isActive ? "text-blue-600" : "text-gray-400")} />
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">{bot.name}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Badge variant="outline" className={cn("text-[10px]", bot.mode === "autopilot" ? "border-orange-300 text-orange-700 bg-orange-50" : "border-blue-300 text-blue-700 bg-blue-50")}>
                              <Zap className="w-2.5 h-2.5 mr-1" />{bot.mode === "autopilot" ? "Autopilot" : "Suggestive"}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch checked={bot.isActive} onCheckedChange={() => toggleActive(bot)} />
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7"><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setModal(bot)}><Edit3 className="w-4 h-4 mr-2" />Edit</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-red-600" onClick={() => deleteBot(bot.id)}><Trash2 className="w-4 h-4 mr-2" />Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    {/* Channel chips */}
                    {bot.channels.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {bot.channels.map(ch => {
                          const c = CHANNELS.find(x => x.id === ch);
                          return <Badge key={ch} variant="outline" className="text-[10px] text-gray-500">{c?.icon} {c?.label ?? ch}</Badge>;
                        })}
                      </div>
                    )}

                    {/* Stats row */}
                    <div className="flex items-center gap-4 mt-3 text-xs text-gray-400">
                      <span><BookOpen className="w-3 h-3 inline mr-1" />{kb.length} KB items</span>
                      {bot.bookAppointments && <span className="text-green-600 font-medium">✓ Books appointments</span>}
                      {bot.handoffTriggers.length > 0 && <span>{bot.handoffTriggers.length} handoff trigger{bot.handoffTriggers.length > 1 ? "s" : ""}</span>}
                    </div>

                    <button
                      onClick={() => setExpanded(isExpanded ? null : bot.id)}
                      className="mt-3 text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors"
                    >
                      {isExpanded ? "Hide knowledge base ↑" : "Manage knowledge base ↓"}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="px-5 pb-5">
                      <KnowledgeBasePanel
                        bot={bot} accountId={accountId}
                        onUpdate={updated => setBots(b => b.map(x => x.id === updated.id ? updated : x))}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {modal !== null && (
        <BotModal bot={modal === "new" ? null : modal as ConversationBot} onClose={() => setModal(null)} onSave={saveBot} />
      )}
    </div>
  );
}
