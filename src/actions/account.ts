"use server";

import { revalidatePath } from "next/cache";
import { requireUser, hashPassword, verifyPassword } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import {
  changePasswordSchema,
  updateProfileSchema,
} from "@/lib/validations/auth";

export async function updateProfileAction(input: unknown) {
  const sessionUser = await requireUser();
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid profile data" };
  }

  await connectDB();
  await User.updateOne(
    { _id: sessionUser.id },
    {
      $set: {
        name: parsed.data.name,
        timezone: parsed.data.timezone,
        avatarUrl: parsed.data.avatarUrl || undefined,
        avatarPublicId: parsed.data.avatarPublicId || undefined,
        ...(parsed.data.notificationPreferences
          ? { notificationPreferences: parsed.data.notificationPreferences }
          : {}),
      },
    }
  );

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function changePasswordAction(input: unknown) {
  const sessionUser = await requireUser();
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid password input" };
  }

  await connectDB();
  const user = await User.findById(sessionUser.id).select("+passwordHash");
  if (!user) {
    return { error: "Account not found" };
  }

  const valid = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
  if (!valid) {
    return { error: "Current password is incorrect" };
  }

  user.passwordHash = await hashPassword(parsed.data.newPassword);
  await user.save();

  return { ok: true };
}
