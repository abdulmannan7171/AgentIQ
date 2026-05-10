import { z } from "zod";

// All supported niches (DB column is plain text — no enum restriction)
export const ACCOUNT_NICHES = [
  "home_services",
  "med_spa",
  "real_estate",
  "dental",
  "restaurant",
  "retail",
  "other",
] as const;

export type AccountNicheValue = (typeof ACCOUNT_NICHES)[number];

// Preprocessor: treat empty string as undefined so blank form fields don't fail validation
const optionalStr = z.preprocess(
  v => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.string().optional(),
);
const optionalEmail = z.preprocess(
  v => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.string().email().optional(),
);

export const createAccountBodySchema = z.object({
  name: z.string().min(1),
  niche: z.enum(ACCOUNT_NICHES).default("other"),
  subNiche: z.string().optional(),
  agencyBrand: z.string().default(""),
  agencyId: z.coerce.number().int().positive().optional().nullable(),
  status: z.string().default("active"),
  mrr: z.coerce.number().default(0),
  leadsThisMonth: z.coerce.number().int().default(0),
  aiHandledPercent: z.coerce.number().int().default(0),
  type: z.string().optional(),
  primaryColor: z.string().optional(),
  email: optionalEmail,
  phone: optionalStr,
  // Business details
  website: optionalStr,
  description: optionalStr,
  address: optionalStr,
  city: optionalStr,
  state: optionalStr,
  zip: optionalStr,
  country: optionalStr,
  timezone: optionalStr,
  currency: optionalStr,
  language: optionalStr,
  // Social links
  facebook: optionalStr,
  instagram: optionalStr,
  twitter: optionalStr,
  linkedin: optionalStr,
  youtube: optionalStr,
});

export type CreateAccountInput = z.infer<typeof createAccountBodySchema>;

// Preprocessor: treat empty string as null so blank form fields don't fail validation
const nullableStr = z.preprocess(
  v => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().nullable().optional(),
);
const nullableEmail = z.preprocess(
  v => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().email().nullable().optional(),
);

// Profile fields that can be updated via PATCH /accounts/:id
export const updateAccountProfileSchema = z.object({
  name: z.string().min(1).optional(),
  niche: z.enum(ACCOUNT_NICHES).optional(),
  email: nullableEmail,
  phone: nullableStr,
  website: nullableStr,
  description: nullableStr,
  address: nullableStr,
  city: nullableStr,
  state: nullableStr,
  zip: nullableStr,
  country: nullableStr,
  timezone: nullableStr,
  currency: nullableStr,
  language: nullableStr,
  facebook: nullableStr,
  instagram: nullableStr,
  twitter: nullableStr,
  linkedin: nullableStr,
  youtube: nullableStr,
});

export type UpdateAccountProfileInput = z.infer<typeof updateAccountProfileSchema>;
