import { CheckCircle2, Circle, ExternalLink, Palette, Globe, CreditCard, Building2, Plug } from "lucide-react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface SetupStep {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  href: string;
  done: boolean;
  tag: string;
}

const STEPS: SetupStep[] = [
  {
    id: "business_details",
    title: "Add your business details",
    description: "Set your agency name, email, and business information so your brand is consistent across the platform.",
    icon: Building2,
    href: "/agency/settings",
    done: false,
    tag: "Identity",
  },
  {
    id: "white_label",
    title: "Configure white-label branding",
    description: "Upload your logo, set brand colors, and add a custom domain to fully white-label the platform for your clients.",
    icon: Palette,
    href: "/agency/white-label",
    done: false,
    tag: "Brand",
  },
  {
    id: "custom_domain",
    title: "Connect a custom domain",
    description: "Give your clients a branded experience by connecting your own domain (e.g. app.youragency.com).",
    icon: Globe,
    href: "/agency/white-label",
    done: false,
    tag: "Brand",
  },
  {
    id: "billing",
    title: "Set up billing & SaaS plans",
    description: "Connect Stripe and configure your agency SaaS plans so you can start billing your sub-accounts.",
    icon: CreditCard,
    href: "/agency/billing",
    done: false,
    tag: "Revenue",
  },
  {
    id: "first_account",
    title: "Create your first sub-account",
    description: "Add a client account to start managing their contacts, flows, and conversations from one place.",
    icon: Building2,
    href: "/agency/sub-accounts",
    done: true,
    tag: "Accounts",
  },
];

export function AgencyLaunchpad() {
  const done = STEPS.filter(s => s.done).length;
  const pct = Math.round((done / STEPS.length) * 100);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Launchpad</h1>
        <p className="text-gray-500 mt-1 text-sm">Complete these steps to get your agency fully operational.</p>
      </div>

      <Card className="border-gray-200 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold text-gray-700">Setup Progress</CardTitle>
            <span className="text-sm font-semibold text-blue-600">{done}/{STEPS.length} complete</span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2 mt-2">
            <div className="bg-blue-600 h-2 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
        </CardHeader>
      </Card>

      <div className="space-y-3">
        {STEPS.map((step, i) => {
          const Icon = step.icon;
          return (
            <Card key={step.id} className={`border shadow-sm transition-all ${step.done ? "border-green-200 bg-green-50/40" : "border-gray-200 bg-white hover:border-blue-200 hover:shadow-md"}`}>
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <div className="mt-0.5 flex-shrink-0">
                    {step.done
                      ? <CheckCircle2 className="w-5 h-5 text-green-500" />
                      : <Circle className="w-5 h-5 text-gray-300" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-sm font-semibold ${step.done ? "text-gray-400 line-through" : "text-gray-900"}`}>
                        {i + 1}. {step.title}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium border border-blue-200">{step.tag}</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{step.description}</p>
                  </div>
                  {!step.done && (
                    <Link href={step.href}>
                      <Button size="sm" variant="outline" className="shrink-0 text-xs h-7 border-gray-200 text-gray-700 hover:border-blue-300 hover:text-blue-700">
                        Set up <ExternalLink className="w-3 h-3 ml-1" />
                      </Button>
                    </Link>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="text-xs text-gray-400 text-center pt-2">
        Need help? Check our <a href="#" className="text-blue-500 hover:underline">documentation</a> or contact support.
      </p>
    </div>
  );
}
