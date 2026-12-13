import { requirePageUser } from "@/lib/auth";
import { requireTripAccess } from "@/lib/permissions";
import { listPolls } from "@/lib/services/collaboration-service";
import { PollsClient } from "@/components/polls/polls-client";

export default async function TripPollsPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;
  const { role } = await requireTripAccess(tripId, user.id, "viewer");
  const polls = await listPolls(tripId, user.id);

  return (
    <PollsClient
      tripId={tripId}
      currentUserId={user.id}
      role={role}
      timezone={user.timezone}
      polls={polls}
    />
  );
}
