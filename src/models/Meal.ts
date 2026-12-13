import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  DIETARY_LABELS,
  MEAL_STATUSES,
  MEAL_TYPES,
  type DietaryLabel,
  type MealStatus,
  type MealType,
} from "@/constants";

export interface IMealIngredient {
  name: string;
  quantity: number;
  unit: string;
}

export interface IMeal extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  date: Date; // Date-only UTC midnight
  mealType: MealType;
  name: string;
  description: string;
  recipeId?: mongoose.Types.ObjectId;
  recipeInstructions?: string;
  ingredients: IMealIngredient[];
  baseServings: number;
  servings: number;
  estimatedCostMinor: number;
  assignedCookId?: mongoose.Types.ObjectId;
  dietaryTags: DietaryLabel[];
  allergyNotes: string;
  status: MealStatus;
  imageUrl?: string;
  imagePublicId?: string;
  votesCount: number;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const MealIngredientSchema = new Schema<IMealIngredient>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, default: "pcs", trim: true, maxlength: 40 },
  },
  { _id: false }
);

const MealSchema = new Schema<IMeal>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    date: { type: Date, required: true },
    mealType: { type: String, enum: MEAL_TYPES, required: true },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    recipeId: { type: Schema.Types.ObjectId, ref: "Recipe" },
    recipeInstructions: { type: String, default: "", trim: true, maxlength: 6000 },
    ingredients: { type: [MealIngredientSchema], default: [] },
    baseServings: { type: Number, default: 4, min: 1, max: 100 },
    servings: { type: Number, default: 4, min: 1, max: 100 },
    estimatedCostMinor: { type: Number, default: 0, min: 0 },
    assignedCookId: { type: Schema.Types.ObjectId, ref: "User" },
    dietaryTags: [{ type: String, enum: DIETARY_LABELS }],
    allergyNotes: { type: String, default: "", trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: MEAL_STATUSES,
      default: "planned",
      required: true,
    },
    imageUrl: { type: String, trim: true },
    imagePublicId: { type: String, trim: true },
    votesCount: { type: Number, default: 0, min: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

MealSchema.index({ tripId: 1, date: 1, mealType: 1 });
MealSchema.index({ tripId: 1, status: 1 });

export const Meal: Model<IMeal> =
  mongoose.models.Meal || mongoose.model<IMeal>("Meal", MealSchema);
