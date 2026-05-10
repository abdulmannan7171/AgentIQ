import { useState } from "react";
import { useListMemberships } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Crown, AlertCircle, Calendar, Plus, Users, TrendingUp } from "lucide-react";
import { format } from "date-fns";

export function AccountMemberships({ accountId }: { accountId: number }) {
  const { data: memberships, isLoading } = useListMemberships(accountId, {
    query: { enabled: !!accountId, queryKey: ["memberships", accountId] },
  });

  if (isLoading) {
    return (
      <div className="p-8 animate-pulse space-y-4">
        <div className="h-8 w-64 bg-muted rounded" />
        <div className="grid grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-40 bg-muted rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const activeCount   = memberships?.filter(m => m.status === "active").length   ?? 0;
  const expiringCount = memberships?.filter(m => m.status === "expiring").length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Memberships & Packages</h1>
          <p className="text-muted-foreground mt-1">
            Manage client treatment packages and recurring memberships.
          </p>
        </div>
        <Button size="sm">
          <Plus className="w-4 h-4 mr-1.5" /> New Membership
        </Button>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center">
              <Users className="w-5 h-5 text-teal-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{memberships?.length ?? 0}</p>
              <p className="text-xs text-muted-foreground">Total Members</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-green-600">{activeCount}</p>
              <p className="text-xs text-muted-foreground">Active</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-600">{expiringCount}</p>
              <p className="text-xs text-muted-foreground">Expiring Soon</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Memberships grid or empty state */}
      {!memberships || memberships.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Crown className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="font-medium text-muted-foreground">No memberships yet</p>
            <p className="text-sm text-muted-foreground/70 mt-1">
              Create your first membership package to get started
            </p>
            <Button className="mt-4" size="sm">
              <Plus className="w-4 h-4 mr-1.5" /> New Membership
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {memberships.map(membership => {
            const percentUsed   = (membership.usedSessions / membership.totalSessions) * 100;
            const isExpiringSoon = membership.status === "expiring" || membership.remainingSessions <= 2;

            return (
              <Card
                key={membership.id}
                className={isExpiringSoon ? "border-amber-500/50 bg-amber-500/5" : ""}
              >
                <CardContent className="p-6 space-y-4">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <h3 className="font-semibold text-lg flex items-center gap-2">
                        <Crown className="w-4 h-4 text-teal-500" />
                        {membership.contactName}
                      </h3>
                      <p className="text-sm text-muted-foreground">{membership.packageName}</p>
                    </div>
                    <Badge
                      variant={
                        membership.status === "active"
                          ? "default"
                          : membership.status === "expiring"
                          ? "secondary"
                          : "destructive"
                      }
                      className={membership.status === "active" ? "bg-teal-500 hover:bg-teal-600" : ""}
                    >
                      {membership.status}
                    </Badge>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm font-medium">
                      <span>Sessions Used</span>
                      <span>{membership.usedSessions} / {membership.totalSessions}</span>
                    </div>
                    <Progress
                      value={percentUsed}
                      className={`h-2 ${
                        isExpiringSoon
                          ? "bg-amber-100 [&>div]:bg-amber-500"
                          : "[&>div]:bg-teal-500"
                      }`}
                    />
                  </div>

                  <div className="flex items-center justify-between text-sm text-muted-foreground pt-4 border-t border-border">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-4 h-4" />
                      Exp. {format(new Date(membership.expiryDate), "MMM d, yyyy")}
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
      )}
    </div>
  );
}
