import mongoose, { Schema, type Document, type Model } from "mongoose";
import { DEFAULT_TIMEZONE } from "@/constants";

export interface NotificationPreferences {
  emailInvitations: boolean;
  emailTaskAssignments: boolean;
  emailMentions: boolean;
  emailAnnouncements: boolean;
  inAppAll: boolean;
}

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  avatarUrl?: string;
  avatarPublicId?: string;
  emailVerified: boolean;
  verificationTokenHash?: string;
  verificationExpiresAt?: Date;
  resetTokenHash?: string;
  resetExpiresAt?: Date;
  timezone: string;
  notificationPreferences: NotificationPreferences;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 255,
    },
    passwordHash: { type: String, required: true, select: false },
    avatarUrl: { type: String, trim: true },
    avatarPublicId: { type: String, trim: true },
    emailVerified: { type: Boolean, default: false },
    verificationTokenHash: { type: String, select: false },
    verificationExpiresAt: { type: Date, select: false },
    resetTokenHash: { type: String, select: false },
    resetExpiresAt: { type: Date, select: false },
    timezone: { type: String, default: DEFAULT_TIMEZONE },
    notificationPreferences: {
      emailInvitations: { type: Boolean, default: true },
      emailTaskAssignments: { type: Boolean, default: true },
      emailMentions: { type: Boolean, default: true },
      emailAnnouncements: { type: Boolean, default: true },
      inAppAll: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
