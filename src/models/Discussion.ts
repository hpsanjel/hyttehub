import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  DISCUSSION_CATEGORIES,
  type DiscussionCategory,
} from "@/constants";

export interface IDiscussion extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  title: string;
  content: string;
  category: DiscussionCategory;
  pinned: boolean;
  imageUrl?: string;
  imagePublicId?: string;
  mentions: mongoose.Types.ObjectId[];
  replyCount: number;
  lastActivityAt: Date;
  editedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const DiscussionSchema = new Schema<IDiscussion>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, required: true, trim: true, maxlength: 10000 },
    category: {
      type: String,
      enum: DISCUSSION_CATEGORIES,
      default: "general",
      required: true,
    },
    pinned: { type: Boolean, default: false },
    imageUrl: { type: String, trim: true },
    imagePublicId: { type: String, trim: true },
    mentions: [{ type: Schema.Types.ObjectId, ref: "User" }],
    replyCount: { type: Number, default: 0, min: 0 },
    lastActivityAt: { type: Date, default: () => new Date() },
    editedAt: { type: Date },
  },
  { timestamps: true }
);

DiscussionSchema.index({ tripId: 1, pinned: -1, lastActivityAt: -1 });
DiscussionSchema.index({ tripId: 1, category: 1 });

export const Discussion: Model<IDiscussion> =
  mongoose.models.Discussion ||
  mongoose.model<IDiscussion>("Discussion", DiscussionSchema);
