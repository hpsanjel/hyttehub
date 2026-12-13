import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { AuthorizationError, requireTripAccess } from "@/lib/permissions";
import { TripShell } from "@/components/trips/trip-shell";

export default async function TripLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tripId: string }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;

  let access;
  try {
    access = await requireTripAccess(tripId, user.id, "viewer");
  } catch (err) {
    if (err instanceof AuthorizationError && err.statusCode === 404) {
      notFound();
    }
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center max-w-lg mx-auto mt-10">
        <h2 className="text-lg font-semibold">Access Restricted</h2>
        <p className="text-sm text-muted-foreground mt-2">
          {err instanceof Error
            ? err.message
            : "You do not have permission to view this private trip."}
        </p>
      </div>
    );
  }

  return (
    <TripShell
      trip={{
        id: access.trip._id.toString(),
        name: access.trip.name,
        destination: access.trip.destination,
        startDate: access.trip.startDate.toISOString(),
        endDate: access.trip.endDate.toISOString(),
        status: access.trip.status,
      }}
      role={access.role}
    >
      {children}
    </TripShell>
  );
}
