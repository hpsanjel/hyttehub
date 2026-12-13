"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function AcceptInviteClient({
  token,
  tripName,
  destination,
  role,
  invitedEmail,
  loggedInUserEmail,
}: {
  token: string;
  tripName: string;
  destination: string;
  role: string;
  invitedEmail: string;
  loggedInUserEmail?: string;
}) {
  const router = useRouter();
  const [accepting, setAccepting] = React.useState(false);

  async function handleAccept() {
    setAccepting(true);
    try {
      const res = await fetch(`/api/invitations/${encodeURIComponent(token)}/accept`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: string; tripId?: string };
      if (!res.ok) {
        toast.error(data.error || "Unable to accept invitation");
        return;
      }
      toast.success(`Joined ${tripName}!`);
      router.push(`/trips/${data.tripId}`);
      router.refresh();
    } catch {
      toast.error("Network error");
    } finally {
      setAccepting(false);
    }
  }

  const emailMatches =
    loggedInUserEmail &&
    loggedInUserEmail.toLowerCase() === invitedEmail.toLowerCase();

  return (
    <Card>
      <CardHeader>
        <Badge variant="secondary" className="w-fit mb-2">
          Trip Invitation · {role}
        </Badge>
        <CardTitle className="text-2xl">{tripName}</CardTitle>
        {destination ? (
          <CardDescription className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" />
            {destination}
          </CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-muted-foreground">
        <p>
          Invitation sent to <strong className="text-foreground">{invitedEmail}</strong>.
        </p>
        {loggedInUserEmail && !emailMatches ? (
          <p className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-amber-900">
            You are signed in as <strong>{loggedInUserEmail}</strong>, which differs
            from the invited email. Please sign in or register with {invitedEmail}.
          </p>
        ) : null}
      </CardContent>
      <CardFooter className="flex flex-col gap-2.5">
        {loggedInUserEmail ? (
          <Button
            className="w-full"
            onClick={handleAccept}
            disabled={accepting || !emailMatches}
          >
            {accepting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Accept &amp; Open Trip Workspace
          </Button>
        ) : (
          <>
            <Button asChild className="w-full">
              <Link
                href={`/register?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(invitedEmail)}`}
              >
                Create Account &amp; Join
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href={`/login?redirect=${encodeURIComponent(`/invite/${token}`)}`}>
                Sign in with Existing Account
              </Link>
            </Button>
          </>
        )}
      </CardFooter>
    </Card>
  );
}
