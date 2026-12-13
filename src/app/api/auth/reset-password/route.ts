import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { hashPassword, hashToken } from "@/lib/auth";
import { resetPasswordSchema } from "@/lib/validations/auth";
import { User } from "@/models/User";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    await connectDB();
    const tokenHash = hashToken(parsed.data.token);
    const user = await User.findOne({
      resetTokenHash: tokenHash,
      resetExpiresAt: { $gt: new Date() },
    }).select("+resetTokenHash +resetExpiresAt +passwordHash");

    if (!user) {
      return NextResponse.json(
        { error: "Reset link is invalid or has expired" },
        { status: 400 }
      );
    }

    user.passwordHash = await hashPassword(parsed.data.password);
    user.resetTokenHash = undefined;
    user.resetExpiresAt = undefined;
    await user.save();

    return NextResponse.json({ message: "Password updated successfully" });
  } catch (err) {
    console.error("[Reset Password Error]", err);
    return NextResponse.json(
      { error: "Unable to reset password" },
      { status: 500 }
    );
  }
}
