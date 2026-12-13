import { z } from "zod";
import {
  DEFAULT_CURRENCY,
  EXPENSE_CATEGORIES,
  EXPENSE_SCOPES,
  SPLIT_METHODS,
  SUPPORTED_CURRENCIES,
} from "@/constants";

export const expenseCreateSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(180),
  description: z.string().trim().max(2000).default(""),
  amount: z.string().trim().min(1, "Amount is required"),
  currency: z.enum(SUPPORTED_CURRENCIES).default(DEFAULT_CURRENCY),
  paidBy: z.string().min(1, "Payer is required"),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expense date is required"),
  category: z.enum(EXPENSE_CATEGORIES).default("other"),
  expenseScope: z.enum(EXPENSE_SCOPES).optional(),
  splitMethod: z.enum(SPLIT_METHODS).default("equal"),
  participantIds: z.array(z.string().min(1)).default([]),
  customSplits: z
    .array(
      z.object({
        userId: z.string().min(1),
        amount: z.string().trim().default("0"),
      })
    )
    .optional(),
  percentageSplits: z
    .array(
      z.object({
        userId: z.string().min(1),
        percentage: z.coerce.number().min(0).max(100),
      })
    )
    .optional(),
  receiptFileId: z.string().optional().or(z.literal("")),
  receiptUrl: z.string().url().optional().or(z.literal("")),
  notes: z.string().trim().max(2000).default(""),
  linkedShoppingItemIds: z.array(z.string()).default([]),
  linkedMealIds: z.array(z.string()).default([]),
});

export const updatePoolMembersSchema = z.object({
  includedMemberIds: z
    .array(z.string().min(1))
    .min(1, "Select at least one member to split shared expenses"),
});

export const updateExpenseScopeSchema = z.object({
  expenseScope: z.enum(["shared_pool", "personal"]),
});

export const settlementCreateSchema = z.object({
  fromUserId: z.string().min(1, "Sender is required"),
  toUserId: z.string().min(1, "Recipient is required"),
  amount: z.string().trim().min(1, "Amount is required"),
  currency: z.enum(SUPPORTED_CURRENCIES).default(DEFAULT_CURRENCY),
  note: z.string().trim().max(500).default(""),
  settledAt: z.string().optional(),
});
