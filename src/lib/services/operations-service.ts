import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import {
  AuthorizationError,
  canEditOrDeleteOwnResource,
  requireTripAccess,
} from "@/lib/permissions";
import { recordAuditLog } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { sanitizeSearchRegex } from "@/lib/utils";
import { parseDateOnly } from "@/lib/utils/dates";
import { taskSchema } from "@/lib/validations/operations";
import { Task } from "@/models/Task";
import { FileModel } from "@/models/File";
import { ActivityLog } from "@/models/ActivityLog";
import { TripMember } from "@/models/TripMember";
import type { TaskStatus } from "@/constants";

export async function listTasks(
  tripId: string,
  userId: string,
  isPackingOnly = false
) {
  await requireTripAccess(tripId, userId, "viewer");

  const [tasks, members] = await Promise.all([
    Task.find({ tripId, isPackingItem: isPackingOnly })
      .populate("assignedTo", "name avatarUrl")
      .populate("createdBy", "name")
      .sort({ dueDate: 1, createdAt: -1 })
      .lean(),
    TripMember.find({ tripId }).populate("userId", "name avatarUrl").lean(),
  ]);

  return {
    members: members.map((m) => {
      const u = m.userId as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
        avatarUrl?: string;
      };
      return { userId: u._id.toString(), name: u.name, avatarUrl: u.avatarUrl };
    }),
    tasks: tasks.map((t) => {
      const assignee = t.assignedTo as unknown as
        | { _id: mongoose.Types.ObjectId; name: string }
        | undefined;
      const creator = t.createdBy as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
      };
      return {
        id: t._id.toString(),
        title: t.title,
        description: t.description,
        assignedTo: assignee
          ? { id: assignee._id.toString(), name: assignee.name }
          : null,
        createdBy: {
          id: creator?._id?.toString() || "",
          name: creator?.name || "Member",
        },
        dueDate: t.dueDate?.toISOString(),
        priority: t.priority,
        status: t.status,
        category: t.category,
        isPackingItem: t.isPackingItem,
        packed: t.packed,
        quantity: t.quantity ?? 1,
        createdAt: t.createdAt.toISOString(),
      };
    }),
  };
}

export async function createTask(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  await requireTripAccess(tripId, userId, "member");
  const parsed = taskSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid task details");
  }

  const data = parsed.data;
  const task = await Task.create({
    tripId,
    title: data.title,
    description: data.description,
    assignedTo: data.assignedTo || undefined,
    createdBy: userId,
    dueDate: data.dueDate ? parseDateOnly(data.dueDate) : undefined,
    priority: data.priority,
    status: data.status,
    category: data.isPackingItem ? "packing" : data.category,
    isPackingItem: data.isPackingItem,
    packed: data.packed,
    quantity: data.quantity,
    linkedMealId: data.linkedMealId || undefined,
    linkedShoppingItemId: data.linkedShoppingItemId || undefined,
  });

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: data.isPackingItem ? "packing_item_added" : "task_created",
    entityType: "task",
    entityId: task._id.toString(),
    description: `${userName} created ${data.isPackingItem ? "packing item" : "task"} "${task.title}"`,
    metadata: { assignedTo: data.assignedTo || null, priority: data.priority },
  });

  if (data.assignedTo && data.assignedTo !== userId) {
    await createNotification({
      userId: data.assignedTo,
      tripId,
      actorId: userId,
      type: "task_assigned",
      title: data.isPackingItem ? "Packing Item Assigned" : "New Task Assigned",
      message: `${userName} assigned "${task.title}" to you.`,
      link: data.isPackingItem
        ? `/trips/${tripId}/packing`
        : `/trips/${tripId}/tasks`,
      sendEmailIfPreferred: true,
    });
  }

  return { id: task._id.toString() };
}

export async function updateTaskStatus(
  tripId: string,
  taskId: string,
  userId: string,
  userName: string,
  status: TaskStatus
) {
  await requireTripAccess(tripId, userId, "member");
  const task = await Task.findOne({ _id: taskId, tripId });
  if (!task) throw new Error("Task not found");

  const prevStatus = task.status;
  task.status = status;
  task.completedAt = status === "completed" ? new Date() : undefined;
  await task.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: status === "completed" ? "task_completed" : "task_updated",
    entityType: "task",
    entityId: taskId,
    description: `${userName} moved task "${task.title}" to ${status}`,
    previousValues: { status: prevStatus },
    newValues: { status },
  });

  return { ok: true };
}

export async function reassignTask(
  tripId: string,
  taskId: string,
  userId: string,
  userName: string,
  assignedTo: string
) {
  await requireTripAccess(tripId, userId, "member");
  const task = await Task.findOne({ _id: taskId, tripId });
  if (!task) throw new Error("Task not found");

  task.assignedTo = assignedTo
    ? new mongoose.Types.ObjectId(assignedTo)
    : undefined;
  await task.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "task_assigned",
    entityType: "task",
    entityId: taskId,
    description: `${userName} reassigned "${task.title}"`,
    metadata: { assignedTo: assignedTo || null },
  });

  if (assignedTo && assignedTo !== userId) {
    await createNotification({
      userId: assignedTo,
      tripId,
      actorId: userId,
      type: "task_assigned",
      title: "Task Assigned to You",
      message: `${userName} assigned "${task.title}" to you.`,
      link: `/trips/${tripId}/tasks`,
      sendEmailIfPreferred: true,
    });
  }

  return { ok: true };
}

export async function togglePackingItem(
  tripId: string,
  taskId: string,
  userId: string,
  userName: string,
  packed: boolean
) {
  await requireTripAccess(tripId, userId, "member");
  const task = await Task.findOne({ _id: taskId, tripId });
  if (!task) throw new Error("Packing item not found");

  task.packed = packed;
  task.status = packed ? "completed" : "todo";
  await task.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: packed ? "packing_item_packed" : "packing_item_unpacked",
    entityType: "task",
    entityId: taskId,
    description: `${userName} marked "${task.title}" as ${packed ? "packed" : "unpacked"}`,
  });

  return { ok: true };
}

export async function deleteTask(
  tripId: string,
  taskId: string,
  userId: string,
  userName: string
) {
  const { role } = await requireTripAccess(tripId, userId, "member");
  const task = await Task.findOne({ _id: taskId, tripId });
  if (!task) throw new Error("Task not found");

  if (!canEditOrDeleteOwnResource(role, userId, task.createdBy.toString())) {
    throw new AuthorizationError("Only the creator or admins can delete this task", 403);
  }

  await Task.deleteOne({ _id: taskId });

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "task_deleted",
    entityType: "task",
    entityId: taskId,
    description: `${userName} deleted "${task.title}"`,
  });

  return { ok: true };
}

export async function listTripFiles(tripId: string, userId: string) {
  await requireTripAccess(tripId, userId, "viewer");
  await connectDB();

  const files = await FileModel.find({ tripId })
    .populate("uploadedBy", "name")
    .sort({ createdAt: -1 })
    .lean();

  return files.map((f) => {
    const uploader = f.uploadedBy as unknown as {
      _id: mongoose.Types.ObjectId;
      name: string;
    };
    return {
      id: f._id.toString(),
      category: f.category,
      title: f.title,
      originalName: f.originalName,
      mimeType: f.mimeType,
      sizeBytes: f.sizeBytes,
      url: f.url,
      resourceType: f.resourceType,
      uploadedBy: {
        id: uploader?._id?.toString() || "",
        name: uploader?.name || "Member",
      },
      createdAt: f.createdAt.toISOString(),
    };
  });
}

export async function listActivityLogs(
  tripId: string,
  userId: string,
  filters?: {
    actorId?: string;
    actionType?: string;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    pageSize?: number;
  }
) {
  await requireTripAccess(tripId, userId, "viewer");
  await connectDB();

  const query: Record<string, unknown> = { tripId };
  if (filters?.actorId && filters.actorId !== "all") {
    query.actorId = filters.actorId;
  }
  if (filters?.actionType && filters.actionType !== "all") {
    query.actionType = filters.actionType;
  }
  if (filters?.search?.trim()) {
    const regex = new RegExp(sanitizeSearchRegex(filters.search.trim()), "i");
    query.$or = [{ description: regex }, { actorNameSnapshot: regex }];
  }
  if (filters?.dateFrom || filters?.dateTo) {
    const createdAt: Record<string, Date> = {};
    if (filters.dateFrom) createdAt.$gte = new Date(`${filters.dateFrom}T00:00:00.000Z`);
    if (filters.dateTo) createdAt.$lte = new Date(`${filters.dateTo}T23:59:59.999Z`);
    query.createdAt = createdAt;
  }

  const pageSize = Math.min(Math.max(filters?.pageSize ?? 25, 1), 100);
  const page = Math.max(filters?.page ?? 1, 1);

  const [logs, total, members, distinctActions] = await Promise.all([
    ActivityLog.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    ActivityLog.countDocuments(query),
    TripMember.find({ tripId }).populate("userId", "name").lean(),
    ActivityLog.distinct("actionType", { tripId }),
  ]);

  return {
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    actionTypes: distinctActions.sort(),
    members: members.map((m) => {
      const u = m.userId as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
      };
      return { userId: u._id.toString(), name: u.name };
    }),
    logs: logs.map((l) => ({
      id: l._id.toString(),
      actorId: l.actorId.toString(),
      actorNameSnapshot: l.actorNameSnapshot,
      actionType: l.actionType,
      entityType: l.entityType,
      entityId: l.entityId,
      description: l.description,
      correlationId: l.correlationId,
      createdAt: l.createdAt.toISOString(),
    })),
  };
}
