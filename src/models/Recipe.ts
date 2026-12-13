import mongoose, { Schema, type Document, type Model } from "mongoose";
import { DIETARY_LABELS, type DietaryLabel } from "@/constants";
import type { IMealIngredient } from "./Meal";

export interface IRecipe extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  instructions: string;
  prepMinutes: number;
  cookMinutes: number;
  defaultServings: number;
  ingredients: IMealIngredient[];
  dietaryTags: DietaryLabel[];
  allergyNotes: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const RecipeIngredientSchema = new Schema<IMealIngredient>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, default: "pcs", trim: true, maxlength: 40 },
  },
  { _id: false }
);

const RecipeSchema = new Schema<IRecipe>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    instructions: { type: String, default: "", trim: true, maxlength: 8000 },
    prepMinutes: { type: Number, default: 15, min: 0 },
    cookMinutes: { type: Number, default: 30, min: 0 },
    defaultServings: { type: Number, default: 4, min: 1, max: 100 },
    ingredients: { type: [RecipeIngredientSchema], default: [] },
    dietaryTags: [{ type: String, enum: DIETARY_LABELS }],
    allergyNotes: { type: String, default: "", trim: true, maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

RecipeSchema.index({ tripId: 1, title: 1 });

export const Recipe: Model<IRecipe> =
  mongoose.models.Recipe || mongoose.model<IRecipe>("Recipe", RecipeSchema);
