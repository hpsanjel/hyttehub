import { requirePageUser } from "@/lib/auth";
import { requireTripAccess } from "@/lib/permissions";
import { getExpenseWorkspaceData } from "@/lib/services/finance-service";
import { ExpensesClient } from "@/components/expenses/expenses-client";

export default async function TripExpensesPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;
  const { role } = await requireTripAccess(tripId, user.id, "viewer");
  const data = await getExpenseWorkspaceData(tripId, user.id);

  return (
    <ExpensesClient
      tripId={tripId}
      currentUserId={user.id}
      role={role}
      data={data}
    />
  );
}
