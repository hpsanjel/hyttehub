import Link from "next/link";
import {
  MapPin,
  Calendar,
  Users,
  ArrowRight,
  Compass,
  CheckSquare,
  Bell,
} from "lucide-react";
import { requirePageUser } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { listUserTrips } from "@/lib/services/trip-service";
import { Task } from "@/models/Task";
import { Notification } from "@/models/Notification";
import { formatDateOnly, getCountdownDays, formatTimestamp } from "@/lib/utils/dates";
import { formatCurrency } from "@/lib/utils/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const user = await requirePageUser();
  await connectDB();

  const trips = await listUserTrips(user.id);
  const activeTrips = trips.filter((t) => t.status !== "archived");

  const [assignedTasks, recentNotifications] = await Promise.all([
    Task.find({
      assignedTo: user.id,
      status: { $in: ["todo", "in_progress"] },
    })
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(5)
      .lean(),
    Notification.find({ userId: user.id })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const tripNameMap = new Map(trips.map((t) => [t.id, t.name]));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Hei, {user.name.split(" ")[0]}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Here is an overview of your upcoming hytte trips, tasks, and updates.
          </p>
        </div>
        <Button asChild>
          <Link href="/trips">Manage Trips</Link>
        </Button>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Your Trips</h2>
          <Link href="/trips" className="text-sm text-primary hover:underline">
            View all ({trips.length})
          </Link>
        </div>

        {activeTrips.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="No active trips yet"
            description="Create your first hytte trip or accept an invitation link from a friend."
            action={
              <Button asChild>
                <Link href="/trips">Create your first trip</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {activeTrips.slice(0, 6).map((trip) => {
              const daysUntil = getCountdownDays(trip.startDate);
              const countdownText =
                daysUntil > 0
                  ? `${daysUntil}d until departure`
                  : daysUntil === 0
                    ? "Starts today"
                    : "In progress / past";

              return (
                <Link key={trip.id} href={`/trips/${trip.id}`} className="group">
                  <Card className="h-full overflow-hidden transition-all group-hover:border-primary/50 group-hover:shadow-md">
                    {trip.coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={trip.coverImageUrl}
                        alt={trip.name}
                        className="h-36 w-full object-cover"
                      />
                    ) : (
                      <div className="h-24 bg-gradient-to-br from-primary/90 to-primary/70 p-4 flex items-end justify-between">
                        <Badge variant="accent">{countdownText}</Badge>
                        <Badge variant="secondary" className="capitalize">
                          {trip.status}
                        </Badge>
                      </div>
                    )}
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-base group-hover:text-primary transition-colors">
                          {trip.name}
                        </CardTitle>
                        <Badge variant="outline" className="capitalize shrink-0">
                          {trip.role}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{trip.destination}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {formatDateOnly(trip.startDate)} – {formatDateOnly(trip.endDate)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-border">
                        <span className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {trip.memberCount} members
                        </span>
                        <span className="font-medium text-foreground">
                          Est. {formatCurrency(trip.estimatedBudgetMinor, trip.currency)}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-primary" />
              Assigned Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            {assignedTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No pending tasks assigned to you right now.
              </p>
            ) : (
              <div className="space-y-2.5">
                {assignedTasks.map((task) => {
                  const tId = task.tripId.toString();
                  return (
                    <Link
                      key={task._id.toString()}
                      href={`/trips/${tId}/tasks`}
                      className="flex items-center justify-between rounded-xl border border-border p-3 hover:bg-muted/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{task.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {tripNameMap.get(tId) || "Trip"}
                          {task.dueDate ? ` · Due ${formatDateOnly(task.dueDate)}` : ""}
                        </p>
                      </div>
                      <Badge variant="outline" className="capitalize shrink-0 ml-2">
                        {task.priority}
                      </Badge>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" />
              Recent Notifications
            </CardTitle>
            <Link
              href="/notifications"
              className="text-xs text-primary hover:underline flex items-center gap-1"
            >
              See all <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentNotifications.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No notifications yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {recentNotifications.map((n) => (
                  <Link
                    key={n._id.toString()}
                    href={n.link}
                    className="block rounded-xl border border-border p-3 hover:bg-muted/40 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium truncate">{n.title}</p>
                      {!n.read ? <Badge variant="accent">New</Badge> : null}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                      {n.message}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {formatTimestamp(n.createdAt, user.timezone)}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
