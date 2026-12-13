import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  IDEA_CATEGORIES,
  IDEA_STATUSES,
  type IdeaCategory,
  type IdeaStatus,
} from "@/constants";

export interface IIdea extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  category: IdeaCategory;
  status: IdeaStatus;
  imageUrl?: string;
  imagePublicId?: string;
  likesCount: number;
  dislikesCount: number;
  commentsCount: number;
  convertedEntityType?: "task" | "meal";
  convertedEntityId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const IdeaSchema = new Schema<IIdea>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: "", trim: true, maxlength: 5000 },
    category: {
      type: String,
      enum: IDEA_CATEGORIES,
      default: "other",
      required: true,
    },
    status: {
      type: String,
      enum: IDEA_STATUSES,
      default: "proposed",
      required: true,
    },
    imageUrl: { type: String, trim: true },
    imagePublicId: { type: String, trim: true },
    likesCount: { type: Number, default: 0, min: 0 },
    dislikesCount: { type: Number, default: 0, min: 0 },
    commentsCount: { type: Number, default: 0, min: 0 },
    convertedEntityType: { type: String, enum: ["task", "meal"] },
    convertedEntityId: { type: Schema.Types.ObjectId },
  },
  { timestamps: true }
);

IdeaSchema.index({ tripId: 1, createdAt: -1 });
IdeaSchema.index({ tripId: 1, category: 1, status: 1 });
IdeaSchema.index({ tripId: 1, likesCount: -1 });

export const Idea: Model<IIdea> =
  mongoose.models.Idea || mongoose.model<IIdea>("Idea", IdeaSchema);
