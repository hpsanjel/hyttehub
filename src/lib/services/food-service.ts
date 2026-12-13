import mongoose from "mongoose";
import { withOptionalTransaction } from "@/lib/mongodb";
import {
  AuthorizationError,
  canEditOrDeleteOwnResource,
  requireTripAccess,
} from "@/lib/permissions";
import { recordAuditLog } from "@/lib/audit";
import { createNotification, notifyTripMembers } from "@/lib/notifications";
import { getTripDateRange, parseDateOnly } from "@/lib/utils/dates";
import {
  calculateEqualSplit,
  parseToMinorUnits,
} from "@/lib/utils/money";
import {
  mealSchema,
  recipeSchema,
  shoppingItemSchema,
} from "@/lib/validations/food";
import { Meal } from "@/models/Meal";
import { Recipe } from "@/models/Recipe";
import { ShoppingItem } from "@/models/ShoppingItem";
import { TripMember } from "@/models/TripMember";
import { Reaction } from "@/models/Reaction";
import { Expense } from "@/models/Expense";
import { ExpenseSplit } from "@/models/ExpenseSplit";
import type { ShoppingStatus } from "@/constants";

function roundQuantity(qty: number): number {
  return Math.round(qty * 100) / 100;
}

export function scaleMealIngredients(
  ingredients: Array<{ name: string; quantity: number; unit: string }>,
  baseServings: number,
  targetServings: number
) {
  if (baseServings <= 0 || targetServings <= 0) return ingredients;
  const factor = targetServings / baseServings;
  return ingredients.map((ing) => ({
    name: ing.name,
    quantity: roundQuantity(ing.quantity * factor),
    unit: ing.unit,
  }));
}

export async function listMealsAndRecipes(tripId: string, userId: string) {
  const { trip } = await requireTripAccess(tripId, userId, "viewer");

  const [meals, recipes, members, myVotes] = await Promise.all([
    Meal.find({ tripId })
      .populate("assignedCookId", "name avatarUrl")
      .populate("createdBy", "name")
      .sort({ date: 1, mealType: 1 })
      .lean(),
    Recipe.find({ tripId }).sort({ title: 1 }).lean(),
    TripMember.find({ tripId }).populate("userId", "name avatarUrl").lean(),
    Reaction.find({ tripId, targetType: "meal", userId }).lean(),
  ]);

  const votedMealIds = new Set(myVotes.map((v) => v.targetId.toString()));

  return {
    tripDates: getTripDateRange(trip.startDate, trip.endDate),
    currency: trip.currency,
    members: members.map((m) => {
      const u = m.userId as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
        avatarUrl?: string;
      };
      return {
        userId: u._id.toString(),
        name: u.name,
        avatarUrl: u.avatarUrl,
      };
    }),
    meals: meals.map((m) => {
      const cook = m.assignedCookId as unknown as
        | { _id: mongoose.Types.ObjectId; name: string }
        | undefined;
      const creator = m.createdBy as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
      };
      return {
        id: m._id.toString(),
        date: m.date.toISOString(),
        mealType: m.mealType,
        name: m.name,
        description: m.description,
        recipeId: m.recipeId?.toString(),
        recipeInstructions: m.recipeInstructions || "",
        ingredients: m.ingredients,
        baseServings: m.baseServings,
        servings: m.servings,
        estimatedCostMinor: m.estimatedCostMinor,
        assignedCook: cook ? { id: cook._id.toString(), name: cook.name } : null,
        dietaryTags: m.dietaryTags,
        allergyNotes: m.allergyNotes,
        status: m.status,
        imageUrl: m.imageUrl,
        votesCount: m.votesCount,
        votedByMe: votedMealIds.has(m._id.toString()),
        createdBy: {
          id: creator?._id?.toString() || "",
          name: creator?.name || "Member",
        },
      };
    }),
    recipes: recipes.map((r) => ({
      id: r._id.toString(),
      title: r.title,
      description: r.description,
      instructions: r.instructions,
      prepMinutes: r.prepMinutes,
      cookMinutes: r.cookMinutes,
      defaultServings: r.defaultServings,
      ingredients: r.ingredients,
      dietaryTags: r.dietaryTags,
      allergyNotes: r.allergyNotes,
    })),
  };
}

export async function createMeal(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  await requireTripAccess(tripId, userId, "member");
  const parsed = mealSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid meal details");
  }

  const data = parsed.data;
  const estimatedCostMinor = parseToMinorUnits(data.estimatedCost || "0");
  if (estimatedCostMinor < 0) throw new Error("Estimated cost cannot be negative");

  const meal = await Meal.create({
    tripId,
    date: parseDateOnly(data.date),
    mealType: data.mealType,
    name: data.name,
    description: data.description,
    recipeId: data.recipeId || undefined,
    recipeInstructions: data.recipeInstructions,
    ingredients: data.ingredients,
    baseServings: data.baseServings,
    servings: data.servings,
    estimatedCostMinor,
    assignedCookId: data.assignedCookId || undefined,
    dietaryTags: data.dietaryTags,
    allergyNotes: data.allergyNotes,
    status: data.status,
    imageUrl: data.imageUrl || undefined,
    imagePublicId: data.imagePublicId || undefined,
    createdBy: userId,
  });

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "meal_added",
    entityType: "meal",
    entityId: meal._id.toString(),
    description: `${userName} added ${data.mealType} "${meal.name}"`,
    newValues: { date: data.date, mealType: data.mealType, name: meal.name },
  });

  if (data.status === "suggested") {
    await notifyTripMembers({
      tripId,
      actorId: userId,
      type: "meal_suggested",
      title: "New Meal Suggestion",
      message: `${userName} suggested "${meal.name}" for ${data.mealType}.`,
      link: `/trips/${tripId}/meals`,
    });
  }

  return { id: meal._id.toString() };
}

export async function updateMeal(
  tripId: string,
  mealId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  await requireTripAccess(tripId, userId, "member");
  const meal = await Meal.findOne({ _id: mealId, tripId });
  if (!meal) throw new Error("Meal not found");

  const parsed = mealSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid meal input");
  }

  const data = parsed.data;
  const estimatedCostMinor = parseToMinorUnits(data.estimatedCost || "0");
  const prev = { name: meal.name, servings: meal.servings, status: meal.status };

  meal.date = parseDateOnly(data.date);
  meal.mealType = data.mealType;
  meal.name = data.name;
  meal.description = data.description;
  meal.recipeId = data.recipeId ? new mongoose.Types.ObjectId(data.recipeId) : undefined;
  meal.recipeInstructions = data.recipeInstructions;
  meal.ingredients = data.ingredients;
  meal.baseServings = data.baseServings;
  meal.servings = data.servings;
  meal.estimatedCostMinor = estimatedCostMinor;
  meal.assignedCookId = data.assignedCookId
    ? new mongoose.Types.ObjectId(data.assignedCookId)
    : undefined;
  meal.dietaryTags = data.dietaryTags;
  meal.allergyNotes = data.allergyNotes;
  meal.status = data.status;
  if (data.imageUrl !== undefined) {
    meal.imageUrl = data.imageUrl || undefined;
  }

  await meal.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "meal_updated",
    entityType: "meal",
    entityId: mealId,
    description: `${userName} updated meal "${meal.name}"`,
    previousValues: prev,
    newValues: { name: meal.name, servings: meal.servings, status: meal.status },
  });

  return { ok: true };
}

export async function updateMealServings(
  tripId: string,
  mealId: string,
  userId: string,
  userName: string,
  targetServings: number
) {
  await requireTripAccess(tripId, userId, "member");
  if (!Number.isInteger(targetServings) || targetServings < 1 || targetServings > 100) {
    throw new Error("Servings must be between 1 and 100");
  }
  const meal = await Meal.findOne({ _id: mealId, tripId });
  if (!meal) throw new Error("Meal not found");

  const prevServings = meal.servings;
  meal.ingredients = scaleMealIngredients(
    meal.ingredients,
    meal.servings,
    targetServings
  );
  meal.servings = targetServings;
  meal.baseServings = targetServings;
  await meal.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "meal_updated",
    entityType: "meal",
    entityId: mealId,
    description: `${userName} adjusted "${meal.name}" from ${prevServings} to ${targetServings} servings`,
    previousValues: { servings: prevServings },
    newValues: { servings: targetServings },
  });

  return { ok: true };
}

export async function approveMealSuggestion(
  tripId: string,
  mealId: string,
  userId: string,
  userName: string
) {
  await requireTripAccess(tripId, userId, "member");
  const meal = await Meal.findOne({ _id: mealId, tripId });
  if (!meal) throw new Error("Meal not found");

  meal.status = "planned";
  await meal.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "meal_approved",
    entityType: "meal",
    entityId: mealId,
    description: `${userName} approved meal suggestion "${meal.name}"`,
  });

  return { ok: true };
}

export async function deleteMeal(
  tripId: string,
  mealId: string,
  userId: string,
  userName: string
) {
  const { role } = await requireTripAccess(tripId, userId, "member");
  const meal = await Meal.findOne({ _id: mealId, tripId });
  if (!meal) throw new Error("Meal not found");

  if (!canEditOrDeleteOwnResource(role, userId, meal.createdBy.toString())) {
    throw new AuthorizationError("Only the meal creator or admins can delete it", 403);
  }

  await Meal.deleteOne({ _id: mealId });

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "meal_deleted",
    entityType: "meal",
    entityId: mealId,
    description: `${userName} removed meal "${meal.name}"`,
  });

  return { ok: true };
}

export async function createRecipe(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  await requireTripAccess(tripId, userId, "member");
  const parsed = recipeSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid recipe");
  }

  const recipe = await Recipe.create({
    tripId,
    ...parsed.data,
    createdBy: userId,
  });

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "recipe_created",
    entityType: "recipe",
    entityId: recipe._id.toString(),
    description: `${userName} saved recipe "${recipe.title}"`,
  });

  return { id: recipe._id.toString() };
}

export async function addMealIngredientsToShopping(
  tripId: string,
  mealId: string,
  userId: string,
  userName: string
) {
  await requireTripAccess(tripId, userId, "member");
  const meal = await Meal.findOne({ _id: mealId, tripId });
  if (!meal) throw new Error("Meal not found");
  if (meal.ingredients.length === 0) {
    throw new Error("This meal has no ingredients listed");
  }

  const scaled = scaleMealIngredients(
    meal.ingredients,
    meal.baseServings,
    meal.servings
  );

  let addedCount = 0;
  let mergedCount = 0;

  for (const ing of scaled) {
    const normalizedName = ing.name.trim().toLowerCase();
    const existing = await ShoppingItem.findOne({
      tripId,
      normalizedName,
      unit: ing.unit,
      status: "pending",
    });

    if (existing) {
      if (existing.linkedMealId?.toString() === meal._id.toString()) {
        // Already synced for this exact meal, skip duplicate
        continue;
      }
      existing.quantity = roundQuantity(existing.quantity + ing.quantity);
      await existing.save();
      mergedCount++;
    } else {
      await ShoppingItem.create({
        tripId,
        name: ing.name,
        normalizedName,
        category: "other",
        quantity: Math.max(0.01, ing.quantity),
        unit: ing.unit,
        linkedMealId: meal._id,
        status: "pending",
        notes: `For ${meal.name}`,
        createdBy: userId,
      });
      addedCount++;
    }
  }

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "shopping_items_synced_from_meal",
    entityType: "meal",
    entityId: mealId,
    description: `${userName} synced ingredients from "${meal.name}" (${addedCount} added, ${mergedCount} merged)`,
  });

  return { addedCount, mergedCount };
}

// ============================================================================
// SHOPPING LIST
// ============================================================================

export async function listShoppingItems(tripId: string, userId: string) {
  const { trip } = await requireTripAccess(tripId, userId, "viewer");

  const [items, members, meals] = await Promise.all([
    ShoppingItem.find({ tripId })
      .populate("assignedTo", "name avatarUrl")
      .populate("purchasedBy", "name")
      .populate("linkedMealId", "name")
      .sort({ status: 1, category: 1, createdAt: -1 })
      .lean(),
    TripMember.find({ tripId }).populate("userId", "name avatarUrl").lean(),
    Meal.find({ tripId }).select("name date").sort({ date: 1 }).lean(),
  ]);

  return {
    currency: trip.currency,
    members: members.map((m) => {
      const u = m.userId as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
        avatarUrl?: string;
      };
      return { userId: u._id.toString(), name: u.name, avatarUrl: u.avatarUrl };
    }),
    meals: meals.map((m) => ({
      id: m._id.toString(),
      name: m.name,
    })),
    items: items.map((item) => {
      const assigned = item.assignedTo as unknown as
        | { _id: mongoose.Types.ObjectId; name: string }
        | undefined;
      const buyer = item.purchasedBy as unknown as
        | { _id: mongoose.Types.ObjectId; name: string }
        | undefined;
      const linkedMeal = item.linkedMealId as unknown as
        | { _id: mongoose.Types.ObjectId; name: string }
        | undefined;

      return {
        id: item._id.toString(),
        name: item.name,
        description: item.description,
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        estimatedPriceMinor: item.estimatedPriceMinor,
        actualPriceMinor: item.actualPriceMinor,
        assignedTo: assigned
          ? { id: assigned._id.toString(), name: assigned.name }
          : null,
        linkedMeal: linkedMeal
          ? { id: linkedMeal._id.toString(), name: linkedMeal.name }
          : null,
        status: item.status,
        purchasedBy: buyer ? { id: buyer._id.toString(), name: buyer.name } : null,
        purchasedAt: item.purchasedAt?.toISOString(),
        store: item.store,
        notes: item.notes,
        linkedExpenseId: item.linkedExpenseId?.toString(),
        createdAt: item.createdAt.toISOString(),
      };
    }),
  };
}

export async function createShoppingItem(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  await requireTripAccess(tripId, userId, "member");
  const parsed = shoppingItemSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid shopping item");
  }

  const data = parsed.data;
  const normalizedName = data.name.trim().toLowerCase();
  const estimatedPriceMinor = parseToMinorUnits(data.estimatedPrice || "0");

  // Duplicate guard: merge into matching pending item with same normalized name & unit
  const duplicate = await ShoppingItem.findOne({
    tripId,
    normalizedName,
    unit: data.unit,
    status: "pending",
  });

  if (duplicate) {
    duplicate.quantity = roundQuantity(duplicate.quantity + data.quantity);
    if (data.assignedTo && !duplicate.assignedTo) {
      duplicate.assignedTo = new mongoose.Types.ObjectId(data.assignedTo);
    }
    await duplicate.save();

    await recordAuditLog({
      tripId,
      actorId: userId,
      actorNameSnapshot: userName,
      actionType: "shopping_item_merged",
      entityType: "shopping_item",
      entityId: duplicate._id.toString(),
      description: `${userName} increased "${duplicate.name}" quantity to ${duplicate.quantity} ${duplicate.unit}`,
    });

    return { id: duplicate._id.toString(), merged: true };
  }

  const item = await ShoppingItem.create({
    tripId,
    name: data.name,
    normalizedName,
    description: data.description,
    category: data.category,
    quantity: data.quantity,
    unit: data.unit,
    estimatedPriceMinor,
    actualPriceMinor: data.actualPrice ? parseToMinorUnits(data.actualPrice) : undefined,
    assignedTo: data.assignedTo || undefined,
    linkedMealId: data.linkedMealId || undefined,
    status: data.status,
    store: data.store,
    notes: data.notes,
    createdBy: userId,
  });

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "shopping_item_added",
    entityType: "shopping_item",
    entityId: item._id.toString(),
    description: `${userName} added "${item.name}" (${item.quantity} ${item.unit}) to shopping list`,
  });

  if (data.assignedTo && data.assignedTo !== userId) {
    await createNotification({
      userId: data.assignedTo,
      tripId,
      actorId: userId,
      type: "shopping_assigned",
      title: "Shopping Item Assigned",
      message: `${userName} assigned "${item.name}" to you.`,
      link: `/trips/${tripId}/shopping`,
    });
  }

  return { id: item._id.toString(), merged: false };
}

export async function toggleShoppingItemStatus(
  tripId: string,
  itemId: string,
  userId: string,
  userName: string,
  status: ShoppingStatus,
  actualPriceInput?: string
) {
  await requireTripAccess(tripId, userId, "member");
  const item = await ShoppingItem.findOne({ _id: itemId, tripId });
  if (!item) throw new Error("Shopping item not found");

  item.status = status;
  if (status === "purchased") {
    item.purchasedBy = new mongoose.Types.ObjectId(userId);
    item.purchasedAt = new Date();
    if (actualPriceInput && actualPriceInput.trim() !== "") {
      item.actualPriceMinor = parseToMinorUnits(actualPriceInput);
    }
  } else {
    item.purchasedBy = undefined;
    item.purchasedAt = undefined;
  }

  await item.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType:
      status === "purchased" ? "shopping_item_purchased" : "shopping_item_updated",
    entityType: "shopping_item",
    entityId: itemId,
    description: `${userName} marked "${item.name}" as ${status}`,
  });

  return { ok: true };
}

export async function deleteShoppingItem(
  tripId: string,
  itemId: string,
  userId: string,
  userName: string
) {
  await requireTripAccess(tripId, userId, "member");
  const item = await ShoppingItem.findOne({ _id: itemId, tripId });
  if (!item) throw new Error("Shopping item not found");

  await ShoppingItem.deleteOne({ _id: itemId });

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "shopping_item_deleted",
    entityType: "shopping_item",
    entityId: itemId,
    description: `${userName} removed "${item.name}" from shopping list`,
  });

  return { ok: true };
}

export async function createExpenseFromShoppingItems(
  tripId: string,
  itemIds: string[],
  title: string,
  totalAmountInput: string,
  userId: string,
  userName: string
) {
  const { trip } = await requireTripAccess(tripId, userId, "member");
  if (itemIds.length === 0) {
    throw new Error("Select at least one purchased item");
  }

  const amountMinor = parseToMinorUnits(totalAmountInput);
  if (amountMinor <= 0) {
    throw new Error("Expense amount must be greater than zero");
  }

  const members = await TripMember.find({ tripId }).select("userId").lean();
  const participantIds = members.map((m) => m.userId.toString());
  const splits = calculateEqualSplit(amountMinor, participantIds);

  const expenseId = await withOptionalTransaction(async (session) => {
    const [expense] = await Expense.create(
      [
        {
          tripId,
          title: title.trim() || "Grocery shopping",
          amountMinor,
          currency: trip.currency,
          paidBy: userId,
          expenseDate: parseDateOnly(new Date().toISOString().slice(0, 10)),
          category: "food",
          splitMethod: "equal",
          linkedShoppingItemIds: itemIds,
          createdBy: userId,
        },
      ],
      session ? { session } : undefined
    );

    await ExpenseSplit.insertMany(
      splits.map((s) => ({
        tripId,
        expenseId: expense._id,
        userId: s.userId,
        amountMinor: s.amountMinor,
      })),
      session ? { session } : {}
    );

    await ShoppingItem.updateMany(
      { _id: { $in: itemIds }, tripId },
      { $set: { linkedExpenseId: expense._id } },
      session ? { session } : undefined
    );

    await recordAuditLog({
      tripId,
      actorId: userId,
      actorNameSnapshot: userName,
      actionType: "expense_submitted",
      entityType: "expense",
      entityId: expense._id.toString(),
      description: `${userName} converted ${itemIds.length} shopping items into expense "${expense.title}"`,
      metadata: { amountMinor, currency: trip.currency },
      session,
    });

    return expense._id.toString();
  });

  return { expenseId };
}
