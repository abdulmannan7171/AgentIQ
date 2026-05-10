import { useListMemberships, useGetAccount } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Crown, AlertCircle, Calendar } from "lucide-react";
import { format } from "date-fns";

export function AccountMemberships({ accountId }: { accountId: number }) {
  const { data: account } = useGetAccount(accountId, { query: { enabled: !!accountId, queryKey: ['account', accountId] } });
  const { data: memberships, isLoading } = useListMemberships(accountId, { query: { enabled: !!accountId, queryKey: ['memberships', accountId] } });

  if (isLoading) return <div className="p-8">Loading memberships...</div>;

  if (account?.niche !== 'med_spa') {
    return <div className="p-8 text-center text-muted-foreground">Memberships are only available for Med Spa accounts.</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Memberships & Packages</h1>
        <p className="text-muted-foreground mt-1">Manage patient treatment packages and recurring memberships.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {memberships?.map((membership) => {
          const percentUsed = (membership.usedSessions / membership.totalSessions) * 100;
          const isExpiringSoon = membership.status === 'expiring' || membership.remainingSessions <= 2;
          
          return (
            <Card key={membership.id} className={isExpiringSoon ? 'border-amber-500/50 bg-amber-500/5' : ''}>
              <CardContent className="p-6 space-y-4">
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <h3 className="font-semibold text-lg flex items-center gap-2">
                      <Crown className="w-4 h-4 text-teal-500" />
                      {membership.contactName}
                    </h3>
                    <p className="text-sm text-muted-foreground">{membership.packageName}</p>
                  </div>
                  <Badge variant={membership.status === 'active' ? 'default' : membership.status === 'expiring' ? 'secondary' : 'destructive'} 
                         className={membership.status === 'active' ? 'bg-teal-500 hover:bg-teal-600' : ''}>
                    {membership.status}
                  </Badge>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-sm font-medium">
                    <span>Sessions Used</span>
                    <span>{membership.usedSessions} / {membership.totalSessions}</span>
                  </div>
                  <Progress value={percentUsed} className={`h-2 ${isExpiringSoon ? 'bg-amber-100 [&>div]:bg-amber-500' : '[&>div]:bg-teal-500'}`} />
                </div>

                <div className="flex items-center justify-between text-sm text-muted-foreground pt-4 border-t border-border">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4" />
                    Exp. {format(new Date(membership.expiryDate), 'MMM d, yyyy')}
                  </div>
                  
                  {isExpiringSoon && (
                    <div className="flex items-center gap-1 text-amber-600 font-medium">
                      <AlertCircle className="w-4 h-4" />
                      Needs Renewal
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
