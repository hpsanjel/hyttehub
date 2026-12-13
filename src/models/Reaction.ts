import mongoose, { Schema, type Document, type Model } from "mongoose";

export type ReactionTargetType = "idea" | "discussion" | "comment" | "meal";
export type ReactionValue = "like" | "dislike" | "heart" | "vote";

export interface IReaction extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  targetType: ReactionTargetType;
  targetId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  value: ReactionValue;
  createdAt: Date;
  updatedAt: Date;
}

const ReactionSchema = new Schema<IReaction>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    targetType: {
      type: String,
      enum: ["idea", "discussion", "comment", "meal"],
      required: true,
    },
    targetId: { type: Schema.Types.ObjectId, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    value: {
      type: String,
      enum: ["like", "dislike", "heart", "vote"],
      required: true,
    },
  },
  { timestamps: true }
);

ReactionSchema.index({ targetType: 1, targetId: 1, userId: 1 }, { unique: true });
ReactionSchema.index({ tripId: 1, targetType: 1, targetId: 1 });

export const Reaction: Model<IReaction> =
  mongoose.models.Reaction || mongoose.model<IReaction>("Reaction", ReactionSchema);
