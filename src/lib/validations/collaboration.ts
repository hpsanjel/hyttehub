import { z } from "zod";
import {
  DISCUSSION_CATEGORIES,
  IDEA_CATEGORIES,
  IDEA_STATUSES,
  POLL_TYPES,
} from "@/constants";

export const ideaSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(180),
  description: z.string().trim().max(5000).default(""),
  category: z.enum(IDEA_CATEGORIES).default("other"),
  status: z.enum(IDEA_STATUSES).default("proposed"),
  imageUrl: z.string().url().optional().or(z.literal("")),
  imagePublicId: z.string().optional(),
});

export const pollCreateSchema = z.object({
  title: z.string().trim().min(2, "Poll title is required").max(200),
  description: z.string().trim().max(2000).default(""),
  pollType: z.enum(POLL_TYPES).default("single_choice"),
  options: z
    .array(z.string().trim().min(1, "Option cannot be empty").max(200))
    .min(2, "At least 2 options are required")
    .max(20, "Maximum 20 options allowed"),
  startsAt: z.string().optional(),
  closesAt: z.string().optional(),
  anonymous: z.boolean().default(false),
  allowVoteChanges: z.boolean().default(true),
  allowMultiple: z.boolean().default(false),
  maxSelections: z.coerce.number().int().min(1).max(20).default(1),
  visibility: z.enum(["public", "after_vote", "after_close"]).default("public"),
});

export const pollVoteSchema = z.object({
  pollId: z.string().min(1),
  selectedOptionIds: z.array(z.string().min(1)).default([]),
  rankedOptionIds: z.array(z.string().min(1)).default([]),
});

export const discussionCreateSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(200),
  content: z.string().trim().min(2, "Content is required").max(10000),
  category: z.enum(DISCUSSION_CATEGORIES).default("general"),
  imageUrl: z.string().url().optional().or(z.literal("")),
  imagePublicId: z.string().optional(),
});

export const commentSchema = z.object({
  targetType: z.enum(["idea", "discussion", "meal", "task"]),
  targetId: z.string().min(1),
  parentCommentId: z.string().optional(),
  content: z.string().trim().min(1, "Comment cannot be empty").max(4000),
  imageUrl: z.string().url().optional().or(z.literal("")),
  imagePublicId: z.string().optional(),
});
