import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import {
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { loginSchema } from "@/lib/validations/auth";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import { User } from "@/models/User";
import { TripMember } from "@/models/TripMember";
import { recordAuditLog } from "@/lib/audit";
import { joinTripByShareCode } from "@/lib/services/trip-service";

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const { email, password, shareCode } = parsed.data;
    const rate = checkRateLimit(`login:${ip}:${email}`, 12, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait before trying again." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    await connectDB();
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const token = await signSessionToken({
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
    });
    await setSessionCookie(token);

    // Record login in audit trail for user's active trips
    const memberships = await TripMember.find({ userId: user._id })
      .select("tripId")
      .limit(20)
      .lean();

    if (memberships.length === 0) {
      await recordAuditLog({
        actorId: user._id.toString(),
        actorNameSnapshot: user.name,
        actionType: "user_logged_in",
        entityType: "user",
        entityId: user._id.toString(),
        description: `${user.name} logged in`,
      });
    } else {
      await Promise.all(
        memberships.map((m) =>
          recordAuditLog({
            tripId: m.tripId.toString(),
            actorId: user._id.toString(),
            actorNameSnapshot: user.name,
            actionType: "user_logged_in",
            entityType: "user",
            entityId: user._id.toString(),
            description: `${user.name} logged in`,
          })
        )
      );
    }

    let joinedTripId: string | undefined;
    if (shareCode) {
      try {
        const joined = await joinTripByShareCode(
          shareCode,
          user._id.toString(),
          user.name
        );
        joinedTripId = joined.tripId;
      } catch {
        // Ignore invalid/disabled share code on sign in
      }
    }

    return NextResponse.json({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        avatarUrl: user.avatarUrl,
      },
      joinedTripId,
    });
  } catch (err) {
    console.error("[Auth Login Error]", err);
    return NextResponse.json(
      { error: "Unable to sign in right now" },
      { status: 500 }
    );
  }
}
