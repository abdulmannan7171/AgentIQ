export type FieldType =
  | "text" | "textarea" | "list" | "number" | "phone" | "email"
  | "monetary" | "url" | "dropdown" | "dropdown_multi" | "radio"
  | "checkbox" | "date" | "file" | "signature";

export type ObjectType = "contact" | "opportunity";

export interface FieldOption { id: number; label: string; value: string }

export interface CustomField {
  id: number;
  name: string;
  key: string;
  type: FieldType;
  folderId: number;
  object: ObjectType;
  placeholder?: string;
  prefillValue?: string;
  required?: boolean;
  options?: FieldOption[];
}

export interface CustomFieldFolder {
  id: number;
  name: string;
  object: ObjectType;
}

export interface CustomFieldStore {
  folders: CustomFieldFolder[];
  fields: CustomField[];
}

export const DEFAULT_FOLDERS: CustomFieldFolder[] = [
  { id: 1, name: "General Info",     object: "contact" },
  { id: 2, name: "Service Details",  object: "contact" },
  { id: 3, name: "Deal Info",        object: "opportunity" },
  { id: 4, name: "Property Details", object: "opportunity" },
];

export const DEFAULT_FIELDS: CustomField[] = [
  { id: 1, name: "Lead Source",         key: "lead_source",        type: "dropdown", folderId: 1, object: "contact",     options: [{ id:1, label:"Website", value:"website" },{ id:2, label:"Referral", value:"referral" },{ id:3, label:"Facebook Ad", value:"facebook_ad" },{ id:4, label:"Google Ad", value:"google_ad" }] },
  { id: 2, name: "Preferred Contact",   key: "preferred_contact",  type: "radio",    folderId: 1, object: "contact",     options: [{ id:1, label:"Phone", value:"phone" },{ id:2, label:"Email", value:"email" },{ id:3, label:"SMS", value:"sms" }] },
  { id: 3, name: "Service Type",        key: "service_type",       type: "dropdown", folderId: 2, object: "contact",     options: [{ id:1, label:"HVAC Install", value:"install" },{ id:2, label:"Repair", value:"repair" },{ id:3, label:"Maintenance", value:"maintenance" }] },
  { id: 4, name: "Property Size (sqft)",key: "property_size",      type: "number",   folderId: 2, object: "contact",     placeholder: "e.g. 2500" },
  { id: 5, name: "Notes",               key: "notes",              type: "textarea",  folderId: 2, object: "contact" },
  { id: 6, name: "Budget Range",        key: "budget_range",       type: "monetary",  folderId: 3, object: "opportunity", placeholder: "Enter deal value" },
  { id: 7, name: "Decision Timeline",   key: "decision_timeline",  type: "dropdown",  folderId: 3, object: "opportunity", options: [{ id:1, label:"Within 1 week", value:"1w" },{ id:2, label:"1–4 weeks", value:"4w" },{ id:3, label:"1–3 months", value:"3m" },{ id:4, label:"3+ months", value:"3plus" }] },
  { id: 8, name: "Property Type",       key: "property_type",      type: "radio",     folderId: 4, object: "opportunity", options: [{ id:1, label:"Residential", value:"residential" },{ id:2, label:"Commercial", value:"commercial" }] },
  { id: 9, name: "Project Close Date",  key: "project_close_date", type: "date",      folderId: 4, object: "opportunity" },
];

const storageKey = (accountId: number) => `agentiq_cf_${accountId}`;

export function loadCustomFields(accountId: number): CustomFieldStore {
  try {
    const raw = localStorage.getItem(storageKey(accountId));
    if (raw) return JSON.parse(raw);
  } catch {}
  return { folders: DEFAULT_FOLDERS, fields: DEFAULT_FIELDS };
}

export function saveCustomFields(accountId: number, store: CustomFieldStore): void {
  try {
    localStorage.setItem(storageKey(accountId), JSON.stringify(store));
  } catch {}
}

export function subscribeCustomFields(accountId: number, cb: (store: CustomFieldStore) => void): () => void {
  const key = storageKey(accountId);
  const handler = (e: StorageEvent) => {
    if (e.key === key) cb(loadCustomFields(accountId));
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}
