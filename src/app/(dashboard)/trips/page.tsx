import { requirePageUser } from "@/lib/auth";
import { listUserTrips } from "@/lib/services/trip-service";
import { TripsListClient } from "@/components/trips/trips-list-client";

export const metadata = {
  title: "My Trips",
};

export default async function TripsPage() {
  const user = await requirePageUser();
  const trips = await listUserTrips(user.id);
  return <TripsListClient trips={trips} />;
}
