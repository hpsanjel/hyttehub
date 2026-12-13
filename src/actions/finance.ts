"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import {
  createExpense,
  deleteExpense,
  recordSettlement,
} from "@/lib/services/finance-service";

export async function createExpenseAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    const res = await createExpense(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/expenses`);
    revalidatePath(`/trips/${tripId}`);
    return { ok: true, id: res.id };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to save expense" };
  }
}

export async function deleteExpenseAction(tripId: string, expenseId: string) {
  try {
    const user = await requireUser();
    await deleteExpense(tripId, expenseId, user.id, user.name);
    revalidatePath(`/trips/${tripId}/expenses`);
    revalidatePath(`/trips/${tripId}`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to delete expense" };
  }
}

export async function recordSettlementAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    const res = await recordSettlement(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/expenses`);
    return { ok: true, id: res.id };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to record settlement",
    };
  }
}
