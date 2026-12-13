import { requirePageUser } from "@/lib/auth";
import { requireTripAccess } from "@/lib/permissions";
import { getTripMembers } from "@/lib/services/trip-service";
import { MembersClient } from "@/components/trips/members-client";

export default async function TripMembersPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;
  const { role } = await requireTripAccess(tripId, user.id, "viewer");
  const { members, invitations, shareInvite } = await getTripMembers(
    tripId,
    user.id
  );

  return (
    <MembersClient
      tripId={tripId}
      currentUserId={user.id}
      actorRole={role}
      members={members}
      invitations={invitations}
      shareInvite={shareInvite}
      timezone={user.timezone}
    />
  );
}
