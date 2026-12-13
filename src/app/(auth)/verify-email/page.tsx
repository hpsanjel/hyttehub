"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = React.useState<"loading" | "success" | "error">(
    token ? "loading" : "error"
  );
  const [message, setMessage] = React.useState(
    token ? "Verifying your email address..." : "Missing verification token."
  );

  React.useEffect(() => {
    if (!token) return;
    let active = true;
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = (await res.json()) as { message?: string; error?: string };
        if (!active) return;
        if (res.ok) {
          setStatus("success");
          setMessage(data.message || "Email verified successfully.");
        } else {
          setStatus("error");
          setMessage(data.error || "Verification link is invalid or expired.");
        }
      })
      .catch(() => {
        if (!active) return;
        setStatus("error");
        setMessage("Unable to verify email right now.");
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {status === "loading" ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : null}
          {status === "success" ? <CheckCircle2 className="h-5 w-5 text-emerald-700" /> : null}
          {status === "error" ? <AlertCircle className="h-5 w-5 text-destructive" /> : null}
          Email Verification
        </CardTitle>
        <CardDescription>{message}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild className="w-full">
          <Link href="/dashboard">Go to Dashboard</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <React.Suspense fallback={<div className="h-48 rounded-2xl bg-card animate-pulse" />}>
      <VerifyEmailInner />
    </React.Suspense>
  );
}
