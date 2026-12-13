import { requirePageUser } from "@/lib/auth";
import { requireTripAccess } from "@/lib/permissions";
import { listMealsAndRecipes } from "@/lib/services/food-service";
import { MealsClient } from "@/components/meals/meals-client";

export default async function TripMealsPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;
  const { role } = await requireTripAccess(tripId, user.id, "viewer");
  const data = await listMealsAndRecipes(tripId, user.id);

  return (
    <MealsClient
      tripId={tripId}
      currentUserId={user.id}
      role={role}
      timezone={user.timezone}
      currency={data.currency}
      tripDates={data.tripDates}
      members={data.members}
      meals={data.meals}
      recipes={data.recipes}
    />
  );
}
