import mongoose, { Schema, type Document, type Model } from "mongoose";
import { POLL_TYPES, type PollType } from "@/constants";

export interface IPollOption {
  id: string;
  label: string;
}

export interface IPoll extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  title: string;
  description: string;
  pollType: PollType;
  options: IPollOption[];
  startsAt: Date;
  closesAt?: Date;
  anonymous: boolean;
  allowVoteChanges: boolean;
  allowMultiple: boolean;
  maxSelections: number;
  visibility: "public" | "after_vote" | "after_close";
  closed: boolean;
  closedAt?: Date;
  closedBy?: mongoose.Types.ObjectId;
  totalVotesCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const PollOptionSchema = new Schema<IPollOption>(
  {
    id: { type: String, required: true },
    label: { type: String, required: true, trim: true, maxlength: 200 },
  },
  { _id: false }
);

const PollSchema = new Schema<IPoll>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    pollType: {
      type: String,
      enum: POLL_TYPES,
      default: "single_choice",
      required: true,
    },
    options: {
      type: [PollOptionSchema],
      validate: {
        validator: (opts: IPollOption[]) => opts.length >= 2 && opts.length <= 20,
        message: "Poll must have between 2 and 20 options",
      },
    },
    startsAt: { type: Date, default: () => new Date() },
    closesAt: { type: Date },
    anonymous: { type: Boolean, default: false },
    allowVoteChanges: { type: Boolean, default: true },
    allowMultiple: { type: Boolean, default: false },
    maxSelections: { type: Number, default: 1, min: 1, max: 20 },
    visibility: {
      type: String,
      enum: ["public", "after_vote", "after_close"],
      default: "public",
    },
    closed: { type: Boolean, default: false },
    closedAt: { type: Date },
    closedBy: { type: Schema.Types.ObjectId, ref: "User" },
    totalVotesCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

PollSchema.index({ tripId: 1, createdAt: -1 });
PollSchema.index({ tripId: 1, closed: 1, closesAt: 1 });

export const Poll: Model<IPoll> =
  mongoose.models.Poll || mongoose.model<IPoll>("Poll", PollSchema);
