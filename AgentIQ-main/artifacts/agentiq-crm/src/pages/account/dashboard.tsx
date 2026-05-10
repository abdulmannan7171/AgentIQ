import { useGetAccount, useGetAccountStats, useGetPulseActivity, useGetSeasonalForecast, useListMemberships } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity, Users, TrendingUp, Zap, Clock, AlertTriangle, Crown, Calendar } from "lucide-react";
import { format } from "date-fns";
import { Progress } from "@/components/ui/progress";

export function AccountDashboard({ accountId }: { accountId: number }) {
  const { data: account, isLoading: accountLoading } = useGetAccount(accountId, { query: { enabled: !!accountId, queryKey: ['account', accountId] } });
  const { data: stats, isLoading: statsLoading } = useGetAccountStats(accountId, { query: { enabled: !!accountId, queryKey: ['account-stats', accountId] } });
  const { data: pulseEvents, isLoading: pulseLoading } = useGetPulseActivity(accountId, { query: { enabled: !!accountId, queryKey: ['pulse-activity', accountId] } });
  
  const isHomeServices = account?.niche === 'home_services';
  const isMedSpa = account?.niche === 'med_spa';

  const { data: forecast, isLoading: forecastLoading } = useGetSeasonalForecast(accountId, { query: { enabled: isHomeServices && !!accountId, queryKey: ['seasonal-forecast', accountId] } });
  const { data: memberships, isLoading: membershipsLoading } = useListMemberships(accountId, { query: { enabled: isMedSpa && !!accountId, queryKey: ['memberships', accountId] } });

  if (accountLoading || statsLoading || pulseLoading || forecastLoading || membershipsLoading) {
    return <div className="p-8 space-y-6 animate-pulse">
      <div className="h-8 w-64 bg-muted rounded"></div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {[...Array(4)].map((_, i) => <div key={i} className="h-32 bg-muted rounded-xl"></div>)}
      </div>
    </div>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
        <p className="text-muted-foreground mt-1">Here's what's happening with your business today.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">New Leads</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.newLeads}</div>
            <p className="text-xs text-muted-foreground">
              <span className={stats?.leadsChange && stats.leadsChange > 0 ? "text-green-600" : "text-red-600"}>
                {stats?.leadsChange && stats.leadsChange > 0 ? "+" : ""}{stats?.leadsChange}%
              </span> from last month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pipeline Value</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${stats?.pipelineValue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Across open deals</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Response Time</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.avgResponseTime}</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">-{stats?.responseChange}%</span> faster with AI
            </p>
          </CardContent>
        </Card>

        <Card className={isHomeServices ? "bg-amber-500/5 border-amber-500/20" : "bg-teal-500/5 border-teal-500/20"}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className={`text-sm font-medium ${isHomeServices ? "text-amber-700" : "text-teal-700"}`}>AI Handled</CardTitle>
            <Zap className={`h-4 w-4 ${isHomeServices ? "text-amber-500" : "text-teal-500"}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${isHomeServices ? "text-amber-700" : "text-teal-700"}`}>{stats?.aiHandled}%</div>
            <p className={`text-xs ${isHomeServices ? "text-amber-700/80" : "text-teal-700/80"}`}>
              Of all inbound inquiries
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <h2 className="text-xl font-semibold tracking-tight">Pulse AI Activity</h2>
          <div className="space-y-4">
            {pulseEvents?.slice(0, 5).map((event) => (
              <Card key={event.id} className="p-4">
                <div className="flex gap-4">
                  <div className="mt-1">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                      <Activity className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{event.type}</p>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(event.timestamp), "MMM d, h:mm a")}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">{event.description}</p>
                    {event.outcome && (
                      <p className="text-xs font-medium text-primary mt-1">{event.outcome}</p>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <h2 className="text-xl font-semibold tracking-tight">Intelligence</h2>
          
          {isHomeServices && forecast && (
            <Card className="border-amber-500/20 bg-amber-500/5">
              <CardHeader>
                <CardTitle className="text-amber-800 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                  Seasonal Forecast
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-sm text-amber-700/80 font-medium">Current Season</p>
                    <p className="text-lg font-bold text-amber-900 capitalize">{forecast.currentSeason}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-amber-700/80 font-medium">Demand Level</p>
                    <p className="text-lg font-bold text-amber-900 capitalize">{forecast.demandLevel}</p>
                  </div>
                </div>

                <div className="flex items-end gap-1 h-16">
                  {forecast.forecastByMonth.map((month) => (
                    <div key={month.month} className="flex-1 flex flex-col items-center gap-1">
                      <div 
                        className={`w-full rounded-t-sm transition-all ${month.isCurrentMonth ? 'bg-amber-500' : 'bg-amber-500/30'}`}
                        style={{ height: `${month.demandScore}%` }}
                      />
                      <span className="text-[10px] text-amber-700/70 font-medium">{month.month.substring(0, 3)}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-semibold text-amber-800">Recommended Actions:</p>
                  <ul className="space-y-1">
                    {forecast.recommendedActions.map((action, i) => (
                      <li key={i} className="text-sm text-amber-700 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        {action}
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          )}

          {isMedSpa && memberships && (
            <Card className="border-teal-500/20 bg-teal-500/5">
              <CardHeader>
                <CardTitle className="text-teal-800 flex items-center gap-2">
                  <Crown className="w-5 h-5 text-teal-600" />
                  Membership Intelligence
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {memberships.slice(0, 3).map((membership) => {
                  const percentUsed = (membership.usedSessions / membership.totalSessions) * 100;
                  const isExpiringSoon = membership.status === 'expiring' || membership.remainingSessions <= 2;
                  
                  return (
                    <div key={membership.id} className="space-y-2 p-3 bg-white/60 rounded-lg border border-teal-500/10">
                      <div className="flex justify-between items-start">
                        <div className="space-y-0.5">
                          <h4 className="font-medium text-teal-900 text-sm">{membership.contactName}</h4>
                          <p className="text-xs text-teal-700/80">{membership.packageName}</p>
                        </div>
                        {isExpiringSoon && (
                          <span className="text-[10px] uppercase tracking-wider font-bold text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                            Action Needed
                          </span>
                        )}
                      </div>
                      
                      <div className="flex justify-between text-xs font-medium text-teal-800">
                        <span>{membership.usedSessions} / {membership.totalSessions} Sessions</span>
                      </div>
                      <Progress value={percentUsed} className={`h-1.5 ${isExpiringSoon ? 'bg-amber-100 [&>div]:bg-amber-500' : '[&>div]:bg-teal-500'}`} />
                      
                      <div className="flex items-center gap-1.5 text-xs text-teal-700/70 pt-1">
                        <Calendar className="w-3 h-3" />
                        Expires {format(new Date(membership.expiryDate), 'MMM d, yyyy')}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
