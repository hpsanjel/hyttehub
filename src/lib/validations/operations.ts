import { z } from "zod";
import {
  FILE_CATEGORIES,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "@/constants";

export const taskSchema = z.object({
  title: z.string().trim().min(2, "Task title is required").max(180),
  description: z.string().trim().max(3000).default(""),
  assignedTo: z.string().optional().or(z.literal("")),
  dueDate: z.string().optional().or(z.literal("")),
  priority: z.enum(TASK_PRIORITIES).default("medium"),
  status: z.enum(TASK_STATUSES).default("todo"),
  category: z.enum(TASK_CATEGORIES).default("general"),
  isPackingItem: z.boolean().default(false),
  packed: z.boolean().default(false),
  quantity: z.coerce.number().int().min(1).default(1),
  linkedMealId: z.string().optional().or(z.literal("")),
  linkedShoppingItemId: z.string().optional().or(z.literal("")),
});

export const fileRecordSchema = z.object({
  tripId: z.string().optional(),
  category: z.enum(FILE_CATEGORIES).default("other"),
  title: z.string().trim().min(1).max(180),
  originalName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1),
  sizeBytes: z.coerce.number().int().positive(),
  cloudinaryPublicId: z.string().trim().min(1),
  url: z.string().url(),
  resourceType: z.enum(["image", "raw", "video", "auto"]).default("image"),
  linkedEntityType: z.string().optional(),
  linkedEntityId: z.string().optional(),
});
