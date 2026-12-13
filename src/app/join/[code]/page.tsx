import Link from "next/link";
import { redirect } from "next/navigation";
import { Trees } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { TripMember } from "@/models/TripMember";
import { getShareInviteDetails } from "@/lib/services/trip-service";
import { JoinTripClient } from "@/components/trips/join-trip-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Join Trip",
};

export default async function JoinTripPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const [user, details] = await Promise.all([
    getSessionUser(),
    getShareInviteDetails(code),
  ]);

  if (user && details) {
    await connectDB();
    const existingMember = await TripMember.findOne({
      tripId: details.tripId,
      userId: user.id,
    })
      .select("_id")
      .lean();

    if (existingMember) {
      redirect(`/trips/${details.tripId}`);
    }
  }

  return (
    <div className="min-h-screen bg-background flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-4xl w-full mx-auto flex items-center justify-between">
        <Link
          href={user ? "/dashboard" : "/"}
          className="flex items-center gap-2 font-semibold text-lg text-primary"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Trees className="h-4 w-4" />
          </span>
          HytteHub
        </Link>
        {user ? (
          <Button asChild variant="ghost" size="sm">
            <Link href="/dashboard">Dashboard</Link>
          </Button>
        ) : null}
      </header>

      <main className="flex-1 flex items-center justify-center py-10">
        <div className="w-full max-w-md">
          {!details ? (
            <Card>
              <CardHeader>
                <CardTitle>Invite Link Unavailable</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  This shareable trip invite link is invalid, has been turned off by
                  the trip organizer, or the trip was archived.
                </p>
                <Button asChild className="w-full">
                  <Link href={user ? "/dashboard" : "/"}>
                    {user ? "Go to Dashboard" : "Back to Home"}
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <JoinTripClient
              code={code}
              tripId={details.tripId}
              tripName={details.tripName}
              destination={details.destination}
              startDate={details.startDate}
              endDate={details.endDate}
              role={details.role}
              memberCount={details.memberCount}
              loggedInUser={
                user
                  ? { id: user.id, name: user.name, email: user.email }
                  : null
              }
            />
          )}
        </div>
      </main>
    </div>
  );
}
