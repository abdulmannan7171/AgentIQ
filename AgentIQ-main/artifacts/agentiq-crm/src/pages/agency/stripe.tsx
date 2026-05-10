import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { CreditCard, ExternalLink, CheckCircle, AlertCircle, ArrowRight } from "lucide-react";

export function AgencyStripe() {
  const { toast } = useToast();
  const [connected, setConnected] = useState(false);

  function handleConnect() {
    toast({
      title: "Redirecting to Stripe",
      description: "You'll be redirected to connect your Stripe account.",
    });
    setTimeout(() => {
      setConnected(true);
      toast({ title: "Stripe connected", description: "Your Stripe account has been linked successfully." });
    }, 2000);
  }

  function handleDisconnect() {
    setConnected(false);
    toast({ title: "Stripe disconnected", description: "Your Stripe account has been unlinked." });
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Stripe Integration</h1>
        <p className="text-muted-foreground mt-1">Connect your Stripe account to accept payments from your clients.</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-indigo-600 flex items-center justify-center">
                <CreditCard className="w-5 h-5 text-white" />
              </div>
              <div>
                <CardTitle className="text-base">Stripe Account</CardTitle>
                <CardDescription>Collect subscription fees from your SaaS clients.</CardDescription>
              </div>
            </div>
            {connected ? (
              <Badge className="bg-green-100 text-green-700 border-green-200">Connected</Badge>
            ) : (
              <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50">Not Connected</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {connected ? (
            <>
              <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  <span className="font-medium">apex_marketing_agency</span>
                </div>
                <div className="text-xs text-muted-foreground pl-6">Connected account ID: acct_1Abc123DefGhi</div>
                <div className="text-xs text-muted-foreground pl-6">Mode: Live</div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" asChild className="gap-2">
                  <a href="https://dashboard.stripe.com" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Stripe Dashboard
                  </a>
                </Button>
                <Button variant="outline" size="sm" onClick={handleDisconnect} className="text-destructive hover:text-destructive">
                  Disconnect
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 p-6 text-center space-y-2">
                <AlertCircle className="w-8 h-8 text-gray-300 mx-auto" />
                <p className="text-sm font-medium text-gray-600">No Stripe account connected</p>
                <p className="text-xs text-muted-foreground">Connect Stripe to start billing your SaaS clients and managing subscriptions.</p>
              </div>
              <Button onClick={handleConnect} className="w-full gap-2">
                Connect Stripe Account
                <ArrowRight className="w-4 h-4" />
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">What you can do with Stripe</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2.5 text-sm text-muted-foreground">
            {[
              "Charge SaaS clients monthly or annually for their accounts",
              "Create pricing tiers in SaaS Configurator and link to Stripe products",
              "Track all revenue and payouts from Stripe dashboard",
              "Enable automated billing with dunning management",
              "Accept card payments from clients in 135+ countries",
            ].map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
