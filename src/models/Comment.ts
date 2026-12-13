import mongoose, { Schema, type Document, type Model } from "mongoose";

export type CommentTargetType = "idea" | "discussion" | "meal" | "task";

export interface IComment extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  targetType: CommentTargetType;
  targetId: mongoose.Types.ObjectId;
  parentCommentId?: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  content: string;
  mentions: mongoose.Types.ObjectId[];
  imageUrl?: string;
  imagePublicId?: string;
  editedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CommentSchema = new Schema<IComment>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    targetType: {
      type: String,
      enum: ["idea", "discussion", "meal", "task"],
      required: true,
    },
    targetId: { type: Schema.Types.ObjectId, required: true },
    parentCommentId: { type: Schema.Types.ObjectId, ref: "Comment" },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, required: true, trim: true, maxlength: 4000 },
    mentions: [{ type: Schema.Types.ObjectId, ref: "User" }],
    imageUrl: { type: String, trim: true },
    imagePublicId: { type: String, trim: true },
    editedAt: { type: Date },
  },
  { timestamps: true }
);

CommentSchema.index({ targetType: 1, targetId: 1, createdAt: 1 });
CommentSchema.index({ tripId: 1, createdAt: -1 });

export const Comment: Model<IComment> =
  mongoose.models.Comment || mongoose.model<IComment>("Comment", CommentSchema);
