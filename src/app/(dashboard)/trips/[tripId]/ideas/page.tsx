import { requirePageUser } from "@/lib/auth";
import { requireTripAccess } from "@/lib/permissions";
import { listIdeas } from "@/lib/services/collaboration-service";
import { IdeasClient } from "@/components/ideas/ideas-client";

export default async function TripIdeasPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;
  const { trip, role } = await requireTripAccess(tripId, user.id, "viewer");
  const ideas = await listIdeas(tripId, user.id);

  return (
    <IdeasClient
      tripId={tripId}
      tripStartDate={trip.startDate.toISOString()}
      currentUserId={user.id}
      role={role}
      timezone={user.timezone}
      ideas={ideas}
    />
  );
}
