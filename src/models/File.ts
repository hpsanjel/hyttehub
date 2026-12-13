import mongoose, { Schema, type Document, type Model } from "mongoose";
import { FILE_CATEGORIES, type FileCategory } from "@/constants";

export interface IFile extends Document {
  _id: mongoose.Types.ObjectId;
  tripId?: mongoose.Types.ObjectId;
  uploadedBy: mongoose.Types.ObjectId;
  category: FileCategory;
  title: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  cloudinaryPublicId: string;
  url: string;
  resourceType: "image" | "raw" | "video" | "auto";
  linkedEntityType?: string;
  linkedEntityId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const FileSchema = new Schema<IFile>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip" },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    category: {
      type: String,
      enum: FILE_CATEGORIES,
      default: "other",
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    originalName: { type: String, required: true, trim: true, maxlength: 255 },
    mimeType: { type: String, required: true, trim: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    cloudinaryPublicId: { type: String, required: true, unique: true },
    url: { type: String, required: true, trim: true },
    resourceType: {
      type: String,
      enum: ["image", "raw", "video", "auto"],
      default: "image",
    },
    linkedEntityType: { type: String, trim: true },
    linkedEntityId: { type: Schema.Types.ObjectId },
  },
  { timestamps: true }
);

FileSchema.index({ tripId: 1, category: 1, createdAt: -1 });
FileSchema.index({ uploadedBy: 1 });

export const FileModel: Model<IFile> =
  mongoose.models.File || mongoose.model<IFile>("File", FileSchema);
