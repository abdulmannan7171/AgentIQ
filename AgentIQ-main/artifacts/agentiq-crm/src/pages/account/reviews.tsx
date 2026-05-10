import { useListReviews, useGetReviewSummary } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Star, MessageSquare, Bot } from "lucide-react";
import { format } from "date-fns";

export function AccountReviews({ accountId }: { accountId: number }) {
  const { data: reviews, isLoading: reviewsLoading } = useListReviews(accountId, { query: { enabled: !!accountId, queryKey: ['reviews', accountId] } });
  const { data: summary, isLoading: summaryLoading } = useGetReviewSummary(accountId, { query: { enabled: !!accountId, queryKey: ['review-summary', accountId] } });

  if (reviewsLoading || summaryLoading) {
    return <div className="p-8">Loading reviews...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reputation Management</h1>
        <p className="text-muted-foreground mt-1">Monitor and respond to customer reviews with AI.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Average Rating</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2">
              <div className="text-3xl font-bold">{summary?.averageRating.toFixed(1)}</div>
              <div className="flex text-amber-500 mb-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className={`w-4 h-4 ${(summary?.averageRating || 0) >= s ? "fill-current" : ""}`} />
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">From {summary?.totalReviews} total reviews</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Response Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">{summary?.responseRate}%</div>
            <p className="text-xs text-muted-foreground mt-1">Of reviews have replies</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">New This Month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{summary?.reviewsThisMonth}</div>
            <p className="text-xs text-muted-foreground mt-1">Recent feedback</p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight mt-8">Recent Reviews</h2>
        <div className="grid gap-4">
          {reviews?.map((review) => (
            <Card key={review.id} className="overflow-hidden">
              <div className="p-6">
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{review.contactName}</span>
                      <span className="text-xs text-muted-foreground px-2 py-0.5 rounded bg-muted">
                        {review.source}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex text-amber-500">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} className={`w-3.5 h-3.5 ${review.rating >= s ? "fill-current" : ""}`} />
                        ))}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(review.date), "MMM d, yyyy")}
                      </span>
                    </div>
                  </div>
                  {review.isAiResponded && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium border border-primary/20">
                      <Bot className="w-3.5 h-3.5" />
                      AI Responded
                    </div>
                  )}
                </div>
                
                <p className="mt-4 text-sm">{review.text}</p>
                
                {review.aiResponse && (
                  <div className="mt-4 p-4 rounded-lg bg-muted/50 border border-border flex gap-3 relative before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-primary before:rounded-l-lg">
                    <MessageSquare className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Response</div>
                      <p className="text-sm italic">"{review.aiResponse}"</p>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
