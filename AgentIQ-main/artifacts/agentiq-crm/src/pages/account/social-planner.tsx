import React, { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, ChevronLeft, ChevronRight, List, Calendar as CalIcon,
  Clock, Send, Trash2, Edit3, MoreHorizontal, X, Image as ImageIcon,
  Upload, Rss, Loader2, Share2, Repeat2, Infinity as InfinityIcon,
  CheckCircle2, ChevronDown, Bold, Italic, Smile, Hash, AtSign,
  Link2, Video, Sparkles, ThumbsUp, MessageCircle, ArrowRight,
  FileText, Globe, Check, AlertCircle, RefreshCw, Palette, Settings2,
  BookMarked,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// ─── Types ────────────────────────────────────────────────────────────────────
interface PostSuggestionItem {
  title: string;
  caption: string;
  hashtags: string[];
  platforms: string[];
  category: "educational" | "promotional" | "engagement" | "storytelling" | "trending";
  tone: string;
  topic?: string;
  seasonalContext?: string;
}
interface SuggestionsMeta {
  niche: string;
  businessName: string;
  city: string;
  monthIndex: number;
  monthName: string;
  seasonalTopics: string[];
  count: number;
}
interface HashtagGroupItem {
  id: number;
  name: string;
  hashtags: string[];
  color?: string;
  platforms?: string[];
  usageCount?: number;
  isDefault?: boolean;
  createdAt?: string;
}
interface HashtagGroupForm {
  name: string;
  hashtags: string[];
  color: string;
  platforms: string[];
  isDefault: boolean;
}
interface SocialConnection {
  id: number; accountId: number; platform: string;
  accountName?: string; pageName?: string; pageId?: string;
  isConnected: boolean; connectedAt?: string; createdAt: string;
}
interface SocialPost {
  id: number; accountId: number; content: string;
  platforms: string[]; mediaUrls: string[];
  scheduledAt?: string; publishedAt?: string;
  status: "draft" | "scheduled" | "published" | "failed" | "pending_approval";
  postType: "standard" | "recurring" | "evergreen" | "rss";
  recurrence?: any; rssUrl?: string; errorMessage?: string; createdAt: string;
}

// ─── Platform config ──────────────────────────────────────────────────────────
const PLATFORMS = [
  { id: "facebook",  label: "Facebook",        color: "#1877F2", bg: "bg-blue-50",   border: "border-blue-200",  textColor: "text-blue-700",  charLimit: 63206 },
  { id: "instagram", label: "Instagram",       color: "#E1306C", bg: "bg-pink-50",   border: "border-pink-200",  textColor: "text-pink-700",  charLimit: 2200  },
  { id: "gbp",       label: "Google Business", color: "#34A853", bg: "bg-green-50",  border: "border-green-200", textColor: "text-green-700", charLimit: 1500  },
  { id: "linkedin",  label: "LinkedIn",        color: "#0A66C2", bg: "bg-sky-50",    border: "border-sky-200",   textColor: "text-sky-700",   charLimit: 3000  },
  { id: "tiktok",    label: "TikTok",          color: "#010101", bg: "bg-gray-50",   border: "border-gray-200",  textColor: "text-gray-800",  charLimit: 2200  },
  { id: "youtube",   label: "YouTube",         color: "#FF0000", bg: "bg-red-50",    border: "border-red-200",   textColor: "text-red-700",   charLimit: 5000  },
  { id: "threads",   label: "Threads",         color: "#000000", bg: "bg-gray-50",   border: "border-gray-200",  textColor: "text-gray-700",  charLimit: 500   },
];
const PLATFORM_MAP = Object.fromEntries(PLATFORMS.map(p => [p.id, p]));

const STATUS_CONFIG = {
  scheduled:        { label: "Scheduled",        className: "bg-blue-50 text-blue-700 border-blue-200",        dot: "bg-blue-400"   },
  published:        { label: "Published",        className: "bg-green-50 text-green-700 border-green-200",     dot: "bg-green-500"  },
  draft:            { label: "Draft",            className: "bg-gray-100 text-gray-600 border-gray-200",       dot: "bg-gray-400"   },
  failed:           { label: "Failed",           className: "bg-red-50 text-red-700 border-red-200",           dot: "bg-red-500"    },
  pending_approval: { label: "Pending Approval", className: "bg-yellow-50 text-yellow-700 border-yellow-200",  dot: "bg-yellow-400" },
};
const POST_TYPE_CONFIG = {
  standard:  { label: "Standard",  icon: Send,           color: "text-blue-600"   },
  recurring: { label: "Recurring", icon: Repeat2,        color: "text-violet-600" },
  evergreen: { label: "Evergreen", icon: InfinityIcon,   color: "text-green-600"  },
  rss:       { label: "RSS Feed",  icon: Rss,            color: "text-orange-500" },
};
const DAYS_OF_WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const EMOJIS = ["😊","🔥","✅","💡","🚀","⭐","👍","❤️","💪","🎉","📢","💯","🌟","⚡","🏆","🙌","✨","💬","📅","🎯"];

async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
function fmtDate(s?: string | null) {
  if (!s) return "—";
  const d = new Date(s);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) + " " +
    d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

// ─── Platform SVG Icons ───────────────────────────────────────────────────────
function PlatformIcon({ id, size = 14 }: { id: string; size?: number }) {
  const icons: Record<string, React.ReactElement> = {
    facebook:  <svg width={size} height={size} viewBox="0 0 24 24" fill="#1877F2"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>,
    instagram: <svg width={size} height={size} viewBox="0 0 24 24"><defs><linearGradient id={`ig${size}`} x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stopColor="#f09433"/><stop offset="50%" stopColor="#dc2743"/><stop offset="100%" stopColor="#bc1888"/></linearGradient></defs><path fill={`url(#ig${size})`} d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>,
    gbp:       <svg width={size} height={size} viewBox="0 0 24 24" fill="#34A853"><path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"/></svg>,
    linkedin:  <svg width={size} height={size} viewBox="0 0 24 24" fill="#0A66C2"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>,
    tiktok:    <svg width={size} height={size} viewBox="0 0 24 24" fill="#010101"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.75a4.85 4.85 0 01-1.01-.06z"/></svg>,
    youtube:   <svg width={size} height={size} viewBox="0 0 24 24" fill="#FF0000"><path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>,
    threads:   <svg width={size} height={size} viewBox="0 0 24 24" fill="#000000"><path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.473 12.01v-.017c.027-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-.656-2.125-1.755-3.73-3.268-4.773-1.428-.986-3.272-1.49-5.468-1.504-2.913.019-5.046 1.002-6.543 3.002-1.388 1.856-2.1 4.412-2.12 7.604.02 3.193.732 5.749 2.12 7.605 1.497 2 3.63 2.983 6.543 3.003 2.028-.013 3.784-.378 5.265-1.093 1.588-.772 2.82-1.952 3.652-3.507.932-1.724 1.407-3.84 1.414-6.293v-.204H12v-2.046H23.5v2.046c-.008 2.93-.582 5.522-1.711 7.706-1.018 1.963-2.548 3.456-4.547 4.438C15.318 23.533 13.837 24 12.186 24z"/></svg>,
  };
  return <span className="inline-flex items-center justify-center">{icons[id] || <Share2 size={size} />}</span>;
}

// ─── ConnectPlatformDialog ────────────────────────────────────────────────────
function ConnectPlatformDialog({ platform, open, onClose, onConnect }: {
  platform: string | null; open: boolean; onClose: () => void; onConnect: (pageName: string) => void;
}) {
  const [pageName, setPageName] = useState("");
  const p = platform ? PLATFORM_MAP[platform] : null;
  useEffect(() => { if (open) setPageName(""); }, [open]);
  if (!p) return null;
  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[400px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: p.color + "18" }}>
              <PlatformIcon id={p.id} size={18} />
            </div>
            <SheetTitle>Connect {p.label}</SheetTitle>
          </div>
        </SheetHeader>
        <div className="space-y-4 py-1">
          <p className="text-sm text-muted-foreground">In production this redirects to {p.label} OAuth. Enter your page name to simulate the connection.</p>
          <div className="space-y-1.5">
            <Label>Page / Profile Name</Label>
            <Input value={pageName} onChange={e => setPageName(e.target.value)} placeholder={`Your ${p.label} page name`} autoFocus
              onKeyDown={e => e.key === "Enter" && pageName.trim() && onConnect(pageName)} />
          </div>
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onConnect(pageName)} disabled={!pageName.trim()}>Connect</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Render formatted post text (bold **text**, italic _text_, line breaks) ───
function renderFormattedText(text: string, className = "text-sm text-gray-800 leading-relaxed whitespace-pre-wrap") {
  if (!text) return null;
  const parts: React.ReactNode[] = [];
  const regex = /\*\*(.+?)\*\*|_(.+?)_/g;
  let last = 0, match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    if (match[1] !== undefined) parts.push(<strong key={key++}>{match[1]}</strong>);
    else if (match[2] !== undefined) parts.push(<em key={key++}>{match[2]}</em>);
    last = regex.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <p className={className}>{parts}</p>;
}

// ─── Post Preview (right panel of composer) ───────────────────────────────────
function PostPreview({ content, mediaUrls, platforms, pageName }: {
  content: string; mediaUrls: string[]; platforms: string[]; pageName: string;
}) {
  const [previewTab, setPreviewTab] = useState("all");
  const previewPlatforms = platforms.length > 0 ? platforms : ["facebook"];
  const activePlatform = previewTab === "all" ? previewPlatforms[0] : previewTab;
  const p = PLATFORM_MAP[activePlatform];
  const firstMedia = mediaUrls[0] || "";
  const isVideo = (url: string) => /\.(mp4|mov|avi|webm)($|\?)/i.test(url) || url.startsWith("blob:");

  return (
    <div className="flex flex-col h-full">
      <div className="text-sm font-semibold text-gray-800 mb-3">Post Preview</div>
      {/* Platform tabs */}
      <div className="flex gap-1 mb-4 border-b pb-2">
        <button onClick={() => setPreviewTab("all")}
          className={`px-3 py-1 text-xs font-medium rounded-t transition-colors ${previewTab === "all" ? "text-blue-600 border-b-2 border-blue-600 -mb-[9px]" : "text-gray-500 hover:text-gray-700"}`}>
          All
        </button>
        {previewPlatforms.map(pid => (
          <button key={pid} onClick={() => setPreviewTab(pid)}
            className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-t transition-colors ${previewTab === pid ? "text-blue-600 border-b-2 border-blue-600 -mb-[9px]" : "text-gray-500 hover:text-gray-700"}`}>
            <PlatformIcon id={pid} size={11} />
          </button>
        ))}
      </div>

      {/* Preview card */}
      <div className="flex-1 bg-gray-100 rounded-xl p-3 overflow-y-auto">
        {activePlatform === "instagram" ? (
          /* Instagram preview */
          <div className="bg-white rounded-xl overflow-hidden shadow-sm border max-w-sm mx-auto">
            <div className="flex items-center gap-2 p-3 border-b">
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold" style={{ background: "#E1306C" }}>
                {pageName ? pageName[0].toUpperCase() : "H"}
              </div>
              <div className="flex-1">
                <div className="text-xs font-semibold">{pageName || "houston_hvac"}</div>
                <div className="text-[10px] text-gray-400">Sponsored</div>
              </div>
              <MoreHorizontal className="w-4 h-4 text-gray-400" />
            </div>
            <div className="bg-gray-100 aspect-square flex items-center justify-center relative overflow-hidden">
              {firstMedia ? (
                isVideo(firstMedia) ? <video src={firstMedia} className="w-full h-full object-cover" muted loop />
                  : <img src={firstMedia} alt="" className="w-full h-full object-cover" onError={e => { e.currentTarget.style.display = "none"; }} />
              ) : <div className="text-center text-gray-400"><ImageIcon className="w-10 h-10 mx-auto mb-1 text-gray-300" /><p className="text-xs">Photo or video</p></div>}
            </div>
            <div className="p-3">
              <div className="flex gap-3 mb-2">
                <ThumbsUp className="w-5 h-5 text-gray-600" />
                <MessageCircle className="w-5 h-5 text-gray-600" />
                <Share2 className="w-5 h-5 text-gray-600" />
              </div>
              {content ? <div className="text-xs text-gray-800"><span className="font-semibold">{pageName || "houston_hvac"} </span>{renderFormattedText(content, "text-xs text-gray-800 inline")}</div>
                : <p className="text-xs text-gray-400 italic">Your caption will appear here…</p>}
            </div>
          </div>
        ) : (
          /* Facebook / default preview */
          <div className="bg-white rounded-xl overflow-hidden shadow-sm border max-w-sm mx-auto">
            <div className="flex items-center gap-2.5 p-3">
              <div className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold" style={{ background: p?.color || "#1877F2" }}>
                {pageName ? pageName[0].toUpperCase() : "H"}
              </div>
              <div className="flex-1">
                <div className="text-sm font-semibold text-gray-900">{pageName || "Houston HVAC Co."}</div>
                <div className="text-[11px] text-gray-500 flex items-center gap-1">JUST NOW · <Globe className="w-3 h-3" /></div>
              </div>
              <MoreHorizontal className="w-4 h-4 text-gray-400" />
            </div>
            <div className="px-3 pb-3">
              {content ? renderFormattedText(content)
                : <p className="text-sm text-gray-400 italic">Write your post here…</p>}
            </div>
            {firstMedia ? (
              <div className="bg-gray-100 aspect-video relative overflow-hidden">
                {isVideo(firstMedia) ? <video src={firstMedia} className="w-full h-full object-cover" muted loop />
                  : <img src={firstMedia} alt="" className="w-full h-full object-cover" onError={e => { e.currentTarget.style.display = "none"; }} />}
                {mediaUrls.length > 1 && (
                  <div className="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full">+{mediaUrls.length - 1} more</div>
                )}
              </div>
            ) : (
              <div className="mx-3 mb-3 bg-gray-100 rounded-lg aspect-video flex items-center justify-center">
                <div className="text-center text-gray-400">
                  <ImageIcon className="w-8 h-8 mx-auto mb-1 text-gray-300" />
                  <p className="text-xs">Make your post stand out with<br />photos or a video or a GIF</p>
                </div>
              </div>
            )}
            <div className="px-3 pb-3 border-t mt-1 pt-2 flex gap-4">
              <button className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-blue-600 transition-colors">
                <ThumbsUp className="w-4 h-4" /> Like
              </button>
              <button className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-blue-600 transition-colors">
                <MessageCircle className="w-4 h-4" /> Comment
              </button>
              <button className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-blue-600 transition-colors">
                <Share2 className="w-4 h-4" /> Share
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── ScheduleNowDialog — GHL-style split-pane composer ────────────────────────
function ScheduleNowDialog({ open, onClose, onSave, connections, editPost, accountId, suggestionDraft }: {
  open: boolean; onClose: () => void; onSave: (data: any) => void;
  connections: SocialConnection[]; editPost?: SocialPost | null; accountId: number;
  suggestionDraft?: { caption: string; hashtags: string[]; platforms: string[] } | null;
}) {
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [customizeEach, setCustomizeEach] = useState(false);
  const [platformContents, setPlatformContents] = useState<Record<string, string>>({});
  const [activePlatformTab, setActivePlatformTab] = useState<string>("");
  const [content, setContent] = useState("");
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showHashtagPicker, setShowHashtagPicker] = useState(false);
  const [hashtagGroups, setHashtagGroups] = useState<HashtagGroupItem[]>([]);
  const [hashtagNewName, setHashtagNewName] = useState("");
  const [hashtagNewTags, setHashtagNewTags] = useState("");
  const [hashtagCreating, setHashtagCreating] = useState(false);
  const [fbPostType, setFbPostType] = useState<"feed" | "reel" | "story">("feed");
  const [igPostType, setIgPostType] = useState<"feed" | "reel" | "story">("feed");
  const [followUpComment, setFollowUpComment] = useState("");
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showPlatformPicker, setShowPlatformPicker] = useState(false);
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("10:00");
  const [showSchedulePicker, setShowSchedulePicker] = useState(false);
  const [showRecurringDialog, setShowRecurringDialog] = useState(false);
  const [recurringConfig, setRecurringConfig] = useState({ frequency: "weekly", days: ["monday"], time: "09:00", endDate: "", dayOfMonth: 1, yearlyMonth: 1 });
  const [saving, setSaving] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiTab, setAiTab] = useState<"generate" | "rewrite" | "ideas">("generate");
  const [aiTopic, setAiTopic] = useState("");
  const [aiTone, setAiTone] = useState("professional");
  const [aiIncludeEmojis, setAiIncludeEmojis] = useState(true);
  const [aiIncludeHashtags, setAiIncludeHashtags] = useState(true);
  const [aiIncludeCta, setAiIncludeCta] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<PostSuggestionItem[]>([]);
  const [aiGenerated, setAiGenerated] = useState<{ caption: string; hashtags: string[] } | null>(null);
  const [aiRewriteTone, setAiRewriteTone] = useState("shorter");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const connectedPlatforms = connections.filter(c => c.isConnected);

  useEffect(() => {
    if (!open) return;
    // Load hashtag groups
    fetch(`/api/accounts/${accountId}/hashtag-groups`)
      .then(r => r.json()).then(setHashtagGroups).catch(() => {});
    if (editPost) {
      setSelectedPlatforms(editPost.platforms);
      setContent(editPost.content);
      setMediaUrls(editPost.mediaUrls || []);
      if (editPost.scheduledAt) {
        const d = new Date(editPost.scheduledAt);
        setScheduleDate(d.toISOString().slice(0, 10));
        setScheduleTime(d.toISOString().slice(11, 16));
      }
    } else {
      const connectedPlatformIds = connectedPlatforms.map(c => c.platform);
      if (suggestionDraft) {
        // Pre-fill from AI suggestion
        const filteredPlatforms = suggestionDraft.platforms.filter(p => connectedPlatformIds.includes(p));
        setSelectedPlatforms(filteredPlatforms.length > 0 ? filteredPlatforms : connectedPlatformIds);
        const fullCaption = suggestionDraft.hashtags.length > 0
          ? `${suggestionDraft.caption}\n\n${suggestionDraft.hashtags.join(" ")}`
          : suggestionDraft.caption;
        setContent(fullCaption);
      } else {
        setSelectedPlatforms(connectedPlatformIds);
        setContent("");
      }
      setMediaUrls([]); setScheduleDate(""); setScheduleTime("10:00");
      setShowEmojiPicker(false); setCustomizeEach(false);
      setFollowUpComment(""); setShowFollowUp(false); setShowAdvanced(false);
      setShowRecurringDialog(false); setShowSchedulePicker(false);
      setPlatformContents({}); setActivePlatformTab("");
      setShowHashtagPicker(false); setHashtagNewName(""); setHashtagNewTags("");
    }
  }, [open, editPost, suggestionDraft]);

  const minCharLimit = selectedPlatforms.length > 0
    ? Math.min(...selectedPlatforms.map(p => PLATFORM_MAP[p]?.charLimit || 99999))
    : 2200;
  const activeContent = customizeEach && activePlatformTab ? (platformContents[activePlatformTab] ?? "") : content;
  const setActiveContent = (val: string) => {
    if (customizeEach && activePlatformTab) {
      setPlatformContents(prev => ({ ...prev, [activePlatformTab]: val }));
    } else {
      setContent(val);
    }
  };
  const overLimit = activeContent.length > minCharLimit;

  const insertAtCursor = (text: string) => {
    const el = textareaRef.current;
    if (!el) { setActiveContent(activeContent + text); return; }
    const start = el.selectionStart, end = el.selectionEnd;
    const cur = activeContent;
    const next = cur.substring(0, start) + text + cur.substring(end);
    setActiveContent(next);
    setTimeout(() => { el.selectionStart = el.selectionEnd = start + text.length; el.focus(); }, 0);
  };

  const wrapSelection = (prefix: string, suffix: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart, end = el.selectionEnd;
    const cur = activeContent;
    const selected = cur.substring(start, end);
    const replacement = selected.length > 0 ? `${prefix}${selected}${suffix}` : `${prefix}${suffix}`;
    const next = cur.substring(0, start) + replacement + cur.substring(end);
    setActiveContent(next);
    setTimeout(() => {
      if (selected.length > 0) {
        el.selectionStart = start + prefix.length;
        el.selectionEnd = start + prefix.length + selected.length;
      } else {
        el.selectionStart = el.selectionEnd = start + prefix.length;
      }
      el.focus();
    }, 0);
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach(f => fd.append("files", f));
      const res = await fetch("/api/media/upload", { method: "POST", body: fd });
      if (!res.ok) throw new Error("Upload failed");
      const { urls } = await res.json();
      setMediaUrls(prev => [...prev, ...urls]);
    } catch {
      // silent
    } finally { setUploading(false); }
  };

  const togglePlatform = (id: string) =>
    setSelectedPlatforms(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);

  const handleCustomizeToggle = (val: boolean) => {
    if (!val && customizeEach) {
      // Turning off — warn about losing per-platform content if any exists
      const hasDiff = Object.values(platformContents).some(c => c && c !== content);
      if (hasDiff && !window.confirm("Turning off customization will apply the default content to all channels. Platform-specific content will be lost. Continue?")) return;
      setPlatformContents({});
    }
    if (val && !customizeEach) {
      // Turning on — pre-fill all platforms with current content
      const pre: Record<string, string> = {};
      selectedPlatforms.forEach(p => { pre[p] = content; });
      setPlatformContents(pre);
      setActivePlatformTab(selectedPlatforms[0] || "");
    }
    setCustomizeEach(val);
  };

  const saveHashtagGroup = async () => {
    if (!hashtagNewName.trim() || !hashtagNewTags.trim()) return;
    setHashtagCreating(true);
    try {
      const tags = hashtagNewTags.split(/[\s,]+/).filter(Boolean).slice(0, 30);
      const res = await fetch(`/api/accounts/${accountId}/hashtag-groups`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: hashtagNewName.trim(), hashtags: tags }),
      });
      if (res.ok) {
        const newGroup = await res.json();
        setHashtagGroups(prev => [...prev, newGroup]);
        setHashtagNewName(""); setHashtagNewTags("");
      }
    } finally { setHashtagCreating(false); }
  };

  const deleteHashtagGroup = async (id: number) => {
    await fetch(`/api/accounts/${accountId}/hashtag-groups/${id}`, { method: "DELETE" });
    setHashtagGroups(prev => prev.filter(g => g.id !== id));
  };

  const applyHashtagGroup = (group: { id: number; hashtags: string[] }) => {
    const text = " " + group.hashtags.join(" ");
    if (customizeEach && activePlatformTab) {
      setPlatformContents(prev => ({ ...prev, [activePlatformTab]: (prev[activePlatformTab] || "") + text }));
    } else {
      insertAtCursor(text);
    }
    setShowHashtagPicker(false);
    fetch(`/api/accounts/${accountId}/hashtag-groups/${group.id}/use`, { method: "POST" })
      .then(r => r.json())
      .then(updated => setHashtagGroups(prev => prev.map(g => g.id === group.id ? { ...g, usageCount: updated.usageCount } : g)))
      .catch(() => {});
  };

  const fetchAiSuggestions = async () => {
    setAiLoading(true);
    try {
      const res = await fetch(`/api/accounts/${accountId}/social/ai/suggestions`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platforms: selectedPlatforms, count: 6 }),
      });
      const data = await res.json();
      setAiSuggestions(data.suggestions ?? []);
    } catch { setAiSuggestions([]); } finally { setAiLoading(false); }
  };

  const handleAiGenerate = async () => {
    if (!aiTopic.trim()) return;
    setAiLoading(true);
    setAiGenerated(null);
    try {
      const platform = selectedPlatforms[0] ?? "instagram";
      const res = await fetch(`/api/accounts/${accountId}/social/ai/generate-caption`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: aiTopic, platform, tone: aiTone, includeEmojis: aiIncludeEmojis, includeHashtags: aiIncludeHashtags, includeCallToAction: aiIncludeCta }),
      });
      const data = await res.json();
      setAiGenerated(data);
    } catch { } finally { setAiLoading(false); }
  };

  const handleAiRewrite = async () => {
    if (!activeContent.trim()) return;
    setAiLoading(true);
    try {
      const platform = selectedPlatforms[0] ?? "instagram";
      const res = await fetch(`/api/accounts/${accountId}/social/ai/rewrite`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ originalCaption: activeContent, tone: aiRewriteTone, platform }),
      });
      const data = await res.json();
      if (data.caption) setActiveContent(data.caption);
      setShowAiPanel(false);
    } catch { } finally { setAiLoading(false); }
  };

  const applyAiCaption = (caption: string, hashtags: string[] = []) => {
    const full = caption + (hashtags.length > 0 ? "\n\n" + hashtags.join(" ") : "");
    setActiveContent(full);
    setShowAiPanel(false);
    setAiGenerated(null);
    setAiTopic("");
  };

  const doSave = async (action: string) => {
    const mainContent = customizeEach ? (platformContents[selectedPlatforms[0]] || content) : content;
    if (!mainContent.trim() && mediaUrls.length === 0) return;
    setSaving(true);
    try {
      let status: string, scheduledAt: string | null = null;
      if (action === "draft") status = "draft";
      else if (action === "now") status = "published";
      else if (action === "approval") status = "pending_approval";
      else if (action === "recurring") { status = "scheduled"; }
      else if (action === "queue") { status = "scheduled"; }
      else { status = scheduleDate ? "scheduled" : "draft"; scheduledAt = scheduleDate ? new Date(`${scheduleDate}T${scheduleTime}:00`).toISOString() : null; }
      await onSave({
        content: customizeEach ? mainContent : content,
        platforms: selectedPlatforms,
        mediaUrls,
        scheduledAt, status,
        postType: action === "recurring" ? "recurring" : action === "queue" ? "evergreen" : "standard",
        recurringConfig: action === "recurring" ? recurringConfig : undefined,
        platformContents: customizeEach ? platformContents : undefined,
      });
    } finally { setSaving(false); }
  };

  const selectedNames = selectedPlatforms.map(id => connectedPlatforms.find(c => c.platform === id)?.pageName || PLATFORM_MAP[id]?.label || id);

  return (
    <React.Fragment>
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[90vw] max-w-[1080px] sm:max-w-none flex flex-col p-0">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b shrink-0">
          <SheetTitle className="text-base font-semibold text-gray-900">{editPost ? "Edit Post" : "Create New Post"}</SheetTitle>
          <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Body — split pane */}
        <div className="flex flex-1 overflow-hidden">
          {/* ── Left: composer ── */}
          <div className="flex-1 flex flex-col overflow-y-auto border-r">
            <div className="p-5 space-y-4">
              {/* Post to */}
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <Label className="text-xs text-gray-500 mb-1 block">Post to</Label>
                  <button onClick={() => setShowPlatformPicker(!showPlatformPicker)}
                    className="w-full flex items-center gap-2 px-3 py-2 border rounded-lg bg-white hover:border-blue-400 transition-colors text-sm">
                    {selectedPlatforms.length === 0 ? (
                      <span className="text-gray-400">Select social accounts…</span>
                    ) : (
                      <div className="flex items-center gap-1.5 flex-wrap flex-1">
                        {selectedPlatforms.slice(0, 4).map(pid => (
                          <div key={pid} className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border font-medium ${PLATFORM_MAP[pid]?.bg} ${PLATFORM_MAP[pid]?.border} ${PLATFORM_MAP[pid]?.textColor}`}>
                            <PlatformIcon id={pid} size={11} />
                            {connectedPlatforms.find(c => c.platform === pid)?.pageName?.split(" ").slice(0, 2).join(" ") || PLATFORM_MAP[pid]?.label}
                          </div>
                        ))}
                        {selectedPlatforms.length > 4 && <span className="text-xs text-gray-500">+{selectedPlatforms.length - 4}</span>}
                      </div>
                    )}
                    <ChevronDown className="w-4 h-4 text-gray-400 ml-auto shrink-0" />
                  </button>
                  {showPlatformPicker && (
                    <div className="absolute left-0 top-full mt-1 w-full bg-white border rounded-xl shadow-lg z-50 p-2 max-h-64 overflow-y-auto">
                      {connectedPlatforms.length === 0 ? (
                        <div className="text-xs text-gray-500 p-3 text-center">No connected platforms. Connect channels in the Social Planner header.</div>
                      ) : connectedPlatforms.map(conn => {
                        const p = PLATFORM_MAP[conn.platform];
                        const selected = selectedPlatforms.includes(conn.platform);
                        return (
                          <button key={conn.platform} onClick={() => togglePlatform(conn.platform)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm hover:bg-gray-50 transition-colors ${selected ? "bg-blue-50" : ""}`}>
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${p?.bg} border ${p?.border}`}>
                              <PlatformIcon id={conn.platform} size={14} />
                            </div>
                            <div className="flex-1 text-left">
                              <div className="font-medium text-gray-900 text-xs">{conn.pageName || p?.label}</div>
                              <div className="text-[10px] text-gray-400">{p?.label}</div>
                            </div>
                            {selected && <Check className="w-4 h-4 text-blue-600" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-5 shrink-0">
                  <Switch checked={customizeEach} onCheckedChange={handleCustomizeToggle} id="customize" disabled={selectedPlatforms.length < 2} />
                  <label htmlFor="customize" className={`text-xs cursor-pointer whitespace-nowrap ${selectedPlatforms.length < 2 ? "text-gray-400" : "text-gray-600"}`}>Customize for each channel</label>
                </div>
              </div>

              {/* Content area */}
              <div className="border rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-blue-200 focus-within:border-blue-400 transition-all">
                {/* Per-platform tabs */}
                {customizeEach && selectedPlatforms.length > 1 && (
                  <div className="flex border-b overflow-x-auto bg-gray-50/60">
                    {selectedPlatforms.map(pid => {
                      const p = PLATFORM_MAP[pid];
                      const isActive = activePlatformTab === pid;
                      const pContent = platformContents[pid] || "";
                      const pLimit = p?.charLimit || 99999;
                      const pOver = pContent.length > pLimit;
                      return (
                        <button key={pid} onClick={() => setActivePlatformTab(pid)}
                          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 whitespace-nowrap transition-colors shrink-0 ${isActive ? "border-blue-500 text-blue-700 bg-white" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
                          <PlatformIcon id={pid} size={12} />
                          <span>{p?.label}</span>
                          {pOver && <span className="text-red-500 text-[10px]">!</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="flex items-center justify-between px-3 py-2 border-b bg-gray-50/60">
                  <div className="text-xs text-gray-500 font-medium">
                    {customizeEach && activePlatformTab ? PLATFORM_MAP[activePlatformTab]?.label : "Type content"}
                  </div>
                  {(() => {
                    const limit = customizeEach && activePlatformTab ? (PLATFORM_MAP[activePlatformTab]?.charLimit || 99999) : minCharLimit;
                    const len = activeContent.length;
                    const over = len > limit;
                    return (
                      <div className={`text-xs font-medium ${over ? "text-red-600" : len > limit * 0.8 ? "text-yellow-600" : "text-gray-500"}`}>
                        Char limit: <span className="font-bold">{limit.toLocaleString()}</span>
                        {len > 0 && <span className="ml-1 text-gray-400">({len} used)</span>}
                      </div>
                    );
                  })()}
                </div>
                <Textarea
                  ref={textareaRef}
                  value={activeContent}
                  onChange={e => setActiveContent(e.target.value)}
                  placeholder="Write your post here…"
                  className="border-0 rounded-none min-h-36 resize-none focus-visible:ring-0 text-sm bg-white"
                />
                {/* Emoji picker */}
                {showEmojiPicker && (
                  <div className="px-3 pb-2">
                    <div className="flex flex-wrap gap-1 p-2 bg-gray-50 rounded-lg border">
                      {EMOJIS.map(e => (
                        <button key={e} onClick={() => { insertAtCursor(e); setShowEmojiPicker(false); }}
                          className="w-7 h-7 flex items-center justify-center text-base hover:bg-white rounded transition-colors">{e}</button>
                      ))}
                    </div>
                  </div>
                )}
                {/* Hidden file inputs */}
                <input ref={imageInputRef} type="file" accept="image/*" multiple className="hidden"
                  onChange={e => handleFileUpload(e.target.files)} />
                <input ref={videoInputRef} type="file" accept="video/*" multiple className="hidden"
                  onChange={e => handleFileUpload(e.target.files)} />
                {/* Media thumbnails strip */}
                {(mediaUrls.length > 0 || uploading) && (
                  <div className="flex gap-2 px-3 py-2 border-t flex-wrap">
                    {mediaUrls.map((url, i) => {
                      const isVid = /\.(mp4|mov|avi|webm)($|\?)/i.test(url);
                      return (
                        <div key={i} className="relative w-16 h-16 rounded-lg overflow-hidden border bg-gray-100 group shrink-0">
                          {isVid ? (
                            <div className="w-full h-full flex items-center justify-center bg-gray-800">
                              <Video className="w-6 h-6 text-white" />
                            </div>
                          ) : (
                            <img src={url} alt="" className="w-full h-full object-cover" />
                          )}
                          <button onClick={() => setMediaUrls(prev => prev.filter((_, j) => j !== i))}
                            className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white text-[10px] items-center justify-center hidden group-hover:flex">
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      );
                    })}
                    {uploading && (
                      <div className="w-16 h-16 rounded-lg border bg-gray-100 flex items-center justify-center shrink-0">
                        <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      </div>
                    )}
                  </div>
                )}
                {/* Toolbar */}
                <div className="flex items-center gap-1 px-3 py-2 border-t bg-gray-50/60">
                  <div className="flex items-center gap-0.5 border-r pr-2 mr-1">
                    <button onClick={() => { setShowAiPanel(!showAiPanel); if (!showAiPanel && aiTab === "ideas" && aiSuggestions.length === 0) fetchAiSuggestions(); }}
                      className={`w-7 h-7 flex items-center justify-center rounded hover:bg-white hover:shadow-sm transition-colors ${showAiPanel ? "bg-violet-100 text-violet-700 shadow-sm" : "bg-blue-50 text-blue-600 hover:shadow-sm"}`} title="AI Assist">
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button onClick={() => wrapSelection("**", "**")} className="w-7 h-7 flex items-center justify-center rounded hover:bg-white hover:shadow-sm text-gray-600 transition-colors" title="Bold (wraps selected text)"><Bold className="w-3.5 h-3.5" /></button>
                    <button onClick={() => wrapSelection("_", "_")} className="w-7 h-7 flex items-center justify-center rounded hover:bg-white hover:shadow-sm text-gray-600 transition-colors" title="Italic (wraps selected text)"><Italic className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setShowEmojiPicker(!showEmojiPicker)} className={`w-7 h-7 flex items-center justify-center rounded hover:bg-white hover:shadow-sm transition-colors ${showEmojiPicker ? "bg-white shadow-sm text-yellow-500" : "text-gray-600"}`} title="Emoji"><Smile className="w-3.5 h-3.5" /></button>
                    <button onClick={() => imageInputRef.current?.click()} disabled={uploading}
                      className="w-7 h-7 flex items-center justify-center rounded hover:bg-white hover:shadow-sm text-gray-600 transition-colors disabled:opacity-50" title="Upload Image(s)"><ImageIcon className="w-3.5 h-3.5" /></button>
                    <button onClick={() => videoInputRef.current?.click()} disabled={uploading}
                      className="w-7 h-7 flex items-center justify-center rounded hover:bg-white hover:shadow-sm text-gray-600 transition-colors disabled:opacity-50" title="Upload Video(s)"><Video className="w-3.5 h-3.5" /></button>
                    <div className="relative">
                      <button onClick={() => setShowHashtagPicker(!showHashtagPicker)}
                        className={`w-7 h-7 flex items-center justify-center rounded hover:bg-white hover:shadow-sm transition-colors ${showHashtagPicker ? "bg-white shadow-sm text-blue-600" : "text-gray-600"}`}
                        title="Hashtag Groups"><Hash className="w-3.5 h-3.5" /></button>
                      {showHashtagPicker && (
                        <div className="absolute left-0 top-full mt-1 w-72 bg-white border rounded-xl shadow-xl z-50 p-3 flex flex-col gap-3">
                          <div className="text-xs font-semibold text-gray-700">Hashtag Groups</div>
                          {hashtagGroups.length === 0 ? (
                            <div className="text-xs text-gray-400 text-center py-2">No groups yet. Create one below.</div>
                          ) : (
                            <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
                              {(() => {
                                const platformMatched = selectedPlatforms.length > 0
                                  ? hashtagGroups.filter(g => !g.platforms?.length || g.platforms.some(p => selectedPlatforms.includes(p)))
                                  : hashtagGroups;
                                const sorted = [...platformMatched].sort((a, b) => {
                                  if (a.isDefault && !b.isDefault) return -1;
                                  if (!a.isDefault && b.isDefault) return 1;
                                  return (b.usageCount ?? 0) - (a.usageCount ?? 0);
                                });
                                return sorted;
                              })().map(g => (
                                <div key={g.id} className="flex items-center gap-2 group rounded-lg hover:bg-gray-50 px-1 py-0.5 transition-colors">
                                  <div className="w-3 h-3 rounded-full shrink-0 border border-black/10" style={{ backgroundColor: g.color ?? "#6366f1" }} />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-xs font-medium text-gray-800 truncate">{g.name}</span>
                                      {(g.usageCount ?? 0) > 0 && <span className="text-[9px] text-gray-400 shrink-0">{g.usageCount}×</span>}
                                      {g.isDefault && <span className="text-[9px] bg-blue-50 text-blue-600 px-1 rounded shrink-0">default</span>}
                                    </div>
                                    <div className="text-[10px] text-gray-400 truncate">{g.hashtags.slice(0, 4).join(" ")}{g.hashtags.length > 4 ? ` +${g.hashtags.length - 4}` : ""}</div>
                                  </div>
                                  <button onClick={() => { navigator.clipboard.writeText(g.hashtags.join(" ")); }}
                                    className="text-[10px] px-2 py-1 rounded bg-gray-50 text-gray-600 hover:bg-gray-100 font-medium shrink-0" title="Copy all hashtags">Copy</button>
                                  <button onClick={() => applyHashtagGroup(g)}
                                    className="text-[10px] px-2 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 font-medium shrink-0">Apply</button>
                                  <button onClick={() => deleteHashtagGroup(g.id)}
                                    className="text-[10px] px-1.5 py-1 rounded text-red-400 hover:text-red-600 hover:bg-red-50 opacity-0 group-hover:opacity-100 shrink-0">
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="border-t pt-2 flex flex-col gap-1.5">
                            <div className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">New Group</div>
                            <input value={hashtagNewName} onChange={e => setHashtagNewName(e.target.value)}
                              placeholder="Group name (e.g. Real Estate)" className="text-xs border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-300" />
                            <textarea value={hashtagNewTags} onChange={e => setHashtagNewTags(e.target.value)}
                              placeholder="#hashtag1 #hashtag2 ..." rows={2}
                              className="text-xs border rounded px-2 py-1 resize-none focus:outline-none focus:ring-1 focus:ring-blue-300" />
                            <button onClick={saveHashtagGroup} disabled={hashtagCreating || !hashtagNewName.trim() || !hashtagNewTags.trim()}
                              className="text-xs px-3 py-1.5 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 font-medium">
                              {hashtagCreating ? "Saving…" : "Save Group"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    <button onClick={() => insertAtCursor("@")} className="w-7 h-7 flex items-center justify-center rounded hover:bg-white hover:shadow-sm text-gray-600 transition-colors" title="Mention"><AtSign className="w-3.5 h-3.5" /></button>
                    <button className="w-7 h-7 flex items-center justify-center rounded hover:bg-white hover:shadow-sm text-gray-600 transition-colors" title="Add Link"><Link2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              </div>

              {/* AI Assist Panel */}
              {showAiPanel && (
                <div className="border rounded-xl overflow-hidden bg-gradient-to-b from-violet-50 to-white">
                  {/* AI panel header */}
                  <div className="flex items-center gap-2 px-3 py-2 bg-violet-100/60 border-b">
                    <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                    <span className="text-xs font-semibold text-violet-800">AI Post Assistant</span>
                    <div className="flex gap-1 ml-2">
                      {(["generate", "rewrite", "ideas"] as const).map(tab => (
                        <button key={tab} onClick={() => { setAiTab(tab); if (tab === "ideas" && aiSuggestions.length === 0) fetchAiSuggestions(); }}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium capitalize transition-colors ${aiTab === tab ? "bg-violet-600 text-white" : "bg-white text-violet-700 hover:bg-violet-200"}`}>
                          {tab === "generate" ? "✨ Generate" : tab === "rewrite" ? "✏️ Rewrite" : "💡 Ideas"}
                        </button>
                      ))}
                    </div>
                    <button onClick={() => setShowAiPanel(false)} className="ml-auto w-5 h-5 flex items-center justify-center rounded hover:bg-violet-200 text-violet-600 transition-colors">
                      <X className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Generate tab */}
                  {aiTab === "generate" && (
                    <div className="p-3 space-y-3">
                      <div>
                        <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">What's this post about?</label>
                        <input value={aiTopic} onChange={e => setAiTopic(e.target.value)} onKeyDown={e => e.key === "Enter" && handleAiGenerate()}
                          placeholder="e.g. AC maintenance tips for summer, New listing in Houston..."
                          className="w-full mt-1 text-xs border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400" />
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <div className="flex-1 min-w-36">
                          <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Tone</label>
                          <select value={aiTone} onChange={e => setAiTone(e.target.value)}
                            className="w-full mt-1 text-xs border rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-violet-300 bg-white">
                            {["professional", "casual", "funny", "inspirational", "urgent"].map(t => (
                              <option key={t} value={t} className="capitalize">{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex flex-col gap-1 mt-1">
                          {([ ["Emojis", aiIncludeEmojis, setAiIncludeEmojis], ["Hashtags", aiIncludeHashtags, setAiIncludeHashtags], ["Call-to-action", aiIncludeCta, setAiIncludeCta] ] as Array<[string, boolean, React.Dispatch<React.SetStateAction<boolean>>]>).map(([label, val, setter]) => (
                            <label key={label} className="flex items-center gap-1.5 cursor-pointer">
                              <input type="checkbox" checked={val} onChange={e => setter(e.target.checked)} className="accent-violet-600 w-3 h-3" />
                              <span className="text-[10px] text-gray-600">{label}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                      {aiGenerated ? (
                        <div className="space-y-2">
                          <div className="p-3 bg-white border rounded-lg text-xs text-gray-800 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">{aiGenerated.caption}</div>
                          {aiGenerated.hashtags.length > 0 && (
                            <div className="flex flex-wrap gap-1">{aiGenerated.hashtags.map(h => (
                              <span key={h} className="text-[10px] px-2 py-0.5 bg-violet-50 text-violet-700 rounded-full border border-violet-200">{h}</span>
                            ))}</div>
                          )}
                          <div className="flex gap-2">
                            <button onClick={() => applyAiCaption(aiGenerated.caption, aiGenerated.hashtags)}
                              className="flex-1 text-xs px-3 py-1.5 rounded-lg bg-violet-600 text-white hover:bg-violet-700 font-medium">
                              Use This Caption
                            </button>
                            <button onClick={handleAiGenerate} disabled={aiLoading}
                              className="text-xs px-3 py-1.5 rounded-lg border border-violet-300 text-violet-700 hover:bg-violet-50 font-medium disabled:opacity-50">
                              {aiLoading ? "…" : "Regenerate"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button onClick={handleAiGenerate} disabled={aiLoading || !aiTopic.trim()}
                          className="w-full text-xs px-3 py-2 rounded-lg bg-violet-600 text-white hover:bg-violet-700 font-medium disabled:opacity-50 flex items-center justify-center gap-1.5">
                          {aiLoading ? <><Loader2 className="w-3 h-3 animate-spin" /> Generating…</> : <><Sparkles className="w-3 h-3" /> Generate Caption</>}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Rewrite tab */}
                  {aiTab === "rewrite" && (
                    <div className="p-3 space-y-3">
                      <div>
                        <label className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Rewrite mode</label>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {[["shorter", "Make Shorter"], ["longer", "Make Longer"], ["professional", "More Professional"], ["casual", "More Casual"], ["funny", "Add Humor"], ["inspirational", "Inspire"], ["urgent", "Add Urgency"], ["add-hooks", "Stronger Hook"], ["add-emojis", "Add Emojis"]].map(([val, label]) => (
                            <button key={val} onClick={() => setAiRewriteTone(val)}
                              className={`text-[10px] px-2.5 py-1 rounded-full border font-medium transition-colors ${aiRewriteTone === val ? "bg-violet-600 text-white border-violet-600" : "bg-white text-gray-700 border-gray-200 hover:border-violet-300 hover:text-violet-700"}`}>
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {!activeContent.trim() && (
                        <p className="text-[10px] text-amber-600 bg-amber-50 px-2 py-1.5 rounded-lg border border-amber-200">Write some content in the editor first, then rewrite it here.</p>
                      )}
                      <button onClick={handleAiRewrite} disabled={aiLoading || !activeContent.trim()}
                        className="w-full text-xs px-3 py-2 rounded-lg bg-violet-600 text-white hover:bg-violet-700 font-medium disabled:opacity-50 flex items-center justify-center gap-1.5">
                        {aiLoading ? <><Loader2 className="w-3 h-3 animate-spin" /> Rewriting…</> : <><Sparkles className="w-3 h-3" /> Rewrite Caption</>}
                      </button>
                    </div>
                  )}

                  {/* Ideas tab */}
                  {aiTab === "ideas" && (
                    <div className="p-3 space-y-2 max-h-80 overflow-y-auto">
                      {aiLoading ? (
                        <div className="flex items-center justify-center py-8 gap-2 text-xs text-violet-600">
                          <Loader2 className="w-4 h-4 animate-spin" /> Generating ideas…
                        </div>
                      ) : aiSuggestions.length === 0 ? (
                        <div className="text-center py-6">
                          <Sparkles className="w-8 h-8 mx-auto mb-2 text-violet-300" />
                          <p className="text-xs text-gray-500">No ideas loaded yet.</p>
                          <button onClick={fetchAiSuggestions} className="mt-2 text-xs text-violet-600 hover:underline font-medium">Fetch ideas for my niche</button>
                        </div>
                      ) : aiSuggestions.map((s, i) => (
                        <div key={i} className="p-2.5 bg-white border rounded-lg hover:border-violet-300 transition-colors group">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 mb-1">
                                <span className="text-[10px] font-semibold text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded">{s.category}</span>
                                <span className="text-[10px] text-gray-400">{s.tone}</span>
                              </div>
                              <div className="text-xs font-medium text-gray-900 mb-0.5">{s.title}</div>
                              <div className="text-[10px] text-gray-500 line-clamp-2 leading-relaxed">{s.caption?.slice(0, 100)}…</div>
                            </div>
                            <button onClick={() => applyAiCaption(s.caption, s.hashtags)}
                              className="shrink-0 text-[10px] px-2 py-1 rounded bg-violet-50 text-violet-700 hover:bg-violet-600 hover:text-white font-medium transition-colors opacity-0 group-hover:opacity-100">
                              Use
                            </button>
                          </div>
                        </div>
                      ))}
                      {aiSuggestions.length > 0 && (
                        <button onClick={fetchAiSuggestions} disabled={aiLoading}
                          className="w-full text-[10px] text-violet-600 hover:text-violet-800 py-1 font-medium">
                          {aiLoading ? "Loading…" : "↻ Refresh ideas"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Follow up comment */}
              <div>
                <button onClick={() => setShowFollowUp(!showFollowUp)}
                  className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 transition-colors">
                  <MessageCircle className="w-4 h-4 text-blue-500" />
                  Follow up comment
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showFollowUp ? "rotate-180" : ""}`} />
                </button>
                {showFollowUp && (
                  <div className="mt-2">
                    <Textarea value={followUpComment} onChange={e => setFollowUpComment(e.target.value)}
                      placeholder="Add a follow-up comment to pin to the top of your post…" rows={2} className="text-sm" />
                  </div>
                )}
              </div>

              {/* Advanced options */}
              <div>
                <button onClick={() => setShowAdvanced(!showAdvanced)}
                  className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 transition-colors">
                  Advanced options
                  <ArrowRight className={`w-3.5 h-3.5 transition-transform ${showAdvanced ? "rotate-90" : ""}`} />
                </button>
                {showAdvanced && (
                  <div className="mt-3 p-3 border rounded-xl space-y-3 bg-gray-50/50">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-gray-700">Disable comments</label>
                      <Switch />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-gray-700">Add UTM parameters</label>
                      <Switch />
                    </div>
                  </div>
                )}
              </div>

              {/* Platform-specific options */}
              {selectedPlatforms.includes("facebook") && (
                <div className="border rounded-xl overflow-hidden">
                  <button className="w-full flex items-center gap-2 px-4 py-2.5 bg-blue-50 hover:bg-blue-100 transition-colors text-sm font-medium text-blue-800">
                    <PlatformIcon id="facebook" size={14} />
                    Facebook options
                    <ChevronDown className="w-3.5 h-3.5 ml-auto" />
                  </button>
                  <div className="px-4 py-3 bg-white">
                    <div className="text-xs text-gray-500 mb-2">Post this as</div>
                    <div className="flex gap-4">
                      {(["feed", "reel", "story"] as const).map(t => (
                        <label key={t} className="flex items-center gap-1.5 cursor-pointer">
                          <input type="radio" checked={fbPostType === t} onChange={() => setFbPostType(t)} className="accent-blue-600" />
                          <span className="text-sm capitalize text-gray-700">{t}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {selectedPlatforms.includes("instagram") && (
                <div className="border rounded-xl overflow-hidden">
                  <button className="w-full flex items-center gap-2 px-4 py-2.5 bg-pink-50 hover:bg-pink-100 transition-colors text-sm font-medium text-pink-800">
                    <PlatformIcon id="instagram" size={14} />
                    Instagram options
                    <ChevronDown className="w-3.5 h-3.5 ml-auto" />
                  </button>
                  <div className="px-4 py-3 bg-white">
                    <div className="text-xs text-gray-500 mb-2">Post type</div>
                    <div className="flex gap-4">
                      {(["feed", "reel", "story"] as const).map(t => (
                        <label key={t} className="flex items-center gap-1.5 cursor-pointer">
                          <input type="radio" checked={igPostType === t} onChange={() => setIgPostType(t)} className="accent-pink-600" />
                          <span className="text-sm capitalize text-gray-700">{t}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Right: preview ── */}
          <div className="w-[360px] shrink-0 flex flex-col p-5 bg-gray-50/40 overflow-y-auto">
            <PostPreview
              content={content}
              mediaUrls={mediaUrls}
              platforms={selectedPlatforms}
              pageName={connectedPlatforms.find(c => selectedPlatforms.includes(c.platform))?.pageName || "Houston HVAC Co."}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="border-t px-5 py-3 bg-white flex items-center gap-3 shrink-0">
          {/* Schedule date picker (shown when "Schedule Post" is selected) */}
          {showSchedulePicker && (
            <div className="flex items-center gap-2 flex-1">
              <Input type="date" value={scheduleDate} onChange={e => setScheduleDate(e.target.value)} className="h-9 w-36 text-sm" />
              <Input type="time" value={scheduleTime} onChange={e => setScheduleTime(e.target.value)} className="h-9 w-28 text-sm" />
              <button onClick={() => setShowSchedulePicker(false)} className="text-xs text-gray-400 hover:text-gray-600">Cancel</button>
            </div>
          )}
          <div className="flex-1" />
          <Button variant="outline" onClick={() => doSave("draft")} disabled={saving || (!content.trim() && mediaUrls.length === 0)} className="h-9">
            Save for later
          </Button>
          {/* Post split button */}
          <div className="flex">
            <Button onClick={() => showSchedulePicker ? doSave("schedule") : doSave("now")}
              disabled={saving || (!activeContent.trim() && mediaUrls.length === 0) || overLimit} className="rounded-r-none h-9 px-4">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
              {showSchedulePicker ? (scheduleDate ? "Schedule" : "Schedule Post") : "Post Now"}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button disabled={saving} className="rounded-l-none border-l border-blue-400 h-9 px-2">
                  <ChevronDown className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuItem onClick={() => doSave("now")} className="gap-2.5 py-2.5">
                  <Send className="w-4 h-4 text-blue-500" />
                  <div><div className="text-sm font-medium">Post Now</div><div className="text-xs text-muted-foreground">Send out this post to the selected social channels/accounts</div></div>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => { setShowSchedulePicker(true); }} className="gap-2.5 py-2.5">
                  <Clock className="w-4 h-4 text-blue-500" />
                  <div><div className="text-sm font-medium">Schedule Post</div><div className="text-xs text-muted-foreground">Schedule a post for a later date or time</div></div>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => doSave("approval")} className="gap-2.5 py-2.5">
                  <CheckCircle2 className="w-4 h-4 text-yellow-500" />
                  <div><div className="text-sm font-medium">Send Post for Approval</div><div className="text-xs text-muted-foreground">Send for approval first within your agency or organization</div></div>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowRecurringDialog(true)} className="gap-2.5 py-2.5">
                  <Repeat2 className="w-4 h-4 text-violet-500" />
                  <div><div className="text-sm font-medium">Schedule Recurring Posts</div><div className="text-xs text-muted-foreground">Set frequency, days, and time for recurring posts</div></div>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => doSave("queue")} className="gap-2.5 py-2.5">
                  <InfinityIcon className="w-4 h-4 text-green-500" />
                  <div><div className="text-sm font-medium">Add to Queue</div><div className="text-xs text-muted-foreground">Add this evergreen post to the auto-publish queue</div></div>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Click-outside to close platform picker */}
        {showPlatformPicker && <div className="fixed inset-0 z-40" onClick={() => setShowPlatformPicker(false)} />}
      </SheetContent>
    </Sheet>

    {/* Recurring config dialog — nested outside main dialog to avoid z-index issues */}
    <Sheet open={showRecurringDialog} onOpenChange={v => !v && setShowRecurringDialog(false)}>
      <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
        <SheetTitle className="text-base font-semibold">Schedule Recurring Posts</SheetTitle>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs text-gray-600">Frequency</Label>
            <div className="grid grid-cols-4 gap-2">
              {["daily", "weekly", "monthly", "yearly"].map(f => (
                <button key={f} onClick={() => setRecurringConfig(c => ({ ...c, frequency: f }))}
                  className={`py-2 text-sm rounded-lg border font-medium capitalize transition-colors ${recurringConfig.frequency === f ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-700 hover:border-blue-300"}`}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          {recurringConfig.frequency === "weekly" && (
            <div className="space-y-1.5">
              <Label className="text-xs text-gray-600">Days of week</Label>
              <div className="flex flex-wrap gap-2">
                {["monday","tuesday","wednesday","thursday","friday","saturday","sunday"].map(d => (
                  <button key={d} onClick={() => setRecurringConfig(c => ({
                    ...c, days: c.days.includes(d) ? c.days.filter(x => x !== d) : [...c.days, d]
                  }))}
                    className={`px-3 py-1.5 text-xs rounded-full border font-medium capitalize transition-colors ${recurringConfig.days.includes(d) ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-700 hover:border-blue-300"}`}>
                    {d.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(recurringConfig.frequency === "monthly" || recurringConfig.frequency === "yearly") && (
            <div className="space-y-1.5">
              <Label className="text-xs text-gray-600">
                {recurringConfig.frequency === "yearly" ? "Day of year (month and day)" : "Day of month"}
              </Label>
              {recurringConfig.frequency === "monthly" ? (
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: 31 }, (_, i) => i + 1).map(d => (
                    <button key={d} onClick={() => setRecurringConfig(c => ({ ...c, dayOfMonth: d }))}
                      className={`py-1.5 text-xs rounded border font-medium transition-colors ${recurringConfig.dayOfMonth === d ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-700 hover:border-blue-300"}`}>
                      {d}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-[10px] text-gray-500">Month</Label>
                    <select value={recurringConfig.yearlyMonth || 1}
                      onChange={e => setRecurringConfig(c => ({ ...c, yearlyMonth: parseInt(e.target.value) }))}
                      className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-300">
                      {["January","February","March","April","May","June","July","August","September","October","November","December"].map((m, i) => (
                        <option key={m} value={i + 1}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] text-gray-500">Day</Label>
                    <select value={recurringConfig.dayOfMonth || 1}
                      onChange={e => setRecurringConfig(c => ({ ...c, dayOfMonth: parseInt(e.target.value) }))}
                      className="w-full border rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-300">
                      {Array.from({ length: 31 }, (_, i) => i + 1).map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-gray-600">Post time</Label>
              <Input type="time" value={recurringConfig.time} onChange={e => setRecurringConfig(c => ({ ...c, time: e.target.value }))} className="h-9 text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-gray-600">End date (optional)</Label>
              <Input type="date" value={recurringConfig.endDate} onChange={e => setRecurringConfig(c => ({ ...c, endDate: e.target.value }))} className="h-9 text-sm" />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowRecurringDialog(false)} className="flex-1 h-9">Cancel</Button>
            <Button onClick={() => { setShowRecurringDialog(false); doSave("recurring"); }} disabled={saving} className="flex-1 h-9">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Repeat2 className="w-4 h-4 mr-1.5" />}
              Save Recurring Schedule
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
    </React.Fragment>
  );
}

// ─── BulkCsvWizard — 3-step wizard ───────────────────────────────────────────
function BulkCsvWizard({ open, onClose, onImport, connections }: {
  open: boolean; onClose: () => void; onImport: (posts: any[]) => void;
  connections: SocialConnection[];
}) {
  const [step, setStep] = useState(1);
  const [format, setFormat] = useState<"basic" | "advanced">("basic");
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvText, setCsvText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [parsedPosts, setParsedPosts] = useState<any[]>([]);
  const [showFormattingTips, setShowFormattingTips] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const connectedPlatforms = connections.filter(c => c.isConnected);

  useEffect(() => {
    if (open) { setStep(1); setCsvFile(null); setCsvText(""); setParsedPosts([]); setSelectedPlatforms(connectedPlatforms.map(c => c.platform)); }
  }, [open]);

  const handleFile = (file: File) => {
    setCsvFile(file);
    const reader = new FileReader();
    reader.onload = e => { if (e.target?.result) setCsvText(String(e.target.result)); };
    reader.readAsText(file);
  };

  const parseCsv = () => {
    const lines = csvText.trim().split("\n").filter(Boolean);
    const header = lines[0]?.toLowerCase() || "";
    const dataLines = header.includes("content") || header.includes("caption") ? lines.slice(1) : lines;
    return dataLines.map((line, i) => {
      const cols = line.split(",").map(c => c.trim().replace(/^["']|["']$/g, ""));
      return { id: i, content: cols[0] || "", scheduledAt: cols[1] || "", link: cols[2] || "", mediaUrl: cols[3] || "" };
    }).filter(p => p.content.length > 0);
  };

  const goToStep2 = () => {
    if (!csvText.trim()) return;
    const posts = parseCsv();
    setParsedPosts(posts);
    setStep(2);
  };

  const goToStep3 = () => {
    if (selectedPlatforms.length === 0) return;
    setStep(3);
  };

  const handleImport = () => {
    const posts = parsedPosts.map(p => ({
      content: p.content, platforms: selectedPlatforms,
      scheduledAt: p.scheduledAt ? new Date(p.scheduledAt).toISOString() : null,
      mediaUrls: p.mediaUrl ? [p.mediaUrl] : [],
    }));
    onImport(posts);
    onClose();
  };

  const STEPS = ["Upload file", "Select Socials", "Review Content"];

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[640px] sm:max-w-none flex flex-col p-0">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <SheetTitle className="text-base font-semibold">Bulk post upload</SheetTitle>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Step indicator */}
        <div className="flex items-center px-6 pt-5 pb-4">
          {STEPS.map((s, i) => (
            <div key={i} className="flex items-center flex-1">
              <div className="flex flex-col items-center gap-1.5">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold border-2 transition-colors ${step > i + 1 ? "bg-blue-600 border-blue-600 text-white" : step === i + 1 ? "border-blue-600 text-blue-600 bg-white" : "border-gray-200 text-gray-400 bg-white"}`}>
                  {step > i + 1 ? <Check className="w-4 h-4" /> : i + 1}
                </div>
                <span className={`text-xs font-medium whitespace-nowrap ${step === i + 1 ? "text-blue-600" : step > i + 1 ? "text-gray-700" : "text-gray-400"}`}>{s}</span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-0.5 mx-3 mb-4 rounded ${step > i + 1 ? "bg-blue-600" : "bg-gray-200"}`} />
              )}
            </div>
          ))}
        </div>

        <Separator />

        {/* Step content */}
        <div className="p-6 min-h-72">
          {step === 1 && (
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900">Upload file</h3>
              {/* Format picker */}
              <div className="grid grid-cols-2 gap-3">
                {([
                  ["basic", "Basic Format", "Basic data types such as date, text, link, and media"],
                  ["advanced", "Advanced Format", "For adding stories, reels, shorts, and supporting fields like GBP, tags, category, first comment, and watermark"],
                ] as const).map(([val, title, desc]) => (
                  <button key={val} onClick={() => setFormat(val)}
                    className={`text-left p-4 rounded-xl border-2 transition-all ${format === val ? "border-blue-500 bg-blue-50" : "border-gray-200 bg-white hover:border-gray-300"}`}>
                    <div className="flex items-start justify-between mb-1.5">
                      <span className="text-sm font-semibold text-gray-900">{title}</span>
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center mt-0.5 ${format === val ? "border-blue-500" : "border-gray-300"}`}>
                        {format === val && <div className="w-2 h-2 rounded-full bg-blue-500" />}
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 leading-relaxed">{desc}</p>
                  </button>
                ))}
              </div>

              {/* Sample file links */}
              <div className="flex items-center gap-3 text-sm">
                <span className="text-gray-500 font-medium">Sample File:</span>
                <button className="text-blue-600 hover:underline font-medium flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" /> CSV
                </button>
                <button className="text-blue-600 hover:underline font-medium flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" /> XLSX
                </button>
              </div>

              {/* Drop zone */}
              <div
                onDragOver={e => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={e => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${dragging ? "border-blue-400 bg-blue-50" : csvFile ? "border-green-400 bg-green-50" : "border-gray-200 hover:border-blue-300 hover:bg-gray-50"}`}
              >
                <input ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
                {csvFile ? (
                  <div className="text-green-700">
                    <Check className="w-10 h-10 mx-auto mb-2 text-green-500" />
                    <p className="font-semibold text-sm">{csvFile.name}</p>
                    <p className="text-xs text-green-600 mt-1">{parseCsv().length} posts found</p>
                  </div>
                ) : (
                  <div className="text-gray-400">
                    <Upload className="w-10 h-10 mx-auto mb-2 text-gray-300" />
                    <p className="text-sm font-medium text-gray-600"><span className="text-blue-600 cursor-pointer hover:underline">Click to upload</span> or drag and drop</p>
                    <p className="text-xs mt-1">File upto 50MB in size are supported.</p>
                  </div>
                )}
              </div>

              {/* Formatting tips */}
              <button onClick={() => setShowFormattingTips(!showFormattingTips)}
                className="w-full flex items-center justify-between px-4 py-3 border rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-2"><FileText className="w-4 h-4 text-blue-500" /> Formatting Tips</div>
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showFormattingTips ? "rotate-180" : ""}`} />
              </button>
              {showFormattingTips && (
                <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 text-sm space-y-2">
                  <p className="font-semibold text-blue-800 text-xs uppercase tracking-wide">CSV Format (Basic)</p>
                  <code className="block text-xs bg-white rounded p-2 border border-blue-200 font-mono text-gray-700">
                    content, scheduled_at, link, media_url<br />
                    "Your post text here", 2026-04-20T10:00:00, https://..., https://image.jpg
                  </code>
                  <ul className="text-xs text-blue-800 space-y-1 list-disc list-inside">
                    <li>Row 1 should be the header row</li>
                    <li>Leave <code>scheduled_at</code> blank to save as draft</li>
                    <li>Use ISO date format: <code>YYYY-MM-DDTHH:MM:SS</code></li>
                    <li>Wrap text containing commas in double quotes</li>
                  </ul>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-gray-900">Select Socials</h3>
                <p className="text-sm text-gray-500 mt-0.5">Choose which accounts to post to for all imported posts.</p>
              </div>
              {connectedPlatforms.length === 0 ? (
                <div className="text-center py-10 text-gray-500">
                  <AlertCircle className="w-10 h-10 mx-auto mb-2 text-gray-300" />
                  <p className="text-sm font-medium">No connected platforms</p>
                  <p className="text-xs mt-1">Connect social accounts first from the Social Planner header.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {connectedPlatforms.map(conn => {
                    const p = PLATFORM_MAP[conn.platform];
                    const selected = selectedPlatforms.includes(conn.platform);
                    return (
                      <button key={conn.platform} onClick={() => setSelectedPlatforms(prev => selected ? prev.filter(x => x !== conn.platform) : [...prev, conn.platform])}
                        className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left ${selected ? "border-blue-500 bg-blue-50" : "border-gray-200 bg-white hover:border-gray-300"}`}>
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${p?.bg} ${p?.border}`}>
                          <PlatformIcon id={conn.platform} size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-gray-900 truncate">{conn.pageName || p?.label}</div>
                          <div className="text-xs text-gray-400">{p?.label}</div>
                        </div>
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${selected ? "border-blue-500 bg-blue-500" : "border-gray-300"}`}>
                          {selected && <Check className="w-3 h-3 text-white" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900">Review Content</h3>
                  <p className="text-sm text-gray-500 mt-0.5">{parsedPosts.length} posts ready to import</p>
                </div>
                <div className="flex gap-1">
                  {selectedPlatforms.map(pid => (
                    <div key={pid} className={`w-6 h-6 rounded-lg flex items-center justify-center border ${PLATFORM_MAP[pid]?.bg} ${PLATFORM_MAP[pid]?.border}`}>
                      <PlatformIcon id={pid} size={12} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="border rounded-xl overflow-hidden">
                <div className="grid grid-cols-[2fr_1fr_1fr] text-xs font-semibold text-gray-500 bg-gray-50 px-4 py-2.5 border-b uppercase tracking-wide">
                  <div>Caption</div><div>Date</div><div>Media</div>
                </div>
                <div className="divide-y max-h-64 overflow-y-auto">
                  {parsedPosts.map((post, i) => (
                    <div key={i} className="grid grid-cols-[2fr_1fr_1fr] gap-3 px-4 py-2.5 text-sm items-center">
                      <div className="truncate text-gray-800">{post.content}</div>
                      <div className="text-xs text-gray-500">{post.scheduledAt ? new Date(post.scheduledAt).toLocaleDateString() : <span className="text-gray-300">Draft</span>}</div>
                      <div className="text-xs text-gray-400 truncate">{post.mediaUrl || "—"}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-4 flex items-center justify-between bg-gray-50/50">
          <Button variant="outline" onClick={onClose} className="h-9">Cancel</Button>
          <div className="flex gap-2">
            {step > 1 && <Button variant="outline" onClick={() => setStep(s => s - 1)} className="h-9">Back</Button>}
            {step < 3 ? (
              <Button onClick={step === 1 ? goToStep2 : goToStep3}
                disabled={(step === 1 && !csvText.trim()) || (step === 2 && selectedPlatforms.length === 0)}
                className="h-9 gap-1.5">
                Next <ChevronDown className="w-4 h-4 rotate-[-90deg]" />
              </Button>
            ) : (
              <Button onClick={handleImport} disabled={parsedPosts.length === 0} className="h-9 gap-1.5">
                <Upload className="w-4 h-4" /> Import {parsedPosts.length} Posts
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Calendar View ────────────────────────────────────────────────────────────
function CalendarView({ posts, onPostClick }: { posts: SocialPost[]; onPostClick: (p: SocialPost) => void }) {
  const [current, setCurrent] = useState(() => new Date());
  const year = current.getFullYear(), month = current.getMonth();
  const monthName = current.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const postsByDay: Record<number, SocialPost[]> = {};
  posts.forEach(post => {
    if (!post.scheduledAt) return;
    const d = new Date(post.scheduledAt);
    if (d.getFullYear() === year && d.getMonth() === month) {
      const day = d.getDate();
      if (!postsByDay[day]) postsByDay[day] = [];
      postsByDay[day].push(post);
    }
  });
  const cells = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const today = new Date();
  const isToday = (d: number) => d === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-6 py-3 border-b bg-white shrink-0">
        <button onClick={() => setCurrent(d => new Date(d.getFullYear(), d.getMonth() - 1, 1))} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"><ChevronLeft className="w-4 h-4" /></button>
        <div className="flex items-center gap-3">
          <span className="font-semibold text-gray-900">{monthName}</span>
          <button onClick={() => setCurrent(new Date())} className="text-xs text-blue-600 hover:underline">Today</button>
        </div>
        <button onClick={() => setCurrent(d => new Date(d.getFullYear(), d.getMonth() + 1, 1))} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"><ChevronRight className="w-4 h-4" /></button>
      </div>
      <div className="grid grid-cols-7 border-b shrink-0 bg-gray-50">
        {DAYS_OF_WEEK.map(d => <div key={d} className="py-2 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide">{d}</div>)}
      </div>
      <div className="flex-1 grid grid-cols-7 auto-rows-fr overflow-hidden">
        {cells.map((day, idx) => {
          const dayPosts = day ? (postsByDay[day] || []) : [];
          return (
            <div key={idx} className={`border-r border-b p-1.5 flex flex-col gap-1 overflow-hidden min-h-0 ${day ? "bg-white hover:bg-blue-50/30 cursor-pointer transition-colors" : "bg-gray-50/40"}`}>
              {day && (
                <>
                  <div className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-medium self-end ${isToday(day) ? "bg-blue-600 text-white" : "text-gray-700"}`}>{day}</div>
                  {dayPosts.slice(0, 3).map(post => {
                    const st = STATUS_CONFIG[post.status];
                    const firstPlatform = post.platforms[0];
                    return (
                      <div key={post.id} onClick={e => { e.stopPropagation(); onPostClick(post); }}
                        className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] leading-tight truncate cursor-pointer hover:opacity-80 border ${st.className}`}>
                        <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${st.dot}`} />
                        {firstPlatform && <span className="flex-shrink-0"><PlatformIcon id={firstPlatform} size={9} /></span>}
                        <span className="truncate">{post.content.substring(0, 28)}</span>
                      </div>
                    );
                  })}
                  {dayPosts.length > 3 && <div className="text-[10px] text-muted-foreground px-1">+{dayPosts.length - 3} more</div>}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── PostCard ─────────────────────────────────────────────────────────────────
function PostCard({ post, onEdit, onDelete, onPublish, onDuplicate }: {
  post: SocialPost; onEdit: () => void; onDelete: () => void; onPublish: () => void; onDuplicate: () => void;
}) {
  const st = STATUS_CONFIG[post.status];
  const typeConf = POST_TYPE_CONFIG[post.postType];
  const TypeIcon = typeConf.icon;
  return (
    <div className="bg-white border rounded-xl p-4 hover:shadow-sm transition-shadow">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <Badge variant="outline" className={`text-[10px] px-1.5 py-0.5 gap-1 ${st.className}`}>
              <div className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />{st.label}
            </Badge>
            <Badge variant="outline" className={`text-[10px] px-1.5 py-0.5 gap-1 ${typeConf.color}`}>
              <TypeIcon className="w-2.5 h-2.5" />{typeConf.label}
            </Badge>
            <div className="flex gap-1 ml-1">
              {(post.platforms || []).slice(0, 5).map(pid => (
                <div key={pid} className={`w-5 h-5 rounded-md flex items-center justify-center border ${PLATFORM_MAP[pid]?.bg || "bg-gray-50"} ${PLATFORM_MAP[pid]?.border || "border-gray-200"}`}>
                  <PlatformIcon id={pid} size={11} />
                </div>
              ))}
            </div>
            <div className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" />{post.scheduledAt ? fmtDate(post.scheduledAt) : "Draft — no schedule"}
            </div>
          </div>
          <p className="text-sm text-gray-700 line-clamp-2 leading-relaxed">{post.content}</p>
          {post.mediaUrls && post.mediaUrls.length > 0 && (
            <div className="mt-2 flex gap-1.5">
              {post.mediaUrls.slice(0, 3).map((url, i) => (
                <div key={i} className="w-12 h-12 rounded-lg overflow-hidden bg-gray-100 border flex-shrink-0">
                  <img src={url} alt="" className="w-full h-full object-cover" onError={e => (e.currentTarget.style.display = "none")} />
                </div>
              ))}
            </div>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0"><MoreHorizontal className="w-4 h-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem onClick={onEdit} className="gap-2 text-xs"><Edit3 className="w-3.5 h-3.5" /> Edit</DropdownMenuItem>
            <DropdownMenuItem onClick={onDuplicate} className="gap-2 text-xs"><FileText className="w-3.5 h-3.5" /> Duplicate</DropdownMenuItem>
            {post.status !== "published" && <DropdownMenuItem onClick={onPublish} className="gap-2 text-xs"><Send className="w-3.5 h-3.5" /> Publish Now</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onDelete} className="gap-2 text-xs text-destructive focus:text-destructive"><Trash2 className="w-3.5 h-3.5" /> Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

// ─── SuggestionsView ─────────────────────────────────────────────────────────
const CATEGORY_CONFIG: Record<string, { label: string; color: string }> = {
  educational:  { label: "Educational",  color: "bg-blue-50 text-blue-700 border-blue-200"       },
  promotional:  { label: "Promotional",  color: "bg-violet-50 text-violet-700 border-violet-200" },
  engagement:   { label: "Engagement",   color: "bg-orange-50 text-orange-700 border-orange-200" },
  storytelling: { label: "Storytelling", color: "bg-rose-50 text-rose-700 border-rose-200"       },
  trending:     { label: "Trending",     color: "bg-green-50 text-green-700 border-green-200"    },
};

function SuggestionsView({ accountId, onUseCaption }: {
  accountId: number;
  onUseCaption: (caption: string, hashtags: string[], platforms: string[]) => void;
}) {
  const { toast } = useToast();
  const [suggestions, setSuggestions] = useState<PostSuggestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState<SuggestionsMeta | null>(null);
  const [platformFilter, setPlatformFilter] = useState<string[]>([]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const load = useCallback(async (platforms: string[] = []) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ count: "8" });
      if (platforms.length > 0) params.set("platforms", platforms.join(","));
      const data = await apiFetch<{ suggestions: PostSuggestionItem[]; meta: SuggestionsMeta }>(`/accounts/${accountId}/social/suggestions?${params}`);
      setSuggestions(data.suggestions ?? []);
      setMeta(data.meta ?? null);
    } catch { toast({ title: "Failed to load suggestions", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { load(platformFilter); }, [load]);

  const handlePlatformToggle = (pid: string) => {
    setPlatformFilter(prev => {
      const next = prev.includes(pid) ? prev.filter(p => p !== pid) : [...prev, pid];
      load(next);
      return next;
    });
  };

  const handleCopy = (caption: string, idx: number) => {
    navigator.clipboard.writeText(caption).then(() => {
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 2000);
    });
  };

  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
    </div>
  );

  return (
    <div className="h-full overflow-y-auto bg-gray-50">
      <div className="max-w-5xl mx-auto px-6 py-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-violet-600" />
              </div>
              <h2 className="font-bold text-gray-900 text-base">AI Post Ideas</h2>
              {meta?.monthName && (
                <span className="text-xs px-2 py-0.5 bg-violet-50 text-violet-700 rounded-full border border-violet-200 font-medium">
                  {meta.monthName}
                </span>
              )}
              {meta?.niche && (
                <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full capitalize font-medium">
                  {meta.niche}
                </span>
              )}
            </div>
            {meta !== null && meta.seasonalTopics.length > 0 && (
              <p className="text-xs text-muted-foreground mt-1 ml-10">
                Seasonal focus: {meta.seasonalTopics.slice(0, 2).join(" · ")}
              </p>
            )}
          </div>
          <Button size="sm" variant="outline" onClick={() => load(platformFilter)} className="gap-1.5 h-8 text-xs">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Ideas
          </Button>
        </div>

        {/* Platform filter chips */}
        <div className="flex items-center gap-2 mb-5 flex-wrap">
          <span className="text-xs text-gray-500 font-medium">Filter by platform:</span>
          {PLATFORMS.map(p => {
            const active = platformFilter.includes(p.id);
            return (
              <button key={p.id} onClick={() => handlePlatformToggle(p.id)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-medium transition-all ${active ? `${p.bg} ${p.border} ${p.textColor}` : "bg-white border-gray-200 text-gray-500 hover:border-gray-300"}`}>
                <PlatformIcon id={p.id} size={10} />
                {p.label}
              </button>
            );
          })}
          {platformFilter.length > 0 && (
            <button onClick={() => { setPlatformFilter([]); load([]); }}
              className="text-xs text-gray-400 hover:text-gray-600 px-1">Clear</button>
          )}
        </div>

        {/* Suggestion cards grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {suggestions.map((s, i) => {
            const catConf = CATEGORY_CONFIG[s.category] ?? CATEGORY_CONFIG.educational;
            return (
              <div key={i} className="bg-white border rounded-xl p-4 hover:shadow-sm transition-shadow flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className={`text-[10px] px-1.5 py-0.5 ${catConf.color}`}>
                        {catConf.label}
                      </Badge>
                      {s.tone && <span className="text-[10px] text-gray-400 capitalize">{s.tone}</span>}
                    </div>
                    <h3 className="font-semibold text-sm text-gray-900 mt-1.5">{s.title}</h3>
                  </div>
                  <div className="flex gap-0.5 shrink-0">
                    {(s.platforms ?? []).slice(0, 3).map((pid) => (
                      <div key={pid} className={`w-6 h-6 rounded-md flex items-center justify-center border ${PLATFORM_MAP[pid]?.bg ?? "bg-gray-50"} ${PLATFORM_MAP[pid]?.border ?? "border-gray-200"}`}>
                        <PlatformIcon id={pid} size={11} />
                      </div>
                    ))}
                  </div>
                </div>

                {s.seasonalContext && (
                  <div className="text-[10px] text-violet-600 bg-violet-50 px-2.5 py-1.5 rounded-lg font-medium">
                    ✦ Seasonal: {s.seasonalContext}
                  </div>
                )}

                <p className="text-xs text-gray-600 leading-relaxed line-clamp-5 flex-1">{s.caption}</p>

                {(s.hashtags?.length ?? 0) > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {(s.hashtags as string[]).slice(0, 4).map(h => (
                      <span key={h} className="text-[10px] px-1.5 py-0.5 bg-gray-50 text-gray-500 rounded border">{h}</span>
                    ))}
                    {s.hashtags.length > 4 && <span className="text-[10px] text-gray-400">+{s.hashtags.length - 4}</span>}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <Button size="sm" className="flex-1 h-7 text-xs gap-1.5 bg-violet-600 hover:bg-violet-700"
                    onClick={() => onUseCaption(s.caption, s.hashtags ?? [], s.platforms ?? [])}>
                    <ArrowRight className="w-3 h-3" /> Use This
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
                    onClick={() => handleCopy(s.caption, i)}>
                    {copiedIdx === i ? <><Check className="w-3 h-3 text-green-600" /> Copied</> : "Copy"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        {suggestions.length === 0 && !loading && (
          <div className="text-center py-20">
            <Sparkles className="w-10 h-10 text-violet-200 mx-auto mb-3" />
            <p className="font-medium text-gray-600">No suggestions yet</p>
            <p className="text-sm mt-1 text-muted-foreground">Refresh to generate AI post ideas for your niche.</p>
            <Button className="mt-4 gap-2" size="sm" onClick={() => load(platformFilter)}>
              <RefreshCw className="w-4 h-4" /> Generate Ideas
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── ChipTagInput ─────────────────────────────────────────────────────────────
function ChipTagInput({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const addTag = (val: string) => {
    const tag = val.trim().replace(/^#+/, "").trim();
    if (!tag) return;
    const formatted = `#${tag}`;
    if (!tags.includes(formatted)) onChange([...tags, formatted]);
    setInput("");
  };

  const removeTag = (idx: number) => onChange(tags.filter((_, i) => i !== idx));

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === " " || e.key === ",") {
      e.preventDefault();
      addTag(input);
    } else if (e.key === "Backspace" && !input) {
      removeTag(tags.length - 1);
    }
  };

  return (
    <div
      className="border rounded-lg p-2 flex flex-wrap gap-1.5 min-h-[76px] cursor-text bg-white focus-within:ring-1 focus-within:ring-ring focus-within:border-input"
      onClick={() => inputRef.current?.focus()}
    >
      {tags.map((tag, i) => (
        <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 bg-violet-50 text-violet-700 border border-violet-200 rounded-full text-[11px] font-medium">
          {tag}
          <button type="button" onClick={e => { e.stopPropagation(); removeTag(i); }} className="hover:text-red-500 transition-colors ml-0.5">
            <X className="w-2.5 h-2.5" />
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        value={input}
        onChange={e => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => { if (input) addTag(input); }}
        placeholder={tags.length === 0 ? "Type a tag and press Space or Enter…" : ""}
        className="flex-1 min-w-[140px] outline-none text-xs bg-transparent py-0.5"
      />
    </div>
  );
}

// ─── HashtagGroupsDialog ──────────────────────────────────────────────────────
const COLOR_SWATCHES = ["#6366f1","#3b82f6","#0ea5e9","#10b981","#f59e0b","#ef4444","#ec4899","#8b5cf6","#14b8a6","#f97316","#64748b","#1f2937"];

function HashtagGroupsDialog({ open, onClose, accountId }: { open: boolean; onClose: () => void; accountId: number }) {
  const { toast } = useToast();
  const [groups, setGroups] = useState<HashtagGroupItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingGroup, setEditingGroup] = useState<HashtagGroupItem | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState<HashtagGroupForm>({ name: "", hashtags: [], color: "#6366f1", platforms: [], isDefault: false });
  const [saving, setSaving] = useState(false);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await apiFetch<HashtagGroupItem[]>(`/accounts/${accountId}/hashtag-groups`);
      setGroups(rows);
    } catch { toast({ title: "Failed to load hashtag groups", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { if (open) loadGroups(); }, [open, loadGroups]);

  const openEdit = (g: HashtagGroupItem) => {
    setEditingGroup(g);
    setForm({ name: g.name, hashtags: g.hashtags, color: g.color ?? "#6366f1", platforms: g.platforms ?? [], isDefault: g.isDefault ?? false });
    setShowCreateForm(false);
  };

  const openCreate = () => {
    setEditingGroup(null);
    setForm({ name: "", hashtags: [], color: "#6366f1", platforms: [], isDefault: false });
    setShowCreateForm(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || form.hashtags.length === 0) return;
    setSaving(true);
    try {
      const body = { name: form.name.trim(), hashtags: form.hashtags, color: form.color, platforms: form.platforms, isDefault: form.isDefault };
      if (editingGroup) {
        await apiFetch(`/accounts/${accountId}/hashtag-groups/${editingGroup.id}`, { method: "PUT", body: JSON.stringify(body) });
        toast({ title: "Group updated" });
      } else {
        await apiFetch(`/accounts/${accountId}/hashtag-groups`, { method: "POST", body: JSON.stringify(body) });
        toast({ title: "Group created" });
      }
      setEditingGroup(null); setShowCreateForm(false);
      loadGroups();
    } catch { toast({ title: "Failed to save group", variant: "destructive" }); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/accounts/${accountId}/hashtag-groups/${id}`, { method: "DELETE" });
      setGroups(prev => prev.filter(g => g.id !== id));
      toast({ title: "Group deleted" });
    } catch { toast({ title: "Failed to delete", variant: "destructive" }); }
  };

  const handleSetDefault = async (g: HashtagGroupItem) => {
    try {
      await apiFetch(`/accounts/${accountId}/hashtag-groups/${g.id}`, { method: "PUT", body: JSON.stringify({ isDefault: !g.isDefault }) });
      loadGroups();
    } catch { toast({ title: "Failed to update", variant: "destructive" }); }
  };

  const togglePlatform = (pid: string) => {
    setForm(prev => ({ ...prev, platforms: prev.platforms.includes(pid) ? prev.platforms.filter(p => p !== pid) : [...prev.platforms, pid] }));
  };

  const showForm = showCreateForm || editingGroup !== null;

  return (
    <Sheet open={open} onOpenChange={v => !v && onClose()}>
      <SheetContent className="w-[640px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center">
              <BookMarked className="w-4 h-4 text-violet-600" />
            </div>
            <SheetTitle>Hashtag Groups</SheetTitle>
            <span className="text-xs text-muted-foreground">({groups.length} group{groups.length !== 1 ? "s" : ""})</span>
          </div>
        </SheetHeader>

        <div className="flex flex-1 overflow-hidden min-h-0">
          {/* Groups list */}
          <div className={`flex flex-col ${showForm ? "w-1/2 border-r" : "w-full"} overflow-hidden`}>
            <div className="flex items-center justify-between px-4 py-2.5 border-b bg-gray-50/50 shrink-0">
              <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">All Groups</span>
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={openCreate}>
                <Plus className="w-3 h-3" /> New Group
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
              ) : groups.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <BookMarked className="w-8 h-8 mx-auto mb-2 text-gray-200" />
                  <p className="text-sm">No hashtag groups yet</p>
                  <button onClick={openCreate} className="text-xs text-blue-600 mt-1 hover:underline">Create your first group</button>
                </div>
              ) : (
                <div className="divide-y">
                  {groups.map((g) => (
                    <div key={g.id} className={`flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors group ${editingGroup?.id === g.id ? "bg-violet-50" : ""}`}>
                      <div className="w-4 h-4 rounded-full shrink-0 border border-black/10 shadow-sm" style={{ backgroundColor: g.color ?? "#6366f1" }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-gray-800 truncate">{g.name}</span>
                          {g.isDefault && <span className="text-[9px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-medium">default</span>}
                          {(g.usageCount ?? 0) > 0 && <span className="text-[10px] text-gray-400">{g.usageCount}× used</span>}
                        </div>
                        <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                          {(g.platforms ?? []).map((pid: string) => (
                            <div key={pid} className={`w-4 h-4 rounded flex items-center justify-center ${PLATFORM_MAP[pid]?.bg ?? "bg-gray-50"}`}>
                              <PlatformIcon id={pid} size={9} />
                            </div>
                          ))}
                          <span className="text-[10px] text-gray-400 truncate ml-0.5">{g.hashtags.slice(0, 4).join(" ")}{g.hashtags.length > 4 ? ` +${g.hashtags.length - 4}` : ""}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <button onClick={() => handleSetDefault(g)} title={g.isDefault ? "Remove default" : "Set as default"}
                          className={`w-6 h-6 flex items-center justify-center rounded transition-colors ${g.isDefault ? "text-blue-600 bg-blue-50" : "text-gray-400 hover:text-blue-600 hover:bg-blue-50"}`}>
                          <Check className="w-3 h-3" />
                        </button>
                        <button onClick={() => openEdit(g)}
                          className="w-6 h-6 flex items-center justify-center rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button onClick={() => handleDelete(g.id)}
                          className="w-6 h-6 flex items-center justify-center rounded text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Edit / Create form */}
          {showForm && (
            <div className="w-1/2 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b bg-gray-50/50 shrink-0">
                <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">{editingGroup ? "Edit Group" : "New Group"}</span>
                <button onClick={() => { setEditingGroup(null); setShowCreateForm(false); }}
                  className="w-6 h-6 flex items-center justify-center rounded hover:bg-gray-100 text-gray-400 transition-colors">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-600">Group Name</label>
                  <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Summer Promotions" className="h-8 text-sm" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-600">Color</label>
                  <div className="flex flex-wrap gap-2">
                    {COLOR_SWATCHES.map(c => (
                      <button key={c} onClick={() => setForm(f => ({ ...f, color: c }))}
                        className={`w-7 h-7 rounded-full border-2 transition-all ${form.color === c ? "border-gray-800 scale-110 shadow-md" : "border-transparent hover:border-gray-300"}`}
                        style={{ backgroundColor: c }} />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="w-6 h-6 rounded-full border border-black/10" style={{ backgroundColor: form.color }} />
                    <Input value={form.color} onChange={e => setForm(f => ({ ...f, color: e.target.value }))} placeholder="#6366f1" className="h-7 text-xs w-28" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-600">Platforms (optional — for auto-filtering)</label>
                  <div className="flex flex-wrap gap-1.5">
                    {PLATFORMS.map(p => {
                      const sel = form.platforms.includes(p.id);
                      return (
                        <button key={p.id} onClick={() => togglePlatform(p.id)}
                          className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-medium transition-all ${sel ? `${p.bg} ${p.border} ${p.textColor}` : "bg-white border-gray-200 text-gray-500 hover:border-gray-300"}`}>
                          <PlatformIcon id={p.id} size={10} />
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-gray-400">Groups pinned to platforms appear first when those platforms are selected.</p>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-gray-600">Hashtags</label>
                    {form.hashtags.length > 0 && (
                      <span className="text-[10px] text-gray-400">{form.hashtags.length} tag{form.hashtags.length !== 1 ? "s" : ""}</span>
                    )}
                  </div>
                  <ChipTagInput tags={form.hashtags} onChange={tags => setForm(f => ({ ...f, hashtags: tags.slice(0, 30) }))} />
                  <p className="text-[10px] text-gray-400">Press Space, Enter, or comma to add. Backspace removes last. Max 30 tags.</p>
                </div>
                <div className="flex items-center justify-between py-2 border rounded-lg px-3">
                  <div>
                    <div className="text-xs font-medium text-gray-700">Set as Default</div>
                    <div className="text-[10px] text-gray-400">Auto-apply in composer. Only one group can be default.</div>
                  </div>
                  <Switch checked={form.isDefault} onCheckedChange={v => setForm(f => ({ ...f, isDefault: v }))} />
                </div>
              </div>
              <div className="px-4 py-3 border-t bg-gray-50/50 flex gap-2 shrink-0">
                <Button size="sm" className="flex-1 h-8" onClick={handleSave} disabled={saving || !form.name.trim() || form.hashtags.length === 0}>
                  {saving ? <><Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> Saving…</> : editingGroup ? "Save Changes" : "Create Group"}
                </Button>
                <Button size="sm" variant="outline" className="h-8" onClick={() => { setEditingGroup(null); setShowCreateForm(false); }}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── AccountSocialPlanner ─────────────────────────────────────────────────────
export function AccountSocialPlanner({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [connections, setConnections] = useState<SocialConnection[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"calendar" | "list" | "queue" | "suggestions">("calendar");
  const [statusFilter, setStatusFilter] = useState("all");
  const [platformFilter, setPlatformFilter] = useState("all");

  const [composerOpen, setComposerOpen] = useState(false);
  const [csvWizardOpen, setCsvWizardOpen] = useState(false);
  const [editPost, setEditPost] = useState<SocialPost | null>(null);
  const [hashtagGroupsOpen, setHashtagGroupsOpen] = useState(false);
  const [suggestionDraft, setSuggestionDraft] = useState<{ caption: string; hashtags: string[]; platforms: string[] } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [conns, postRows] = await Promise.all([
        apiFetch<SocialConnection[]>(`/accounts/${accountId}/social/connections`),
        apiFetch<SocialPost[]>(`/accounts/${accountId}/social/posts`),
      ]);
      setConnections(conns); setPosts(postRows);
    } catch { toast({ title: "Failed to load social planner", variant: "destructive" }); }
    finally { setLoading(false); }
  }, [accountId]);

  useEffect(() => { load(); }, [load]);

  const filteredPosts = posts.filter(p => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    if (platformFilter !== "all" && !p.platforms.includes(platformFilter)) return false;
    return true;
  });
  const listPosts = [...filteredPosts].sort((a, b) => (a.scheduledAt ? new Date(a.scheduledAt).getTime() : 0) - (b.scheduledAt ? new Date(b.scheduledAt).getTime() : 0));
  const queuePosts = filteredPosts.filter(p => p.postType === "evergreen");

  const handleConnect = (platform: string) => {
    const label = PLATFORM_MAP[platform]?.label ?? platform;
    toast({ title: `Connect ${label}`, description: "Configure your social connections from the Integrations page." });
    setLocation(`/accounts/${accountId}/integrations`);
  };
  const handleDisconnect = async (platform: string) => {
    try {
      await apiFetch(`/accounts/${accountId}/social/connections/${platform}/disconnect`, { method: "POST" });
      setConnections(prev => prev.map(c => c.platform === platform ? { ...c, isConnected: false } : c));
      toast({ title: `${PLATFORM_MAP[platform]?.label} disconnected` });
    } catch { toast({ title: "Failed to disconnect", variant: "destructive" }); }
  };
  const handleSavePost = async (data: any) => {
    try {
      if (editPost) {
        const updated = await apiFetch<SocialPost>(`/accounts/${accountId}/social/posts/${editPost.id}`, { method: "PATCH", body: JSON.stringify(data) });
        setPosts(prev => prev.map(p => p.id === updated.id ? updated : p));
        toast({ title: "Post updated" });
      } else {
        const row = await apiFetch<SocialPost>(`/accounts/${accountId}/social/posts`, { method: "POST", body: JSON.stringify(data) });
        setPosts(prev => [row, ...prev]);
        toast({ title: data.status === "published" ? "Post published!" : data.status === "draft" ? "Draft saved" : "Post scheduled" });
      }
      setComposerOpen(false); setEditPost(null);
    } catch { toast({ title: "Failed to save post", variant: "destructive" }); }
  };
  const handleBulkImport = async (posts: any[]) => {
    try {
      const rows = await apiFetch<SocialPost[]>(`/accounts/${accountId}/social/posts/bulk`, { method: "POST", body: JSON.stringify({ posts }) });
      setPosts(prev => [...rows, ...prev]);
      toast({ title: `${rows.length} posts imported successfully` });
    } catch { toast({ title: "Import failed", variant: "destructive" }); }
  };
  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/accounts/${accountId}/social/posts/${id}`, { method: "DELETE" });
      setPosts(prev => prev.filter(p => p.id !== id));
      toast({ title: "Post deleted" });
    } catch { toast({ title: "Failed to delete", variant: "destructive" }); }
  };
  const handlePublishNow = async (post: SocialPost) => {
    try {
      const updated = await apiFetch<SocialPost>(`/accounts/${accountId}/social/posts/${post.id}`, { method: "PATCH", body: JSON.stringify({ status: "published" }) });
      setPosts(prev => prev.map(p => p.id === updated.id ? updated : p));
      toast({ title: "Post published!" });
    } catch { toast({ title: "Failed to publish", variant: "destructive" }); }
  };
  const handleDuplicate = async (post: SocialPost) => {
    try {
      const row = await apiFetch<SocialPost>(`/accounts/${accountId}/social/posts`, { method: "POST", body: JSON.stringify({ content: post.content, platforms: post.platforms, mediaUrls: post.mediaUrls, status: "draft", postType: post.postType }) });
      setPosts(prev => [row, ...prev]);
      toast({ title: "Post duplicated as draft" });
    } catch { toast({ title: "Failed to duplicate", variant: "destructive" }); }
  };
  const openEdit = (post: SocialPost) => { setEditPost(post); setComposerOpen(true); };
  const handleUseSuggestion = (caption: string, hashtags: string[], platforms: string[]) => {
    setSuggestionDraft({ caption, hashtags, platforms });
    setEditPost(null);
    setComposerOpen(true);
    setView("calendar");
  };

  const connectedCount = connections.filter(c => c.isConnected).length;
  const stats = [
    { label: "Scheduled", count: posts.filter(p => p.status === "scheduled").length,    color: "text-blue-700",   bg: "bg-blue-50"  },
    { label: "Published", count: posts.filter(p => p.status === "published").length,    color: "text-green-700",  bg: "bg-green-50" },
    { label: "Drafts",    count: posts.filter(p => p.status === "draft").length,        color: "text-gray-600",   bg: "bg-gray-100" },
    { label: "Evergreen", count: posts.filter(p => p.postType === "evergreen").length,  color: "text-teal-700",   bg: "bg-teal-50"  },
  ];

  if (loading) {
    return <div className="-m-6 flex items-center justify-center h-[calc(100vh-56px)]"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="-m-6 flex flex-col h-[calc(100vh-56px)] bg-gray-50 min-w-0">
      {/* ── Top bar ─── */}
      <div className="bg-white border-b shrink-0 min-w-0">

        {/* Row 1: title · view tabs · actions */}
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-gray-100">
          {/* Title */}
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
              <Share2 className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-gray-900 leading-tight">Social Planner</h1>
              <p className="text-[10px] text-muted-foreground leading-tight">
                {connectedCount} connected · {posts.filter(p => p.status === "scheduled").length} scheduled
              </p>
            </div>
          </div>

          <div className="flex-1 min-w-0" />

          {/* Stats pills — hidden on narrow screens */}
          <div className="hidden xl:flex items-center gap-1.5 shrink-0">
            {stats.map(s => (
              <div key={s.label} className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${s.bg} ${s.color}`}>
                <span>{s.count}</span>
                <span className="font-normal opacity-80">{s.label}</span>
              </div>
            ))}
          </div>

          {/* View toggle */}
          <div className="flex items-center bg-gray-100 rounded-lg p-0.5 shrink-0">
            {([["calendar", CalIcon, "Calendar"], ["list", List, "List"], ["queue", InfinityIcon, "Queue"], ["suggestions", Sparkles, "Ideas"]] as const).map(([v, Icon, label]) => (
              <button key={v} onClick={() => setView(v)}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-all whitespace-nowrap ${view === v ? (v === "suggestions" ? "bg-white shadow-sm text-violet-700" : "bg-white shadow-sm text-gray-800") : "text-gray-500 hover:text-gray-700"}`}>
                <Icon className="w-3 h-3" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          {/* Hashtag Groups */}
          <Button size="sm" variant="outline" className="gap-1 h-7 text-[11px] px-2.5 shrink-0" onClick={() => setHashtagGroupsOpen(true)}>
            <BookMarked className="w-3 h-3" />
            <span className="hidden sm:inline">Hashtags</span>
          </Button>

          {/* New Post */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" className="gap-1 h-7 text-[11px] px-3 shrink-0">
                <Plus className="w-3.5 h-3.5" />
                <span>New Post</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => { setEditPost(null); setComposerOpen(true); }} className="gap-2 text-sm">
                <Send className="w-4 h-4 text-blue-500" /> Create New Post
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setCsvWizardOpen(true)} className="gap-2 text-sm">
                <Upload className="w-4 h-4 text-gray-500" /> Upload from CSV
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-sm text-gray-400 cursor-not-allowed">
                <Rss className="w-4 h-4" /> RSS Posts
              </DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm text-gray-400 cursor-not-allowed">
                <InfinityIcon className="w-4 h-4" /> Category Queue
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Row 2: Platform chips (wrapping) + compact stats on mobile */}
        <div className="flex items-start gap-3 px-4 py-2 min-w-0">
          {/* Platform chips — flex-wrap so they never overflow */}
          <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
            {PLATFORMS.map(p => {
              const conn = connections.find(c => c.platform === p.id);
              const connected = conn?.isConnected;
              return (
                <div key={p.id}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium whitespace-nowrap transition-colors ${connected ? `${p.bg} ${p.border} ${p.textColor}` : "bg-gray-50 border-gray-200 text-gray-400"}`}>
                  <PlatformIcon id={p.id} size={11} />
                  <span>{p.label}</span>
                  {connected ? (
                    <>
                      <CheckCircle2 className="w-2.5 h-2.5 text-green-500 ml-0.5" />
                      <button onClick={() => handleDisconnect(p.id)}
                        className="ml-0.5 text-gray-300 hover:text-red-500 transition-colors" title="Disconnect">
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </>
                  ) : (
                    <button onClick={() => handleConnect(p.id)}
                      className="ml-1 text-[9px] bg-blue-600 text-white px-1.5 py-px rounded-full hover:bg-blue-700 transition-colors font-semibold">
                      Connect
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Stats on narrow screens where xl pills are hidden */}
          <div className="xl:hidden flex items-center gap-1 shrink-0 pt-0.5">
            {stats.map(s => (
              <div key={s.label} className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold ${s.bg} ${s.color}`}>
                <span>{s.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Filter bar — list / queue views only */}
        {view !== "calendar" && view !== "suggestions" && (
          <div className="flex items-center gap-2 px-4 pb-2 min-w-0">
            <div className="flex gap-1 flex-wrap">
              {["all","scheduled","published","draft","failed","pending_approval"].map(s => (
                <button key={s} onClick={() => setStatusFilter(s)}
                  className={`text-[11px] px-2 py-0.5 rounded-md font-medium transition-colors capitalize ${statusFilter === s ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                  {s === "all" ? "All" : s === "pending_approval" ? "Pending" : s}
                </button>
              ))}
            </div>
            <div className="w-px h-4 bg-gray-200 shrink-0" />
            <Select value={platformFilter} onValueChange={setPlatformFilter}>
              <SelectTrigger className="h-7 text-xs w-36 shrink-0"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Platforms</SelectItem>
                {PLATFORMS.map(p => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* ── Main content ─── */}
      <div className="flex-1 overflow-hidden min-w-0">
        {view === "suggestions" && <SuggestionsView accountId={accountId} onUseCaption={handleUseSuggestion} />}
        {view === "calendar" && <CalendarView posts={posts} onPostClick={openEdit} />}
        {view === "list" && (
          <div className="h-full overflow-y-auto px-6 py-4 space-y-3">
            {listPosts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center"><Share2 className="w-7 h-7 text-blue-400" /></div>
                <div><p className="font-semibold text-gray-700">No posts yet</p><p className="text-sm text-muted-foreground mt-1">Create your first post to get started.</p></div>
                <Button size="sm" onClick={() => { setEditPost(null); setComposerOpen(true); }} className="gap-2 mt-1"><Plus className="w-4 h-4" /> Create Post</Button>
              </div>
            ) : listPosts.map(post => (
              <PostCard key={post.id} post={post} onEdit={() => openEdit(post)} onDelete={() => handleDelete(post.id)} onPublish={() => handlePublishNow(post)} onDuplicate={() => handleDuplicate(post)} />
            ))}
          </div>
        )}
        {view === "queue" && (
          <div className="h-full overflow-y-auto px-6 py-4">
            <div className="max-w-2xl mx-auto">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center"><InfinityIcon className="w-4 h-4 text-green-600" /></div>
                <div><h2 className="font-semibold text-sm text-gray-900">Evergreen Queue</h2><p className="text-xs text-muted-foreground">Reusable posts that automatically recycle</p></div>
                <Button size="sm" variant="outline" className="ml-auto gap-1.5 text-xs h-7" onClick={() => { setEditPost(null); setComposerOpen(true); }}><Plus className="w-3.5 h-3.5" /> Add to Queue</Button>
              </div>
              {queuePosts.length === 0 ? (
                <div className="text-center py-16">
                  <InfinityIcon className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                  <p className="font-medium text-gray-600">Evergreen queue is empty</p>
                  <p className="text-sm mt-1 text-muted-foreground">Add reusable posts to keep channels active.</p>
                  <Button className="mt-4 gap-2" size="sm" onClick={() => { setEditPost(null); setComposerOpen(true); }}><Plus className="w-4 h-4" /> Create Evergreen Post</Button>
                </div>
              ) : queuePosts.map((post, idx) => (
                <div key={post.id} className="bg-white border rounded-xl p-4 flex items-start gap-3 mb-3">
                  <div className="w-7 h-7 rounded-lg bg-green-100 text-green-700 flex items-center justify-center text-xs font-bold flex-shrink-0">{idx + 1}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex gap-1 mb-1.5">{post.platforms.map(pid => (<div key={pid} className={`w-5 h-5 rounded-md flex items-center justify-center border ${PLATFORM_MAP[pid]?.bg || "bg-gray-50"}`}><PlatformIcon id={pid} size={11} /></div>))}</div>
                    <p className="text-sm text-gray-700 line-clamp-2">{post.content}</p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7 shrink-0"><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEdit(post)} className="gap-2 text-xs"><Edit3 className="w-3.5 h-3.5" /> Edit</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleDelete(post.id)} className="gap-2 text-xs text-destructive focus:text-destructive"><Trash2 className="w-3.5 h-3.5" /> Remove</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Dialogs */}
      <ScheduleNowDialog open={composerOpen} onClose={() => { setComposerOpen(false); setEditPost(null); setSuggestionDraft(null); }} onSave={handleSavePost} connections={connections} editPost={editPost} accountId={accountId} suggestionDraft={suggestionDraft} />
      <BulkCsvWizard open={csvWizardOpen} onClose={() => setCsvWizardOpen(false)} onImport={handleBulkImport} connections={connections} />
      <HashtagGroupsDialog open={hashtagGroupsOpen} onClose={() => setHashtagGroupsOpen(false)} accountId={accountId} />
    </div>
  );
}
