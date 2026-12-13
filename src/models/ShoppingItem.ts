import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  SHOPPING_CATEGORIES,
  SHOPPING_STATUSES,
  type ShoppingCategory,
  type ShoppingStatus,
} from "@/constants";

export interface IShoppingItem extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  name: string;
  normalizedName: string;
  description: string;
  category: ShoppingCategory;
  quantity: number;
  unit: string;
  estimatedPriceMinor: number;
  actualPriceMinor?: number;
  assignedTo?: mongoose.Types.ObjectId;
  linkedMealId?: mongoose.Types.ObjectId;
  status: ShoppingStatus;
  purchasedBy?: mongoose.Types.ObjectId;
  purchasedAt?: Date;
  store: string;
  notes: string;
  linkedExpenseId?: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ShoppingItemSchema = new Schema<IShoppingItem>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    normalizedName: { type: String, required: true, lowercase: true, trim: true },
    description: { type: String, default: "", trim: true, maxlength: 1000 },
    category: {
      type: String,
      enum: SHOPPING_CATEGORIES,
      default: "other",
      required: true,
    },
    quantity: { type: Number, default: 1, min: 0.01 },
    unit: { type: String, default: "pcs", trim: true, maxlength: 40 },
    estimatedPriceMinor: { type: Number, default: 0, min: 0 },
    actualPriceMinor: { type: Number, min: 0 },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User" },
    linkedMealId: { type: Schema.Types.ObjectId, ref: "Meal" },
    status: {
      type: String,
      enum: SHOPPING_STATUSES,
      default: "pending",
      required: true,
    },
    purchasedBy: { type: Schema.Types.ObjectId, ref: "User" },
    purchasedAt: { type: Date },
    store: { type: String, default: "", trim: true, maxlength: 120 },
    notes: { type: String, default: "", trim: true, maxlength: 1000 },
    linkedExpenseId: { type: Schema.Types.ObjectId, ref: "Expense" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

ShoppingItemSchema.index({ tripId: 1, status: 1, category: 1 });
ShoppingItemSchema.index({ tripId: 1, normalizedName: 1, unit: 1 });
ShoppingItemSchema.index({ tripId: 1, linkedMealId: 1 });

export const ShoppingItem: Model<IShoppingItem> =
  mongoose.models.ShoppingItem ||
  mongoose.model<IShoppingItem>("ShoppingItem", ShoppingItemSchema);
