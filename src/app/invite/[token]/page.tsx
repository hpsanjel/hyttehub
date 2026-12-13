import Link from "next/link";
import { Trees } from "lucide-react";
import { connectDB } from "@/lib/mongodb";
import { getSessionUser, hashToken } from "@/lib/auth";
import { Invitation } from "@/models/Invitation";
import { Trip } from "@/models/Trip";
import { AcceptInviteClient } from "@/components/trips/accept-invite-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

async function loadInvitationState(token: string) {
  await connectDB();
  const tokenHash = hashToken(token);
  const invite = await Invitation.findOne({ tokenHash }).lean();

  let tripName = "Hytte Trip";
  let destination = "";
  if (invite) {
    const trip = await Trip.findById(invite.tripId).select("name destination").lean();
    if (trip) {
      tripName = trip.name;
      destination = trip.destination;
    }
  }

  const now = Date.now();
  const invalidReason = !invite
    ? "This invitation link is invalid."
    : invite.status !== "pending"
      ? `This invitation has already been ${invite.status}.`
      : invite.expiresAt.getTime() < now
        ? "This invitation link has expired."
        : null;

  return { invite, tripName, destination, invalidReason };
}

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const user = await getSessionUser();
  const { invite, tripName, destination, invalidReason } =
    await loadInvitationState(token);

  return (
    <div className="min-h-screen bg-background flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-4xl w-full mx-auto">
        <Link href="/" className="flex items-center gap-2 font-semibold text-lg text-primary">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Trees className="h-4 w-4" />
          </span>
          HytteHub
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center py-10">
        <div className="w-full max-w-md">
          {invalidReason ? (
            <Card>
              <CardHeader>
                <CardTitle>Invitation Unavailable</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">{invalidReason}</p>
                <Button asChild className="w-full">
                  <Link href="/dashboard">Go to Dashboard</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <AcceptInviteClient
              token={token}
              tripName={tripName}
              destination={destination}
              role={invite!.role}
              invitedEmail={invite!.email}
              loggedInUserEmail={user?.email}
            />
          )}
        </div>
      </main>
    </div>
  );
}
