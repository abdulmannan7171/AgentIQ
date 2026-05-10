import { Redirect } from "wouter";
import { useAgency } from "@/contexts/agency-context";

export function AgencyAccounts() {
  const { agencyId } = useAgency();
  return <Redirect to={`/agency/${agencyId}/manage-accounts`} />;
}
