"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import type { ShoppingStatus } from "@/constants";
import {
  addMealIngredientsToShopping,
  approveMealSuggestion,
  createExpenseFromShoppingItems,
  createMeal,
  createRecipe,
  createShoppingItem,
  deleteMeal,
  deleteShoppingItem,
  toggleShoppingItemStatus,
  updateMeal,
  updateMealServings,
} from "@/lib/services/food-service";

export async function createMealAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    const res = await createMeal(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/meals`);
    revalidatePath(`/trips/${tripId}`);
    return { ok: true, id: res.id };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to save meal" };
  }
}

export async function updateMealAction(
  tripId: string,
  mealId: string,
  input: unknown
) {
  try {
    const user = await requireUser();
    await updateMeal(tripId, mealId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/meals`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update meal" };
  }
}

export async function updateMealServingsAction(
  tripId: string,
  mealId: string,
  servings: number
) {
  try {
    const user = await requireUser();
    await updateMealServings(tripId, mealId, user.id, user.name, servings);
    revalidatePath(`/trips/${tripId}/meals`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update servings" };
  }
}

export async function approveMealAction(tripId: string, mealId: string) {
  try {
    const user = await requireUser();
    await approveMealSuggestion(tripId, mealId, user.id, user.name);
    revalidatePath(`/trips/${tripId}/meals`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to approve meal" };
  }
}

export async function deleteMealAction(tripId: string, mealId: string) {
  try {
    const user = await requireUser();
    await deleteMeal(tripId, mealId, user.id, user.name);
    revalidatePath(`/trips/${tripId}/meals`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to delete meal" };
  }
}

export async function createRecipeAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    const res = await createRecipe(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/meals`);
    return { ok: true, id: res.id };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to save recipe" };
  }
}

export async function syncMealToShoppingAction(tripId: string, mealId: string) {
  try {
    const user = await requireUser();
    const res = await addMealIngredientsToShopping(tripId, mealId, user.id, user.name);
    revalidatePath(`/trips/${tripId}/shopping`);
    return { ok: true, ...res };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Sync failed" };
  }
}

export async function createShoppingItemAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    const res = await createShoppingItem(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/shopping`);
    revalidatePath(`/trips/${tripId}`);
    return { ok: true, ...res };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to add item" };
  }
}

export async function toggleShoppingItemAction(
  tripId: string,
  itemId: string,
  status: ShoppingStatus,
  actualPrice?: string
) {
  try {
    const user = await requireUser();
    await toggleShoppingItemStatus(
      tripId,
      itemId,
      user.id,
      user.name,
      status,
      actualPrice
    );
    revalidatePath(`/trips/${tripId}/shopping`);
    revalidatePath(`/trips/${tripId}`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update item" };
  }
}

export async function deleteShoppingItemAction(tripId: string, itemId: string) {
  try {
    const user = await requireUser();
    await deleteShoppingItem(tripId, itemId, user.id, user.name);
    revalidatePath(`/trips/${tripId}/shopping`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to delete item" };
  }
}

export async function createExpenseFromShoppingAction(
  tripId: string,
  itemIds: string[],
  title: string,
  totalAmount: string
) {
  try {
    const user = await requireUser();
    const res = await createExpenseFromShoppingItems(
      tripId,
      itemIds,
      title,
      totalAmount,
      user.id,
      user.name
    );
    revalidatePath(`/trips/${tripId}/shopping`);
    revalidatePath(`/trips/${tripId}/expenses`);
    return { ok: true, expenseId: res.expenseId };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create expense" };
  }
}
