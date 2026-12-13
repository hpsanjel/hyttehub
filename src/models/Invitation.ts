import mongoose, { Schema, type Document, type Model } from "mongoose";
import { TRIP_ROLES, type TripRole } from "@/constants";

export type InvitationStatus = "pending" | "accepted" | "revoked" | "expired";

export interface IInvitation extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  email: string;
  role: TripRole;
  tokenHash: string;
  invitedBy: mongoose.Types.ObjectId;
  status: InvitationStatus;
  expiresAt: Date;
  acceptedBy?: mongoose.Types.ObjectId;
  acceptedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const InvitationSchema = new Schema<IInvitation>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: TRIP_ROLES, default: "member", required: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["pending", "accepted", "revoked", "expired"],
      default: "pending",
      index: true,
    },
    expiresAt: { type: Date, required: true },
    acceptedBy: { type: Schema.Types.ObjectId, ref: "User" },
    acceptedAt: { type: Date },
  },
  { timestamps: true }
);

InvitationSchema.index({ tripId: 1, email: 1, status: 1 });
InvitationSchema.index({ expiresAt: 1 });

export const Invitation: Model<IInvitation> =
  mongoose.models.Invitation ||
  mongoose.model<IInvitation>("Invitation", InvitationSchema);
