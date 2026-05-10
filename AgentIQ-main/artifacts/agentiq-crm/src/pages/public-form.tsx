import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

interface FormField {
  id: string;
  type: string;
  label: string;
  placeholder?: string;
  required: boolean;
  hidden?: boolean;
  width: "full" | "half";
  options?: string[];
  helpText?: string;
  htmlContent?: string;
  rows?: number;
  maxRating?: number;
}

interface FormStyle {
  bgColor: string;
  textColor: string;
  labelColor: string;
  inputBgColor: string;
  inputBorderColor: string;
  buttonBgColor: string;
  buttonTextColor: string;
  buttonBorderRadius: number;
  buttonAlign: "left" | "center" | "right" | "full";
  buttonText: string;
  fontFamily: string;
  padding: number;
  labelSize: number;
  inputBorderRadius: number;
  fullWidth: boolean;
}

interface FormSettings {
  onSubmit: "message" | "redirect";
  successMessage: string;
  redirectUrl: string;
}

interface FormDef {
  id: number;
  name: string;
  description?: string;
  fields: FormField[];
  style: FormStyle;
  settings: FormSettings;
}

const FIELD_TYPES_MAPPED = ["email", "phone", "firstName", "lastName", "fullName"];
const TEXT_INPUT_TYPES = ["singleLine", "number", "website", "address", "city", "state", "country", "postalCode", "organization", "datePicker", "monetary"];

export function PublicFormPage() {
  const [, params] = useRoute("/forms/:formId");
  const formId = params?.formId;

  const [form, setForm] = useState<FormDef | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!formId) return;
    fetch(`${BASE}/api/public/forms/${formId}`)
      .then(r => {
        if (!r.ok) throw new Error("Form not found");
        return r.json();
      })
      .then(data => {
        const f = {
          ...data,
          fields: data.fields || [],
          style: data.style || {},
          settings: data.settings || {},
        };
        setForm(f);
        // Initialize values for all visible fields
        const init: Record<string, string> = {};
        for (const field of (f.fields || [])) {
          if (!field.hidden) init[field.id] = field.defaultValue || "";
        }
        setValues(init);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [formId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`${BASE}/api/public/forms/${formId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Submission failed");
      }
      const data = await res.json();
      if (data.settings?.onSubmit === "redirect" && data.settings.redirectUrl) {
        window.location.href = data.settings.redirectUrl;
        return;
      }
      setSubmitted(true);
    } catch (e: any) {
      setSubmitError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
          <p className="text-gray-600 font-medium">{error || "Form not found"}</p>
        </div>
      </div>
    );
  }

  const s = form.style;
  const settings = form.settings;

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: s.bgColor || "#f9fafb" }}>
        <div className="max-w-md mx-auto text-center px-6">
          <CheckCircle2 className="w-14 h-14 text-green-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2" style={{ color: s.textColor || "#111827" }}>
            {settings.successMessage || "Thank you! Your submission has been received."}
          </h2>
        </div>
      </div>
    );
  }

  const buttonAlignMap: Record<string, string> = {
    left: "flex-start", center: "center", right: "flex-end", full: "stretch",
  };

  return (
    <div className="min-h-screen py-10 px-4" style={{ backgroundColor: s.bgColor || "#f9fafb", fontFamily: s.fontFamily || "Arial, sans-serif", color: s.textColor || "#374151" }}>
      <div className={`mx-auto ${s.fullWidth ? "w-full" : "max-w-2xl"}`} style={{ padding: s.padding || 24, backgroundColor: s.bgColor || "#ffffff", borderRadius: 12, boxShadow: "0 1px 6px rgba(0,0,0,0.08)" }}>
        {form.name && (
          <h1 className="text-2xl font-bold mb-1" style={{ color: s.labelColor || "#111827" }}>{form.name}</h1>
        )}
        {form.description && (
          <p className="mb-6 text-sm" style={{ color: s.textColor || "#6b7280" }}>{form.description}</p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Render fields — group half-width fields into rows */}
          {renderFields(form.fields.filter(f => !f.hidden), values, s, (id, val) => setValues(prev => ({ ...prev, [id]: val })))}

          {submitError && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {submitError}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: buttonAlignMap[s.buttonAlign || "center"] }}>
            <button
              type="submit"
              disabled={submitting}
              style={{
                backgroundColor: s.buttonBgColor || "#1e40af",
                color: s.buttonTextColor || "#ffffff",
                borderRadius: s.buttonBorderRadius || 6,
                padding: "10px 24px",
                fontSize: 14,
                fontWeight: 600,
                border: "none",
                cursor: submitting ? "wait" : "pointer",
                display: "flex",
                alignItems: "center",
                gap: 8,
                width: s.buttonAlign === "full" ? "100%" : "auto",
                justifyContent: "center",
                opacity: submitting ? 0.7 : 1,
              }}
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {s.buttonText || "Submit"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function renderFields(
  fields: FormField[],
  values: Record<string, string>,
  s: FormStyle,
  onChange: (id: string, val: string) => void,
) {
  const rows: FormField[][] = [];
  let i = 0;
  while (i < fields.length) {
    const f = fields[i];
    if (f.width === "half" && i + 1 < fields.length && fields[i + 1].width === "half") {
      rows.push([f, fields[i + 1]]);
      i += 2;
    } else {
      rows.push([f]);
      i += 1;
    }
  }

  return rows.map((row, ri) => (
    <div key={ri} className={`flex gap-4 ${row.length === 1 ? "" : ""}`}>
      {row.map(field => (
        <div key={field.id} className={row.length === 2 ? "flex-1" : "w-full"}>
          {renderField(field, values[field.id] ?? "", s, (val) => onChange(field.id, val))}
        </div>
      ))}
    </div>
  ));
}

function renderField(field: FormField, value: string, s: FormStyle, onChange: (val: string) => void) {
  const inputStyle: React.CSSProperties = {
    backgroundColor: s.inputBgColor || "#ffffff",
    borderColor: s.inputBorderColor || "#d1d5db",
    borderRadius: s.inputBorderRadius || 6,
    borderWidth: 1,
    borderStyle: "solid",
    padding: "8px 12px",
    fontSize: 14,
    width: "100%",
    outline: "none",
    color: s.textColor || "#374151",
  };
  const labelStyle: React.CSSProperties = {
    fontSize: s.labelSize || 14,
    fontWeight: 500,
    color: s.labelColor || "#111827",
    display: "block",
    marginBottom: 4,
  };

  const commonProps = {
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onChange(e.target.value),
    required: field.required,
    placeholder: field.placeholder || "",
    style: inputStyle,
  };

  if (field.type === "html") {
    return <div dangerouslySetInnerHTML={{ __html: field.htmlContent || "" }} />;
  }

  if (field.type === "textCustom") {
    return (
      <div>
        <p style={{ ...labelStyle, fontWeight: 400, color: s.textColor }}>{field.label}</p>
      </div>
    );
  }

  if (field.type === "checkbox") {
    return (
      <div>
        <label style={labelStyle}>{field.label}{field.required && <span className="text-red-500 ml-1">*</span>}</label>
        <div className="space-y-1.5 mt-1">
          {(field.options || []).map(opt => (
            <label key={opt} className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: s.textColor }}>
              <input type="checkbox" className="rounded"
                checked={value.split(",").includes(opt)}
                onChange={e => {
                  const selected = value ? value.split(",") : [];
                  if (e.target.checked) { onChange([...selected, opt].join(",")); }
                  else { onChange(selected.filter(s => s !== opt).join(",")); }
                }} />
              {opt}
            </label>
          ))}
        </div>
        {field.helpText && <p className="text-xs mt-1" style={{ color: s.textColor, opacity: 0.6 }}>{field.helpText}</p>}
      </div>
    );
  }

  if (field.type === "radio") {
    return (
      <div>
        <label style={labelStyle}>{field.label}{field.required && <span className="text-red-500 ml-1">*</span>}</label>
        <div className="space-y-1.5 mt-1">
          {(field.options || []).map(opt => (
            <label key={opt} className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: s.textColor }}>
              <input type="radio" name={field.id} value={opt} checked={value === opt} onChange={() => onChange(opt)} />
              {opt}
            </label>
          ))}
        </div>
        {field.helpText && <p className="text-xs mt-1" style={{ color: s.textColor, opacity: 0.6 }}>{field.helpText}</p>}
      </div>
    );
  }

  if (field.type === "singleDropdown" || field.type === "multiDropdown") {
    return (
      <div>
        <label style={labelStyle}>{field.label}{field.required && <span className="text-red-500 ml-1">*</span>}</label>
        <select style={inputStyle} value={value} onChange={e => onChange(e.target.value)} required={field.required}>
          <option value="">Select...</option>
          {(field.options || []).map(opt => <option key={opt} value={opt}>{opt}</option>)}
        </select>
        {field.helpText && <p className="text-xs mt-1" style={{ color: s.textColor, opacity: 0.6 }}>{field.helpText}</p>}
      </div>
    );
  }

  if (field.type === "multiLine" || field.type === "textBoxList") {
    return (
      <div>
        <label style={labelStyle}>{field.label}{field.required && <span className="text-red-500 ml-1">*</span>}</label>
        <textarea {...commonProps} rows={field.rows || 3} style={{ ...inputStyle, resize: "vertical" }}
          onChange={e => onChange(e.target.value)} />
        {field.helpText && <p className="text-xs mt-1" style={{ color: s.textColor, opacity: 0.6 }}>{field.helpText}</p>}
      </div>
    );
  }

  if (field.type === "rating") {
    const max = field.maxRating || 5;
    return (
      <div>
        <label style={labelStyle}>{field.label}{field.required && <span className="text-red-500 ml-1">*</span>}</label>
        <div className="flex gap-1 mt-1">
          {Array.from({ length: max }, (_, i) => i + 1).map(n => (
            <button key={n} type="button" onClick={() => onChange(String(n))}
              className={`text-2xl transition-colors ${parseInt(value) >= n ? "text-yellow-400" : "text-gray-200"}`}>
              ★
            </button>
          ))}
        </div>
        {field.helpText && <p className="text-xs mt-1" style={{ color: s.textColor, opacity: 0.6 }}>{field.helpText}</p>}
      </div>
    );
  }

  if (field.type === "captcha") {
    return null; // Skip captcha in public rendering
  }

  // Default: text input (email, phone, firstName, lastName, fullName, singleLine, number, etc.)
  const inputType = field.type === "email" ? "email"
    : field.type === "phone" ? "tel"
    : field.type === "number" || field.type === "monetary" ? "number"
    : field.type === "datePicker" ? "date"
    : field.type === "website" ? "url"
    : "text";

  const labelText = field.type === "fullName" ? "Full Name"
    : field.type === "firstName" ? "First Name"
    : field.type === "lastName" ? "Last Name"
    : field.type === "email" ? "Email"
    : field.type === "phone" ? "Phone"
    : field.label;

  return (
    <div>
      <label style={labelStyle}>
        {labelText}
        {field.required && <span className="text-red-500 ml-1">*</span>}
      </label>
      <input type={inputType} {...commonProps} style={inputStyle} />
      {field.helpText && <p className="text-xs mt-1" style={{ color: s.textColor, opacity: 0.6 }}>{field.helpText}</p>}
    </div>
  );
}
