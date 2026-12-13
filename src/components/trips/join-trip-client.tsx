"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Calendar, Loader2, MapPin, Users, ArrowRight } from "lucide-react";
import { formatDateOnly } from "@/lib/utils/dates";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface JoinTripClientProps {
  code: string;
  tripId: string;
  tripName: string;
  destination: string;
  startDate: string;
  endDate: string;
  role: "member" | "viewer";
  memberCount: number;
  loggedInUser?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export function JoinTripClient({
  code,
  tripId,
  tripName,
  destination,
  startDate,
  endDate,
  role,
  memberCount,
  loggedInUser,
}: JoinTripClientProps) {
  const router = useRouter();
  const [joining, setJoining] = React.useState(false);
  const [authMode, setAuthMode] = React.useState<"register" | "login">("register");

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleLoggedInJoin() {
    setJoining(true);
    try {
      const res = await fetch(`/api/join/${encodeURIComponent(code)}`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: string; tripId?: string };
      if (!res.ok) {
        toast.error(data.error || "Unable to join trip");
        return;
      }
      toast.success(`Joined ${tripName}!`);
      router.push(`/trips/${data.tripId || tripId}`);
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setJoining(false);
    }
  }

  async function handleAuthAndJoin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const endpoint =
        authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        authMode === "register"
          ? { name, email, password, shareCode: code }
          : { email, password, shareCode: code };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        joinedTripId?: string;
      };
      if (!res.ok) {
        toast.error(
          data.error ||
            (authMode === "register" ? "Unable to create account" : "Sign in failed")
        );
        return;
      }

      toast.success(
        authMode === "register"
          ? `Account created! Welcome to ${tripName}.`
          : `Signed in and joined ${tripName}!`
      );
      router.push(`/trips/${data.joinedTripId || tripId}`);
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="capitalize">
            Join as {role}
          </Badge>
          <Badge variant="outline" className="gap-1">
            <Users className="h-3 w-3" />
            {memberCount} {memberCount === 1 ? "member" : "members"}
          </Badge>
        </div>
        <CardTitle className="text-2xl">{tripName}</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-primary" />
            {destination}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-primary" />
            {formatDateOnly(startDate)} – {formatDateOnly(endDate)}
          </span>
        </CardDescription>
      </CardHeader>

      {loggedInUser ? (
        <>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              You&rsquo;re signed in as{" "}
              <strong className="text-foreground">{loggedInUser.name}</strong> (
              {loggedInUser.email}).
            </p>
            <p>
              Tap below to join this cabin trip and jump straight into the workspace.
            </p>
          </CardContent>
          <CardFooter className="flex flex-col gap-2.5">
            <Button
              type="button"
              className="w-full"
              onClick={handleLoggedInJoin}
              disabled={joining}
            >
              {joining ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Join Trip &amp; Open Workspace
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href="/dashboard">Go to My Dashboard</Link>
            </Button>
          </CardFooter>
        </>
      ) : (
        <>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 rounded-xl bg-muted p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setAuthMode("register")}
                className={cn(
                  "rounded-lg py-2 transition-colors cursor-pointer",
                  authMode === "register"
                    ? "bg-card text-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                New User? Create Account
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("login")}
                className={cn(
                  "rounded-lg py-2 transition-colors cursor-pointer",
                  authMode === "login"
                    ? "bg-card text-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Already a User? Sign In
              </button>
            </div>

            <form id="join-auth-form" onSubmit={handleAuthAndJoin} className="space-y-3.5">
              {authMode === "register" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="join-name">Your name</Label>
                  <Input
                    id="join-name"
                    placeholder="Ingrid Solberg"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    minLength={2}
                    required
                  />
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="join-email">Email</Label>
                <Input
                  id="join-email"
                  type="email"
                  placeholder="ingrid@example.no"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="join-password">Password</Label>
                <Input
                  id="join-password"
                  type="password"
                  placeholder={
                    authMode === "register" ? "At least 8 characters" : "Your password"
                  }
                  autoComplete={
                    authMode === "register" ? "new-password" : "current-password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={authMode === "register" ? 8 : 1}
                  required
                />
              </div>
            </form>
          </CardContent>
          <CardFooter className="flex flex-col gap-2.5">
            <Button
              type="submit"
              form="join-auth-form"
              className="w-full"
              disabled={submitting}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {authMode === "register"
                ? "Create Account & Join Trip"
                : "Sign In & Join Trip"}
            </Button>
            <p className="text-xs text-center text-muted-foreground">
              Free workspace for your trip — takes less than 30 seconds.
            </p>
          </CardFooter>
        </>
      )}
    </Card>
  );
}
