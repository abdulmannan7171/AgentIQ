import { useEffect } from "react";
import { useSearch } from "wouter";
import { Loader2 } from "lucide-react";

export function OAuthCallback() {
  const search = useSearch();

  useEffect(() => {
    const params = new URLSearchParams(search);
    const sid = params.get("sid");
    const provider = params.get("provider");
    const accountId = params.get("accountId");

    if (sid && provider && window.opener) {
      window.opener.postMessage(
        { type: "oauth-callback", provider, sid, accountId },
        window.location.origin
      );
    }

    const timer = setTimeout(() => {
      window.close();
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
        <p className="text-muted-foreground text-sm">Completing authorization...</p>
      </div>
    </div>
  );
}
