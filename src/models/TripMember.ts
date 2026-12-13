import mongoose, { Schema, type Document, type Model } from "mongoose";
import { TRIP_ROLES, type TripRole } from "@/constants";

export interface ITripMember extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: TripRole;
  joinedAt: Date;
  invitedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const TripMemberSchema = new Schema<ITripMember>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: TRIP_ROLES, default: "member", required: true },
    joinedAt: { type: Date, default: () => new Date() },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

TripMemberSchema.index({ tripId: 1, userId: 1 }, { unique: true });
TripMemberSchema.index({ userId: 1, role: 1 });

export const TripMember: Model<ITripMember> =
  mongoose.models.TripMember ||
  mongoose.model<ITripMember>("TripMember", TripMemberSchema);
