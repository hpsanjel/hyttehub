import { z } from "zod";
import {
  DEFAULT_CURRENCY,
  SUPPORTED_CURRENCIES,
  TRIP_ROLES,
  TRIP_STATUSES,
} from "@/constants";

export const tripCreateSchema = z
  .object({
    name: z.string().trim().min(2, "Trip name is required").max(140),
    destination: z.string().trim().min(2, "Destination is required").max(140),
    description: z.string().trim().max(4000).default(""),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Start date is required"),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "End date is required"),
    location: z.string().trim().max(200).default(""),
    address: z.string().trim().max(300).default(""),
    estimatedBudget: z.string().trim().default("0"),
    currency: z.enum(SUPPORTED_CURRENCIES).default(DEFAULT_CURRENCY),
    coverImageUrl: z.string().url().optional().or(z.literal("")),
    coverImagePublicId: z.string().optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export const tripUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(140),
    destination: z.string().trim().min(2).max(140),
    description: z.string().trim().max(4000).default(""),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    location: z.string().trim().max(200).default(""),
    address: z.string().trim().max(300).default(""),
    estimatedBudget: z.string().trim().default("0"),
    currency: z.enum(SUPPORTED_CURRENCIES).default(DEFAULT_CURRENCY),
    status: z.enum(TRIP_STATUSES).default("planning"),
    coverImageUrl: z.string().url().optional().or(z.literal("")),
    coverImagePublicId: z.string().optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  });

export const inviteMemberSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  role: z.enum(TRIP_ROLES).default("member"),
});

export const updateMemberRoleSchema = z.object({
  memberUserId: z.string().min(1),
  role: z.enum(TRIP_ROLES),
});

export const shareInviteConfigSchema = z.object({
  enabled: z.boolean().optional(),
  role: z.enum(["member", "viewer"]).optional(),
  regenerate: z.boolean().optional(),
});
