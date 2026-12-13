import Link from "next/link";
import {
  Calendar,
  MapPin,
  Users,
  Wallet,
  ShoppingCart,
  UtensilsCrossed,
  BarChart3,
  CheckSquare,
  History,
  ArrowRight,
  Clock,
} from "lucide-react";
import { requirePageUser } from "@/lib/auth";
import { getTripOverviewData } from "@/lib/services/trip-service";
import {
  formatDateOnly,
  formatTimestamp,
  getCountdownDays,
} from "@/lib/utils/dates";
import { formatCurrency } from "@/lib/utils/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";

export default async function TripOverviewPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;
  const data = await getTripOverviewData(tripId, user.id);

  const daysUntil = getCountdownDays(data.trip.startDate);
  const countdownLabel =
    daysUntil > 0
      ? `${daysUntil} days to go`
      : daysUntil === 0
        ? "Departure today!"
        : "Trip underway / completed";

  const remainingBudgetMinor =
    data.trip.estimatedBudgetMinor - data.stats.totalSpentMinor;

  const shoppingPercent =
    data.stats.totalShoppingCount > 0
      ? Math.round(
          (data.stats.purchasedShoppingCount / data.stats.totalShoppingCount) * 100
        )
      : 0;

  return (
    <div className="space-y-6">
      {data.trip.coverImageUrl ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={data.trip.coverImageUrl}
            alt={data.trip.name}
            className="h-48 sm:h-60 w-full object-cover"
          />
        </div>
      ) : null}

      {/* Key metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Countdown</p>
              <p className="text-xl font-bold mt-1">{countdownLabel}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {formatDateOnly(data.trip.startDate)} – {formatDateOnly(data.trip.endDate)}
              </p>
            </div>
            <span className="p-2.5 rounded-xl bg-secondary text-primary">
              <Clock className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Budget Spent</p>
              <p className="text-xl font-bold mt-1">
                {formatCurrency(data.stats.totalSpentMinor, data.trip.currency)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Remaining:{" "}
                {formatCurrency(remainingBudgetMinor, data.trip.currency)}
              </p>
            </div>
            <span className="p-2.5 rounded-xl bg-secondary text-primary">
              <Wallet className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Shopping Progress</p>
              <p className="text-xl font-bold mt-1">{shoppingPercent}%</p>
              <p className="text-xs text-muted-foreground mt-1">
                {data.stats.purchasedShoppingCount} of {data.stats.totalShoppingCount} items bought
              </p>
            </div>
            <span className="p-2.5 rounded-xl bg-secondary text-primary">
              <ShoppingCart className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Meals Planned</p>
              <p className="text-xl font-bold mt-1">{data.stats.mealsCount}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Est. food cost:{" "}
                {formatCurrency(data.stats.mealEstimateMinor, data.trip.currency)}
              </p>
            </div>
            <span className="p-2.5 rounded-xl bg-secondary text-primary">
              <UtensilsCrossed className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Trip details & participants */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Trip Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {data.trip.description ? (
              <p className="text-foreground/90 whitespace-pre-line leading-relaxed">
                {data.trip.description}
              </p>
            ) : (
              <p className="text-muted-foreground">No description added yet.</p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-border text-xs">
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="h-4 w-4 text-primary shrink-0" />
                <span>
                  <strong className="text-foreground">Location:</strong>{" "}
                  {data.trip.location || data.trip.destination}
                </span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4 text-primary shrink-0" />
                <span>
                  <strong className="text-foreground">Address:</strong>{" "}
                  {data.trip.address || "Not specified"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Participants ({data.members.length})
            </CardTitle>
            <Link
              href={`/trips/${tripId}/members`}
              className="text-xs text-primary hover:underline"
            >
              Manage
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.members.map((m) => (
              <div key={m.userId} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar src={m.avatarUrl} name={m.name} size="sm" />
                  <span className="text-sm font-medium truncate">{m.name}</span>
                </div>
                <Badge variant="outline" className="capitalize text-[11px]">
                  {m.role}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Actionable cards */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Open Polls
            </CardTitle>
            <Link
              href={`/trips/${tripId}/polls`}
              className="text-xs text-primary hover:underline flex items-center gap-1"
            >
              All <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {data.openPolls.length === 0 ? (
              <p className="text-sm text-muted-foreground">No open polls right now.</p>
            ) : (
              <div className="space-y-2.5">
                {data.openPolls.map((poll) => (
                  <Link
                    key={poll.id}
                    href={`/trips/${tripId}/polls`}
                    className="block rounded-xl border border-border p-3 hover:bg-muted/40"
                  >
                    <p className="text-sm font-medium">{poll.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {poll.totalVotesCount} votes
                      {poll.closesAt
                        ? ` · Closes ${formatTimestamp(poll.closesAt, user.timezone)}`
                        : ""}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-primary" />
              Upcoming Tasks
            </CardTitle>
            <Link
              href={`/trips/${tripId}/tasks`}
              className="text-xs text-primary hover:underline flex items-center gap-1"
            >
              Board <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {data.upcomingTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">No pending tasks.</p>
            ) : (
              <div className="space-y-2">
                {data.upcomingTasks.map((task) => (
                  <Link
                    key={task.id}
                    href={`/trips/${tripId}/tasks`}
                    className="flex items-center justify-between rounded-xl border border-border p-2.5 hover:bg-muted/40"
                  >
                    <span className="text-sm truncate">{task.title}</span>
                    <Badge variant="outline" className="capitalize text-[11px] shrink-0 ml-2">
                      {task.priority}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              Recent Activity
            </CardTitle>
            <Link
              href={`/trips/${tripId}/activity`}
              className="text-xs text-primary hover:underline flex items-center gap-1"
            >
              Timeline <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentActivity.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {data.recentActivity.slice(0, 6).map((log) => (
                  <div key={log.id} className="text-xs border-b border-border/60 pb-2 last:border-0 last:pb-0">
                    <p className="text-foreground">{log.description}</p>
                    <p className="text-muted-foreground mt-0.5">
                      {formatTimestamp(log.createdAt, user.timezone)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
