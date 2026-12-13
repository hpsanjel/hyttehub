import { requirePageUser } from "@/lib/auth";
import { requireTripAccess } from "@/lib/permissions";
import { listDiscussions } from "@/lib/services/collaboration-service";
import { DiscussionsClient } from "@/components/discussions/discussions-client";

export default async function TripDiscussionsPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;
  const { role } = await requireTripAccess(tripId, user.id, "viewer");
  const discussions = await listDiscussions(tripId, user.id);

  return (
    <DiscussionsClient
      tripId={tripId}
      currentUserId={user.id}
      role={role}
      timezone={user.timezone}
      discussions={discussions}
    />
  );
}
