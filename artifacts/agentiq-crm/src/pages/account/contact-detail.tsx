import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { formatDistanceToNow, format } from "date-fns";
import {
  loadCustomFields, subscribeCustomFields,
  type CustomField as CField, type CustomFieldStore,
} from "@/lib/custom-fields-store";
import {
  ChevronLeft, ChevronRight, Mail, Phone, Flame, Thermometer, Snowflake,
  MoreHorizontal, Trash2, Plus, X, CheckSquare, FileText,
  DollarSign, Paperclip, CheckCircle2, Circle, User, Send,
  PhoneCall, Activity, Loader2, Bold, Italic,
  Link, Smile, AtSign, Image,
  ChevronDown, Building2,
  Calendar, Pencil, Check,
  Settings, MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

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

interface Contact {
  id: number;
  accountId: number;
  firstName: string | null;
  lastName: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  businessName: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  timezone: string | null;
  dateOfBirth: string | null;
  score: string;
  source: string | null;
  notes: string | null;
  tags: string[];
  customFieldValues: Record<string, unknown>;
  membershipStatus: string | null;
  lastContact: string;
  createdAt: string;
}

interface ConvoMessage {
  id: string;
  type: "note" | "sms" | "email" | "call" | "activity";
  direction?: "in" | "out";
  content: string;
  subject?: string;
  from?: string;
  to?: string;
  createdAt: string;
  author?: string;
}

interface Task {
  id: number;
  title: string;
  completed: boolean;
}

interface Appointment {
  id: number;
  serviceType: string;
  date: string;
  time: string;
  status: string;
  duration: number;
  notes: string | null;
  assignedTo: string | null;
  calendarId: number | null;
}

const SCORE_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  hot:  { label: "Hot",  color: "text-red-600",    icon: Flame },
  warm: { label: "Warm", color: "text-amber-600", icon: Thermometer },
  cool: { label: "Cool", color: "text-blue-600",  icon: Snowflake },
};

const SOURCES = ["Facebook", "Instagram", "Google", "Referral", "Website", "API", "Manual", "Funnel", "Other"];

function initials(name: string) {
  return name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
}
function avatarColor(name: string) {
  const colors = ["bg-violet-500", "bg-blue-500", "bg-emerald-500", "bg-orange-500", "bg-rose-500", "bg-cyan-500"];
  return colors[name.charCodeAt(0) % colors.length];
}

function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const sz = size === "sm" ? "w-7 h-7 text-[10px]" : size === "lg" ? "w-10 h-10 text-sm" : "w-8 h-8 text-xs";
  return (
    <div className={cn("rounded-full flex items-center justify-center font-semibold text-white shrink-0", avatarColor(name), sz)}>
      {initials(name)}
    </div>
  );
}

// ─── Inline editable field ─────────────────────────────────────────────────────
function EditableField({
  label, value, onChange, type = "text", placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="group">
      <div className="text-[10px] text-gray-400 font-medium mb-0.5">{label}</div>
      <div className="relative">
        <input
          type={type}
          className={cn(
            "w-full text-sm text-gray-800 bg-transparent border border-transparent rounded px-2.5 py-1.5 transition-all outline-none",
            "hover:border-gray-200 focus:border-blue-400 focus:bg-white focus:ring-1 focus:ring-blue-100",
            "placeholder:text-gray-300"
          )}
          placeholder={placeholder ?? `Enter ${label.toLowerCase()}`}
          value={value}
          onChange={e => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {!focused && !value && (
          <Pencil className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-300 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity" />
        )}
      </div>
    </div>
  );
}

// ─── Message bubble ────────────────────────────────────────────────────────────
function MessageBubble({ msg }: { msg: ConvoMessage }) {
  const isOut = msg.direction === "out";
  const isSystem = msg.type === "activity";

  if (isSystem) {
    return (
      <div className="flex justify-center py-1">
        <div className="flex items-center gap-2 text-[11px] text-gray-400">
          <div className="h-px w-16 bg-gray-100" />
          <Activity className="w-3 h-3" />
          <span>{msg.content}</span>
          <span className="text-gray-300">{format(new Date(msg.createdAt), "MMM d, h:mm a")}</span>
          <div className="h-px w-16 bg-gray-100" />
        </div>
      </div>
    );
  }

  if (msg.type === "note") {
    return (
      <div className="flex gap-2.5 py-1.5">
        <div className="w-7 h-7 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
          <FileText className="w-3.5 h-3.5 text-amber-600" />
        </div>
        <div className="flex-1 max-w-[75%]">
          <div className="bg-amber-50 border border-amber-100 rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] font-semibold text-amber-700 mb-1">Note · {msg.author ?? "You"}</div>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{msg.content}</p>
          </div>
          <div className="text-[10px] text-gray-400 mt-1 ml-1">{formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}</div>
        </div>
      </div>
    );
  }

  if (msg.type === "call") {
    return (
      <div className="flex gap-2.5 py-1.5">
        <div className="w-7 h-7 rounded-full bg-green-100 flex items-center justify-center shrink-0">
          <PhoneCall className="w-3.5 h-3.5 text-green-600" />
        </div>
        <div className="flex-1 max-w-[75%]">
          <div className="bg-green-50 border border-green-100 rounded-xl px-3.5 py-2.5">
            <div className="text-[10px] font-semibold text-green-700 mb-1">Call Log · {msg.author ?? "You"}</div>
            <p className="text-sm text-gray-700">{msg.content}</p>
          </div>
          <div className="text-[10px] text-gray-400 mt-1 ml-1">{formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}</div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex gap-2.5 py-1.5", isOut && "flex-row-reverse")}>
      {isOut
        ? <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center shrink-0"><User className="w-3.5 h-3.5 text-blue-600" /></div>
        : <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center shrink-0"><User className="w-3.5 h-3.5 text-gray-500" /></div>
      }
      <div className={cn("flex-1 max-w-[75%]", isOut && "flex flex-col items-end")}>
        {msg.subject && <div className="text-[10px] font-semibold text-gray-500 mb-1 ml-1">Subject: {msg.subject}</div>}
        <div className={cn(
          "rounded-2xl px-3.5 py-2.5 text-sm",
          isOut
            ? "bg-blue-600 text-white rounded-tr-sm"
            : "bg-gray-100 text-gray-800 rounded-tl-sm"
        )}>
          {msg.content}
        </div>
        <div className="text-[10px] text-gray-400 mt-1 ml-1">{formatDistanceToNow(new Date(msg.createdAt), { addSuffix: true })}</div>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export function ContactDetailPage({ accountId, contactId }: { accountId: number; contactId: number }) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [contact, setContact] = useState<Contact | null>(null);
  const [allContacts, setAllContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<Partial<Contact>>({});
  const [saving, setSaving] = useState(false);
  const [autoSave, setAutoSave] = useState(() => localStorage.getItem("contact_autosave") === "true");
  const [dirty, setDirty] = useState(false);
  const [leftTab, setLeftTab] = useState<"contact" | "company">("contact");
  const [hideEmpty, setHideEmpty] = useState(false);
  const [rightTab, setRightTab] = useState<"activity" | "tasks" | "notes" | "appointments" | "payments" | "documents" | "settings">(
    () => (localStorage.getItem("contact_right_tab") as any) ?? "activity"
  );
  const [tagInput, setTagInput] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [cfStore, setCfStore] = useState<CustomFieldStore>(() => loadCustomFields(accountId));
  const [messages, setMessages] = useState<ConvoMessage[]>([]);
  const [composeTab, setComposeTab] = useState<"email" | "sms" | "note" | "call">("email");
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [composeCc, setComposeCc] = useState("");
  const [composeBcc, setComposeBcc] = useState("");
  const [fromAddress, setFromAddress] = useState("Loading...");
  const [sending, setSending] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [aptsLoaded, setAptsLoaded] = useState(false);
  const threadRef = useRef<HTMLDivElement>(null);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsub = subscribeCustomFields(accountId, store => setCfStore(store));
    return unsub;
  }, [accountId]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiFetch<Contact>(`/accounts/${accountId}/contacts/${contactId}`),
      apiFetch<Contact[]>(`/accounts/${accountId}/contacts`),
    ]).then(([c, all]) => {
      setContact(c);
      setForm(c);
      setAllContacts(all);
      setComposeTo(c.email ?? "");
      // Default compose tab to the contact's preferred contact method
      const pref = (c.customFieldValues ?? {})["preferred_contact"] as string | undefined;
      if (pref === "phone") setComposeTab("call");
      else if (pref === "sms") setComposeTab("sms");
      else if (pref === "email") setComposeTab("email");
      const seed: ConvoMessage[] = [
        {
          id: "sys-created",
          type: "activity",
          content: "Contact created",
          createdAt: c.createdAt,
        },
      ];
      if (c.notes) {
        seed.push({
          id: "note-seed",
          type: "note",
          content: c.notes,
          createdAt: c.lastContact,
          author: "System",
        });
      }
      setMessages(seed);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [contactId, accountId]);

  useEffect(() => {
    apiFetch<{ from: string; configured: boolean }>("/email/from")
      .then(r => setFromAddress(r.from))
      .catch(() => setFromAddress("Not configured"));
  }, []);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    setAptsLoaded(false);
    setAppointments([]);
  }, [contactId]);

  useEffect(() => {
    if (rightTab !== "appointments") return;
    setAptsLoaded(false);
    apiFetch<Appointment[]>(`/accounts/${accountId}/appointments?contactId=${contactId}`)
      .then(rows => { setAppointments(rows); setAptsLoaded(true); })
      .catch(() => setAptsLoaded(true));
  }, [rightTab, accountId, contactId]);

  const contactIndex = allContacts.findIndex(c => c.id === contactId);
  const prevContact = contactIndex > 0 ? allContacts[contactIndex - 1] : null;
  const nextContact = contactIndex < allContacts.length - 1 ? allContacts[contactIndex + 1] : null;

  const goTo = useCallback((c: Contact) => setLocation(`/accounts/${accountId}/contacts/${c.id}`), [accountId, setLocation]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowLeft" && prevContact) goTo(prevContact);
      if (e.key === "ArrowRight" && nextContact) goTo(nextContact);
      if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); handleSave(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prevContact, nextContact, goTo, form]);

  function updateForm<K extends keyof Contact>(key: K, value: Contact[K]) {
    setForm(f => ({ ...f, [key]: value }));
    setDirty(true);
    if (autoSave) {
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
      saveTimeout.current = setTimeout(() => handleSave(), 1500);
    }
  }

  async function handleSave() {
    if (!contact || !dirty) return;
    setSaving(true);
    try {
      const updated = await apiFetch<Contact>(`/accounts/${accountId}/contacts/${contact.id}`, {
        method: "PATCH",
        body: JSON.stringify(form),
      });
      setContact(updated);
      setDirty(false);
      if (!autoSave) toast({ title: "Saved", description: `${updated.name} updated.` });
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Delete this contact permanently?")) return;
    await apiFetch(`/accounts/${accountId}/contacts/${contact!.id}`, { method: "DELETE" });
    toast({ title: "Contact deleted" });
    setLocation(`/accounts/${accountId}/contacts`);
  }

  async function handleSend() {
    if (!composeBody.trim()) return;

    // For email, actually send via SMTP
    if (composeTab === "email") {
      if (!composeTo.trim()) { toast({ title: "Recipient email is required", variant: "destructive" }); return; }
      if (!composeSubject.trim()) { toast({ title: "Subject is required", variant: "destructive" }); return; }
      setSending(true);
      try {
        await apiFetch("/email/send", {
          method: "POST",
          body: JSON.stringify({ to: composeTo.trim(), subject: composeSubject.trim(), body: composeBody.trim() }),
        });
        const msg: ConvoMessage = {
          id: String(Date.now()),
          type: "email",
          direction: "out",
          content: composeBody,
          subject: composeSubject,
          to: composeTo,
          createdAt: new Date().toISOString(),
          author: "You",
        };
        setMessages(prev => [...prev, msg]);
        setComposeBody("");
        setComposeSubject("");
        toast({ title: "Email sent" });
      } catch (e: any) {
        toast({ title: "Failed to send email", description: e?.message, variant: "destructive" });
      } finally {
        setSending(false);
      }
      return;
    }

    // Non-email channels (SMS, note, call) — keep local-only behavior
    const msg: ConvoMessage = {
      id: String(Date.now()),
      type: composeTab,
      direction: "out",
      content: composeBody,
      createdAt: new Date().toISOString(),
      author: "You",
    };
    setMessages(prev => [...prev, msg]);
    setComposeBody("");
    setComposeSubject("");
    toast({ title: composeTab === "note" ? "Note added" : composeTab === "call" ? "Call logged" : "Sent" });
  }

  function updateCFValue(key: string, value: unknown) {
    const next = { ...(form.customFieldValues ?? {}), [key]: value };
    updateForm("customFieldValues", next);
  }

  function getCFValue(key: string): string {
    const v = (form.customFieldValues ?? {})[key];
    return v != null ? String(v) : "";
  }

  function addTag() {
    const tag = tagInput.trim();
    if (!tag || form.tags?.includes(tag)) return;
    updateForm("tags", [...(form.tags ?? []), tag]);
    setTagInput("");
  }

  function removeTag(tag: string) {
    updateForm("tags", (form.tags ?? []).filter(t => t !== tag));
  }

  function addTask() {
    if (!newTaskTitle.trim()) return;
    setTasks(prev => [...prev, { id: Date.now(), title: newTaskTitle.trim(), completed: false }]);
    setNewTaskTitle("");
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 gap-2 text-sm">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading contact...
      </div>
    );
  }

  if (!contact) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-gray-400">
        <User className="w-10 h-10 opacity-20" />
        <p className="text-sm">Contact not found</p>
        <Button size="sm" onClick={() => setLocation(`/accounts/${accountId}/contacts`)}>Back to Contacts</Button>
      </div>
    );
  }

  const scoreCfg = SCORE_CONFIG[form.score ?? contact.score] ?? SCORE_CONFIG.cool;
  const ScoreIcon = scoreCfg.icon;

  const shouldShow = (val: string | null | undefined) => !hideEmpty || !!val;

  // Right panel icon tabs
  const rightTabs = [
    { key: "activity" as const,     icon: Activity,      title: "Activity" },
    { key: "tasks" as const,        icon: CheckSquare,   title: "Tasks" },
    { key: "notes" as const,        icon: FileText,      title: "Notes" },
    { key: "appointments" as const, icon: Calendar,      title: "Appointments" },
    { key: "payments" as const,     icon: DollarSign,    title: "Payments" },
    { key: "documents" as const,    icon: Paperclip,     title: "Documents" },
    { key: "settings" as const,     icon: Settings,      title: "Settings" },
  ];

  return (
    <div style={{ display: "grid", gridTemplateRows: "40px minmax(0, 1fr)", height: "100%" }} className="bg-[#f7f8fa]">

      {/* ── Top navigation bar ── */}
      <div className="flex items-center h-10 px-4 bg-white border-b border-gray-200 gap-3">
        <button
          onClick={() => setLocation(`/accounts/${accountId}/contacts`)}
          className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 transition-colors font-medium"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Contacts
        </button>

        {/* Prev/next with counter */}
        <div className="flex items-center gap-1 border-l border-gray-200 pl-3">
          <button
            disabled={!prevContact}
            onClick={() => prevContact && goTo(prevContact)}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-gray-100 text-gray-400 disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] text-gray-400 tabular-nums font-medium">
            {contactIndex + 1} of {allContacts.length}
          </span>
          <button
            disabled={!nextContact}
            onClick={() => nextContact && goTo(nextContact)}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-gray-100 text-gray-400 disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="text-xs font-semibold text-gray-700 flex-1 truncate pl-1">{contact.name}</span>

        {/* Save state */}
        <div className="flex items-center gap-2">
          {autoSave && !dirty && !saving && (
            <span className="text-[11px] text-emerald-500 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Saved
            </span>
          )}
          {(dirty || saving) && (
            <Button size="sm" variant="outline" className="h-6 text-[11px] px-2 gap-1" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
              {saving ? "Saving..." : "Save"}
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="w-6 h-6 flex items-center justify-center rounded hover:bg-gray-100 text-gray-400 transition-colors">
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="text-xs">
              <DropdownMenuItem onClick={() => {
                const next = !autoSave;
                setAutoSave(next);
                localStorage.setItem("contact_autosave", String(next));
                toast({ title: next ? "Auto-save enabled" : "Auto-save disabled" });
              }}>
                {autoSave ? <CheckCircle2 className="w-3.5 h-3.5 mr-2 text-emerald-500" /> : <Circle className="w-3.5 h-3.5 mr-2 text-gray-300" />}
                Auto-Save {autoSave ? "On" : "Off"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-red-600" onClick={handleDelete}>
                <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete Contact
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* ── Three-panel body ── */}
      <div style={{ display: "grid", gridTemplateColumns: "280px 1fr 260px", overflow: "hidden", height: "100%" }}>

        {/* ═══════════════════════════════════════════════════
            LEFT PANEL — Contact / Company info
        ════════════════════════════════════════════════════ */}
        <aside className="w-[280px] shrink-0 bg-white border-r border-gray-200 flex flex-col overflow-hidden">
          {/* Contact header */}
          <div className="px-4 pt-4 pb-3 border-b border-gray-100">
            <div className="flex items-center gap-3 mb-2">
              <div className={cn("w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm shrink-0", avatarColor(contact.name))}>
                {initials(contact.name)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-gray-900 text-sm truncate">{contact.name}</div>
                <div className={cn("flex items-center gap-1 text-[11px] font-medium", scoreCfg.color)}>
                  <ScoreIcon className="w-3 h-3" />
                  {scoreCfg.label} Lead
                </div>
              </div>
            </div>
            {/* Quick action buttons */}
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { icon: Mail, label: "Email", href: contact.email ? `mailto:${contact.email}` : undefined },
                { icon: Phone, label: "Call", href: contact.phone ? `tel:${contact.phone}` : undefined },
                { icon: MessageCircle, label: "SMS" },
              ].map(({ icon: Icon, label, href }) =>
                href ? (
                  <a key={label} href={href}
                    className="flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium text-gray-500 border border-gray-200 rounded-md hover:bg-gray-50 hover:text-gray-800 transition-colors">
                    <Icon className="w-3 h-3" /> {label}
                  </a>
                ) : (
                  <button key={label}
                    className="flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium text-gray-500 border border-gray-200 rounded-md hover:bg-gray-50 hover:text-gray-800 transition-colors">
                    <Icon className="w-3 h-3" /> {label}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Contact / Company tabs */}
          <div className="flex border-b border-gray-100 shrink-0 px-1 pt-1">
            {(["contact", "company"] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setLeftTab(tab)}
                className={cn(
                  "flex-1 py-1.5 text-xs font-semibold capitalize rounded-t-md transition-colors",
                  leftTab === tab
                    ? "border-b-2 border-blue-500 text-blue-600 bg-blue-50/50"
                    : "text-gray-400 hover:text-gray-600"
                )}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Hide empty fields toggle */}
          <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-100">
            <Checkbox
              id="hide-empty"
              checked={hideEmpty}
              onCheckedChange={v => setHideEmpty(!!v)}
              className="w-3.5 h-3.5"
            />
            <label htmlFor="hide-empty" className="text-[11px] text-gray-500 cursor-pointer select-none">
              Hide empty fields
            </label>
          </div>

          {/* Scrollable fields */}
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-4">
            {leftTab === "contact" && (
              <>
                {/* Contact section */}
                <FieldSection label="Contact">
                  {shouldShow(form.firstName) && (
                    <EditableField label="First Name" value={form.firstName ?? ""} onChange={v => updateForm("firstName", v || null)} />
                  )}
                  {shouldShow(form.lastName) && (
                    <EditableField label="Last Name" value={form.lastName ?? ""} onChange={v => updateForm("lastName", v || null)} />
                  )}
                  {shouldShow(form.email) && (
                    <EditableField label="Email" value={form.email ?? ""} onChange={v => updateForm("email", v || null)} type="email" />
                  )}
                  {shouldShow(form.phone) && (
                    <EditableField label="Phone" value={form.phone ?? ""} onChange={v => updateForm("phone", v || null)} type="tel" />
                  )}
                  {shouldShow(form.dateOfBirth) && (
                    <EditableField label="Date Of Birth" value={form.dateOfBirth ?? ""} onChange={v => updateForm("dateOfBirth", v || null)} />
                  )}
                  {shouldShow(form.businessName) && (
                    <EditableField label="Company Name" value={form.businessName ?? ""} onChange={v => updateForm("businessName", v || null)} />
                  )}
                  {shouldShow(form.website) && (
                    <EditableField label="Website" value={form.website ?? ""} onChange={v => updateForm("website", v || null)} />
                  )}
                </FieldSection>

                {/* Additional */}
                <FieldSection label="Additional Info">
                  {shouldShow(form.source) && (
                    <div>
                      <div className="text-[10px] text-gray-400 font-medium mb-0.5">Source</div>
                      <Select value={form.source ?? "none"} onValueChange={v => updateForm("source", v === "none" ? null : v)}>
                        <SelectTrigger className="h-8 text-xs border-transparent hover:border-gray-200 focus:border-blue-400 focus:ring-1 focus:ring-blue-100 bg-transparent">
                          <SelectValue placeholder="Select source" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {SOURCES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {shouldShow(form.score) && (
                    <div>
                      <div className="text-[10px] text-gray-400 font-medium mb-0.5">Lead Score</div>
                      <Select value={form.score ?? "cool"} onValueChange={v => updateForm("score", v)}>
                        <SelectTrigger className="h-8 text-xs border-transparent hover:border-gray-200 focus:border-blue-400 focus:ring-1 focus:ring-blue-100 bg-transparent">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="hot">Hot</SelectItem>
                          <SelectItem value="warm">Warm</SelectItem>
                          <SelectItem value="cool">Cool</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {shouldShow(form.timezone) && (
                    <EditableField label="Timezone" value={form.timezone ?? ""} onChange={v => updateForm("timezone", v || null)} />
                  )}
                </FieldSection>

                {/* Tags */}
                <FieldSection label="Tags">
                  <div className="flex flex-wrap gap-1 min-h-[20px]">
                    {(form.tags ?? []).map(tag => (
                      <span key={tag} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[10px] font-medium text-blue-700">
                        {tag}
                        <button onClick={() => removeTag(tag)} className="hover:text-red-500 ml-0.5">
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1 mt-1">
                    <input
                      className="flex-1 text-xs border border-gray-200 rounded px-2 py-1 outline-none focus:border-blue-300 focus:ring-1 focus:ring-blue-100"
                      placeholder="Add tag..."
                      value={tagInput}
                      onChange={e => setTagInput(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && addTag()}
                    />
                    <button onClick={addTag} className="px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs font-medium">Add</button>
                  </div>
                </FieldSection>

                {/* Location */}
                <FieldSection label="Address">
                  {shouldShow(form.address) && <EditableField label="Street Address" value={form.address ?? ""} onChange={v => updateForm("address", v || null)} />}
                  <div className="grid grid-cols-2 gap-2">
                    {shouldShow(form.city) && <EditableField label="City" value={form.city ?? ""} onChange={v => updateForm("city", v || null)} />}
                    {shouldShow(form.state) && <EditableField label="State" value={form.state ?? ""} onChange={v => updateForm("state", v || null)} />}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {shouldShow(form.country) && <EditableField label="Country" value={form.country ?? ""} onChange={v => updateForm("country", v || null)} />}
                    {shouldShow(form.postalCode) && <EditableField label="Postal Code" value={form.postalCode ?? ""} onChange={v => updateForm("postalCode", v || null)} />}
                  </div>
                </FieldSection>

                {/* Identifiers */}
                <FieldSection label="Identifiers">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-gray-400">Contact ID</span>
                    <span className="font-mono text-gray-500 bg-gray-50 px-1.5 py-0.5 rounded border border-gray-100">{contact.id}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-gray-400">Created</span>
                    <span className="text-gray-500">{format(new Date(contact.createdAt), "MMM d, yyyy")}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-gray-400">Last Activity</span>
                    <span className="text-gray-500">{formatDistanceToNow(new Date(contact.lastContact), { addSuffix: true })}</span>
                  </div>
                </FieldSection>

                {/* ── Custom Fields (from Settings) ── */}
                {(() => {
                  const contactFolders = cfStore.folders.filter(f => f.object === "contact");
                  const contactFields = cfStore.fields.filter(f => f.object === "contact");
                  const sectionsToRender = contactFolders.map(folder => ({
                    folder,
                    folderFields: contactFields.filter(f => f.folderId === folder.id),
                  })).filter(({ folderFields }) => folderFields.length > 0);
                  const uncategorized = contactFields.filter(f =>
                    !contactFolders.find(fd => fd.id === f.folderId)
                  );

                  return (
                    <>
                      {sectionsToRender.map(({ folder, folderFields }) => (
                        <FieldSection key={folder.id} label={folder.name}>
                          {folderFields.map(field => (
                            <CustomFieldInput
                              key={field.id}
                              field={field}
                              value={getCFValue(field.key)}
                              onChange={v => updateCFValue(field.key, v)}
                              hideEmpty={hideEmpty}
                            />
                          ))}
                        </FieldSection>
                      ))}
                      {uncategorized.length > 0 && (
                        <FieldSection label="Other Fields">
                          {uncategorized.map(field => (
                            <CustomFieldInput
                              key={field.id}
                              field={field}
                              value={getCFValue(field.key)}
                              onChange={v => updateCFValue(field.key, v)}
                              hideEmpty={hideEmpty}
                            />
                          ))}
                        </FieldSection>
                      )}
                    </>
                  );
                })()}
              </>
            )}

            {leftTab === "company" && (
              <div className="flex flex-col items-center justify-center py-12 text-gray-300 gap-2">
                <Building2 className="w-8 h-8 opacity-40" />
                <span className="text-xs text-center text-gray-400">No company linked</span>
                <button className="text-xs text-blue-500 hover:text-blue-600 mt-1">+ Add Company</button>
              </div>
            )}

            {/* Save button when dirty */}
            {dirty && (
              <button
                onClick={handleSave}
                disabled={saving}
                className="w-full py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            )}
          </div>
        </aside>

        {/* ═══════════════════════════════════════════════════
            CENTER PANEL — Conversations / Messaging
        ════════════════════════════════════════════════════ */}
        <main className="min-w-0 bg-white border-r border-gray-200" style={{ display: "grid", gridTemplateRows: "auto 1fr auto", overflow: "hidden" }}>
          {/* Owner / Followers bar */}
          <div className="flex items-center gap-4 px-4 py-2 border-b border-gray-100 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-gray-400 font-medium">Owner (assign to)</span>
              <button className="flex items-center gap-1 text-[11px] font-medium text-gray-600 hover:text-gray-900 border border-gray-200 rounded px-2 py-0.5 hover:border-gray-300 transition-colors">
                Unassigned <ChevronDown className="w-3 h-3" />
              </button>
            </div>
            <div className="flex items-center gap-2 border-l border-gray-100 pl-4">
              <span className="text-[11px] text-gray-400 font-medium">Followers</span>
              <button className="w-5 h-5 rounded-full border border-dashed border-gray-300 flex items-center justify-center text-gray-400 hover:border-blue-400 hover:text-blue-500 transition-colors">
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Message thread */}
          <div ref={threadRef} className="overflow-y-auto overscroll-contain px-5 py-4">
            {messages.map(msg => <MessageBubble key={msg.id} msg={msg} />)}
          </div>

          {/* Compose area */}
          <div className="border-t border-gray-200 bg-white shrink-0">
            {/* Compose type tabs */}
            <div className="flex border-b border-gray-100 px-4">
              {(["email", "sms", "note", "call"] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setComposeTab(tab)}
                  className={cn(
                    "py-2.5 px-3 text-[11px] font-semibold capitalize border-b-2 transition-colors",
                    composeTab === tab
                      ? "border-blue-500 text-blue-600"
                      : "border-transparent text-gray-400 hover:text-gray-600"
                  )}
                >
                  {tab === "call" ? "Log Call" : tab === "sms" ? "SMS" : tab === "email" ? "Email" : "Internal Note"}
                </button>
              ))}
            </div>

            {/* Email-specific from/to/subject fields */}
            {composeTab === "email" && (
              <div className="border-b border-gray-100 divide-y divide-gray-50">
                <div className="flex items-center gap-3 px-4 py-1.5">
                  <span className="text-[11px] text-gray-400 w-14 shrink-0">From</span>
                  <span className="text-[11px] text-gray-600 flex-1">{fromAddress}</span>
                  <button onClick={() => setShowCcBcc(s => !s)} className="text-[11px] text-gray-400 hover:text-gray-600">
                    {showCcBcc ? "Hide" : "CC / BCC"}
                  </button>
                </div>
                <div className="flex items-center gap-3 px-4 py-1.5">
                  <span className="text-[11px] text-gray-400 w-14 shrink-0">To</span>
                  <input
                    className="flex-1 text-[11px] text-gray-700 bg-transparent outline-none"
                    value={composeTo}
                    onChange={e => setComposeTo(e.target.value)}
                    placeholder="Recipient email"
                  />
                  <span className="text-[11px] text-gray-400">Primary</span>
                </div>
                {showCcBcc && (
                  <>
                    <div className="flex items-center gap-3 px-4 py-1.5">
                      <span className="text-[11px] text-gray-400 w-14 shrink-0">CC</span>
                      <input className="flex-1 text-[11px] text-gray-700 bg-transparent outline-none" value={composeCc} onChange={e => setComposeCc(e.target.value)} placeholder="CC addresses" />
                    </div>
                    <div className="flex items-center gap-3 px-4 py-1.5">
                      <span className="text-[11px] text-gray-400 w-14 shrink-0">BCC</span>
                      <input className="flex-1 text-[11px] text-gray-700 bg-transparent outline-none" value={composeBcc} onChange={e => setComposeBcc(e.target.value)} placeholder="BCC addresses" />
                    </div>
                  </>
                )}
                <div className="flex items-center gap-3 px-4 py-1.5">
                  <span className="text-[11px] text-gray-400 w-14 shrink-0">Subject</span>
                  <input
                    className="flex-1 text-[11px] text-gray-700 bg-transparent outline-none"
                    value={composeSubject}
                    onChange={e => setComposeSubject(e.target.value)}
                    placeholder="Email subject"
                  />
                </div>
              </div>
            )}

            {/* Message body */}
            <Textarea
              className="border-0 rounded-none resize-none text-sm text-gray-700 focus-visible:ring-0 px-4 py-3 min-h-[90px] bg-white placeholder:text-gray-300"
              placeholder={
                composeTab === "email" ? "Type a message..."
                  : composeTab === "sms" ? "Type an SMS..."
                  : composeTab === "note" ? "Add an internal note..."
                  : "Log your call summary..."
              }
              value={composeBody}
              onChange={e => setComposeBody(e.target.value)}
            />

            {/* Toolbar */}
            <div className="flex items-center justify-between px-3 py-2 border-t border-gray-50">
              <div className="flex items-center gap-1">
                {[Bold, Italic, Link, Image, Smile, Paperclip, AtSign].map((Icon, i) => (
                  <button key={i} className="w-7 h-7 flex items-center justify-center rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                ))}
                <span className="text-[10px] text-gray-300 ml-1">{composeBody.length} chars</span>
              </div>
              <div className="flex items-center gap-2">
                {composeBody && (
                  <button onClick={() => setComposeBody("")} className="text-[11px] text-gray-400 hover:text-gray-600 px-2">
                    Clear
                  </button>
                )}
                <Button
                  size="sm"
                  className="h-7 text-xs px-4 gap-1.5 bg-blue-600 hover:bg-blue-700"
                  onClick={handleSend}
                  disabled={!composeBody.trim() || sending}
                >
                  {sending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                  {sending ? "Sending..." : composeTab === "note" ? "Add Note" : composeTab === "call" ? "Log Call" : "Send"}
                </Button>
              </div>
            </div>
          </div>
        </main>

        {/* ═══════════════════════════════════════════════════
            RIGHT PANEL — Activity / Modules
        ════════════════════════════════════════════════════ */}
        <aside className="w-[260px] shrink-0 bg-white flex flex-col overflow-hidden">
          {/* Icon-only tab bar */}
          <div className="flex items-center justify-between border-b border-gray-100 px-2 py-2 shrink-0">
            {rightTabs.map(({ key, icon: Icon, title }) => (
              <button
                key={key}
                title={title}
                onClick={() => {
                  setRightTab(key);
                  localStorage.setItem("contact_right_tab", key);
                }}
                className={cn(
                  "w-8 h-8 flex items-center justify-center rounded-lg transition-colors",
                  rightTab === key ? "bg-blue-50 text-blue-600" : "text-gray-400 hover:text-gray-700 hover:bg-gray-50"
                )}
              >
                <Icon className="w-4 h-4" />
              </button>
            ))}
          </div>

          {/* Panel content */}
          <div className="flex-1 overflow-y-auto overscroll-contain">

            {/* ACTIVITY */}
            {rightTab === "activity" && (
              <ActivityPanel messages={messages} contact={contact} />
            )}

            {/* TASKS */}
            {rightTab === "tasks" && (
              <div className="p-3 space-y-2">
                <div className="flex gap-1.5 mb-3">
                  <input
                    className="flex-1 text-xs border border-gray-200 rounded-md px-2.5 py-1.5 outline-none focus:border-blue-300 focus:ring-1 focus:ring-blue-100"
                    placeholder="New task..."
                    value={newTaskTitle}
                    onChange={e => setNewTaskTitle(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && addTask()}
                  />
                  <button onClick={addTask} className="px-2.5 py-1.5 rounded-md bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors">
                    Add
                  </button>
                </div>
                {tasks.length === 0 && (
                  <div className="text-center py-8 text-gray-300 text-xs">No tasks yet</div>
                )}
                {tasks.map(task => (
                  <div key={task.id} className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 group">
                    <Checkbox
                      checked={task.completed}
                      onCheckedChange={() => setTasks(prev => prev.map(t => t.id === task.id ? { ...t, completed: !t.completed } : t))}
                      className="shrink-0"
                    />
                    <span className={cn("text-xs flex-1", task.completed && "line-through text-gray-300")}>{task.title}</span>
                    <button onClick={() => setTasks(prev => prev.filter(t => t.id !== task.id))} className="opacity-0 group-hover:opacity-100 text-gray-200 hover:text-red-400 transition-all">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* NOTES */}
            {rightTab === "notes" && (
              <div className="p-3 space-y-2">
                <div className="text-[11px] text-gray-400 font-medium mb-2">Quick note</div>
                <Textarea
                  className="text-xs resize-none min-h-[80px] bg-gray-50 border-gray-200"
                  placeholder="Write a note..."
                  value={composeTab === "note" ? composeBody : ""}
                  onChange={e => { setComposeTab("note"); setComposeBody(e.target.value); }}
                />
                <Button size="sm" className="w-full h-7 text-xs" onClick={handleSend} disabled={!composeBody.trim()}>
                  Add Note
                </Button>
                <div className="text-[10px] text-gray-300 text-center pt-1">Notes will appear in the conversation thread</div>
              </div>
            )}

            {/* APPOINTMENTS */}
            {rightTab === "appointments" && (
              <div className="p-3">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Appointments</div>
                  <button
                    onClick={() => setLocation(`/accounts/${accountId}/calendar`)}
                    className="text-[11px] text-blue-500 hover:text-blue-700 flex items-center gap-1 font-medium"
                  >
                    <Plus className="w-3 h-3" /> Schedule
                  </button>
                </div>
                {!aptsLoaded ? (
                  <div className="flex justify-center py-6"><Loader2 className="w-4 h-4 animate-spin text-gray-300" /></div>
                ) : appointments.length === 0 ? (
                  <div className="flex flex-col items-center gap-1.5 py-8 text-center">
                    <Calendar className="w-6 h-6 text-gray-200" />
                    <span className="text-[11px] text-gray-400">No appointments yet</span>
                    <button
                      onClick={() => setLocation(`/accounts/${accountId}/calendar`)}
                      className="text-[11px] text-blue-500 hover:text-blue-600 font-medium flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Schedule Appointment
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {appointments.map(apt => {
                      const statusColors: Record<string, string> = {
                        confirmed: "bg-green-100 text-green-700",
                        pending: "bg-amber-100 text-amber-700",
                        cancelled: "bg-red-100 text-red-700",
                        completed: "bg-gray-100 text-gray-500",
                      };
                      const sc = statusColors[apt.status] ?? "bg-blue-100 text-blue-700";
                      return (
                        <div key={apt.id} className="border border-gray-100 rounded-lg p-2.5 bg-white hover:shadow-sm transition-shadow">
                          <div className="flex items-start justify-between gap-1">
                            <span className="text-[12px] font-semibold text-gray-800 leading-tight">{apt.serviceType}</span>
                            <span className={`text-[9px] font-semibold uppercase rounded-full px-1.5 py-0.5 shrink-0 ${sc}`}>{apt.status}</span>
                          </div>
                          <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                            <Calendar className="w-3 h-3 shrink-0" />
                            {apt.date} &middot; {apt.time}
                          </div>
                          <div className="text-[11px] text-gray-400">{apt.duration} min{apt.assignedTo ? ` · ${apt.assignedTo}` : ""}</div>
                          {apt.notes && <div className="text-[10px] text-gray-400 mt-1 truncate">{apt.notes}</div>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            {rightTab === "payments" && (
              <EmptyModule icon={DollarSign} label="No payment records" action="Create Invoice" />
            )}
            {rightTab === "documents" && (
              <EmptyModule icon={Paperclip} label="No documents" action="Upload Document" />
            )}
            {rightTab === "settings" && (
              <div className="p-4 space-y-3">
                <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Contact Settings</div>
                <div className="space-y-1">
                  <DndToggle label="Email" />
                  <DndToggle label="SMS" />
                  <DndToggle label="Calls" />
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────────

function FieldSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <ChevronDown className="w-3 h-3 text-gray-400" />
        <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">{label}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function ActivityPanel({ messages, contact }: { messages: ConvoMessage[]; contact: Contact }) {
  // Group by date
  const groups: { date: string; items: ConvoMessage[] }[] = [];
  messages.forEach(msg => {
    const d = format(new Date(msg.createdAt), "MMM d, yyyy").toUpperCase();
    const existing = groups.find(g => g.date === d);
    if (existing) existing.items.push(msg);
    else groups.push({ date: d, items: [msg] });
  });

  const typeConfig: Record<string, { color: string; label: string }> = {
    note:     { color: "bg-amber-500",  label: "Note" },
    call:     { color: "bg-green-500",  label: "Call" },
    sms:      { color: "bg-purple-500", label: "SMS" },
    email:    { color: "bg-blue-500",   label: "Email" },
    activity: { color: "bg-gray-400",   label: "Activity" },
  };

  return (
    <div className="p-3">
      <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-3">Activity (Local time)</div>
      {groups.map(group => (
        <div key={group.date} className="mb-4">
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2 sticky top-0 bg-white py-1">
            {group.date}
          </div>
          <div className="space-y-2">
            {group.items.map(msg => {
              const cfg = typeConfig[msg.type] ?? typeConfig.activity;
              return (
                <div key={msg.id} className="flex gap-2.5 items-start">
                  <div className={cn("w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5", cfg.color)}>
                    <Activity className="w-2.5 h-2.5 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-semibold text-gray-700">{cfg.label}</div>
                    <div className="text-[10px] text-gray-500 truncate">{msg.content}</div>
                    {msg.author && (
                      <div className="text-[10px] text-gray-400">By: {msg.author}</div>
                    )}
                    <div className="text-[10px] text-gray-300">{format(new Date(msg.createdAt), "h:mm a")}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {messages.length === 0 && (
        <div className="text-center py-8 text-gray-300 text-xs">No activity recorded</div>
      )}
    </div>
  );
}

function EmptyModule({ icon: Icon, label, action }: { icon: React.ElementType; label: string; action: string }) {
  return (
    <div className="p-4 flex flex-col items-center justify-center gap-2 py-10">
      <Icon className="w-6 h-6 text-gray-200" />
      <span className="text-[11px] text-gray-400">{label}</span>
      <button className="text-[11px] text-blue-500 hover:text-blue-600 font-medium flex items-center gap-1">
        <Plus className="w-3 h-3" /> {action}
      </button>
    </div>
  );
}

function DndToggle({ label }: { label: string }) {
  const [on, setOn] = useState(false);
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-50">
      <span className="text-xs text-gray-600">{label} DND</span>
      <button
        onClick={() => setOn(s => !s)}
        className={cn("relative h-4 w-8 rounded-full transition-colors", on ? "bg-red-500" : "bg-gray-200")}
      >
        <span className={cn("absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform", on && "translate-x-4")} />
      </button>
    </div>
  );
}

function CustomFieldInput({
  field, value, onChange, hideEmpty,
}: {
  field: CField;
  value: string;
  onChange: (v: string) => void;
  hideEmpty: boolean;
}) {
  if (hideEmpty && !value) return null;

  const label = (
    <div className="text-[10px] text-gray-400 font-medium mb-0.5">
      {field.name}
      {field.required && <span className="text-red-400 ml-0.5">*</span>}
    </div>
  );

  const inputCls = cn(
    "w-full text-sm text-gray-800 border border-transparent rounded px-2.5 py-1.5 transition-all outline-none bg-transparent",
    "hover:border-gray-200 focus:border-blue-400 focus:bg-white focus:ring-1 focus:ring-blue-100",
    "placeholder:text-gray-300"
  );

  if (field.type === "textarea") {
    return (
      <div className="group">
        {label}
        <textarea
          className={cn(inputCls, "resize-none min-h-[60px]")}
          placeholder={field.placeholder ?? `Enter ${field.name.toLowerCase()}`}
          value={value}
          onChange={e => onChange(e.target.value)}
        />
      </div>
    );
  }

  if (field.type === "dropdown" || field.type === "dropdown_multi") {
    return (
      <div className="group">
        {label}
        <Select value={value || "none"} onValueChange={v => onChange(v === "none" ? "" : v)}>
          <SelectTrigger className="h-8 text-xs border-transparent hover:border-gray-200 focus:border-blue-400 focus:ring-1 focus:ring-blue-100 bg-transparent">
            <SelectValue placeholder={field.placeholder ?? "Select..."} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none"><span className="text-gray-400">None</span></SelectItem>
            {(field.options ?? []).map(opt => (
              <SelectItem key={opt.id} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  if (field.type === "radio") {
    return (
      <div className="group">
        {label}
        <div className="flex flex-wrap gap-2 mt-1">
          {(field.options ?? []).map(opt => (
            <label key={opt.id} className="flex items-center gap-1.5 cursor-pointer group/opt"
              onClick={(e) => { e.preventDefault(); onChange(opt.value); }}
            >
              <span className={cn(
                "w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-colors",
                value === opt.value ? "border-blue-500" : "border-gray-300 group-hover/opt:border-gray-400"
              )}>
                {value === opt.value && <span className="w-2 h-2 rounded-full bg-blue-500" />}
              </span>
              <input type="radio" name={`cf_${field.key}`} className="sr-only" checked={value === opt.value} readOnly />
              <span className="text-[11px] text-gray-600">{opt.label}</span>
            </label>
          ))}
        </div>
      </div>
    );
  }

  if (field.type === "checkbox") {
    if (field.options && field.options.length > 0) {
      const selected = value ? value.split(",") : [];
      return (
        <div className="group">
          {label}
          <div className="flex flex-col gap-1 mt-1">
            {field.options.map(opt => {
              const checked = selected.includes(opt.value);
              return (
                <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                  <div
                    onClick={() => {
                      const next = checked
                        ? selected.filter(s => s !== opt.value)
                        : [...selected, opt.value];
                      onChange(next.join(","));
                    }}
                    className={cn(
                      "w-3.5 h-3.5 rounded border flex items-center justify-center cursor-pointer transition-colors",
                      checked ? "bg-blue-500 border-blue-500" : "border-gray-300 hover:border-gray-400"
                    )}
                  >
                    {checked && <Check className="w-2.5 h-2.5 text-white" />}
                  </div>
                  <span className="text-[11px] text-gray-600">{opt.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-2 py-1">
        <div
          onClick={() => onChange(value === "true" ? "" : "true")}
          className={cn(
            "w-4 h-4 rounded border flex items-center justify-center cursor-pointer transition-colors",
            value === "true" ? "bg-blue-500 border-blue-500" : "border-gray-300 hover:border-gray-400"
          )}
        >
          {value === "true" && <Check className="w-2.5 h-2.5 text-white" />}
        </div>
        <span className="text-xs text-gray-600">{field.name}</span>
      </div>
    );
  }

  const typeMap: Record<string, string> = {
    number: "number", phone: "tel", email: "email",
    url: "url", monetary: "number", date: "date",
  };

  return (
    <div className="group">
      {label}
      <input
        type={typeMap[field.type] ?? "text"}
        className={inputCls}
        placeholder={field.placeholder ?? `Enter ${field.name.toLowerCase()}`}
        value={value}
        onChange={e => onChange(e.target.value)}
      />
    </div>
  );
}
