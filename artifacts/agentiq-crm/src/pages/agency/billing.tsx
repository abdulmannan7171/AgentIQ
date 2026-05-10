import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreditCard, Download, Check, Zap, ArrowUpRight } from "lucide-react";

const INVOICES = [
  { id: "INV-0024", date: "Apr 1, 2026", amount: "$247.00", status: "paid", description: "Agency Plan · April 2026" },
  { id: "INV-0023", date: "Mar 1, 2026", amount: "$247.00", status: "paid", description: "Agency Plan · March 2026" },
  { id: "INV-0022", date: "Feb 1, 2026", amount: "$247.00", status: "paid", description: "Agency Plan · February 2026" },
  { id: "INV-0021", date: "Jan 1, 2026", amount: "$247.00", status: "paid", description: "Agency Plan · January 2026" },
  { id: "INV-0020", date: "Dec 1, 2025", amount: "$97.00", status: "paid", description: "Starter Plan · December 2025" },
];

const PLANS = [
  {
    name: "Starter",
    price: "$97",
    period: "/mo",
    accounts: "Up to 3",
    features: ["CRM + Inbox + Pipeline", "Calendar + Pulse AI", "Flows + SMS/Email included", "AI Setup wizard", "GHL import", "1 niche type"],
    current: false,
  },
  {
    name: "Agency",
    price: "$247",
    period: "/mo",
    accounts: "Up to 20",
    features: ["Everything in Starter", "White Label + Builder", "AI weekly Reports", "Reputation management", "Referrals program", "Both niche types"],
    current: true,
  },
  {
    name: "Scale",
    price: "$497",
    period: "/mo",
    accounts: "Unlimited",
    features: ["Everything in Agency", "AI Voice (Pulse calling)", "Custom AI training per account", "Priority support", "API access", "All current + future niches"],
    current: false,
  },
];

export function AgencyBilling() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Billing</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your AgentIQ subscription and invoices</p>
      </div>

      {/* Current plan */}
      <Card className="border-border bg-primary/5 border-primary/20">
        <CardContent className="p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <Zap className="w-6 h-6 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-lg">Agency Plan</span>
                  <Badge variant="secondary" className="bg-primary/15 text-primary border-0 text-xs">Active</Badge>
                </div>
                <div className="text-muted-foreground text-sm mt-0.5">
                  $247/mo · Renews May 1, 2026 · 5 of 20 accounts used
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button className="text-sm px-4 py-2 rounded-md border border-border text-muted-foreground hover:bg-muted transition-colors">
                Cancel plan
              </button>
              <button className="text-sm px-4 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors flex items-center gap-1.5">
                Upgrade to Scale <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Usage */}
      <div className="grid md:grid-cols-4 gap-4">
        {[
          { label: "Active accounts", value: "5 / 20", sub: "15 slots available" },
          { label: "SMS sent (Apr)", value: "1,247", sub: "Unlimited included" },
          { label: "Emails sent (Apr)", value: "3,891", sub: "Unlimited included" },
          { label: "Pulse AI calls (Apr)", value: "2,103", sub: "Unlimited included" },
        ].map(s => (
          <Card key={s.label} className="border-border">
            <CardContent className="pt-4 pb-3">
              <div className="text-xl font-bold">{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
              <div className="text-xs text-primary mt-0.5">{s.sub}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Payment method */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-primary" />
            Payment Method
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-8 rounded bg-gradient-to-r from-slate-700 to-slate-500 flex items-center justify-center">
                <span className="text-white text-xs font-bold">VISA</span>
              </div>
              <div>
                <div className="text-sm font-medium">Visa ending in 4242</div>
                <div className="text-xs text-muted-foreground">Expires 08/2028</div>
              </div>
            </div>
            <button className="text-sm text-primary hover:underline">Update</button>
          </div>
        </CardContent>
      </Card>

      {/* Plans comparison */}
      <div>
        <h2 className="text-base font-semibold mb-4">All Plans — One flat fee, no hidden credits</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {PLANS.map(plan => (
            <Card
              key={plan.name}
              className={`border-border ${plan.current ? "border-primary/40 bg-primary/5" : ""}`}
            >
              <CardContent className="pt-5 pb-5">
                {plan.current && (
                  <Badge variant="secondary" className="bg-primary/15 text-primary border-0 text-xs mb-3">Current plan</Badge>
                )}
                <div className="text-lg font-bold">{plan.name}</div>
                <div className="flex items-end gap-0.5 mt-1 mb-1">
                  <span className="text-3xl font-bold">{plan.price}</span>
                  <span className="text-muted-foreground text-sm pb-0.5">{plan.period}</span>
                </div>
                <div className="text-xs text-muted-foreground mb-4">{plan.accounts} accounts</div>
                <div className="space-y-2">
                  {plan.features.map(f => (
                    <div key={f} className="flex items-start gap-2 text-sm">
                      <Check className="w-3.5 h-3.5 text-green-500 shrink-0 mt-0.5" />
                      <span className="text-muted-foreground">{f}</span>
                    </div>
                  ))}
                </div>
                {!plan.current && (
                  <button className={`w-full mt-5 text-sm py-2 rounded-md transition-colors font-medium ${
                    plan.name === "Scale"
                      ? "bg-primary text-primary-foreground hover:bg-primary/90"
                      : "border border-border text-muted-foreground hover:bg-muted"
                  }`}>
                    {plan.name === "Starter" ? "Downgrade" : "Upgrade to Scale"}
                  </button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Invoices */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base">Invoice History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border">
            {INVOICES.map(inv => (
              <div key={inv.id} className="px-5 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <span className="text-xs font-mono text-muted-foreground">{inv.id}</span>
                  <div>
                    <div className="text-sm font-medium">{inv.description}</div>
                    <div className="text-xs text-muted-foreground">{inv.date}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-sm">{inv.amount}</span>
                  <Badge variant="secondary" className="text-xs border-0 bg-green-500/10 text-green-500">
                    {inv.status}
                  </Badge>
                  <button className="text-muted-foreground hover:text-foreground transition-colors">
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
