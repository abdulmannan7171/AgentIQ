/**
 * AddInventory — structured multi-section form for adding a new inventory item.
 *
 * Sections: Basic Info · Pricing · Stock Details · Supplier/Metadata
 * Uses React Hook Form for validation, custom ComboBox for searchable dropdowns,
 * and TagInput for multi-tag entry. POSTs to /api/pos/catalog on submit.
 */

import { useState, useRef, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { useLocation } from "wouter";
import {
  Package,
  ChevronDown,
  X,
  Check,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  DollarSign,
  Archive,
  Truck,
  Tag,
  Info,
  Plus,
} from "lucide-react";
import { PosLayout } from "@/components/layout/pos-layout";
import { useAuth } from "@/lib/auth/AuthProvider";

// ── API helper ─────────────────────────────────────────────────────────────────

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem("access_token");
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((body as { error?: string }).error ?? res.statusText);
  }
  return res.json() as Promise<T>;
}

// ── Constants ──────────────────────────────────────────────────────────────────

const CATEGORY_OPTIONS = [
  "Analgesics",
  "Antibiotics",
  "Antihistamines",
  "Cardiovascular",
  "Dermatology",
  "Diabetic Care",
  "Gastrointestinal",
  "Nutritional Supplements",
  "Ophthalmology",
  "Orthopedic",
  "Pediatric",
  "Respiratory",
  "Vitamins & Minerals",
];

const UNIT_OPTIONS = [
  "Units",
  "Tablets",
  "Capsules",
  "Bottles",
  "Boxes",
  "Packs",
  "Strips",
  "Vials",
  "Ampoules",
  "Sachets",
  "kg",
  "g",
  "mg",
  "ml",
  "L",
];

const SUPPLIER_OPTIONS = [
  "AstraZeneca",
  "Bayer",
  "GSK (GlaxoSmithKline)",
  "Johnson & Johnson",
  "Merck",
  "Novartis",
  "Pfizer",
  "Roche",
  "Sanofi",
  "Sun Pharma",
  "Teva",
  "Generic Pharma Co.",
];

const TAG_SUGGESTIONS = [
  "refrigerated",
  "controlled",
  "otc",
  "prescription",
  "generic",
  "branded",
  "import",
  "local",
  "seasonal",
  "on-promotion",
];

// ── Types ──────────────────────────────────────────────────────────────────────

interface InventoryFormData {
  name: string;
  sku: string;
  category: string;
  description: string;
  price: string;
  taxable: boolean;
  taxRatePercent: string;
  quantity: string;
  minStockLevel: string;
  unit: string;
  expiryDate: string;
  supplier: string;
  tags: string[];
  notes: string;
}

// ── ComboBox ───────────────────────────────────────────────────────────────────

interface ComboBoxProps {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder?: string;
  error?: boolean;
  id?: string;
}

function ComboBox({ value, onChange, options, placeholder, error, id }: ComboBoxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setQuery(value); }, [value]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        // Commit free-text on blur
        onChange(query);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [query, onChange]);

  const filtered = query
    ? options.filter((o) => o.toLowerCase().includes(query.toLowerCase()))
    : options;

  function select(opt: string) {
    onChange(opt);
    setQuery(opt);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <input
          id={id}
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); onChange(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          autoComplete="off"
          className={`
            w-full px-3 py-2 pr-8 text-sm rounded-lg border transition-colors
            bg-white dark:bg-slate-800
            text-slate-800 dark:text-slate-100
            placeholder:text-slate-400 dark:placeholder:text-slate-500
            focus:outline-none focus:ring-2
            ${error
              ? "border-red-400 dark:border-red-500 focus:ring-red-500/20"
              : "border-slate-200 dark:border-slate-600 focus:ring-emerald-500/25 focus:border-emerald-400 dark:focus:border-emerald-500"
            }
          `}
        />
        <ChevronDown
          size={14}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none"
        />
      </div>

      {open && filtered.length > 0 && (
        <ul className="
          absolute z-20 mt-1 w-full max-h-52 overflow-y-auto
          bg-white dark:bg-slate-800
          border border-slate-200 dark:border-slate-600
          rounded-lg shadow-lg shadow-slate-200/60 dark:shadow-slate-900/60
          py-1
        ">
          {filtered.map((opt) => (
            <li
              key={opt}
              onMouseDown={(e) => { e.preventDefault(); select(opt); }}
              className={`
                px-3 py-2 text-sm cursor-pointer flex items-center justify-between
                ${opt === value
                  ? "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300"
                  : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60"
                }
              `}
            >
              {opt}
              {opt === value && <Check size={13} className="text-emerald-500 shrink-0" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── TagInput ───────────────────────────────────────────────────────────────────

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  suggestions?: string[];
  placeholder?: string;
}

function TagInput({ value: tags, onChange, suggestions = [], placeholder = "Add tag..." }: TagInputProps) {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filteredSuggestions = suggestions.filter(
    (s) => s.toLowerCase().includes(input.toLowerCase()) && !tags.includes(s),
  );

  function addTag(tag: string) {
    const trimmed = tag.trim().toLowerCase();
    if (trimmed && !tags.includes(trimmed)) {
      onChange([...tags, trimmed]);
    }
    setInput("");
    setOpen(false);
    inputRef.current?.focus();
  }

  function removeTag(tag: string) {
    onChange(tags.filter((t) => t !== tag));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if ((e.key === "Enter" || e.key === ",") && input.trim()) {
      e.preventDefault();
      addTag(input);
    } else if (e.key === "Backspace" && !input && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  }

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <div
        onClick={() => inputRef.current?.focus()}
        className="
          min-h-[38px] px-2 py-1.5 flex flex-wrap gap-1.5 items-center
          rounded-lg border border-slate-200 dark:border-slate-600
          bg-white dark:bg-slate-800
          focus-within:ring-2 focus-within:ring-emerald-500/25
          focus-within:border-emerald-400 dark:focus-within:border-emerald-500
          cursor-text transition-colors
        "
      >
        {tags.map((tag) => (
          <span
            key={tag}
            className="
              inline-flex items-center gap-1 px-2 py-0.5 rounded-md
              bg-emerald-50 dark:bg-emerald-900/30
              text-emerald-700 dark:text-emerald-300
              text-xs font-medium
            "
          >
            <Tag size={10} />
            {tag}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); removeTag(tag); }}
              className="hover:text-emerald-900 dark:hover:text-emerald-100 transition-colors ml-0.5"
            >
              <X size={10} />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => { setInput(e.target.value); setOpen(true); }}
          onKeyDown={handleKeyDown}
          onFocus={() => setOpen(true)}
          placeholder={tags.length === 0 ? placeholder : ""}
          className="
            flex-1 min-w-[100px] bg-transparent text-sm outline-none
            text-slate-800 dark:text-slate-100
            placeholder:text-slate-400 dark:placeholder:text-slate-500
          "
        />
      </div>

      {open && filteredSuggestions.length > 0 && (
        <ul className="
          absolute z-20 mt-1 w-full max-h-44 overflow-y-auto
          bg-white dark:bg-slate-800
          border border-slate-200 dark:border-slate-600
          rounded-lg shadow-lg shadow-slate-200/60 dark:shadow-slate-900/60
          py-1
        ">
          {filteredSuggestions.map((s) => (
            <li
              key={s}
              onMouseDown={(e) => { e.preventDefault(); addTag(s); }}
              className="
                px-3 py-2 text-sm cursor-pointer flex items-center gap-2
                text-slate-700 dark:text-slate-200
                hover:bg-slate-50 dark:hover:bg-slate-700/60
              "
            >
              <Tag size={12} className="text-slate-400 shrink-0" />
              {s}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── FormSection (card wrapper) ─────────────────────────────────────────────────

interface FormSectionProps {
  title: string;
  subtitle?: string;
  icon: React.ElementType;
  children: React.ReactNode;
}

function FormSection({ title, subtitle, icon: Icon, children }: FormSectionProps) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/50 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700/40 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center shrink-0">
          <Icon size={16} className="text-emerald-600 dark:text-emerald-400" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      <div className="px-5 py-5">{children}</div>
    </div>
  );
}

// ── Field ──────────────────────────────────────────────────────────────────────

interface FieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

function Field({ label, htmlFor, required, hint, error, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-xs font-medium text-slate-600 dark:text-slate-300"
      >
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {hint && !error && (
        <p className="text-xs text-slate-400 dark:text-slate-500 flex items-center gap-1">
          <Info size={11} className="shrink-0" />
          {hint}
        </p>
      )}
      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
          <AlertCircle size={11} className="shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

// ── InputField ─────────────────────────────────────────────────────────────────

interface InputFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "prefix"> {
  error?: boolean;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
}

function InputField({ error, prefix, suffix, className, ...props }: InputFieldProps) {
  return (
    <div className="relative">
      {prefix && (
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-sm pointer-events-none select-none">
          {prefix}
        </span>
      )}
      <input
        {...props}
        className={`
          w-full px-3 py-2 text-sm rounded-lg border transition-colors
          bg-white dark:bg-slate-800
          text-slate-800 dark:text-slate-100
          placeholder:text-slate-400 dark:placeholder:text-slate-500
          focus:outline-none focus:ring-2
          ${prefix ? "pl-7" : ""}
          ${suffix ? "pr-9" : ""}
          ${error
            ? "border-red-400 dark:border-red-500 focus:ring-red-500/20"
            : "border-slate-200 dark:border-slate-600 focus:ring-emerald-500/25 focus:border-emerald-400 dark:focus:border-emerald-500"
          }
          ${className ?? ""}
        `}
      />
      {suffix && (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-sm pointer-events-none select-none">
          {suffix}
        </span>
      )}
    </div>
  );
}

// ── TextArea ───────────────────────────────────────────────────────────────────

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

function TextArea({ error, className, ...props }: TextAreaProps) {
  return (
    <textarea
      {...props}
      className={`
        w-full px-3 py-2 text-sm rounded-lg resize-none border transition-colors
        bg-white dark:bg-slate-800
        text-slate-800 dark:text-slate-100
        placeholder:text-slate-400 dark:placeholder:text-slate-500
        focus:outline-none focus:ring-2
        ${error
          ? "border-red-400 dark:border-red-500 focus:ring-red-500/20"
          : "border-slate-200 dark:border-slate-600 focus:ring-emerald-500/25 focus:border-emerald-400 dark:focus:border-emerald-500"
        }
        ${className ?? ""}
      `}
    />
  );
}

// ── Toggle ─────────────────────────────────────────────────────────────────────

interface ToggleProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}

function Toggle({ checked, onChange, label }: ToggleProps) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer select-none w-fit">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`
          relative w-9 h-5 rounded-full transition-colors duration-200 shrink-0
          ${checked ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-600"}
        `}
      >
        <span
          className={`
            absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow
            transition-transform duration-200
            ${checked ? "translate-x-4" : "translate-x-0"}
          `}
        />
      </button>
      <span className="text-sm text-slate-600 dark:text-slate-300">{label}</span>
    </label>
  );
}

// ── AddInventory ───────────────────────────────────────────────────────────────

export function AddInventory() {
  const [, navigate] = useLocation();
  const { agencies } = useAuth();
  const agencyId = agencies[0]?.agencyId;

  const [submitState, setSubmitState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<InventoryFormData>({
    defaultValues: {
      name: "",
      sku: "",
      category: "",
      description: "",
      price: "",
      taxable: false,
      taxRatePercent: "",
      quantity: "",
      minStockLevel: "",
      unit: "",
      expiryDate: "",
      supplier: "",
      tags: [],
      notes: "",
    },
  });

  const taxable = watch("taxable");

  const onSubmit = async (data: InventoryFormData) => {
    if (!agencyId) return;
    setSubmitState("loading");
    setSubmitError(null);

    const priceCents = Math.round(parseFloat(data.price) * 100);
    const stockQuantity = data.quantity !== "" ? parseInt(data.quantity, 10) : undefined;
    const minStockLevel = data.minStockLevel !== "" ? parseInt(data.minStockLevel, 10) : undefined;
    const taxRatePercent = data.taxRatePercent !== "" ? parseFloat(data.taxRatePercent) : undefined;

    const payload = {
      agencyId,
      name: data.name.trim(),
      sku: data.sku.trim() || null,
      description: data.description.trim(),
      priceCents,
      category: data.category.trim() || null,
      isActive: true,
      metadata: {
        ...(stockQuantity !== undefined && { stockQuantity }),
        ...(minStockLevel !== undefined && { minStockLevel }),
        ...(data.expiryDate && { expiryDate: data.expiryDate }),
        ...(data.taxable && { taxable: true }),
        ...(taxRatePercent !== undefined && { taxRatePercent }),
        ...(data.unit && { unit: data.unit }),
        ...(data.supplier && { supplier: data.supplier }),
        ...(data.tags.length > 0 && { tags: data.tags }),
        ...(data.notes.trim() && { notes: data.notes.trim() }),
      },
    };

    try {
      await apiFetch("/pos/catalog", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setSubmitState("success");
      setTimeout(() => navigate("/inventory/all"), 1800);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to add item");
      setSubmitState("error");
    }
  };

  return (
    <PosLayout
      pageTitle="Add Inventory Item"
      pageSubtitle="Fill in the details to add a new item to your inventory"
    >
      <div className="p-6 max-w-3xl">
        {/* Back nav */}
        <button
          type="button"
          onClick={() => navigate("/inventory/all")}
          className="mb-5 flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
        >
          <ArrowLeft size={15} />
          Back to Inventory
        </button>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="space-y-5">

            {/* ── Section 1: Basic Info ── */}
            <FormSection
              title="Basic Information"
              subtitle="Name, SKU, category, and description"
              icon={Package}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Item Name" htmlFor="name" required error={errors.name?.message}>
                  <InputField
                    id="name"
                    {...register("name", { required: "Item name is required" })}
                    placeholder="e.g. Paracetamol 500mg"
                    error={!!errors.name}
                  />
                </Field>

                <Field
                  label="SKU"
                  htmlFor="sku"
                  hint="Optional unique stock-keeping code"
                  error={errors.sku?.message}
                >
                  <InputField
                    id="sku"
                    {...register("sku")}
                    placeholder="e.g. MED-0042"
                    error={!!errors.sku}
                    className="font-mono"
                  />
                </Field>

                <Field label="Category" htmlFor="category" error={errors.category?.message}>
                  <Controller
                    name="category"
                    control={control}
                    render={({ field }) => (
                      <ComboBox
                        id="category"
                        value={field.value}
                        onChange={field.onChange}
                        options={CATEGORY_OPTIONS}
                        placeholder="Select or type category..."
                        error={!!errors.category}
                      />
                    )}
                  />
                </Field>

                <div className="sm:col-span-2">
                  <Field label="Description" htmlFor="description" error={errors.description?.message}>
                    <TextArea
                      id="description"
                      {...register("description")}
                      placeholder="Brief description of the item..."
                      rows={3}
                      error={!!errors.description}
                    />
                  </Field>
                </div>
              </div>
            </FormSection>

            {/* ── Section 2: Pricing ── */}
            <FormSection
              title="Pricing"
              subtitle="Selling price and tax configuration"
              icon={DollarSign}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Price" htmlFor="price" required error={errors.price?.message}>
                  <InputField
                    id="price"
                    type="number"
                    step="0.01"
                    min="0"
                    {...register("price", {
                      required: "Price is required",
                      validate: (v) => {
                        const n = parseFloat(v);
                        if (isNaN(n) || n < 0) return "Enter a valid price";
                        return true;
                      },
                    })}
                    placeholder="0.00"
                    error={!!errors.price}
                    prefix="$"
                  />
                </Field>

                <div className="flex flex-col gap-4">
                  <Field label="Tax">
                    <Controller
                      name="taxable"
                      control={control}
                      render={({ field }) => (
                        <Toggle
                          checked={field.value}
                          onChange={field.onChange}
                          label="Apply tax to this item"
                        />
                      )}
                    />
                  </Field>

                  {taxable && (
                    <Field
                      label="Tax Rate"
                      htmlFor="taxRatePercent"
                      error={errors.taxRatePercent?.message}
                    >
                      <InputField
                        id="taxRatePercent"
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        {...register("taxRatePercent", {
                          validate: (v) => {
                            if (!taxable) return true;
                            if (!v) return "Tax rate is required when taxable";
                            const n = parseFloat(v);
                            if (isNaN(n) || n < 0 || n > 100) return "Enter a rate between 0–100";
                            return true;
                          },
                        })}
                        placeholder="e.g. 8.5"
                        error={!!errors.taxRatePercent}
                        suffix="%"
                      />
                    </Field>
                  )}
                </div>
              </div>
            </FormSection>

            {/* ── Section 3: Stock Details ── */}
            <FormSection
              title="Stock Details"
              subtitle="Quantity, thresholds, unit of measure, and expiry"
              icon={Archive}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field
                  label="Quantity in Stock"
                  htmlFor="quantity"
                  required
                  error={errors.quantity?.message}
                >
                  <InputField
                    id="quantity"
                    type="number"
                    min="0"
                    {...register("quantity", {
                      required: "Quantity is required",
                      validate: (v) => {
                        const n = parseInt(v, 10);
                        if (isNaN(n) || n < 0) return "Enter a valid quantity";
                        return true;
                      },
                    })}
                    placeholder="e.g. 500"
                    error={!!errors.quantity}
                  />
                </Field>

                <Field
                  label="Min Stock Level"
                  htmlFor="minStockLevel"
                  hint="Triggers a low-stock alert"
                  error={errors.minStockLevel?.message}
                >
                  <InputField
                    id="minStockLevel"
                    type="number"
                    min="0"
                    {...register("minStockLevel", {
                      validate: (v) => {
                        if (!v) return true;
                        const n = parseInt(v, 10);
                        if (isNaN(n) || n < 0) return "Enter a valid minimum";
                        return true;
                      },
                    })}
                    placeholder="e.g. 50"
                    error={!!errors.minStockLevel}
                  />
                </Field>

                <Field label="Unit of Measure" htmlFor="unit" error={errors.unit?.message}>
                  <Controller
                    name="unit"
                    control={control}
                    render={({ field }) => (
                      <ComboBox
                        id="unit"
                        value={field.value}
                        onChange={field.onChange}
                        options={UNIT_OPTIONS}
                        placeholder="Select or type unit..."
                        error={!!errors.unit}
                      />
                    )}
                  />
                </Field>

                <Field
                  label="Expiry Date"
                  htmlFor="expiryDate"
                  hint="Leave blank if not applicable"
                  error={errors.expiryDate?.message}
                >
                  <InputField
                    id="expiryDate"
                    type="date"
                    {...register("expiryDate")}
                    error={!!errors.expiryDate}
                  />
                </Field>
              </div>
            </FormSection>

            {/* ── Section 4: Supplier / Metadata ── */}
            <FormSection
              title="Supplier & Metadata"
              subtitle="Supplier, tags, and internal notes"
              icon={Truck}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Supplier" htmlFor="supplier" error={errors.supplier?.message}>
                  <Controller
                    name="supplier"
                    control={control}
                    render={({ field }) => (
                      <ComboBox
                        id="supplier"
                        value={field.value}
                        onChange={field.onChange}
                        options={SUPPLIER_OPTIONS}
                        placeholder="Select or type supplier..."
                        error={!!errors.supplier}
                      />
                    )}
                  />
                </Field>

                <Field
                  label="Tags"
                  hint="Press Enter or comma to add a custom tag"
                  error={errors.tags?.message}
                >
                  <Controller
                    name="tags"
                    control={control}
                    render={({ field }) => (
                      <TagInput
                        value={field.value}
                        onChange={field.onChange}
                        suggestions={TAG_SUGGESTIONS}
                        placeholder="Add tags..."
                      />
                    )}
                  />
                </Field>

                <div className="sm:col-span-2">
                  <Field
                    label="Internal Notes"
                    htmlFor="notes"
                    hint="Not visible to customers"
                    error={errors.notes?.message}
                  >
                    <TextArea
                      id="notes"
                      {...register("notes")}
                      placeholder="Special handling instructions, storage conditions, etc."
                      rows={3}
                      error={!!errors.notes}
                    />
                  </Field>
                </div>
              </div>
            </FormSection>

            {/* ── Submit area ── */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/50 px-5 py-4">
              {submitState === "error" && submitError && (
                <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/40">
                  <AlertCircle size={15} className="text-red-500 dark:text-red-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-red-700 dark:text-red-300">Submission failed</p>
                    <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">{submitError}</p>
                  </div>
                </div>
              )}

              {submitState === "success" && (
                <div className="mb-4 flex items-center gap-2.5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/40">
                  <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
                  <p className="text-sm text-emerald-700 dark:text-emerald-300 font-medium">
                    Item added successfully — redirecting to inventory...
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between gap-4 flex-wrap">
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Fields marked <span className="text-red-500 font-medium">*</span> are required.
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate("/inventory/all")}
                    className="
                      px-4 py-2 text-sm font-medium rounded-lg
                      border border-slate-200 dark:border-slate-600
                      text-slate-600 dark:text-slate-300
                      hover:bg-slate-50 dark:hover:bg-slate-800
                      transition-colors
                    "
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitState === "loading" || submitState === "success"}
                    className="
                      flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-lg
                      bg-emerald-500 hover:bg-emerald-600 text-white
                      disabled:opacity-60 disabled:cursor-not-allowed
                      transition-colors
                    "
                  >
                    {submitState === "loading" ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Saving...
                      </>
                    ) : submitState === "success" ? (
                      <>
                        <CheckCircle2 size={14} />
                        Saved
                      </>
                    ) : (
                      <>
                        <Plus size={14} />
                        Add Item
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

          </div>
        </form>
      </div>
    </PosLayout>
  );
}