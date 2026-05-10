import { useState, useEffect, useRef, useCallback } from "react";
import { formatDistanceToNow, format, isToday, isYesterday } from "date-fns";
import {
  MessageSquare, Mail, Phone, Instagram, Facebook, Globe, Send, Plus,
  Search, Star, StarOff, X, ChevronRight, ChevronLeft, Filter, Check,
  MoreHorizontal, Inbox, Users, Lock, RefreshCw, Paperclip, Smile,
  Maximize2, Minimize2, CircleDot, BellOff, Trash2, CheckCheck,
  Tag, ArrowRight, Bot, Zap, MapPin, Building2, Calendar, Edit3,
  AtSign, Loader2, AlertCircle, Info, Activity, SlidersHorizontal,
  MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip, TooltipContent, TooltipTrigger,
} from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

// ── API helper ────────────────────────────────────────────────────────────────
const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    headers: { "Content-Type": "application/json", ...opts?.headers },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface Conversation {
  id: number;
  accountId: number;
  contactId: number | null;
  contactName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  channel: string;
  status: string;
  isRead: boolean;
  isStarred: boolean;
  subject: string | null;
  tags: string[];
  assignedTo: string | null;
  lastMessageAt: string;
  lastMessagePreview: string;
  createdAt: string;
}

interface ConvMessage {
  id: number;
  conversationId: number;
  direction: string;
  channel: string;
  content: string;
  subject: string | null;
  status: string;
  isInternal: boolean;
  senderName: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

interface ConvDetail extends Conversation {
  messages: ConvMessage[];
}

// ── Constants ─────────────────────────────────────────────────────────────────
const CHANNELS: Record<string, { label: string; icon: React.ElementType; color: string; bgColor: string }> = {
  sms:       { label: "SMS",       icon: Phone,         color: "text-green-600",   bgColor: "bg-green-100" },
  email:     { label: "Email",     icon: Mail,          color: "text-blue-600",    bgColor: "bg-blue-100" },
  facebook:  { label: "Facebook",  icon: Facebook,      color: "text-indigo-600",  bgColor: "bg-indigo-100" },
  instagram: { label: "Instagram", icon: Instagram,     color: "text-pink-600",    bgColor: "bg-pink-100" },
  whatsapp:  { label: "WhatsApp",  icon: MessageCircle, color: "text-emerald-600", bgColor: "bg-emerald-100" },
  internal:  { label: "Note",      icon: Lock,          color: "text-amber-600",   bgColor: "bg-amber-100" },
};

function getChannelCfg(channel: string) {
  return CHANNELS[channel] ?? CHANNELS.sms;
}

function formatMsgTime(ts: string) {
  const d = new Date(ts);
  if (isToday(d)) return format(d, "h:mm a");
  if (isYesterday(d)) return "Yesterday";
  return format(d, "MMM d");
}

// ── Contact Avatar ────────────────────────────────────────────────────────────
function ConvAvatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const initials = name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase() || "?";
  const colors = ["bg-blue-500","bg-purple-500","bg-green-500","bg-orange-500","bg-pink-500","bg-indigo-500","bg-teal-500"];
  const color = colors[(name.charCodeAt(0) || 0) % colors.length];
  const sz = { sm: "w-8 h-8 text-[10px]", md: "w-10 h-10 text-xs", lg: "w-12 h-12 text-sm" }[size];
  return (
    <div className={cn("rounded-full flex items-center justify-center font-bold text-white shrink-0", color, sz)}>
      {initials}
    </div>
  );
}

// ── Channel Badge ─────────────────────────────────────────────────────────────
function ChannelBadge({ channel, size = "sm" }: { channel: string; size?: "xs" | "sm" }) {
  const cfg = getChannelCfg(channel);
  const Icon = cfg.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full font-medium",
      cfg.bgColor, cfg.color,
      size === "xs" ? "text-[10px]" : "text-xs"
    )}>
      <Icon className="w-3 h-3" />
      {size === "sm" && cfg.label}
    </span>
  );
}

// ── Conversation List Item ────────────────────────────────────────────────────
function ConvListItem({
  conv, isActive, isSelected, onSelect, onCheckbox,
}: {
  conv: Conversation;
  isActive: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onCheckbox: (e: React.MouseEvent) => void;
}) {
  return (
    <div
      onClick={onSelect}
      className={cn(
        "flex items-start gap-3 px-3 py-3 cursor-pointer transition-colors border-b border-gray-50 group relative",
        isActive ? "bg-blue-50 border-l-2 border-l-blue-500" : "hover:bg-gray-50",
      )}
    >
      <div
        className="absolute left-2 top-3 opacity-0 group-hover:opacity-100 transition-opacity z-10"
        onClick={e => { e.stopPropagation(); onCheckbox(e); }}
      >
        <Checkbox checked={isSelected} className="bg-white shadow-sm" />
      </div>

      <div className={cn("transition-all", isSelected ? "ml-4" : "group-hover:ml-4")}>
        <ConvAvatar name={conv.contactName} size="sm" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className={cn("text-sm truncate", !conv.isRead ? "font-bold text-gray-900" : "font-medium text-gray-700")}>
            {conv.contactName}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {conv.isStarred && <Star className="w-3 h-3 text-amber-400 fill-amber-400" />}
            <span className="text-[10px] text-gray-400 whitespace-nowrap">{formatMsgTime(conv.lastMessageAt)}</span>
          </div>
        </div>

        {conv.subject && (
          <div className="text-xs text-gray-500 truncate mt-0.5">{conv.subject}</div>
        )}

        <div className="text-xs text-gray-400 truncate mt-0.5">
          {conv.lastMessagePreview || <span className="italic">No messages yet</span>}
        </div>

        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
          <ChannelBadge channel={conv.channel} size="xs" />
          {conv.status === "closed" && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-400 font-medium">Closed</span>
          )}
          {conv.status === "pending" && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-600 font-medium">Pending</span>
          )}
          {!conv.isRead && (
            <span className="w-2 h-2 rounded-full bg-blue-500 ml-auto shrink-0" />
          )}
        </div>
      </div>
    </div>
  );
}

// ── Message Bubble ────────────────────────────────────────────────────────────
function MessageBubble({ msg }: { msg: ConvMessage }) {
  const isOutbound = msg.direction === "outbound";
  const isInternal = msg.isInternal;
  const cfg = getChannelCfg(isInternal ? "internal" : msg.channel);
  const Icon = cfg.icon;

  if (isInternal) {
    return (
      <div className="flex items-start gap-3 px-4 py-2">
        <div className="w-7 h-7 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
          <Lock className="w-3.5 h-3.5 text-amber-600" />
        </div>
        <div className="flex-1">
          <div className="text-[10px] text-amber-600 font-semibold mb-1 uppercase tracking-wider">
            Internal Note — {msg.senderName}
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-sm text-gray-700 whitespace-pre-wrap">
            {msg.content}
          </div>
          <div className="text-[10px] text-gray-400 mt-1">{format(new Date(msg.createdAt), "MMM d, h:mm a")}</div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex items-end gap-2 px-4 py-1.5", isOutbound ? "flex-row-reverse" : "flex-row")}>
      {!isOutbound && (
        <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center shrink-0 mb-0.5">
          <Icon className={cn("w-3.5 h-3.5", cfg.color)} />
        </div>
      )}

      <div className={cn("max-w-[70%] space-y-1", isOutbound ? "items-end" : "items-start")}>
        {!isOutbound && (
          <div className="text-[10px] text-gray-400 ml-1">{msg.senderName}</div>
        )}

        {msg.subject && isOutbound && (
          <div className="text-xs font-semibold text-gray-500 mr-1 text-right">
            Re: {msg.subject}
          </div>
        )}

        <div className={cn(
          "px-3.5 py-2.5 rounded-2xl text-sm whitespace-pre-wrap break-words",
          isOutbound
            ? "bg-blue-600 text-white rounded-br-sm"
            : "bg-white border border-gray-200 text-gray-800 rounded-bl-sm shadow-sm"
        )}>
          {msg.content}
        </div>

        <div className={cn("flex items-center gap-1.5 text-[10px] text-gray-400 px-1", isOutbound ? "flex-row-reverse" : "flex-row")}>
          <span>{format(new Date(msg.createdAt), "h:mm a")}</span>
          {isOutbound && (
            <span className={cn(
              msg.status === "delivered" ? "text-blue-500" :
              msg.status === "failed" ? "text-red-400" : "text-gray-300"
            )}>
              {msg.status === "delivered" ? <CheckCheck className="w-3 h-3" /> :
               msg.status === "failed" ? <AlertCircle className="w-3 h-3" /> :
               <Check className="w-3 h-3" />}
            </span>
          )}
          {isOutbound && msg.senderName === "Automation" && (
            <span className="flex items-center gap-0.5 text-purple-400">
              <Zap className="w-2.5 h-2.5" /> Auto
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Message Composer ──────────────────────────────────────────────────────────
function MessageComposer({
  conv,
  onSend,
}: {
  conv: ConvDetail;
  onSend: (msg: ConvMessage) => void;
}) {
  const { toast } = useToast();
  const [channel, setChannel] = useState(conv.channel);
  const [content, setContent] = useState("");
  const [subject, setSubject] = useState(conv.subject ?? "");
  const [isInternal, setIsInternal] = useState(false);
  const [sending, setSending] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setChannel(conv.channel);
    setSubject(conv.subject ?? "");
    setIsInternal(false);
  }, [conv.id]);

  async function handleSend() {
    if (!content.trim()) return;
    setSending(true);
    try {
      const msg = await apiFetch<ConvMessage>(
        `/accounts/${conv.accountId}/conversations/${conv.id}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ content: content.trim(), channel: isInternal ? conv.channel : channel, subject, isInternal }),
        }
      );
      onSend(msg);
      setContent("");
    } catch (e: any) {
      toast({ title: "Send failed", description: e.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      handleSend();
    }
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === "E") {
      e.preventDefault();
      setFullScreen(s => !s);
    }
  }

  const composerContent = (
    <div className={cn("border-t border-gray-100 bg-white", fullScreen && "fixed inset-4 z-50 rounded-xl shadow-2xl border border-gray-200 flex flex-col")}>
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-3 pt-2.5 pb-2 border-b border-gray-100">
        {/* Channel tabs */}
        <div className="flex items-center gap-1 flex-1 overflow-x-auto">
          {Object.entries(CHANNELS).map(([ch, cfg]) => {
            const Icon = cfg.icon;
            const active = isInternal ? ch === "internal" : (ch === channel && !isInternal);
            if (ch === "internal") {
              return (
                <button
                  key={ch}
                  onClick={() => setIsInternal(s => !s)}
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap",
                    isInternal ? "bg-amber-100 text-amber-700" : "text-gray-500 hover:bg-gray-100"
                  )}
                >
                  <Lock className="w-3 h-3" /> Note
                </button>
              );
            }
            return (
              <button
                key={ch}
                onClick={() => { setChannel(ch); setIsInternal(false); }}
                className={cn(
                  "flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap",
                  !isInternal && channel === ch ? cn(cfg.bgColor, cfg.color) : "text-gray-500 hover:bg-gray-100"
                )}
              >
                <Icon className="w-3 h-3" />
                {cfg.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <button onClick={() => setFullScreen(s => !s)} className="p-1 rounded hover:bg-gray-100 text-gray-400">
                {fullScreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </TooltipTrigger>
            <TooltipContent side="top"><span className="text-xs">Full screen (⌘⇧E)</span></TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Subject line (email) */}
      {channel === "email" && !isInternal && (
        <div className="px-3 pt-2 border-b border-gray-50">
          <input
            className="w-full text-sm outline-none placeholder:text-gray-400 pb-2"
            placeholder="Subject"
            value={subject}
            onChange={e => setSubject(e.target.value)}
          />
        </div>
      )}

      {/* Textarea */}
      <div className={cn("flex-1 relative", fullScreen && "flex flex-col")}>
        <Textarea
          ref={textareaRef}
          value={content}
          onChange={e => setContent(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            isInternal ? "Write an internal note (@mention teammates)..." :
            channel === "email" ? "Write your email..." :
            channel === "sms" ? "Write a text message..." :
            "Write a message..."
          }
          className={cn(
            "resize-none border-0 shadow-none focus-visible:ring-0 text-sm placeholder:text-gray-400 rounded-none",
            fullScreen ? "flex-1 min-h-0 h-full" : "min-h-[90px]",
            isInternal && "bg-amber-50/50"
          )}
        />
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-1">
          <button className="p-1.5 rounded hover:bg-gray-100 text-gray-400">
            <Paperclip className="w-4 h-4" />
          </button>
          <button className="p-1.5 rounded hover:bg-gray-100 text-gray-400">
            <Smile className="w-4 h-4" />
          </button>
          <button className="p-1.5 rounded hover:bg-gray-100 text-gray-400">
            <AtSign className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] text-gray-300">⌘↵ to send</span>
          <Button
            size="sm"
            className={cn("h-8 gap-1.5 text-xs", isInternal && "bg-amber-500 hover:bg-amber-600")}
            onClick={handleSend}
            disabled={!content.trim() || sending}
          >
            {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            {isInternal ? "Add Note" : "Send"}
          </Button>
        </div>
      </div>
    </div>
  );

  return composerContent;
}

// ── Right Panel (Contact Context) ─────────────────────────────────────────────
function RightPanel({ conv }: { conv: ConvDetail }) {
  const [activeTab, setActiveTab] = useState("contact");

  return (
    <div className="w-72 border-l border-gray-100 bg-white flex flex-col overflow-hidden shrink-0">
      {/* Tabs */}
      <div className="flex border-b border-gray-100 shrink-0">
        {[
          { id: "contact", icon: Users, label: "Contact" },
          { id: "activity", icon: Activity, label: "Activity" },
          { id: "details", icon: Info, label: "Details" },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold uppercase tracking-wider transition-colors border-b-2",
              activeTab === tab.id ? "border-blue-500 text-blue-600" : "border-transparent text-gray-400 hover:text-gray-600"
            )}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {activeTab === "contact" && (
          <div className="p-4 space-y-4">
            {/* Contact header */}
            <div className="flex items-center gap-3">
              <ConvAvatar name={conv.contactName} size="lg" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-gray-900 text-sm truncate">{conv.contactName}</div>
                <ChannelBadge channel={conv.channel} />
              </div>
            </div>

            {/* Contact fields */}
            <div className="space-y-2.5">
              {conv.contactEmail && (
                <a href={`mailto:${conv.contactEmail}`} className="flex items-center gap-2.5 text-xs text-blue-600 hover:underline">
                  <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span className="truncate">{conv.contactEmail}</span>
                </a>
              )}
              {conv.contactPhone && (
                <a href={`tel:${conv.contactPhone}`} className="flex items-center gap-2.5 text-xs text-blue-600 hover:underline">
                  <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span>{conv.contactPhone}</span>
                </a>
              )}
              {conv.assignedTo && (
                <div className="flex items-center gap-2.5 text-xs text-gray-600">
                  <Users className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span>Assigned to {conv.assignedTo}</span>
                </div>
              )}
            </div>

            {/* Tags */}
            {conv.tags.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Tags</div>
                <div className="flex flex-wrap gap-1">
                  {conv.tags.map(tag => (
                    <span key={tag} className="px-2 py-0.5 rounded-full text-xs bg-blue-50 text-blue-700 border border-blue-200">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Conversation info */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Conversation</div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">Status</span>
                  <span className={cn("font-medium capitalize",
                    conv.status === "open" ? "text-green-600" :
                    conv.status === "closed" ? "text-gray-400" : "text-amber-600"
                  )}>{conv.status}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">Started</span>
                  <span className="text-gray-600">{format(new Date(conv.createdAt), "MMM d, yyyy")}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">Messages</span>
                  <span className="text-gray-600">{conv.messages.length}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">Last Activity</span>
                  <span className="text-gray-600">{formatDistanceToNow(new Date(conv.lastMessageAt), { addSuffix: true })}</span>
                </div>
              </div>
            </div>

            {/* Quick actions */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">Quick Actions</div>
              <div className="grid grid-cols-2 gap-1.5">
                {conv.contactEmail && (
                  <a href={`mailto:${conv.contactEmail}`}
                    className="flex items-center gap-1.5 py-1.5 px-2 rounded-lg border border-gray-200 text-xs text-gray-600 hover:bg-gray-50">
                    <Mail className="w-3 h-3 text-gray-400" /> Email
                  </a>
                )}
                {conv.contactPhone && (
                  <a href={`tel:${conv.contactPhone}`}
                    className="flex items-center gap-1.5 py-1.5 px-2 rounded-lg border border-gray-200 text-xs text-gray-600 hover:bg-gray-50">
                    <Phone className="w-3 h-3 text-gray-400" /> Call
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "activity" && (
          <div className="p-4 space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Message Timeline</div>
            <div className="space-y-2">
              {conv.messages.length === 0 ? (
                <div className="text-xs text-gray-400 italic py-4 text-center">No messages yet</div>
              ) : conv.messages.map(msg => (
                <div key={msg.id} className="flex items-start gap-2 text-xs">
                  <div className={cn("w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5",
                    msg.isInternal ? "bg-amber-100 text-amber-600" :
                    msg.direction === "outbound" ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-500"
                  )}>
                    {msg.isInternal ? <Lock className="w-2.5 h-2.5" /> :
                     msg.direction === "outbound" ? <Send className="w-2.5 h-2.5" /> :
                     <MessageSquare className="w-2.5 h-2.5" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-gray-700 truncate">{msg.senderName}</div>
                    <div className="text-gray-400 truncate">{msg.content.slice(0, 50)}</div>
                    <div className="text-gray-300 mt-0.5">{format(new Date(msg.createdAt), "MMM d, h:mm a")}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "details" && (
          <div className="p-4 space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Channel Details</div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-400">Channel</span>
                <ChannelBadge channel={conv.channel} />
              </div>
              {conv.subject && (
                <div className="flex justify-between">
                  <span className="text-gray-400">Subject</span>
                  <span className="text-gray-600 text-right max-w-[150px] truncate">{conv.subject}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-400">Conversation ID</span>
                <span className="font-mono text-gray-400">#{conv.id}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── New Conversation Dialog ────────────────────────────────────────────────────
function NewConversationDialog({
  accountId,
  onCreated,
  onClose,
}: {
  accountId: number;
  onCreated: (conv: Conversation) => void;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [contacts, setContacts] = useState<Array<{ id: number; name: string; email: string | null; phone: string | null }>>([]);
  const [form, setForm] = useState({ contactId: "", channel: "sms", subject: "", firstMessage: "" });

  useEffect(() => {
    apiFetch<Array<{ id: number; name: string; email: string | null; phone: string | null }>>(`/accounts/${accountId}/contacts`)
      .then(setContacts).catch(() => {});
  }, [accountId]);

  async function handleCreate() {
    if (!form.contactId) { toast({ title: "Select a contact", variant: "destructive" }); return; }
    if (!form.firstMessage.trim()) { toast({ title: "Enter a message", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const conv = await apiFetch<Conversation>(`/accounts/${accountId}/conversations`, {
        method: "POST",
        body: JSON.stringify({
          contactId: parseInt(form.contactId),
          channel: form.channel,
          subject: form.subject || undefined,
          firstMessage: form.firstMessage,
        }),
      });
      onCreated(conv);
      onClose();
      toast({ title: "Conversation started" });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open onOpenChange={open => !open && onClose()}>
      <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <SheetTitle className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4" /> New Conversation
          </SheetTitle>
        </SheetHeader>
        <div className="space-y-3 py-1">
          <div className="space-y-1">
            <Label className="text-xs">Contact</Label>
            <Select value={form.contactId} onValueChange={v => setForm(f => ({ ...f, contactId: v }))}>
              <SelectTrigger><SelectValue placeholder="Select a contact" /></SelectTrigger>
              <SelectContent>
                {contacts.map(c => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name} {c.email ? `(${c.email})` : c.phone ?? ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Channel</Label>
            <Select value={form.channel} onValueChange={v => setForm(f => ({ ...f, channel: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(CHANNELS).filter(([ch]) => ch !== "internal").map(([ch, cfg]) => (
                  <SelectItem key={ch} value={ch}>{cfg.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {form.channel === "email" && (
            <div className="space-y-1">
              <Label className="text-xs">Subject</Label>
              <Input placeholder="Email subject" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} />
            </div>
          )}
          <div className="space-y-1">
            <Label className="text-xs">Message</Label>
            <Textarea
              rows={4}
              placeholder="Type your message..."
              value={form.firstMessage}
              onChange={e => setForm(f => ({ ...f, firstMessage: e.target.value }))}
              className="resize-none"
            />
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleCreate} disabled={saving} className="gap-1.5">
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Send & Open
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ── Main Inbox Component ──────────────────────────────────────────────────────
export function AccountInbox({ accountId }: { accountId: number }) {
  const { toast } = useToast();

  // Conversations list
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Active thread
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [activeConv, setActiveConv] = useState<ConvDetail | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);

  // UI state
  const [inboxType, setInboxType] = useState<"all" | "starred" | "unread" | "closed">("all");
  const [search, setSearch] = useState("");
  const [channelFilter, setChannelFilter] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [showNewConv, setShowNewConv] = useState(false);
  const [selectedConvIds, setSelectedConvIds] = useState<Set<number>>(new Set());

  // Thread scroll
  const threadEndRef = useRef<HTMLDivElement>(null);

  async function loadConversations(q?: Record<string, string>) {
    const params = new URLSearchParams({ channel: channelFilter, ...q });
    if (inboxType === "starred") params.set("starred", "true");
    if (inboxType === "unread") params.set("unread", "true");
    if (inboxType === "closed") params.set("status", "closed");
    if (search.trim()) params.set("search", search.trim());
    const data = await apiFetch<Conversation[]>(`/accounts/${accountId}/conversations?${params}`);
    setConversations(data);
  }

  useEffect(() => {
    setLoading(true);
    loadConversations().finally(() => setLoading(false));
  }, [accountId, inboxType, channelFilter]);

  useEffect(() => {
    const t = setTimeout(() => { if (!loading) loadConversations(); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  // Open a conversation
  async function openConversation(id: number) {
    setActiveConvId(id);
    setThreadLoading(true);
    try {
      const detail = await apiFetch<ConvDetail>(`/accounts/${accountId}/conversations/${id}`);
      setActiveConv(detail);
      // Mark as read
      if (!detail.isRead) {
        await apiFetch(`/accounts/${accountId}/conversations/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ isRead: true }),
        });
        setConversations(prev => prev.map(c => c.id === id ? { ...c, isRead: true } : c));
      }
    } catch (e: any) {
      toast({ title: "Error loading conversation", description: e.message, variant: "destructive" });
    } finally {
      setThreadLoading(false);
    }
  }

  useEffect(() => {
    if (activeConv) {
      setTimeout(() => threadEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  }, [activeConv?.messages.length]);

  async function handleStar(id: number, starred: boolean) {
    await apiFetch(`/accounts/${accountId}/conversations/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ isStarred: !starred }),
    });
    setConversations(prev => prev.map(c => c.id === id ? { ...c, isStarred: !starred } : c));
    if (activeConv?.id === id) setActiveConv(a => a ? { ...a, isStarred: !starred } : a);
  }

  async function handleStatusToggle(id: number, status: string) {
    const newStatus = status === "open" ? "closed" : "open";
    await apiFetch(`/accounts/${accountId}/conversations/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: newStatus }),
    });
    setConversations(prev => prev.map(c => c.id === id ? { ...c, status: newStatus } : c));
    if (activeConv?.id === id) setActiveConv(a => a ? { ...a, status: newStatus } : a);
    toast({ title: newStatus === "closed" ? "Conversation closed" : "Conversation reopened" });
  }

  async function bulkAction(action: string) {
    const ids = [...selectedConvIds];
    if (ids.length === 0) return;
    try {
      await apiFetch(`/accounts/${accountId}/conversations/bulk`, {
        method: "POST",
        body: JSON.stringify({ action, conversationIds: ids }),
      });
      setSelectedConvIds(new Set());
      loadConversations();
      toast({ title: `${ids.length} conversations updated` });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  }

  function toggleSelect(id: number, e: React.MouseEvent) {
    e.stopPropagation();
    setSelectedConvIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  const INBOX_TYPES = [
    { id: "all", icon: Inbox, label: "All" },
    { id: "unread", icon: CircleDot, label: "Unread" },
    { id: "starred", icon: Star, label: "Starred" },
    { id: "closed", icon: CheckCheck, label: "Closed" },
  ] as const;

  const unreadCount = conversations.filter(c => !c.isRead).length;

  return (
    <div className="flex h-full -m-6 overflow-hidden bg-gray-50">

      {/* ── Panel 1: Inbox type sidebar ── */}
      <div className="w-14 bg-white border-r border-gray-100 flex flex-col items-center py-4 gap-1 shrink-0">
        {INBOX_TYPES.map(t => (
          <Tooltip key={t.id}>
            <TooltipTrigger asChild>
              <button
                onClick={() => { setInboxType(t.id as any); setActiveConvId(null); setActiveConv(null); }}
                className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center transition-colors relative",
                  inboxType === t.id ? "bg-blue-100 text-blue-600" : "text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                )}
              >
                <t.icon className="w-5 h-5" />
                {t.id === "all" && unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-blue-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right"><span className="text-xs">{t.label}</span></TooltipContent>
          </Tooltip>
        ))}

        <div className="mt-auto">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setShowNewConv(true)}
                className="w-10 h-10 rounded-xl flex items-center justify-center bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                <Plus className="w-5 h-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right"><span className="text-xs">New Conversation</span></TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* ── Panel 2: Chat List ── */}
      <div className="w-72 bg-white border-r border-gray-100 flex flex-col shrink-0">
        {/* Header */}
        <div className="px-3 pt-3 pb-2 border-b border-gray-100 shrink-0">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold text-gray-800 capitalize">
              {inboxType === "all" ? "All Conversations" :
               inboxType === "unread" ? "Unread" :
               inboxType === "starred" ? "Starred" : "Closed"}
            </h2>
            <div className="flex items-center gap-1">
              <button
                onClick={async () => { setRefreshing(true); await loadConversations(); setRefreshing(false); }}
                className="p-1 rounded hover:bg-gray-100 text-gray-400"
              >
                <RefreshCw className={cn("w-3.5 h-3.5", refreshing && "animate-spin")} />
              </button>
              <button
                onClick={() => setShowFilters(s => !s)}
                className={cn("p-1 rounded hover:bg-gray-100", showFilters ? "text-blue-600 bg-blue-50" : "text-gray-400")}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input
              className="pl-8 h-7 text-xs"
              placeholder="Search conversations..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-300">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Channel filter */}
          {showFilters && (
            <div className="mt-2">
              <Select value={channelFilter} onValueChange={setChannelFilter}>
                <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Channels</SelectItem>
                  {Object.entries(CHANNELS).filter(([ch]) => ch !== "internal").map(([ch, cfg]) => (
                    <SelectItem key={ch} value={ch}>{cfg.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {/* Bulk action bar */}
        {selectedConvIds.size > 0 && (
          <div className="px-3 py-1.5 bg-blue-600 text-white flex items-center gap-2 shrink-0">
            <span className="text-xs font-semibold">{selectedConvIds.size} selected</span>
            <div className="flex items-center gap-1 ml-auto">
              <button onClick={() => bulkAction("mark_read")} className="p-1 rounded hover:bg-blue-500 text-[10px]">Read</button>
              <button onClick={() => bulkAction("mark_unread")} className="p-1 rounded hover:bg-blue-500 text-[10px]">Unread</button>
              <button onClick={() => bulkAction("star")} className="p-1 rounded hover:bg-blue-500"><Star className="w-3 h-3" /></button>
              <button onClick={() => bulkAction("close")} className="p-1 rounded hover:bg-blue-500 text-[10px]">Close</button>
              <button onClick={() => bulkAction("delete")} className="p-1 rounded hover:bg-red-600"><Trash2 className="w-3 h-3" /></button>
              <button onClick={() => setSelectedConvIds(new Set())} className="p-1 rounded hover:bg-blue-500"><X className="w-3 h-3" /></button>
            </div>
          </div>
        )}

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-gray-400 text-xs gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading...
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
              <MessageSquare className="w-8 h-8 opacity-30" />
              <div className="text-xs text-center">
                {search ? "No conversations match your search." : "No conversations yet. Start one with a contact."}
              </div>
            </div>
          ) : (
            conversations.map(conv => (
              <ConvListItem
                key={conv.id}
                conv={conv}
                isActive={conv.id === activeConvId}
                isSelected={selectedConvIds.has(conv.id)}
                onSelect={() => openConversation(conv.id)}
                onCheckbox={e => toggleSelect(conv.id, e)}
              />
            ))
          )}
        </div>
      </div>

      {/* ── Panel 3: Message Thread ── */}
      <div className="flex-1 flex flex-col min-w-0 bg-white overflow-hidden">
        {!activeConv && !threadLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400 gap-4">
            <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center">
              <MessageSquare className="w-8 h-8 text-gray-300" />
            </div>
            <div className="text-center">
              <div className="font-semibold text-gray-500 text-base">Select a conversation</div>
              <div className="text-sm mt-1">Choose from the list or start a new conversation</div>
            </div>
            <Button size="sm" onClick={() => setShowNewConv(true)} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> New Conversation
            </Button>
          </div>
        ) : threadLoading ? (
          <div className="flex-1 flex items-center justify-center text-gray-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading thread...
          </div>
        ) : activeConv && (
          <>
            {/* Thread Header */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 shrink-0">
              <ConvAvatar name={activeConv.contactName} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-gray-900 text-sm">{activeConv.contactName}</div>
                <div className="flex items-center gap-2">
                  <ChannelBadge channel={activeConv.channel} size="xs" />
                  {activeConv.subject && (
                    <span className="text-xs text-gray-400 truncate">{activeConv.subject}</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => handleStar(activeConv.id, activeConv.isStarred)}
                      className="p-1.5 rounded hover:bg-gray-100 transition-colors"
                    >
                      <Star className={cn("w-4 h-4", activeConv.isStarred ? "text-amber-400 fill-amber-400" : "text-gray-400")} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom"><span className="text-xs">{activeConv.isStarred ? "Unstar" : "Star"}</span></TooltipContent>
                </Tooltip>

                <Button
                  size="sm"
                  variant={activeConv.status === "open" ? "outline" : "default"}
                  className="h-7 text-xs gap-1.5"
                  onClick={() => handleStatusToggle(activeConv.id, activeConv.status)}
                >
                  {activeConv.status === "open" ? (
                    <><CheckCheck className="w-3.5 h-3.5" /> Close</>
                  ) : (
                    <><ArrowRight className="w-3.5 h-3.5" /> Reopen</>
                  )}
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="p-1.5 rounded hover:bg-gray-100 text-gray-400">
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => bulkAction("mark_unread")}>
                      <CircleDot className="w-4 h-4 mr-2" /> Mark as Unread
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={async () => {
                        if (!confirm("Delete this conversation and all its messages?")) return;
                        await apiFetch(`/accounts/${accountId}/conversations/bulk`, {
                          method: "POST",
                          body: JSON.stringify({ action: "delete", conversationIds: [activeConv.id] }),
                        });
                        setActiveConv(null);
                        setActiveConvId(null);
                        loadConversations();
                        toast({ title: "Conversation deleted" });
                      }}
                    >
                      <Trash2 className="w-4 h-4 mr-2" /> Delete Conversation
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <button
                  onClick={() => setShowRightPanel(s => !s)}
                  className={cn("p-1.5 rounded transition-colors", showRightPanel ? "bg-gray-100 text-gray-600" : "text-gray-400 hover:bg-gray-100")}
                >
                  {showRightPanel ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto py-3 space-y-0.5">
              {activeConv.messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-gray-400 gap-2">
                  <MessageSquare className="w-8 h-8 opacity-20" />
                  <div className="text-sm">No messages yet. Send the first one!</div>
                </div>
              ) : (
                activeConv.messages.map((msg, i) => {
                  const prevMsg = i > 0 ? activeConv.messages[i - 1] : null;
                  const showDate = !prevMsg || format(new Date(msg.createdAt), "yyyy-MM-dd") !== format(new Date(prevMsg.createdAt), "yyyy-MM-dd");
                  return (
                    <div key={msg.id}>
                      {showDate && (
                        <div className="flex items-center gap-3 px-4 py-2">
                          <div className="flex-1 h-px bg-gray-100" />
                          <span className="text-[10px] text-gray-400 font-medium">
                            {isToday(new Date(msg.createdAt)) ? "Today" :
                             isYesterday(new Date(msg.createdAt)) ? "Yesterday" :
                             format(new Date(msg.createdAt), "MMMM d, yyyy")}
                          </span>
                          <div className="flex-1 h-px bg-gray-100" />
                        </div>
                      )}
                      <MessageBubble msg={msg} />
                    </div>
                  );
                })
              )}
              <div ref={threadEndRef} />
            </div>

            {/* Composer */}
            <MessageComposer
              conv={activeConv}
              onSend={msg => setActiveConv(a => a ? { ...a, messages: [...a.messages, msg], lastMessagePreview: msg.content.slice(0, 120), lastMessageAt: msg.createdAt } : a)}
            />
          </>
        )}
      </div>

      {/* ── Panel 4: Right Panel ── */}
      {activeConv && showRightPanel && <RightPanel conv={activeConv} />}

      {/* ── New Conversation Dialog ── */}
      {showNewConv && (
        <NewConversationDialog
          accountId={accountId}
          onCreated={conv => {
            setConversations(prev => [conv, ...prev]);
            openConversation(conv.id);
          }}
          onClose={() => setShowNewConv(false)}
        />
      )}
    </div>
  );
}
