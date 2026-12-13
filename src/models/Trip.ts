import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  DEFAULT_CURRENCY,
  SUPPORTED_CURRENCIES,
  TRIP_STATUSES,
  type SupportedCurrency,
  type TripStatus,
} from "@/constants";

export interface ITrip extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  destination: string;
  description: string;
  startDate: Date;
  endDate: Date;
  location: string;
  address: string;
  coverImageUrl?: string;
  coverImagePublicId?: string;
  ownerId: mongoose.Types.ObjectId;
  estimatedBudgetMinor: number;
  currency: SupportedCurrency;
  status: TripStatus;
  shareInviteCode?: string;
  shareInviteEnabled?: boolean;
  shareInviteRole?: "member" | "viewer";
  poolExcludedMemberIds?: mongoose.Types.ObjectId[];
  archivedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const TripSchema = new Schema<ITrip>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    destination: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: "", trim: true, maxlength: 4000 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    location: { type: String, default: "", trim: true, maxlength: 200 },
    address: { type: String, default: "", trim: true, maxlength: 300 },
    coverImageUrl: { type: String, trim: true },
    coverImagePublicId: { type: String, trim: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    estimatedBudgetMinor: { type: Number, default: 0, min: 0 },
    currency: {
      type: String,
      enum: SUPPORTED_CURRENCIES,
      default: DEFAULT_CURRENCY,
    },
    status: {
      type: String,
      enum: TRIP_STATUSES,
      default: "planning",
      index: true,
    },
    shareInviteCode: { type: String, trim: true, unique: true, sparse: true },
    shareInviteEnabled: { type: Boolean, default: false },
    shareInviteRole: {
      type: String,
      enum: ["member", "viewer"],
      default: "member",
    },
    poolExcludedMemberIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    archivedAt: { type: Date },
  },
  { timestamps: true }
);

TripSchema.index({ ownerId: 1, status: 1 });
TripSchema.index({ startDate: 1 });

export const Trip: Model<ITrip> =
  mongoose.models.Trip || mongoose.model<ITrip>("Trip", TripSchema);
