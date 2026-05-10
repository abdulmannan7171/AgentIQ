import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Building, Globe, Palette, Code, Upload } from "lucide-react";

export function AgencyCompany() {
  const { toast } = useToast();

  const [basic, setBasic] = useState({
    name: "Apex Marketing Agency",
    email: "hello@apexmarketing.co",
    phone: "+1 (555) 100-2000",
    website: "https://apexmarketing.co",
    address: "1234 Main St",
    city: "Houston",
    state: "TX",
    zip: "77001",
    country: "US",
    timezone: "America/Chicago",
    niche: "Digital Marketing",
  });

  const [whitelabel, setWhitelabel] = useState({
    appName: "AgentIQ",
    domain: "",
    apiDomain: "",
    privacyUrl: "",
    termsUrl: "",
    customCss: "",
    customJs: "",
  });

  const [toggles, setToggles] = useState({
    workflowAI: false,
    aiEmployee: false,
    domainPurchase: false,
    templateLibrary: false,
  });

  function handleSaveBasic() {
    toast({ title: "Company settings saved", description: "Your company information has been updated." });
  }

  function handleSaveWhitelabel() {
    toast({ title: "White label settings saved", description: "Your branding configuration has been updated." });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Company Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your agency identity, branding, and platform settings.</p>
      </div>

      <Tabs defaultValue="basic">
        <TabsList className="mb-4">
          <TabsTrigger value="basic">Basic Details</TabsTrigger>
          <TabsTrigger value="whitelabel">White Label</TabsTrigger>
          <TabsTrigger value="advanced">Advanced</TabsTrigger>
        </TabsList>

        <TabsContent value="basic" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Building className="w-4 h-4" /> Company Info
              </CardTitle>
              <CardDescription>Core business details used across the platform.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 space-y-1.5">
                  <Label>Company Name</Label>
                  <Input value={basic.name} onChange={e => setBasic(b => ({ ...b, name: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input type="email" value={basic.email} onChange={e => setBasic(b => ({ ...b, email: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Phone</Label>
                  <Input value={basic.phone} onChange={e => setBasic(b => ({ ...b, phone: e.target.value }))} />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label>Website</Label>
                  <Input value={basic.website} onChange={e => setBasic(b => ({ ...b, website: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Niche / Business Category</Label>
                  <Input value={basic.niche} onChange={e => setBasic(b => ({ ...b, niche: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Time Zone</Label>
                  <Input value={basic.timezone} onChange={e => setBasic(b => ({ ...b, timezone: e.target.value }))} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Company Address</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 space-y-1.5">
                  <Label>Street Address</Label>
                  <Input value={basic.address} onChange={e => setBasic(b => ({ ...b, address: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>City</Label>
                  <Input value={basic.city} onChange={e => setBasic(b => ({ ...b, city: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>State</Label>
                  <Input value={basic.state} onChange={e => setBasic(b => ({ ...b, state: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>ZIP Code</Label>
                  <Input value={basic.zip} onChange={e => setBasic(b => ({ ...b, zip: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Country</Label>
                  <Input value={basic.country} onChange={e => setBasic(b => ({ ...b, country: e.target.value }))} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Feature Toggles</CardTitle>
              <CardDescription>Enable or disable agency-level tools.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { key: "workflowAI", label: "Workflow AI", desc: "Inject AI logic into automation flows" },
                { key: "aiEmployee", label: "AI Employee", desc: "Smart assistant for repetitive tasks" },
                { key: "domainPurchase", label: "Domain Purchase", desc: "Allow clients to buy domains inside the platform" },
                { key: "templateLibrary", label: "Template Library", desc: "Share funnels, websites, and templates" },
              ].map(({ key, label, desc }) => (
                <div key={key} className="flex items-center justify-between py-1">
                  <div>
                    <div className="text-sm font-medium">{label}</div>
                    <div className="text-xs text-muted-foreground">{desc}</div>
                  </div>
                  <Switch
                    checked={toggles[key as keyof typeof toggles]}
                    onCheckedChange={v => setToggles(t => ({ ...t, [key]: v }))}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button onClick={handleSaveBasic}>Save Basic Details</Button>
          </div>
        </TabsContent>

        <TabsContent value="whitelabel" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Palette className="w-4 h-4" /> Logo & Branding
              </CardTitle>
              <CardDescription>Upload your agency logo (recommended: 350×180px, max 2.5 MB).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-40 h-20 border-2 border-dashed border-gray-200 rounded-lg flex items-center justify-center bg-gray-50">
                  <span className="text-xs text-gray-400">No logo uploaded</span>
                </div>
                <Button variant="outline" size="sm" className="gap-2">
                  <Upload className="w-4 h-4" />
                  Upload Logo
                </Button>
              </div>
              <div className="space-y-1.5">
                <Label>App / Platform Name</Label>
                <Input value={whitelabel.appName} onChange={e => setWhitelabel(w => ({ ...w, appName: e.target.value }))} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="w-4 h-4" /> Custom Domains
              </CardTitle>
              <CardDescription>White-label your login portal and system-generated links.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>White Label Domain</Label>
                <Input
                  placeholder="app.youragency.com"
                  value={whitelabel.domain}
                  onChange={e => setWhitelabel(w => ({ ...w, domain: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">Branded domain for the desktop login portal.</p>
              </div>
              <div className="space-y-1.5">
                <Label>API Domain</Label>
                <Input
                  placeholder="api.youragency.com"
                  value={whitelabel.apiDomain}
                  onChange={e => setWhitelabel(w => ({ ...w, apiDomain: e.target.value }))}
                />
                <p className="text-xs text-muted-foreground">Customize system-generated links in your branding.</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Policy URLs</CardTitle>
              <CardDescription>Required for compliance in client-facing forms and widgets.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Privacy Policy URL</Label>
                <Input
                  placeholder="https://youragency.com/privacy"
                  value={whitelabel.privacyUrl}
                  onChange={e => setWhitelabel(w => ({ ...w, privacyUrl: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Terms & Conditions URL</Label>
                <Input
                  placeholder="https://youragency.com/terms"
                  value={whitelabel.termsUrl}
                  onChange={e => setWhitelabel(w => ({ ...w, termsUrl: e.target.value }))}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button onClick={handleSaveWhitelabel}>Save White Label Settings</Button>
          </div>
        </TabsContent>

        <TabsContent value="advanced" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Code className="w-4 h-4" /> Custom Code
              </CardTitle>
              <CardDescription>Add custom JavaScript or CSS to your agency dashboard.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Custom CSS</Label>
                <Textarea
                  className="font-mono text-xs"
                  rows={6}
                  placeholder="/* Add custom styles here */"
                  value={whitelabel.customCss}
                  onChange={e => setWhitelabel(w => ({ ...w, customCss: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Custom JavaScript</Label>
                <Textarea
                  className="font-mono text-xs"
                  rows={6}
                  placeholder="// Add custom scripts here"
                  value={whitelabel.customJs}
                  onChange={e => setWhitelabel(w => ({ ...w, customJs: e.target.value }))}
                />
                <p className="text-xs text-amber-600">Custom JS/CSS is powerful but untested by our team. Always test thoroughly.</p>
              </div>
              <div className="flex justify-end">
                <Button onClick={handleSaveWhitelabel}>Save Custom Code</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
