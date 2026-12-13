import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { hashToken } from "@/lib/auth";
import { User } from "@/models/User";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { token?: string };
    const token = body.token?.trim();
    if (!token) {
      return NextResponse.json({ error: "Verification token is required" }, { status: 400 });
    }

    await connectDB();
    const tokenHash = hashToken(token);
    const user = await User.findOne({
      verificationTokenHash: tokenHash,
      verificationExpiresAt: { $gt: new Date() },
    }).select("+verificationTokenHash +verificationExpiresAt");

    if (!user) {
      return NextResponse.json(
        { error: "Verification link is invalid or has expired" },
        { status: 400 }
      );
    }

    user.emailVerified = true;
    user.verificationTokenHash = undefined;
    user.verificationExpiresAt = undefined;
    await user.save();

    return NextResponse.json({ message: "Email verified successfully" });
  } catch (err) {
    console.error("[Verify Email Error]", err);
    return NextResponse.json(
      { error: "Unable to verify email" },
      { status: 500 }
    );
  }
}
