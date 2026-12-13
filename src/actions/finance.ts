"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import {
  createExpense,
  deleteExpense,
  recordSettlement,
  updateExpenseScope,
  updateTripPoolMembers,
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

export async function updateTripPoolMembersAction(
  tripId: string,
  includedMemberIds: string[]
) {
  try {
    const user = await requireUser();
    const res = await updateTripPoolMembers(tripId, user.id, user.name, {
      includedMemberIds,
    });
    revalidatePath(`/trips/${tripId}/expenses`);
    return { ok: true, includedMemberIds: res.includedMemberIds };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Failed to update shared split members",
    };
  }
}

export async function updateExpenseScopeAction(
  tripId: string,
  expenseId: string,
  expenseScope: "shared_pool" | "personal"
) {
  try {
    const user = await requireUser();
    await updateExpenseScope(tripId, expenseId, user.id, user.name, {
      expenseScope,
    });
    revalidatePath(`/trips/${tripId}/expenses`);
    revalidatePath(`/trips/${tripId}`);
    return { ok: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to update expense type",
    };
  }
}
