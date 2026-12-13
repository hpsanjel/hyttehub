"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import type { TaskStatus } from "@/constants";
import {
  createTask,
  deleteTask,
  reassignTask,
  togglePackingItem,
  updateTaskStatus,
} from "@/lib/services/operations-service";

export async function createTaskAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    const res = await createTask(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/tasks`);
    revalidatePath(`/trips/${tripId}/packing`);
    revalidatePath(`/trips/${tripId}`);
    return { ok: true, id: res.id };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create task" };
  }
}

export async function updateTaskStatusAction(
  tripId: string,
  taskId: string,
  status: TaskStatus
) {
  try {
    const user = await requireUser();
    await updateTaskStatus(tripId, taskId, user.id, user.name, status);
    revalidatePath(`/trips/${tripId}/tasks`);
    revalidatePath(`/trips/${tripId}`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update task" };
  }
}

export async function reassignTaskAction(
  tripId: string,
  taskId: string,
  assignedTo: string
) {
  try {
    const user = await requireUser();
    await reassignTask(tripId, taskId, user.id, user.name, assignedTo);
    revalidatePath(`/trips/${tripId}/tasks`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to reassign task" };
  }
}

export async function togglePackingAction(
  tripId: string,
  taskId: string,
  packed: boolean
) {
  try {
    const user = await requireUser();
    await togglePackingItem(tripId, taskId, user.id, user.name, packed);
    revalidatePath(`/trips/${tripId}/packing`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update item" };
  }
}

export async function deleteTaskAction(tripId: string, taskId: string) {
  try {
    const user = await requireUser();
    await deleteTask(tripId, taskId, user.id, user.name);
    revalidatePath(`/trips/${tripId}/tasks`);
    revalidatePath(`/trips/${tripId}/packing`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to delete item" };
  }
}
