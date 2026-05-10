import { useGetPulseActivity } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Activity, MessageSquare, Workflow, CalendarCheck, Star } from "lucide-react";
import { format } from "date-fns";

export function AccountPulse({ accountId }: { accountId: number }) {
  const { data: pulseEvents, isLoading } = useGetPulseActivity(accountId, { query: { enabled: !!accountId, queryKey: ['pulse-activity', accountId] } });

  if (isLoading) return <div className="p-8">Loading AI activity...</div>;

  const getEventIcon = (type: string) => {
    if (type.toLowerCase().includes('message') || type.toLowerCase().includes('inbox')) return <MessageSquare className="w-5 h-5" />;
    if (type.toLowerCase().includes('flow') || type.toLowerCase().includes('automation')) return <Workflow className="w-5 h-5" />;
    if (type.toLowerCase().includes('booking') || type.toLowerCase().includes('calendar')) return <CalendarCheck className="w-5 h-5" />;
    if (type.toLowerCase().includes('review')) return <Star className="w-5 h-5" />;
    return <Activity className="w-5 h-5" />;
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pulse AI Log</h1>
        <p className="text-muted-foreground mt-1">Real-time log of every action taken by the AI on behalf of this account.</p>
      </div>

      <div className="relative space-y-4 before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
        {pulseEvents?.map((event) => (
          <div key={event.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
            {/* Icon marker */}
            <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-background bg-primary/10 text-primary shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
              {getEventIcon(event.type)}
            </div>
            
            {/* Content Card */}
            <Card className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-start">
                    <span className="font-semibold text-sm text-foreground">{event.type}</span>
                    <span className="text-xs text-muted-foreground font-medium">
                      {format(new Date(event.timestamp), 'MMM d, h:mm a')}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {event.description}
                  </p>
                  {event.outcome && (
                    <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-green-600 bg-green-500/10 px-2 py-1 rounded w-fit">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span>
                      {event.outcome}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}
