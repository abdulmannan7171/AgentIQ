import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Globe, Palette, Upload, ExternalLink, Check } from "lucide-react";
import { useState } from "react";

export function AgencyWhiteLabel() {
  const [primaryColor, setPrimaryColor] = useState("#6366f1");
  const [agencyName, setAgencyName] = useState("Apex Marketing");
  const [domain, setDomain] = useState("app.apexmarketing.io");
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">White Label</h1>
        <p className="text-muted-foreground text-sm mt-1">Your agency's branding — clients never see AgentIQ</p>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {[
          { label: "Custom domain", value: "Active", color: "text-green-500" },
          { label: "Agency brand", value: "Configured", color: "text-green-500" },
          { label: "Client view", value: "Live", color: "text-green-500" },
        ].map(s => (
          <Card key={s.label} className="border-border">
            <CardContent className="pt-4 pb-3">
              <div className={`text-base font-semibold ${s.color}`}>{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Brand settings */}
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Palette className="w-4 h-4 text-primary" />
              Brand Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Logo upload */}
            <div>
              <label className="text-sm font-medium text-foreground block mb-2">Agency Logo</label>
              <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary/50 transition-colors cursor-pointer">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-3">
                  <Upload className="w-5 h-5 text-primary" />
                </div>
                <p className="text-sm text-muted-foreground">Drop your logo here or <span className="text-primary">browse</span></p>
                <p className="text-xs text-muted-foreground/60 mt-1">PNG, SVG · Recommended 200×60px</p>
              </div>
            </div>

            {/* Agency name */}
            <div>
              <label className="text-sm font-medium text-foreground block mb-2">Agency Display Name</label>
              <input
                type="text"
                value={agencyName}
                onChange={e => setAgencyName(e.target.value)}
                className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <p className="text-xs text-muted-foreground mt-1">Shown in the client navigation and emails</p>
            </div>

            {/* Primary color */}
            <div>
              <label className="text-sm font-medium text-foreground block mb-2">Brand Color</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={e => setPrimaryColor(e.target.value)}
                  className="w-10 h-10 rounded-lg border border-border cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={primaryColor}
                  onChange={e => setPrimaryColor(e.target.value)}
                  className="flex-1 bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1">Applied to client login page, sidebar, and buttons</p>
            </div>

            {/* Support email */}
            <div>
              <label className="text-sm font-medium text-foreground block mb-2">Support Email (client-facing)</label>
              <input
                type="email"
                defaultValue="support@apexmarketing.io"
                className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </CardContent>
        </Card>

        {/* Domain settings */}
        <div className="space-y-5">
          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="w-4 h-4 text-primary" />
                Custom Domain
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-foreground block mb-2">Agency Portal Domain</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={domain}
                    onChange={e => setDomain(e.target.value)}
                    className="flex-1 bg-background border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                  />
                  <button className="text-sm px-3 py-2 rounded-md border border-border text-muted-foreground hover:bg-muted transition-colors">
                    Verify
                  </button>
                </div>
              </div>

              <div className="bg-green-500/5 border border-green-500/20 rounded-lg p-3">
                <div className="flex items-center gap-2 text-green-500 text-sm font-medium">
                  <Check className="w-4 h-4" />
                  Domain verified and active
                </div>
                <p className="text-xs text-muted-foreground mt-1">Your clients log in at <span className="font-mono text-foreground">app.apexmarketing.io</span></p>
              </div>

              <div>
                <label className="text-sm font-medium text-foreground block mb-2">DNS Records (already configured)</label>
                <div className="bg-muted/50 rounded-lg p-3 font-mono text-xs space-y-1.5 text-muted-foreground">
                  <div><span className="text-foreground">A</span> · app · 76.76.21.21</div>
                  <div><span className="text-foreground">CNAME</span> · www · cname.vercel-dns.com</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-base">Client Login Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border bg-background overflow-hidden">
                <div className="h-2 bg-gradient-to-r from-violet-500 to-indigo-600" style={{ background: primaryColor }} />
                <div className="p-5 text-center">
                  <div className="w-10 h-10 rounded-lg mx-auto mb-3 flex items-center justify-center text-white text-sm font-bold" style={{ background: primaryColor }}>A</div>
                  <div className="text-sm font-bold text-foreground">{agencyName}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">Client Portal</div>
                  <div className="mt-4 space-y-2">
                    <div className="h-8 rounded-md bg-muted/60 w-full" />
                    <div className="h-8 rounded-md bg-muted/60 w-full" />
                    <div className="h-8 rounded-md text-xs text-white flex items-center justify-center font-medium" style={{ background: primaryColor }}>
                      Sign in
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        <button className="text-sm px-4 py-2 rounded-md border border-border text-muted-foreground hover:bg-muted transition-colors flex items-center gap-2">
          <ExternalLink className="w-3.5 h-3.5" /> Preview client portal
        </button>
        <button
          onClick={handleSave}
          className="text-sm px-5 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium flex items-center gap-2"
        >
          {saved ? <><Check className="w-3.5 h-3.5" /> Saved</> : "Save changes"}
        </button>
      </div>
    </div>
  );
}
