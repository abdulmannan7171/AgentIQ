import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { apiFetch } from "@/lib/api";

export interface AgencyInfo {
  id: number;
  name: string;
  slug: string;
  ownerName: string;
  ownerEmail: string;
  plan: string;
  status: string;
  logoUrl?: string | null;
  brandColor?: string | null;
  customDomain?: string | null;
  businessName?: string | null;
}

export interface AgencyQuota {
  accounts: { used: number; max: number | null };
  members: { used: number; max: number | null };
  accountMembers: { max: number | null };
}

interface AgencyContextValue {
  agencyId: number;
  agency: AgencyInfo | null;
  quota: AgencyQuota | null;
  loading: boolean;
  refreshQuota: () => void;
}

const AgencyContext = createContext<AgencyContextValue>({
  agencyId: 0,
  agency: null,
  quota: null,
  loading: true,
  refreshQuota: () => {},
});

export function AgencyProvider({ agencyId, children }: { agencyId: number; children: ReactNode }) {
  const [agency, setAgency] = useState<AgencyInfo | null>(null);
  const [quota, setQuota] = useState<AgencyQuota | null>(null);
  const [loading, setLoading] = useState(true);

  function loadQuota() {
    apiFetch<AgencyQuota>(`/agency/${agencyId}/quota`)
      .then(setQuota)
      .catch(() => setQuota(null));
  }

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiFetch<AgencyInfo>(`/admin/agencies/${agencyId}`),
      apiFetch<AgencyQuota>(`/agency/${agencyId}/quota`),
    ])
      .then(([a, q]) => { setAgency(a); setQuota(q); })
      .catch(() => { setAgency(null); setQuota(null); })
      .finally(() => setLoading(false));
  }, [agencyId]);

  return (
    <AgencyContext.Provider value={{ agencyId, agency, quota, loading, refreshQuota: loadQuota }}>
      {children}
    </AgencyContext.Provider>
  );
}

export function useAgency() {
  return useContext(AgencyContext);
}
