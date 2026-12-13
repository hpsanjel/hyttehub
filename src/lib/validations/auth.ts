import { z } from "zod";
import { DEFAULT_TIMEZONE } from "@/constants";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
  inviteToken: z.string().trim().optional(),
  shareCode: z.string().trim().optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
  shareCode: z.string().trim().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Invalid reset token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  timezone: z.string().trim().min(2).max(60).default(DEFAULT_TIMEZONE),
  avatarUrl: z.string().url().optional().or(z.literal("")),
  avatarPublicId: z.string().optional(),
  notificationPreferences: z
    .object({
      emailInvitations: z.boolean(),
      emailTaskAssignments: z.boolean(),
      emailMentions: z.boolean(),
      emailAnnouncements: z.boolean(),
      inAppAll: z.boolean(),
    })
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(128),
});
