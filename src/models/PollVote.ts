import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IPollVote extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  pollId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  selectedOptionIds: string[];
  rankedOptionIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

const PollVoteSchema = new Schema<IPollVote>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    pollId: { type: Schema.Types.ObjectId, ref: "Poll", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    selectedOptionIds: { type: [String], default: [] },
    rankedOptionIds: { type: [String], default: [] },
  },
  { timestamps: true }
);

PollVoteSchema.index({ pollId: 1, userId: 1 }, { unique: true });
PollVoteSchema.index({ tripId: 1, pollId: 1 });

export const PollVote: Model<IPollVote> =
  mongoose.models.PollVote ||
  mongoose.model<IPollVote>("PollVote", PollVoteSchema);
