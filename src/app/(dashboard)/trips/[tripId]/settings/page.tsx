import { requirePageUser } from "@/lib/auth";
import { requireTripAccess } from "@/lib/permissions";
import { TripSettingsClient } from "@/components/trips/trip-settings-client";

export default async function TripSettingsPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;
  const { trip, role } = await requireTripAccess(tripId, user.id, "viewer");

  return (
    <TripSettingsClient
      trip={{
        id: trip._id.toString(),
        name: trip.name,
        destination: trip.destination,
        description: trip.description,
        startDate: trip.startDate.toISOString(),
        endDate: trip.endDate.toISOString(),
        location: trip.location,
        address: trip.address,
        coverImageUrl: trip.coverImageUrl,
        estimatedBudgetMinor: trip.estimatedBudgetMinor,
        currency: trip.currency,
        status: trip.status,
      }}
      role={role}
    />
  );
}
