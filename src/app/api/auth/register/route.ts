import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import {
  generateSecureToken,
  hashPassword,
  hashToken,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth";
import { registerSchema } from "@/lib/validations/auth";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import { User } from "@/models/User";
import { Invitation } from "@/models/Invitation";
import { TripMember } from "@/models/TripMember";
import { Trip } from "@/models/Trip";
import { sendVerificationEmail } from "@/lib/email";
import { recordAuditLog } from "@/lib/audit";
import { joinTripByShareCode } from "@/lib/services/trip-service";

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const rate = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { name, email, password, inviteToken, shareCode } = parsed.data;
    await connectDB();

    const existing = await User.findOne({ email }).select("_id").lean();
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const verificationToken = generateSecureToken(32);
    const verificationTokenHash = hashToken(verificationToken);

    const user = await User.create({
      name,
      email,
      passwordHash,
      emailVerified: false,
      verificationTokenHash,
      verificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    // If registering via a valid invitation token, join the trip immediately
    let joinedTripId: string | undefined;
    if (inviteToken) {
      const tokenHash = hashToken(inviteToken);
      const invite = await Invitation.findOne({
        tokenHash,
        status: "pending",
        expiresAt: { $gt: new Date() },
      });

      if (invite && invite.email.toLowerCase() === email.toLowerCase()) {
        const tripExists = await Trip.exists({ _id: invite.tripId });
        if (tripExists) {
          await TripMember.updateOne(
            { tripId: invite.tripId, userId: user._id },
            {
              $setOnInsert: {
                tripId: invite.tripId,
                userId: user._id,
                role: invite.role,
                invitedBy: invite.invitedBy,
                joinedAt: new Date(),
              },
            },
            { upsert: true }
          );
          invite.status = "accepted";
          invite.acceptedBy = user._id;
          invite.acceptedAt = new Date();
          await invite.save();
          joinedTripId = invite.tripId.toString();

          await recordAuditLog({
            tripId: joinedTripId,
            actorId: user._id.toString(),
            actorNameSnapshot: user.name,
            actionType: "member_joined",
            entityType: "trip_member",
            entityId: user._id.toString(),
            description: `${user.name} joined the trip via invitation`,
            metadata: { role: invite.role },
          });
        }
      }
    }

    if (!joinedTripId && shareCode) {
      try {
        const joined = await joinTripByShareCode(
          shareCode,
          user._id.toString(),
          user.name
        );
        joinedTripId = joined.tripId;
      } catch {
        // Ignore invalid/disabled share code so user registration still succeeds
      }
    }

    await sendVerificationEmail(user.email, user.name, verificationToken);

    const sessionToken = await signSessionToken({
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
    });
    await setSessionCookie(sessionToken);

    return NextResponse.json(
      {
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          emailVerified: user.emailVerified,
        },
        joinedTripId,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[Auth Register Error]", err);
    return NextResponse.json(
      { error: "Unable to create account right now" },
      { status: 500 }
    );
  }
}
