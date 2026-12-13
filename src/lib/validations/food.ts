import { z } from "zod";
import {
  DIETARY_LABELS,
  MEAL_STATUSES,
  MEAL_TYPES,
  SHOPPING_CATEGORIES,
  SHOPPING_STATUSES,
} from "@/constants";

export const mealIngredientSchema = z.object({
  name: z.string().trim().min(1, "Ingredient name required").max(120),
  quantity: z.coerce.number().min(0, "Quantity must be >= 0"),
  unit: z.string().trim().min(1).max(40).default("pcs"),
});

export const mealSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date is required"),
  mealType: z.enum(MEAL_TYPES),
  name: z.string().trim().min(2, "Meal name is required").max(180),
  description: z.string().trim().max(2000).default(""),
  recipeId: z.string().optional().or(z.literal("")),
  recipeInstructions: z.string().trim().max(6000).default(""),
  ingredients: z.array(mealIngredientSchema).default([]),
  baseServings: z.coerce.number().int().min(1).max(100).default(4),
  servings: z.coerce.number().int().min(1).max(100).default(4),
  estimatedCost: z.string().trim().default("0"),
  assignedCookId: z.string().optional().or(z.literal("")),
  dietaryTags: z.array(z.enum(DIETARY_LABELS)).default([]),
  allergyNotes: z.string().trim().max(1000).default(""),
  status: z.enum(MEAL_STATUSES).default("planned"),
  imageUrl: z.string().url().optional().or(z.literal("")),
  imagePublicId: z.string().optional(),
});

export const recipeSchema = z.object({
  title: z.string().trim().min(2, "Recipe title is required").max(180),
  description: z.string().trim().max(2000).default(""),
  instructions: z.string().trim().max(8000).default(""),
  prepMinutes: z.coerce.number().int().min(0).default(15),
  cookMinutes: z.coerce.number().int().min(0).default(30),
  defaultServings: z.coerce.number().int().min(1).max(100).default(4),
  ingredients: z.array(mealIngredientSchema).default([]),
  dietaryTags: z.array(z.enum(DIETARY_LABELS)).default([]),
  allergyNotes: z.string().trim().max(1000).default(""),
});

export const shoppingItemSchema = z.object({
  name: z.string().trim().min(1, "Item name is required").max(160),
  description: z.string().trim().max(1000).default(""),
  category: z.enum(SHOPPING_CATEGORIES).default("other"),
  quantity: z.coerce.number().positive("Quantity must be positive").default(1),
  unit: z.string().trim().min(1).max(40).default("pcs"),
  estimatedPrice: z.string().trim().default("0"),
  actualPrice: z.string().trim().optional().or(z.literal("")),
  assignedTo: z.string().optional().or(z.literal("")),
  linkedMealId: z.string().optional().or(z.literal("")),
  status: z.enum(SHOPPING_STATUSES).default("pending"),
  store: z.string().trim().max(120).default(""),
  notes: z.string().trim().max(1000).default(""),
});
