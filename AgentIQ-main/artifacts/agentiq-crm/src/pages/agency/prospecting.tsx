import { Map, Search, Building, ArrowRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function AgencyProspecting() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Prospecting</h1>
        <p className="text-gray-500 mt-1 text-sm">Find and outreach local businesses using location and keyword search.</p>
      </div>

      <Card className="border-2 border-dashed border-blue-200 bg-blue-50/40 shadow-none">
        <CardContent className="p-10 flex flex-col items-center text-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-100 flex items-center justify-center">
            <Map className="w-7 h-7 text-blue-500" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Coming Soon</h2>
            <p className="text-sm text-gray-500 mt-1 max-w-sm">
              Prospecting will let you search local businesses by keyword and location, generate marketing audit reports, and launch personalised email or SMS outreach — all from one place.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 mt-2">
            {["Local business search", "Marketing audit reports", "Email & SMS outreach", "Review gap analysis"].map(f => (
              <span key={f} className="flex items-center gap-1.5 text-xs text-blue-700 bg-blue-100 border border-blue-200 px-3 py-1 rounded-full font-medium">
                <ArrowRight className="w-3 h-3" /> {f}
              </span>
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-2">Requires Google Places API integration</p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { icon: Search, title: "Keyword Search", desc: "Find businesses by industry and city" },
          { icon: Building, title: "Audit Reports", desc: "Auto-generate review & listing audits" },
          { icon: Map, title: "Location Radius", desc: "Target prospects within a set radius" },
        ].map(f => (
          <Card key={f.title} className="border-gray-200 opacity-50 shadow-none">
            <CardContent className="p-4 flex flex-col gap-2">
              <f.icon className="w-5 h-5 text-gray-400" />
              <div className="text-sm font-semibold text-gray-700">{f.title}</div>
              <div className="text-xs text-gray-500">{f.desc}</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
