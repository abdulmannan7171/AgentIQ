import React, { useState, useCallback, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Save, Eye, EyeOff, Monitor, Smartphone, Plus, Trash2,
  ChevronUp, ChevronDown, GripVertical, AlignLeft, AlignCenter, AlignRight,
  Type, Image, Square, Minus, Space, Layout, Palette, Layers,
  Bold, Italic, Underline, Link, MousePointer2, Settings2,
  Copy, LayoutTemplate, Code2, Undo2, Redo2, Tag, Check,
  PanelLeft, X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Padding { top: number; bottom: number; left: number; right: number }

interface TextBlock {
  id: string; type: "text";
  tag: "h1" | "h2" | "h3" | "h4" | "p";
  content: string;
  align: "left" | "center" | "right";
  color: string; fontSize: number; bold: boolean; italic: boolean; underline?: boolean;
  fontFamily?: string; lineHeight?: number;
  link?: string;
  padding: Padding;
}
interface ImageBlock {
  id: string; type: "image";
  src: string; alt: string; link?: string;
  width: string; align: "left" | "center" | "right";
  padding: Padding;
}
interface ButtonBlock {
  id: string; type: "button";
  buttonText: string; buttonUrl: string;
  buttonBgColor: string; buttonTextColor: string;
  borderRadius: number; fullWidth: boolean;
  align: "left" | "center" | "right";
  padding: Padding;
}
interface DividerBlock { id: string; type: "divider"; color: string; height: number; padding: Padding }
interface SpacerBlock { id: string; type: "spacer"; height: number }

type Block = TextBlock | ImageBlock | ButtonBlock | DividerBlock | SpacerBlock;

interface Section {
  id: string; layout: "1" | "2" | "3";
  bgColor: string;
  padding: Padding;
  columns: Block[][];
}
interface TemplateContent { bgColor: string; contentWidth: number; sections: Section[] }
interface TemplateRow {
  id: number; account_id: number; name: string; subject: string;
  preview_text?: string; content: TemplateContent; status: string;
  updated_at: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const uid = () => `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
const deepClone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

const DEFAULT_FONT = "Arial, Helvetica, sans-serif";
const FONT_FAMILIES = [
  { label: "Arial", value: "Arial, Helvetica, sans-serif" },
  { label: "Georgia", value: "Georgia, 'Times New Roman', serif" },
  { label: "Helvetica", value: "Helvetica Neue, Helvetica, Arial, sans-serif" },
  { label: "Tahoma", value: "Tahoma, Geneva, Verdana, sans-serif" },
  { label: "Trebuchet", value: "'Trebuchet MS', Helvetica, sans-serif" },
  { label: "Verdana", value: "Verdana, Geneva, Tahoma, sans-serif" },
];

const VARIABLE_TAGS = [
  { label: "First Name", value: "{{contact.first_name}}" },
  { label: "Last Name", value: "{{contact.last_name}}" },
  { label: "Full Name", value: "{{contact.full_name}}" },
  { label: "Email", value: "{{contact.email}}" },
  { label: "Phone", value: "{{contact.phone}}" },
  { label: "Business Name", value: "{{contact.business_name}}" },
  { label: "Account Name", value: "{{account.name}}" },
  { label: "Unsubscribe Link", value: "{{unsubscribe_link}}" },
  { label: "Current Year", value: "{{current_year}}" },
];

function makeSection(layout: "1" | "2" | "3" = "1"): Section {
  const cols = parseInt(layout);
  return {
    id: uid(), layout,
    bgColor: "#ffffff",
    padding: { top: 24, bottom: 24, left: 24, right: 24 },
    columns: Array.from({ length: cols }, () => []),
  };
}
function makeBlock(type: Block["type"]): Block {
  const basePad: Padding = { top: 8, bottom: 8, left: 0, right: 0 };
  switch (type) {
    case "text":
      return { id: uid(), type: "text", tag: "p", content: "Enter your text here...", align: "left", color: "#374151", fontSize: 15, bold: false, italic: false, underline: false, fontFamily: DEFAULT_FONT, lineHeight: 1.6, padding: basePad };
    case "image":
      return { id: uid(), type: "image", src: "", alt: "", width: "100%", align: "center", padding: basePad };
    case "button":
      return { id: uid(), type: "button", buttonText: "Click Here", buttonUrl: "#", buttonBgColor: "#1e40af", buttonTextColor: "#ffffff", borderRadius: 6, fullWidth: false, align: "center", padding: basePad };
    case "divider":
      return { id: uid(), type: "divider", color: "#e5e7eb", height: 1, padding: { top: 12, bottom: 12, left: 0, right: 0 } };
    case "spacer":
      return { id: uid(), type: "spacer", height: 24 };
  }
}

const TAG_DEFAULTS: Record<string, { fontSize: number; bold: boolean }> = {
  h1: { fontSize: 34, bold: true }, h2: { fontSize: 26, bold: true },
  h3: { fontSize: 20, bold: true }, h4: { fontSize: 17, bold: true },
  p: { fontSize: 15, bold: false },
};

type SelectionType = { type: "section"; sectionId: string } | { type: "block"; sectionId: string; colIdx: number; blockId: string };

// ─── Starter Templates ────────────────────────────────────────────────────────
function makeStarterSections(kind: "newsletter" | "simple" | "promotional" | "followup"): Section[] {
  const t = (content: string, tag: TextBlock["tag"], extra?: Partial<TextBlock>): TextBlock => ({
    id: uid(), type: "text", tag, content, align: "left", color: "#374151", fontSize: TAG_DEFAULTS[tag].fontSize,
    bold: TAG_DEFAULTS[tag].bold, italic: false, underline: false, fontFamily: DEFAULT_FONT, lineHeight: 1.6,
    padding: { top: 4, bottom: 4, left: 0, right: 0 }, ...extra,
  });
  const btn = (text: string, bg = "#1e40af"): ButtonBlock => ({
    id: uid(), type: "button", buttonText: text, buttonUrl: "#", buttonBgColor: bg, buttonTextColor: "#ffffff",
    borderRadius: 6, fullWidth: false, align: "center", padding: { top: 12, bottom: 12, left: 0, right: 0 },
  });
  const spacer = (h = 16): SpacerBlock => ({ id: uid(), type: "spacer", height: h });
  const divider = (): DividerBlock => ({ id: uid(), type: "divider", color: "#e5e7eb", height: 1, padding: { top: 8, bottom: 8, left: 0, right: 0 } });

  const footer = (): Section => {
    const s = makeSection("1"); s.bgColor = "#f9fafb"; s.padding = { top: 20, bottom: 20, left: 32, right: 32 };
    s.columns[0] = [t("© 2026 Your Company. All rights reserved.  |  Unsubscribe", "p", { align: "center", color: "#9ca3af", fontSize: 12 })];
    return s;
  };
  const header = (bg = "#1e3a8a", text = "Your Company Name"): Section => {
    const s = makeSection("1"); s.bgColor = bg; s.padding = { top: 28, bottom: 28, left: 32, right: 32 };
    s.columns[0] = [t(text, "h2", { align: "center", color: "#ffffff", bold: true })];
    return s;
  };

  if (kind === "newsletter") {
    const body = makeSection("1"); body.padding = { top: 36, bottom: 36, left: 40, right: 40 };
    body.columns[0] = [
      t("Welcome to our newsletter!", "h2", { color: "#111827" }),
      spacer(8),
      t("Thank you for joining us. We're excited to share updates, tips, and news with you every week. Stay tuned for great content.", "p"),
      spacer(16),
      divider(),
      spacer(16),
      t("What's new this week", "h3", { color: "#111827" }),
      spacer(8),
      t("Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.", "p"),
      spacer(20),
      btn("Read Full Story"),
    ];
    return [header(), body, footer()];
  }

  if (kind === "simple") {
    const body = makeSection("1"); body.padding = { top: 40, bottom: 40, left: 40, right: 40 };
    body.columns[0] = [
      t("Hi {{contact.first_name}},", "h3", { color: "#111827" }),
      spacer(12),
      t("We wanted to reach out and let you know about something important. Your satisfaction is our top priority, and we're here to help.", "p"),
      spacer(8),
      t("Feel free to reply to this email or click the button below if you have any questions.", "p"),
      spacer(24),
      btn("Get in Touch", "#0f766e"),
    ];
    return [header("#0f766e"), body, footer()];
  }

  if (kind === "promotional") {
    const hero = makeSection("1"); hero.bgColor = "#fef3c7"; hero.padding = { top: 36, bottom: 36, left: 40, right: 40 };
    hero.columns[0] = [
      t("Special Offer Just for You", "h1", { align: "center", color: "#92400e", bold: true }),
      spacer(8),
      t("Limited time only — don't miss out!", "p", { align: "center", color: "#b45309" }),
      spacer(20),
      { ...btn("Claim Your Discount", "#d97706"), align: "center" } as ButtonBlock,
    ];
    const details = makeSection("2"); details.padding = { top: 32, bottom: 32, left: 32, right: 32 };
    details.columns[0] = [
      t("20% Off Everything", "h3", { color: "#111827" }),
      spacer(8),
      t("Use code SAVE20 at checkout to receive your discount on any purchase over $50.", "p", { fontSize: 14 }),
    ];
    details.columns[1] = [
      t("Free Shipping", "h3", { color: "#111827" }),
      spacer(8),
      t("All orders qualify for free standard shipping. No minimum order required this week only.", "p", { fontSize: 14 }),
    ];
    return [header("#92400e", "Summer Sale"), hero, details, footer()];
  }

  // followup
  const body = makeSection("1"); body.padding = { top: 40, bottom: 40, left: 40, right: 40 };
  body.columns[0] = [
    t("Following up on your recent visit", "h2", { color: "#111827" }),
    spacer(12),
    t("Hi {{contact.first_name}}, we hope everything went well! We'd love to hear about your experience.", "p"),
    spacer(8),
    t("Your feedback helps us improve and serve you better. It only takes 60 seconds.", "p"),
    spacer(24),
    divider(),
    spacer(24),
    t("Have questions or need support?", "h4", { color: "#111827" }),
    spacer(8),
    t("Reply to this email or reach us anytime. We're happy to help.", "p", { fontSize: 14, color: "#6b7280" }),
    spacer(20),
    btn("Leave a Review", "#0891b2"),
  ];
  return [header("#0e7490"), body, footer()];
}

// ─── Sortable Section Wrapper ─────────────────────────────────────────────────
function SortableSection({ section, children, isSelected, onClick }: {
  section: Section; children: React.ReactNode; isSelected: boolean; onClick: (e: React.MouseEvent) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: section.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 };
  return (
    <div ref={setNodeRef} style={style} className="relative group/section">
      <div {...listeners} {...attributes}
        className="absolute -left-7 top-1/2 -translate-y-1/2 p-1.5 cursor-grab opacity-0 group-hover/section:opacity-100 hover:bg-gray-200 rounded transition-opacity z-10 select-none"
        title="Drag to reorder">
        <GripVertical className="w-3.5 h-3.5 text-gray-400" />
      </div>
      <div onClick={onClick}
        className={`relative transition-all ${isSelected
          ? "ring-2 ring-blue-500 ring-inset"
          : "hover:ring-1 hover:ring-gray-300 hover:ring-inset"}`}
        style={{ backgroundColor: section.bgColor, paddingTop: section.padding.top, paddingBottom: section.padding.bottom, paddingLeft: section.padding.left, paddingRight: section.padding.right }}>
        {isSelected && (
          <div className="absolute top-0 left-0 bg-blue-500 text-white text-[10px] px-2 py-0.5 rounded-br font-medium pointer-events-none select-none z-10">Section</div>
        )}
        {children}
      </div>
    </div>
  );
}

// ─── Block Renderer ───────────────────────────────────────────────────────────
function BlockItem({ block, isSelected, onSelect, onUpdate }: {
  block: Block; isSelected: boolean; onSelect: () => void; onUpdate: (updates: Partial<Block>) => void;
}) {
  const contentRef = useRef<HTMLElement>(null);

  const handleTextBlur = useCallback(() => {
    if (block.type === "text" && contentRef.current) {
      onUpdate({ content: contentRef.current.innerText } as Partial<Block>);
    }
  }, [block, onUpdate]);

  const padStyle = block.type !== "spacer" ? {
    paddingTop: (block as any).padding?.top ?? 8,
    paddingBottom: (block as any).padding?.bottom ?? 8,
    paddingLeft: (block as any).padding?.left ?? 0,
    paddingRight: (block as any).padding?.right ?? 0,
  } : {};

  const content = (() => {
    switch (block.type) {
      case "text": {
        return React.createElement(block.tag, {
          ref: contentRef,
          contentEditable: true,
          suppressContentEditableWarning: true,
          onBlur: handleTextBlur,
          onClick: (e: React.MouseEvent) => { e.stopPropagation(); onSelect(); },
          style: {
            textAlign: block.align, color: block.color, fontSize: block.fontSize,
            fontWeight: block.bold ? "bold" : "normal",
            fontStyle: block.italic ? "italic" : "normal",
            textDecoration: block.underline ? "underline" : "none",
            fontFamily: block.fontFamily || DEFAULT_FONT,
            lineHeight: block.lineHeight ?? 1.6,
            outline: "none", cursor: "text", display: "block", width: "100%", margin: 0,
          },
          dangerouslySetInnerHTML: { __html: block.content },
        });
      }
      case "image":
        return (
          <div style={{ textAlign: block.align }}>
            {block.src ? (
              <img src={block.src} alt={block.alt} style={{ maxWidth: "100%", width: block.width, display: "inline-block" }} />
            ) : (
              <div className="border-2 border-dashed border-gray-200 rounded-xl p-10 text-center bg-gray-50 inline-flex flex-col items-center gap-2 w-full" style={{ minHeight: 100 }}>
                <Image className="w-9 h-9 text-gray-300" />
                <span className="text-xs text-gray-400 font-medium">Select image and paste URL in the panel</span>
              </div>
            )}
          </div>
        );
      case "button":
        return (
          <div style={{ textAlign: block.align }}>
            <span style={{
              display: "inline-block", backgroundColor: block.buttonBgColor, color: block.buttonTextColor,
              borderRadius: block.borderRadius, padding: "12px 28px", fontWeight: "600", fontSize: 15,
              width: block.fullWidth ? "100%" : "auto", textAlign: "center", cursor: "default",
              boxShadow: "0 1px 3px rgba(0,0,0,0.15)",
            }}>
              {block.buttonText}
            </span>
          </div>
        );
      case "divider":
        return <hr style={{ borderColor: block.color, borderTopWidth: block.height, borderStyle: "solid", margin: 0 }} />;
      case "spacer":
        return <div style={{ height: block.height, display: "block" }} />;
    }
  })();

  if (block.type === "spacer") {
    return (
      <div onClick={(e) => { e.stopPropagation(); onSelect(); }}
        className={`relative cursor-pointer group/block ${isSelected ? "ring-2 ring-blue-400 ring-inset" : "hover:ring-1 hover:ring-blue-200 hover:ring-inset"}`}>
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/block:opacity-100 pointer-events-none">
          <span className="text-[10px] bg-blue-50 text-blue-500 px-2 py-0.5 rounded border border-blue-200">Spacer {block.height}px</span>
        </div>
        {content}
      </div>
    );
  }

  return (
    <div
      onClick={(e) => { e.stopPropagation(); if (block.type !== "text") onSelect(); }}
      style={padStyle}
      className={`relative group/block cursor-pointer ${isSelected
        ? "ring-2 ring-blue-400 ring-inset"
        : block.type !== "text" ? "hover:ring-1 hover:ring-blue-200 hover:ring-inset" : ""}`}>
      {content}
      {isSelected && block.type !== "text" && (
        <div className="absolute top-1 left-1 text-[9px] bg-blue-500 text-white px-1.5 py-0.5 rounded pointer-events-none z-10 font-medium capitalize">{block.type}</div>
      )}
    </div>
  );
}

// ─── ELEMENT TYPE PICKER ──────────────────────────────────────────────────────
const ELEMENT_TYPES = [
  { type: "text" as const, label: "Text", subLabel: "Heading or paragraph", icon: Type, color: "text-violet-600 bg-violet-50" },
  { type: "image" as const, label: "Image", subLabel: "Photo or graphic", icon: Image, color: "text-blue-600 bg-blue-50" },
  { type: "button" as const, label: "Button", subLabel: "Call-to-action", icon: Square, color: "text-green-600 bg-green-50" },
  { type: "divider" as const, label: "Divider", subLabel: "Horizontal line", icon: Minus, color: "text-gray-600 bg-gray-50" },
  { type: "spacer" as const, label: "Spacer", subLabel: "Empty space", icon: Space, color: "text-orange-600 bg-orange-50" },
];

const LAYOUT_OPTIONS: Array<{ layout: "1" | "2" | "3"; label: string }> = [
  { layout: "1", label: "1 Column" },
  { layout: "2", label: "2 Columns" },
  { layout: "3", label: "3 Columns" },
];

// ─── Variable Picker ──────────────────────────────────────────────────────────
function VariablePicker({ onInsert }: { onInsert: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-800 font-medium border border-blue-200 hover:border-blue-400 rounded px-2 py-1 bg-blue-50 hover:bg-blue-100 transition-all">
        <Tag className="w-3 h-3" /> Insert Variable
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-1 z-50 bg-white border rounded-lg shadow-lg w-52 py-1 max-h-60 overflow-y-auto">
            <p className="text-[10px] font-semibold text-muted-foreground px-3 py-1.5 uppercase tracking-wider">Merge Tags</p>
            {VARIABLE_TAGS.map(v => (
              <button key={v.value} onClick={() => { onInsert(v.value); setOpen(false); }}
                className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-gray-50 text-left">
                <span className="text-xs font-medium">{v.label}</span>
                <span className="text-[10px] text-muted-foreground font-mono truncate ml-2">{v.value}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ─── HTML Preview Modal ───────────────────────────────────────────────────────
function HtmlPreviewModal({ open, onClose, html }: { open: boolean; onClose: () => void; html: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(html).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  };
  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-4xl h-[80vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-4 py-3 border-b shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-sm font-semibold">HTML Source</DialogTitle>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5" onClick={handleCopy}>
                {copied ? <><Check className="w-3 h-3" /> Copied!</> : <><Copy className="w-3 h-3" /> Copy HTML</>}
              </Button>
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={onClose}><X className="w-4 h-4" /></Button>
            </div>
          </div>
        </DialogHeader>
        <div className="flex-1 overflow-auto bg-gray-950 p-4">
          <pre className="text-[11px] text-green-400 font-mono whitespace-pre-wrap break-all leading-relaxed">{html}</pre>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Starter Template Picker (empty canvas) ────────────────────────────────────
const STARTERS = [
  { key: "newsletter" as const, name: "Newsletter", desc: "Header, content, CTA + footer", color: "#1e3a8a" },
  { key: "simple" as const, name: "Simple Message", desc: "Friendly personal email", color: "#0f766e" },
  { key: "promotional" as const, name: "Promotional", desc: "Sale or offer announcement", color: "#92400e" },
  { key: "followup" as const, name: "Follow-up", desc: "Post-service or review request", color: "#0e7490" },
];

function StarterPicker({ onPick, onBlank }: { onPick: (sections: Section[]) => void; onBlank: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-6 text-center px-8">
      <div>
        <p className="font-semibold text-gray-700 text-base">Start with a template</p>
        <p className="text-sm text-gray-400 mt-1">Pick a layout to get started quickly, or build from scratch</p>
      </div>
      <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
        {STARTERS.map(s => (
          <button key={s.key} onClick={() => onPick(makeStarterSections(s.key))}
            className="flex flex-col items-start p-3 rounded-xl border-2 border-transparent hover:border-blue-200 hover:bg-blue-50 bg-white text-left transition-all shadow-sm hover:shadow-md group">
            <div className="w-full h-16 rounded-lg mb-2 flex flex-col gap-1 overflow-hidden p-1.5" style={{ background: "#f4f4f5" }}>
              <div className="h-3 rounded w-full" style={{ background: s.color }} />
              <div className="h-1.5 rounded w-4/5 bg-gray-300" />
              <div className="h-1.5 rounded w-3/5 bg-gray-300" />
              <div className="h-3 rounded w-2/5 mx-auto mt-0.5 bg-gray-400" />
            </div>
            <p className="text-xs font-semibold text-gray-800">{s.name}</p>
            <p className="text-[10px] text-gray-400 mt-0.5 leading-tight">{s.desc}</p>
          </button>
        ))}
      </div>
      <button onClick={onBlank} className="text-xs text-gray-400 hover:text-gray-600 underline underline-offset-2">Start with a blank canvas</button>
    </div>
  );
}

// ─── PROPERTIES PANEL ─────────────────────────────────────────────────────────
function PaddingEditor({ padding, onChange }: { padding: Padding; onChange: (p: Padding) => void }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">Padding (px)</Label>
      <div className="grid grid-cols-4 gap-1">
        {(["top", "bottom", "left", "right"] as const).map(side => (
          <div key={side} className="space-y-0.5 text-center">
            <span className="text-[9px] text-muted-foreground capitalize block">{side}</span>
            <Input type="number" value={padding[side]} onChange={e => onChange({ ...padding, [side]: parseInt(e.target.value) || 0 })} className="h-7 text-xs text-center px-1" />
          </div>
        ))}
      </div>
    </div>
  );
}

function PropRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function ColorInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex gap-1.5 items-center">
      <input type="color" value={value} onChange={e => onChange(e.target.value)} className="h-8 w-9 rounded border cursor-pointer p-0.5 shrink-0" />
      <Input value={value} onChange={e => onChange(e.target.value)} className="h-8 font-mono text-xs flex-1" />
    </div>
  );
}

function AlignButtons({ value, onChange }: { value: "left" | "center" | "right"; onChange: (v: "left" | "center" | "right") => void }) {
  return (
    <div className="flex gap-1">
      {(["left", "center", "right"] as const).map(a => (
        <Button key={a} size="sm" variant={value === a ? "default" : "outline"} className="flex-1 h-8 p-0" onClick={() => onChange(a)}>
          {a === "left" ? <AlignLeft className="w-3.5 h-3.5" /> : a === "center" ? <AlignCenter className="w-3.5 h-3.5" /> : <AlignRight className="w-3.5 h-3.5" />}
        </Button>
      ))}
    </div>
  );
}

function SectionProperties({ section, onChange, onDelete, onDuplicate }: {
  section: Section; onChange: (updates: Partial<Section>) => void; onDelete: () => void; onDuplicate: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">Section</h3>
        <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={onDuplicate}><Copy className="w-3 h-3" /> Duplicate</Button>
      </div>

      <PropRow label="Background Color"><ColorInput value={section.bgColor} onChange={v => onChange({ bgColor: v })} /></PropRow>

      <PropRow label="Layout">
        <div className="grid grid-cols-3 gap-1">
          {LAYOUT_OPTIONS.map(opt => (
            <button key={opt.layout} onClick={() => onChange({ layout: opt.layout, columns: Array.from({ length: parseInt(opt.layout) }, (_, i) => section.columns[i] ?? []) })}
              className={`py-2 rounded-lg border text-[10px] font-medium transition-all ${section.layout === opt.layout ? "border-blue-500 bg-blue-50 text-blue-600" : "border-border hover:border-gray-300 text-muted-foreground"}`}>
              {opt.label}
            </button>
          ))}
        </div>
      </PropRow>

      <PaddingEditor padding={section.padding} onChange={p => onChange({ padding: p })} />

      <Separator />
      <Button size="sm" variant="destructive" className="w-full h-8 gap-1.5 text-xs" onClick={onDelete}>
        <Trash2 className="w-3.5 h-3.5" /> Delete Section
      </Button>
    </div>
  );
}

function TextProperties({ block, onChange, onDelete, onDuplicate }: {
  block: TextBlock; onChange: (u: Partial<TextBlock>) => void; onDelete: () => void; onDuplicate: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm flex items-center gap-1.5"><Type className="w-3.5 h-3.5 text-violet-600" /> Text</h3>
        <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={onDuplicate}><Copy className="w-3 h-3" /></Button>
      </div>

      <PropRow label="Style / Heading Level">
        <Select value={block.tag} onValueChange={v => {
          const defaults = TAG_DEFAULTS[v] || TAG_DEFAULTS.p;
          onChange({ tag: v as TextBlock["tag"], ...defaults });
        }}>
          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="h1">Heading 1 (H1)</SelectItem>
            <SelectItem value="h2">Heading 2 (H2)</SelectItem>
            <SelectItem value="h3">Heading 3 (H3)</SelectItem>
            <SelectItem value="h4">Heading 4 (H4)</SelectItem>
            <SelectItem value="p">Paragraph</SelectItem>
          </SelectContent>
        </Select>
      </PropRow>

      <PropRow label="Font Family">
        <Select value={block.fontFamily || DEFAULT_FONT} onValueChange={v => onChange({ fontFamily: v })}>
          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {FONT_FAMILIES.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </PropRow>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">Content</Label>
          <VariablePicker onInsert={v => onChange({ content: block.content + " " + v })} />
        </div>
        <Textarea value={block.content} onChange={e => onChange({ content: e.target.value })} rows={4} className="text-xs resize-none" placeholder="Enter text content..." />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <PropRow label="Font Size">
          <Input type="number" value={block.fontSize} onChange={e => onChange({ fontSize: parseInt(e.target.value) || 15 })} className="h-8 text-xs" />
        </PropRow>
        <PropRow label="Line Height">
          <Input type="number" step="0.1" value={block.lineHeight ?? 1.6} onChange={e => onChange({ lineHeight: parseFloat(e.target.value) || 1.6 })} className="h-8 text-xs" />
        </PropRow>
      </div>

      <PropRow label="Text Color"><ColorInput value={block.color} onChange={v => onChange({ color: v })} /></PropRow>

      <PropRow label="Alignment"><AlignButtons value={block.align} onChange={v => onChange({ align: v })} /></PropRow>

      <PropRow label="Formatting">
        <div className="flex gap-1">
          <Button size="sm" variant={block.bold ? "default" : "outline"} className="flex-1 h-8 p-0 font-bold text-sm" onClick={() => onChange({ bold: !block.bold })}>B</Button>
          <Button size="sm" variant={block.italic ? "default" : "outline"} className="flex-1 h-8 p-0 italic text-sm" onClick={() => onChange({ italic: !block.italic })}>I</Button>
          <Button size="sm" variant={block.underline ? "default" : "outline"} className="flex-1 h-8 p-0 underline text-sm" onClick={() => onChange({ underline: !block.underline })}>U</Button>
        </div>
      </PropRow>

      <PropRow label="Hyperlink URL">
        <Input value={block.link ?? ""} onChange={e => onChange({ link: e.target.value || undefined })} placeholder="https://example.com" className="h-8 text-xs" />
      </PropRow>

      <PaddingEditor padding={block.padding} onChange={p => onChange({ padding: p })} />
      <Separator />
      <Button size="sm" variant="destructive" className="w-full h-8 gap-1.5 text-xs" onClick={onDelete}>
        <Trash2 className="w-3.5 h-3.5" /> Delete Block
      </Button>
    </div>
  );
}

function ImageProperties({ block, onChange, onDelete, onDuplicate }: {
  block: ImageBlock; onChange: (u: Partial<ImageBlock>) => void; onDelete: () => void; onDuplicate: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm flex items-center gap-1.5"><Image className="w-3.5 h-3.5 text-blue-600" /> Image</h3>
        <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={onDuplicate}><Copy className="w-3 h-3" /></Button>
      </div>
      <PropRow label="Image URL">
        <Input value={block.src} onChange={e => onChange({ src: e.target.value })} placeholder="https://example.com/image.jpg" className="h-8 text-xs" />
      </PropRow>
      <PropRow label="Alt Text">
        <Input value={block.alt} onChange={e => onChange({ alt: e.target.value })} placeholder="Describe the image" className="h-8 text-xs" />
      </PropRow>
      <PropRow label="Link URL (optional)">
        <Input value={block.link ?? ""} onChange={e => onChange({ link: e.target.value || undefined })} placeholder="https://example.com" className="h-8 text-xs" />
      </PropRow>
      <PropRow label="Width (px or %)">
        <Input value={block.width} onChange={e => onChange({ width: e.target.value })} placeholder="100% or 400px" className="h-8 text-xs" />
      </PropRow>
      <PropRow label="Alignment"><AlignButtons value={block.align} onChange={v => onChange({ align: v })} /></PropRow>
      <PaddingEditor padding={block.padding} onChange={p => onChange({ padding: p })} />
      <Separator />
      <Button size="sm" variant="destructive" className="w-full h-8 gap-1.5 text-xs" onClick={onDelete}>
        <Trash2 className="w-3.5 h-3.5" /> Delete Block
      </Button>
    </div>
  );
}

function ButtonProperties({ block, onChange, onDelete, onDuplicate }: {
  block: ButtonBlock; onChange: (u: Partial<ButtonBlock>) => void; onDelete: () => void; onDuplicate: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm flex items-center gap-1.5"><Square className="w-3.5 h-3.5 text-green-600" /> Button</h3>
        <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={onDuplicate}><Copy className="w-3 h-3" /></Button>
      </div>
      <PropRow label="Button Text">
        <Input value={block.buttonText} onChange={e => onChange({ buttonText: e.target.value })} className="h-8 text-xs" />
      </PropRow>
      <PropRow label="URL">
        <Input value={block.buttonUrl} onChange={e => onChange({ buttonUrl: e.target.value })} placeholder="https://example.com" className="h-8 text-xs" />
      </PropRow>
      <div className="grid grid-cols-2 gap-3">
        <PropRow label="Background"><ColorInput value={block.buttonBgColor} onChange={v => onChange({ buttonBgColor: v })} /></PropRow>
        <PropRow label="Text Color"><ColorInput value={block.buttonTextColor} onChange={v => onChange({ buttonTextColor: v })} /></PropRow>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <PropRow label="Border Radius">
          <Input type="number" value={block.borderRadius} onChange={e => onChange({ borderRadius: parseInt(e.target.value) || 0 })} className="h-8 text-xs" />
        </PropRow>
        <PropRow label="Width">
          <div className="flex items-center gap-2 h-8">
            <input type="checkbox" id="fullWidth" checked={block.fullWidth} onChange={e => onChange({ fullWidth: e.target.checked })} className="rounded" />
            <label htmlFor="fullWidth" className="text-xs cursor-pointer">Full Width</label>
          </div>
        </PropRow>
      </div>
      <PropRow label="Alignment"><AlignButtons value={block.align} onChange={v => onChange({ align: v })} /></PropRow>
      <PaddingEditor padding={block.padding} onChange={p => onChange({ padding: p })} />
      <Separator />
      <Button size="sm" variant="destructive" className="w-full h-8 gap-1.5 text-xs" onClick={onDelete}>
        <Trash2 className="w-3.5 h-3.5" /> Delete Block
      </Button>
    </div>
  );
}

function DividerProperties({ block, onChange, onDelete, onDuplicate }: {
  block: DividerBlock; onChange: (u: Partial<DividerBlock>) => void; onDelete: () => void; onDuplicate: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">Divider</h3>
        <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={onDuplicate}><Copy className="w-3 h-3" /></Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <PropRow label="Color"><ColorInput value={block.color} onChange={v => onChange({ color: v })} /></PropRow>
        <PropRow label="Thickness (px)">
          <Input type="number" value={block.height} onChange={e => onChange({ height: parseInt(e.target.value) || 1 })} className="h-8 text-xs" />
        </PropRow>
      </div>
      <PaddingEditor padding={block.padding} onChange={p => onChange({ padding: p })} />
      <Separator />
      <Button size="sm" variant="destructive" className="w-full h-8 gap-1.5 text-xs" onClick={onDelete}>
        <Trash2 className="w-3.5 h-3.5" /> Delete Block
      </Button>
    </div>
  );
}

function SpacerProperties({ block, onChange, onDelete, onDuplicate }: {
  block: SpacerBlock; onChange: (u: Partial<SpacerBlock>) => void; onDelete: () => void; onDuplicate: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">Spacer</h3>
        <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={onDuplicate}><Copy className="w-3 h-3" /></Button>
      </div>
      <PropRow label="Height (px)">
        <Input type="number" value={block.height} onChange={e => onChange({ height: parseInt(e.target.value) || 16 })} className="h-8 text-xs" />
      </PropRow>
      <Separator />
      <Button size="sm" variant="destructive" className="w-full h-8 gap-1.5 text-xs" onClick={onDelete}>
        <Trash2 className="w-3.5 h-3.5" /> Delete Block
      </Button>
    </div>
  );
}

// ─── HTML Generator ────────────────────────────────────────────────────────────
function generateHtml(content: TemplateContent, name: string): string {
  const renderBlock = (block: Block): string => {
    const pad = (b: any) => b.padding ? `padding: ${b.padding.top}px ${b.padding.right}px ${b.padding.bottom}px ${b.padding.left}px;` : "";
    switch (block.type) {
      case "text": {
        const wrap = block.link ? (t: string) => `<a href="${block.link}" style="color:inherit;text-decoration:inherit">${t}</a>` : (t: string) => t;
        const style = `text-align:${block.align};color:${block.color};font-size:${block.fontSize}px;font-weight:${block.bold ? "bold" : "normal"};font-style:${block.italic ? "italic" : "normal"};text-decoration:${block.underline ? "underline" : "none"};font-family:${block.fontFamily || DEFAULT_FONT};line-height:${block.lineHeight ?? 1.6};margin:0;${pad(block)}`;
        return `<${block.tag} style="${style}">${wrap(block.content)}</${block.tag}>`;
      }
      case "image":
        return `<div style="text-align:${block.align};${pad(block)}">${block.src ? `${block.link ? `<a href="${block.link}">` : ""}<img src="${block.src}" alt="${block.alt}" style="max-width:100%;width:${block.width};display:inline-block;" />${block.link ? "</a>" : ""}` : ""}</div>`;
      case "button":
        return `<div style="text-align:${block.align};${pad(block)}"><a href="${block.buttonUrl}" style="display:inline-block;background:${block.buttonBgColor};color:${block.buttonTextColor};border-radius:${block.borderRadius}px;padding:12px 28px;font-weight:600;text-decoration:none;font-size:15px;${block.fullWidth ? "width:100%;text-align:center;box-sizing:border-box;" : ""}">${block.buttonText}</a></div>`;
      case "divider":
        return `<div style="${pad(block)}"><hr style="border:none;border-top:${block.height}px solid ${block.color};margin:0;" /></div>`;
      case "spacer":
        return `<div style="height:${block.height}px;display:block;line-height:${block.height}px;">&nbsp;</div>`;
    }
  };

  const sections = content.sections.map(section => {
    const colWidth = Math.floor(100 / section.columns.length);
    const cols = section.columns.map(col => `<td style="width:${colWidth}%;vertical-align:top;padding:0;">${col.map(renderBlock).join("\n")}</td>`).join("\n");
    return `<tr><td style="background:${section.bgColor};padding:${section.padding.top}px ${section.padding.right}px ${section.padding.bottom}px ${section.padding.left}px;">\n<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cols}</tr></table>\n</td></tr>`;
  }).join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${name}</title>
</head>
<body style="margin:0;padding:0;background:${content.bgColor};font-family:${DEFAULT_FONT};">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${content.bgColor}">
    <tr><td align="center" style="padding:20px 0;">
      <table width="${content.contentWidth}" cellpadding="0" cellspacing="0" border="0" style="max-width:${content.contentWidth}px;width:100%;">
        ${sections}
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Block Icon Helper ─────────────────────────────────────────────────────────
const BLOCK_ICONS: Record<string, React.ReactNode> = {
  text: <Type className="w-3 h-3" />,
  image: <Image className="w-3 h-3" />,
  button: <Square className="w-3 h-3" />,
  divider: <Minus className="w-3 h-3" />,
  spacer: <Space className="w-3 h-3" />,
};

// ─── Main Builder Component ───────────────────────────────────────────────────
export function EmailBuilder({ accountId, templateId }: { accountId: number; templateId: number }) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [templateName, setTemplateName] = useState("Untitled Template");
  const [subject, setSubject] = useState("");
  const [previewText, setPreviewText] = useState("");
  const [content, setContent] = useState<TemplateContent>({ bgColor: "#f4f4f5", contentWidth: 600, sections: [] });
  const [selection, setSelection] = useState<SelectionType | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [sidebarTab, setSidebarTab] = useState("add");
  const [htmlPreviewOpen, setHtmlPreviewOpen] = useState(false);
  const [editingTemplateName, setEditingTemplateName] = useState(false);
  const [showStarter, setShowStarter] = useState(false);

  // ── History (Undo/Redo) ───────────────────────────────────────────────────
  const historyRef = useRef<TemplateContent[]>([]);
  const historyIndexRef = useRef(-1);

  const pushHistory = useCallback((current: TemplateContent) => {
    const h = historyRef.current.slice(0, historyIndexRef.current + 1);
    h.push(deepClone(current));
    if (h.length > 40) h.shift();
    historyRef.current = h;
    historyIndexRef.current = h.length - 1;
  }, []);

  const setContentWithHistory = useCallback((updater: (prev: TemplateContent) => TemplateContent) => {
    setContent(prev => {
      pushHistory(prev);
      return updater(prev);
    });
  }, [pushHistory]);

  const undo = useCallback(() => {
    if (historyIndexRef.current <= 0) return;
    historyIndexRef.current--;
    setContent(deepClone(historyRef.current[historyIndexRef.current]));
    setSelection(null);
  }, []);

  const redo = useCallback(() => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current++;
    setContent(deepClone(historyRef.current[historyIndexRef.current]));
    setSelection(null);
  }, []);

  const canUndo = historyIndexRef.current > 0;
  const canRedo = historyIndexRef.current < historyRef.current.length - 1;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Load template
  useEffect(() => {
    apiFetch<TemplateRow>(`/accounts/${accountId}/email-templates/${templateId}`)
      .then(t => {
        setTemplateName(t.name);
        setSubject(t.subject);
        setPreviewText(t.preview_text ?? "");
        const c = t.content ?? { bgColor: "#f4f4f5", contentWidth: 600, sections: [] };
        setContent(c);
        setShowStarter(c.sections.length === 0);
        historyRef.current = [deepClone(c)];
        historyIndexRef.current = 0;
      })
      .catch(() => toast({ title: "Failed to load template", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, [accountId, templateId]);

  // Save
  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      await apiFetch(`/accounts/${accountId}/email-templates/${templateId}`, {
        method: "PUT",
        body: JSON.stringify({ name: templateName, subject, previewText, content }),
      });
      toast({ title: "Template saved!" });
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally { setSaving(false); }
  }, [accountId, templateId, templateName, subject, previewText, content]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); handleSave(); }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === "z") { e.preventDefault(); undo(); }
      if ((e.ctrlKey || e.metaKey) && (e.shiftKey && e.key === "z" || e.key === "y")) { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleSave, undo, redo]);

  // ── Content mutators ──────────────────────────────────────────────────────
  const addSection = useCallback((layout: "1" | "2" | "3" = "1") => {
    const s = makeSection(layout);
    setContentWithHistory(prev => ({ ...prev, sections: [...prev.sections, s] }));
    setSelection({ type: "section", sectionId: s.id });
    setShowStarter(false);
  }, [setContentWithHistory]);

  const applyStarter = useCallback((sections: Section[]) => {
    setContentWithHistory(prev => ({ ...prev, sections }));
    setShowStarter(false);
    setSelection(null);
  }, [setContentWithHistory]);

  const updateSection = useCallback((sectionId: string, updates: Partial<Section>) => {
    setContentWithHistory(prev => ({ ...prev, sections: prev.sections.map(s => s.id === sectionId ? { ...s, ...updates } : s) }));
  }, [setContentWithHistory]);

  const deleteSection = useCallback((sectionId: string) => {
    setContentWithHistory(prev => ({ ...prev, sections: prev.sections.filter(s => s.id !== sectionId) }));
    setSelection(null);
  }, [setContentWithHistory]);

  const duplicateSection = useCallback((sectionId: string) => {
    setContentWithHistory(prev => {
      const idx = prev.sections.findIndex(s => s.id === sectionId);
      if (idx < 0) return prev;
      const clone = deepClone(prev.sections[idx]);
      clone.id = uid();
      clone.columns.forEach(col => col.forEach(b => { b.id = uid(); }));
      const arr = [...prev.sections];
      arr.splice(idx + 1, 0, clone);
      return { ...prev, sections: arr };
    });
  }, [setContentWithHistory]);

  const moveSection = useCallback((sectionId: string, dir: -1 | 1) => {
    setContentWithHistory(prev => {
      const idx = prev.sections.findIndex(s => s.id === sectionId);
      if (idx < 0) return prev;
      const arr = [...prev.sections];
      const newIdx = idx + dir;
      if (newIdx < 0 || newIdx >= arr.length) return prev;
      [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
      return { ...prev, sections: arr };
    });
  }, [setContentWithHistory]);

  const addBlock = useCallback((sectionId: string, colIdx: number, blockType: Block["type"], afterBlockId?: string) => {
    const block = makeBlock(blockType);
    setContentWithHistory(prev => ({
      ...prev,
      sections: prev.sections.map(s => s.id === sectionId ? {
        ...s,
        columns: s.columns.map((col, ci) => {
          if (ci !== colIdx) return col;
          if (afterBlockId) {
            const idx = col.findIndex(b => b.id === afterBlockId);
            if (idx >= 0) {
              const arr = [...col];
              arr.splice(idx + 1, 0, block);
              return arr;
            }
          }
          return [...col, block];
        })
      } : s)
    }));
    setSelection({ type: "block", sectionId, colIdx, blockId: block.id });
  }, [setContentWithHistory]);

  const updateBlock = useCallback((sectionId: string, colIdx: number, blockId: string, updates: Partial<Block>) => {
    setContent(prev => ({
      ...prev,
      sections: prev.sections.map(s => s.id === sectionId ? {
        ...s,
        columns: s.columns.map((col, ci) => ci === colIdx ? col.map(b => b.id === blockId ? { ...b, ...updates } as Block : b) : col)
      } : s)
    }));
  }, []);

  const commitBlock = useCallback((sectionId: string, colIdx: number, blockId: string, updates: Partial<Block>) => {
    setContentWithHistory(prev => ({
      ...prev,
      sections: prev.sections.map(s => s.id === sectionId ? {
        ...s,
        columns: s.columns.map((col, ci) => ci === colIdx ? col.map(b => b.id === blockId ? { ...b, ...updates } as Block : b) : col)
      } : s)
    }));
  }, [setContentWithHistory]);

  const deleteBlock = useCallback((sectionId: string, colIdx: number, blockId: string) => {
    setContentWithHistory(prev => ({
      ...prev,
      sections: prev.sections.map(s => s.id === sectionId ? {
        ...s,
        columns: s.columns.map((col, ci) => ci === colIdx ? col.filter(b => b.id !== blockId) : col)
      } : s)
    }));
    setSelection(null);
  }, [setContentWithHistory]);

  const moveBlock = useCallback((sectionId: string, colIdx: number, blockId: string, dir: -1 | 1) => {
    setContentWithHistory(prev => ({
      ...prev,
      sections: prev.sections.map(s => s.id === sectionId ? {
        ...s,
        columns: s.columns.map((col, ci) => {
          if (ci !== colIdx) return col;
          const idx = col.findIndex(b => b.id === blockId);
          if (idx < 0) return col;
          const arr = [...col];
          const newIdx = idx + dir;
          if (newIdx < 0 || newIdx >= arr.length) return arr;
          [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
          return arr;
        })
      } : s)
    }));
  }, [setContentWithHistory]);

  const duplicateBlock = useCallback((sectionId: string, colIdx: number, blockId: string) => {
    setContentWithHistory(prev => ({
      ...prev,
      sections: prev.sections.map(s => s.id === sectionId ? {
        ...s,
        columns: s.columns.map((col, ci) => {
          if (ci !== colIdx) return col;
          const idx = col.findIndex(b => b.id === blockId);
          if (idx < 0) return col;
          const clone = { ...deepClone(col[idx]), id: uid() };
          return [...col.slice(0, idx + 1), clone as Block, ...col.slice(idx + 1)];
        })
      } : s)
    }));
  }, [setContentWithHistory]);

  // Dnd-kit section reorder
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setContentWithHistory(prev => {
      const ids = prev.sections.map(s => s.id);
      const oldIdx = ids.indexOf(active.id as string);
      const newIdx = ids.indexOf(over.id as string);
      if (oldIdx < 0 || newIdx < 0) return prev;
      return { ...prev, sections: arrayMove(prev.sections, oldIdx, newIdx) };
    });
  }, [setContentWithHistory]);

  // ── Derived state ─────────────────────────────────────────────────────────
  const selectedSection = selection ? content.sections.find(s => s.id === selection.sectionId) : null;
  const selectedBlock = selection?.type === "block"
    ? selectedSection?.columns[selection.colIdx!]?.find(b => b.id === selection.blockId) ?? null
    : null;

  const handleAddElement = useCallback((type: Block["type"]) => {
    const targetSectionId = selection?.sectionId ?? content.sections[content.sections.length - 1]?.id;
    if (!targetSectionId) {
      const s = makeSection("1");
      const block = makeBlock(type);
      s.columns[0] = [block];
      setContentWithHistory(prev => ({ ...prev, sections: [...prev.sections, s] }));
      setSelection({ type: "block", sectionId: s.id, colIdx: 0, blockId: block.id });
      setShowStarter(false);
      return;
    }
    const colIdx = selection?.type === "block" ? (selection.colIdx ?? 0) : 0;
    const afterBlockId = selection?.type === "block" ? selection.blockId : undefined;
    addBlock(targetSectionId, colIdx, type, afterBlockId);
  }, [selection, content.sections, addBlock, setContentWithHistory]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  const html = generateHtml(content, templateName);
  const canvasWidth = viewport === "mobile" ? 375 : content.contentWidth;

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden" style={{ background: "#f1f5f9", fontFamily: "Inter, system-ui, sans-serif" }}>
      {/* ── TOP BAR ─────────────────────────────────────────────────────────── */}
      <div className="bg-white border-b flex items-center gap-2 px-3 h-12 shrink-0 z-10 shadow-sm">
        <Button variant="ghost" size="sm" onClick={() => setLocation(`/accounts/${accountId}/email-templates`)} className="gap-1.5 h-8 text-xs shrink-0">
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </Button>
        <Separator orientation="vertical" className="h-5" />

        {editingTemplateName ? (
          <Input value={templateName} onChange={e => setTemplateName(e.target.value)} onBlur={() => setEditingTemplateName(false)} onKeyDown={e => e.key === "Enter" && setEditingTemplateName(false)} autoFocus className="h-8 text-sm font-medium w-48" />
        ) : (
          <button onClick={() => setEditingTemplateName(true)} className="font-semibold text-sm hover:bg-gray-100 px-2 py-1 rounded truncate max-w-[180px]" title="Click to rename">
            {templateName}
          </button>
        )}

        <Badge variant="secondary" className="text-[10px] h-5 shrink-0">Draft</Badge>

        <Separator orientation="vertical" className="h-5" />

        {/* Undo / Redo */}
        <div className="flex gap-0.5">
          <button onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)"
            className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
            <Undo2 className="w-4 h-4 text-gray-600" />
          </button>
          <button onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)"
            className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
            <Redo2 className="w-4 h-4 text-gray-600" />
          </button>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {/* Viewport toggle */}
          <div className="flex bg-gray-100 rounded-lg p-0.5 gap-0.5">
            <button onClick={() => setViewport("desktop")} title="Desktop"
              className={`p-1.5 rounded-md transition-all ${viewport === "desktop" ? "bg-white shadow-sm text-gray-800" : "text-gray-400 hover:text-gray-600"}`}>
              <Monitor className="w-4 h-4" />
            </button>
            <button onClick={() => setViewport("mobile")} title="Mobile (375px)"
              className={`p-1.5 rounded-md transition-all ${viewport === "mobile" ? "bg-white shadow-sm text-gray-800" : "text-gray-400 hover:text-gray-600"}`}>
              <Smartphone className="w-4 h-4" />
            </button>
          </div>

          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setHtmlPreviewOpen(true)}>
            <Code2 className="w-3.5 h-3.5" /> HTML
          </Button>

          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setPreviewMode(p => !p)}>
            {previewMode ? <><PanelLeft className="w-3.5 h-3.5" /> Edit</> : <><Eye className="w-3.5 h-3.5" /> Preview</>}
          </Button>

          <Button size="sm" onClick={handleSave} disabled={saving} className="h-8 gap-1.5 text-xs">
            <Save className="w-3.5 h-3.5" />
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      {/* ── MAIN AREA ───────────────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── LEFT SIDEBAR ─────────────────────────────────────────────────── */}
        {!previewMode && (
          <div className="w-60 bg-white border-r flex flex-col overflow-hidden shrink-0 shadow-sm">
            <Tabs value={sidebarTab} onValueChange={setSidebarTab} className="flex flex-col h-full">
              <TabsList className="grid grid-cols-3 m-2 h-8 shrink-0">
                <TabsTrigger value="add" className="text-xs gap-1"><Plus className="w-3 h-3" />Add</TabsTrigger>
                <TabsTrigger value="layers" className="text-xs gap-1"><Layers className="w-3 h-3" />Layers</TabsTrigger>
                <TabsTrigger value="style" className="text-xs gap-1"><Palette className="w-3 h-3" />Style</TabsTrigger>
              </TabsList>

              {/* ADD ELEMENTS */}
              <TabsContent value="add" className="flex-1 overflow-y-auto m-0 p-2 space-y-4">
                <div>
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">Elements</p>
                  <div className="space-y-0.5">
                    {ELEMENT_TYPES.map(el => (
                      <button key={el.type} onClick={() => handleAddElement(el.type)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-gray-50 border border-transparent hover:border-gray-200 text-left transition-all group">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${el.color}`}>
                          <el.icon className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <p className="text-xs font-medium leading-tight">{el.label}</p>
                          <p className="text-[10px] text-muted-foreground leading-tight">{el.subLabel}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <Separator />

                <div>
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">Sections</p>
                  <div className="space-y-0.5">
                    {LAYOUT_OPTIONS.map(opt => (
                      <button key={opt.layout} onClick={() => addSection(opt.layout)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-gray-50 border border-transparent hover:border-gray-200 text-left transition-all">
                        <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center shrink-0 text-gray-500">
                          <Layout className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <p className="text-xs font-medium leading-tight">{opt.label} Section</p>
                          <p className="text-[10px] text-muted-foreground leading-tight">Add new section</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </TabsContent>

              {/* LAYERS */}
              <TabsContent value="layers" className="flex-1 overflow-y-auto m-0 p-2">
                {content.sections.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground text-xs">
                    <LayoutTemplate className="w-8 h-8 mx-auto mb-2 opacity-20" />
                    No sections yet
                  </div>
                ) : content.sections.map((section, si) => (
                  <div key={section.id} className="mb-1">
                    <button onClick={() => setSelection({ type: "section", sectionId: section.id })}
                      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-[11px] font-semibold transition-all ${selection?.sectionId === section.id && selection.type === "section" ? "bg-blue-50 text-blue-700" : "hover:bg-gray-50 text-gray-700"}`}>
                      <Layout className="w-3.5 h-3.5 shrink-0 opacity-60" />
                      <span className="truncate">Section {si + 1}</span>
                      <Badge variant="secondary" className="ml-auto text-[9px] h-4 px-1">{section.layout}col</Badge>
                    </button>
                    {section.columns.map((col, ci) => col.map((block) => (
                      <button key={block.id} onClick={() => setSelection({ type: "block", sectionId: section.id, colIdx: ci, blockId: block.id })}
                        className={`w-full flex items-center gap-2 px-2 py-1 pl-6 rounded-lg text-left text-[11px] transition-all ${selection?.type === "block" && selection.blockId === block.id ? "bg-blue-50 text-blue-700" : "hover:bg-gray-50 text-muted-foreground"}`}>
                        <span className="shrink-0 opacity-60">{BLOCK_ICONS[block.type]}</span>
                        <span className="capitalize text-[10px] shrink-0 font-medium">{block.type}</span>
                        <span className="truncate text-muted-foreground text-[10px]">
                          {block.type === "text" ? block.content.slice(0, 20) : block.type === "button" ? block.buttonText : block.type === "image" ? (block.src ? "Image" : "Empty") : ""}
                        </span>
                      </button>
                    )))}
                  </div>
                ))}
              </TabsContent>

              {/* STYLE */}
              <TabsContent value="style" className="flex-1 overflow-y-auto m-0 p-3 space-y-4">
                <PropRow label="Email Background Color">
                  <ColorInput value={content.bgColor} onChange={v => setContent(p => ({ ...p, bgColor: v }))} />
                </PropRow>
                <PropRow label="Content Width (px)">
                  <Input type="number" value={content.contentWidth} onChange={e => setContent(p => ({ ...p, contentWidth: parseInt(e.target.value) || 600 }))} className="h-8 text-xs" />
                </PropRow>
                <Separator />
                <PropRow label="Subject Line">
                  <Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Email subject..." className="h-8 text-xs" />
                </PropRow>
                <PropRow label="Preview Text">
                  <Textarea value={previewText} onChange={e => setPreviewText(e.target.value)} placeholder="Short preview shown in inbox..." className="h-16 text-xs resize-none" />
                </PropRow>
              </TabsContent>
            </Tabs>
          </div>
        )}

        {/* ── CANVAS ───────────────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto" style={{ background: "#e2e8f0" }}>
          <div className="flex justify-center py-8 min-h-full" style={{ paddingLeft: 40, paddingRight: 40 }}>

            {/* Mobile frame decoration */}
            {viewport === "mobile" && !previewMode && (
              <div className="absolute top-16 left-1/2 -translate-x-1/2 pointer-events-none z-0 flex items-start justify-center" style={{ width: 375 + 20, paddingTop: 0 }}>
                <div className="text-[10px] text-gray-400 font-medium text-center mb-1 flex items-center gap-1 justify-center">
                  <Smartphone className="w-3 h-3" /> Mobile preview (375px)
                </div>
              </div>
            )}

            <div onClick={() => setSelection(null)} className="relative"
              style={{ width: canvasWidth, maxWidth: "100%" }}>

              {/* Canvas email container */}
              <div
                style={{
                  backgroundColor: content.bgColor,
                  boxShadow: viewport === "mobile"
                    ? "0 0 0 8px #1f2937, 0 0 0 10px #374151, 0 8px 48px rgba(0,0,0,0.3)"
                    : "0 2px 24px rgba(0,0,0,0.10)",
                  minHeight: 480,
                  borderRadius: viewport === "mobile" ? 16 : 6,
                  overflow: "hidden",
                  position: "relative",
                }}>

                {/* Starter picker */}
                {showStarter && content.sections.length === 0 && (
                  <StarterPicker onPick={applyStarter} onBlank={() => setShowStarter(false)} />
                )}

                {/* Empty state (after dismissing starter) */}
                {!showStarter && content.sections.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-20 gap-4 text-center px-8">
                    <div className="w-14 h-14 rounded-2xl bg-blue-50 border-2 border-dashed border-blue-200 flex items-center justify-center">
                      <LayoutTemplate className="w-7 h-7 text-blue-300" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-700">Empty canvas</p>
                      <p className="text-sm text-gray-400 mt-1">Add elements from the left panel or add a section</p>
                    </div>
                    <div className="flex gap-2 flex-wrap justify-center">
                      <Button size="sm" variant="outline" className="text-xs gap-1" onClick={() => setShowStarter(true)}>
                        <LayoutTemplate className="w-3.5 h-3.5" /> Use Starter
                      </Button>
                      {LAYOUT_OPTIONS.map(opt => (
                        <Button key={opt.layout} size="sm" variant="outline" onClick={e => { e.stopPropagation(); addSection(opt.layout); }} className="text-xs gap-1">
                          <Plus className="w-3 h-3" /> {opt.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <SortableContext items={content.sections.map(s => s.id)} strategy={verticalListSortingStrategy}>
                    {content.sections.map((section, si) => (
                      <SortableSection key={section.id} section={section}
                        isSelected={!previewMode && selection?.type === "section" && selection.sectionId === section.id}
                        onClick={e => { if (!previewMode) { e.stopPropagation(); setSelection({ type: "section", sectionId: section.id }); } }}>

                        {/* Section toolbar */}
                        {!previewMode && (
                          <div className="absolute top-1 right-1 flex gap-0.5 opacity-0 group-hover/section:opacity-100 transition-opacity z-10 bg-white border rounded-lg shadow-sm overflow-hidden">
                            <button onClick={e => { e.stopPropagation(); moveSection(section.id, -1); }} disabled={si === 0}
                              className="p-1.5 hover:bg-gray-100 disabled:opacity-30" title="Move up"><ChevronUp className="w-3.5 h-3.5" /></button>
                            <button onClick={e => { e.stopPropagation(); moveSection(section.id, 1); }} disabled={si === content.sections.length - 1}
                              className="p-1.5 hover:bg-gray-100 disabled:opacity-30" title="Move down"><ChevronDown className="w-3.5 h-3.5" /></button>
                            <Separator orientation="vertical" className="h-5 my-auto" />
                            <button onClick={e => { e.stopPropagation(); duplicateSection(section.id); }}
                              className="p-1.5 hover:bg-gray-100" title="Duplicate section"><Copy className="w-3.5 h-3.5" /></button>
                            <button onClick={e => { e.stopPropagation(); deleteSection(section.id); }}
                              className="p-1.5 hover:bg-red-50 hover:text-red-500" title="Delete section"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        )}

                        {/* Columns */}
                        <div className="flex gap-0 w-full">
                          {section.columns.map((col, ci) => (
                            <div key={ci} className="flex-1 min-w-0 relative" style={{ paddingLeft: ci > 0 ? 12 : 0 }}>
                              {col.length === 0 && !previewMode && (
                                <div className="border-2 border-dashed border-gray-200 rounded-lg flex flex-col items-center justify-center py-8 opacity-0 group-hover/section:opacity-100 transition-opacity">
                                  <span className="text-[11px] text-gray-400">Empty column</span>
                                  <button onClick={e => { e.stopPropagation(); addBlock(section.id, ci, "text"); }}
                                    className="mt-2 text-[11px] text-blue-500 hover:text-blue-700 flex items-center gap-1">
                                    <Plus className="w-3 h-3" /> Add element
                                  </button>
                                </div>
                              )}
                              {col.map((block, bi) => (
                                <div key={block.id} className="relative group/blockwrap">
                                  {/* Insert-before divider (only for non-first blocks) */}
                                  {!previewMode && bi > 0 && (
                                    <div className="h-1 flex items-center justify-center opacity-0 group-hover/section:opacity-100 transition-opacity my-px relative z-10">
                                      <button onClick={e => {
                                        e.stopPropagation();
                                        const prev = col[bi - 1];
                                        addBlock(section.id, ci, "spacer", prev.id);
                                      }} className="h-4 w-4 rounded-full bg-blue-500 text-white flex items-center justify-center shadow-sm hover:bg-blue-600 transition-colors" title="Insert element here">
                                        <Plus className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  )}
                                  <BlockItem
                                    block={block}
                                    isSelected={!previewMode && selection?.type === "block" && selection.blockId === block.id}
                                    onSelect={() => !previewMode && setSelection({ type: "block", sectionId: section.id, colIdx: ci, blockId: block.id })}
                                    onUpdate={updates => updateBlock(section.id, ci, block.id, updates)}
                                  />
                                  {/* Block hover toolbar */}
                                  {!previewMode && (
                                    <div className="absolute top-0.5 right-0.5 hidden group-hover/blockwrap:flex gap-0 bg-white border rounded-lg shadow-sm z-20 overflow-hidden">
                                      <button onClick={e => { e.stopPropagation(); moveBlock(section.id, ci, block.id, -1); }} disabled={bi === 0}
                                        className="p-1 hover:bg-gray-100 disabled:opacity-30" title="Move up"><ChevronUp className="w-3 h-3" /></button>
                                      <button onClick={e => { e.stopPropagation(); moveBlock(section.id, ci, block.id, 1); }} disabled={bi === col.length - 1}
                                        className="p-1 hover:bg-gray-100 disabled:opacity-30" title="Move down"><ChevronDown className="w-3 h-3" /></button>
                                      <Separator orientation="vertical" className="h-4 my-auto" />
                                      <button onClick={e => { e.stopPropagation(); duplicateBlock(section.id, ci, block.id); }}
                                        className="p-1 hover:bg-gray-100" title="Duplicate"><Copy className="w-3 h-3" /></button>
                                      <button onClick={e => { e.stopPropagation(); addBlock(section.id, ci, block.type, block.id); }}
                                        className="p-1 hover:bg-blue-50 hover:text-blue-600" title="Add element after"><Plus className="w-3 h-3" /></button>
                                      <button onClick={e => { e.stopPropagation(); deleteBlock(section.id, ci, block.id); }}
                                        className="p-1 hover:bg-red-50 hover:text-red-500" title="Delete"><Trash2 className="w-3 h-3" /></button>
                                    </div>
                                  )}
                                </div>
                              ))}

                              {/* Add element at bottom of column */}
                              {!previewMode && col.length > 0 && (
                                <div className="opacity-0 group-hover/section:opacity-100 transition-opacity mt-1">
                                  <select
                                    className="w-full text-[10px] text-gray-400 border border-dashed border-gray-300 rounded-lg px-2 py-1.5 bg-transparent hover:bg-white hover:text-gray-600 cursor-pointer appearance-none text-center"
                                    value=""
                                    onChange={e => { if (e.target.value) { addBlock(section.id, ci, e.target.value as Block["type"]); (e.target as HTMLSelectElement).value = ""; } }}
                                  >
                                    <option value="" disabled>+ Add element</option>
                                    {ELEMENT_TYPES.map(el => <option key={el.type} value={el.type}>{el.label}</option>)}
                                  </select>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </SortableSection>
                    ))}
                  </SortableContext>
                </DndContext>

              </div>
            </div>
          </div>
        </div>

        {/* ── RIGHT PANEL ─────────────────────────────────────────────────── */}
        {!previewMode && (
          <div className="w-64 bg-white border-l overflow-y-auto shrink-0 shadow-sm">
            <div className="p-3.5">
              {!selection && (
                <div className="flex flex-col items-center justify-center py-16 text-center gap-3 text-muted-foreground">
                  <MousePointer2 className="w-9 h-9 text-gray-200" />
                  <div>
                    <p className="text-xs font-semibold text-gray-500">Select an element</p>
                    <p className="text-[11px] text-gray-400 mt-1">Click any block or section in the canvas to edit its properties</p>
                  </div>
                </div>
              )}

              {selection?.type === "section" && selectedSection && (
                <SectionProperties
                  section={selectedSection}
                  onChange={updates => updateSection(selectedSection.id, updates)}
                  onDelete={() => deleteSection(selectedSection.id)}
                  onDuplicate={() => duplicateSection(selectedSection.id)}
                />
              )}

              {selection?.type === "block" && selectedBlock && (() => {
                const sId = selection.sectionId;
                const cIdx = selection.colIdx!;
                const bId = selection.blockId!;
                const onDel = () => deleteBlock(sId, cIdx, bId);
                const onDup = () => duplicateBlock(sId, cIdx, bId);
                switch (selectedBlock.type) {
                  case "text": return <TextProperties block={selectedBlock}
                    onChange={u => updateBlock(sId, cIdx, bId, u)}
                    onDelete={onDel} onDuplicate={onDup} />;
                  case "image": return <ImageProperties block={selectedBlock}
                    onChange={u => updateBlock(sId, cIdx, bId, u)}
                    onDelete={onDel} onDuplicate={onDup} />;
                  case "button": return <ButtonProperties block={selectedBlock}
                    onChange={u => updateBlock(sId, cIdx, bId, u)}
                    onDelete={onDel} onDuplicate={onDup} />;
                  case "divider": return <DividerProperties block={selectedBlock}
                    onChange={u => updateBlock(sId, cIdx, bId, u)}
                    onDelete={onDel} onDuplicate={onDup} />;
                  case "spacer": return <SpacerProperties block={selectedBlock}
                    onChange={u => updateBlock(sId, cIdx, bId, u)}
                    onDelete={onDel} onDuplicate={onDup} />;
                  default: return null;
                }
              })()}
            </div>
          </div>
        )}
      </div>

      {/* HTML Preview Modal */}
      <HtmlPreviewModal open={htmlPreviewOpen} onClose={() => setHtmlPreviewOpen(false)} html={html} />
    </div>
  );
}
