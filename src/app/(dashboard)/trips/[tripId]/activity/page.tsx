import { requirePageUser } from "@/lib/auth";
import { listActivityLogs } from "@/lib/services/operations-service";
import { ActivityClient } from "@/components/activity/activity-client";

export default async function TripActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ tripId: string }>;
  searchParams: Promise<{
    search?: string;
    actor?: string;
    action?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;
  const sp = await searchParams;

  const page = Number.parseInt(sp.page || "1", 10) || 1;
  const data = await listActivityLogs(tripId, user.id, {
    search: sp.search || "",
    actorId: sp.actor || "all",
    actionType: sp.action || "all",
    dateFrom: sp.from || "",
    dateTo: sp.to || "",
    page,
    pageSize: 25,
  });

  return (
    <ActivityClient
      tripId={tripId}
      timezone={user.timezone}
      initialSearch={sp.search || ""}
      initialActor={sp.actor || "all"}
      initialAction={sp.action || "all"}
      initialDateFrom={sp.from || ""}
      initialDateTo={sp.to || ""}
      data={data}
    />
  );
}
