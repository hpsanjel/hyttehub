import { requirePageUser } from "@/lib/auth";
import { requireTripAccess } from "@/lib/permissions";
import { listShoppingItems } from "@/lib/services/food-service";
import { ShoppingClient } from "@/components/shopping/shopping-client";

export default async function TripShoppingPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;
  const { role } = await requireTripAccess(tripId, user.id, "viewer");
  const data = await listShoppingItems(tripId, user.id);

  return (
    <ShoppingClient
      tripId={tripId}
      role={role}
      currency={data.currency}
      members={data.members}
      meals={data.meals}
      items={data.items}
    />
  );
}
