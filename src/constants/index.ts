export const DEFAULT_TIMEZONE = "Europe/Oslo";
export const DEFAULT_CURRENCY = "NOK";

export const SUPPORTED_CURRENCIES = ["NOK", "SEK", "DKK", "EUR", "USD", "GBP"] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const TRIP_ROLES = ["owner", "admin", "member", "viewer"] as const;
export type TripRole = (typeof TRIP_ROLES)[number];

export const TRIP_STATUSES = [
  "planning",
  "confirmed",
  "ongoing",
  "completed",
  "archived",
] as const;
export type TripStatus = (typeof TRIP_STATUSES)[number];

export const IDEA_CATEGORIES = [
  "food",
  "activities",
  "accommodation",
  "transport",
  "entertainment",
  "equipment",
  "budget",
  "other",
] as const;
export type IdeaCategory = (typeof IDEA_CATEGORIES)[number];

export const IDEA_STATUSES = [
  "proposed",
  "under_discussion",
  "voting",
  "approved",
  "rejected",
  "implemented",
] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];

export const POLL_TYPES = [
  "single_choice",
  "multiple_choice",
  "yes_no",
  "ranked",
] as const;
export type PollType = (typeof POLL_TYPES)[number];

export const DISCUSSION_CATEGORIES = [
  "general",
  "food",
  "shopping",
  "budget",
  "activities",
  "accommodation",
  "transport",
  "other",
] as const;
export type DiscussionCategory = (typeof DISCUSSION_CATEGORIES)[number];

export const MEAL_TYPES = [
  "breakfast",
  "lunch",
  "dinner",
  "snacks",
  "drinks",
] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const MEAL_STATUSES = [
  "suggested",
  "planned",
  "confirmed",
  "prepared",
] as const;
export type MealStatus = (typeof MEAL_STATUSES)[number];

export const DIETARY_LABELS = [
  "vegetarian",
  "vegan",
  "gluten_free",
  "dairy_free",
  "nut_free",
  "other",
] as const;
export type DietaryLabel = (typeof DIETARY_LABELS)[number];

export const SHOPPING_CATEGORIES = [
  "vegetables",
  "fruits",
  "meat",
  "fish",
  "dairy",
  "bakery",
  "drinks",
  "snacks",
  "frozen",
  "household",
  "equipment",
  "other",
] as const;
export type ShoppingCategory = (typeof SHOPPING_CATEGORIES)[number];

export const SHOPPING_STATUSES = [
  "pending",
  "purchased",
  "unavailable",
] as const;
export type ShoppingStatus = (typeof SHOPPING_STATUSES)[number];

export const EXPENSE_CATEGORIES = [
  "food",
  "transport",
  "accommodation",
  "activities",
  "equipment",
  "other",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const SPLIT_METHODS = [
  "equal",
  "custom",
  "percentage",
  "payer_shared",
] as const;
export type SplitMethod = (typeof SPLIT_METHODS)[number];

export const EXPENSE_SCOPES = ["shared_pool", "personal", "specific"] as const;
export type ExpenseScope = (typeof EXPENSE_SCOPES)[number];

export const TASK_STATUSES = [
  "todo",
  "in_progress",
  "completed",
  "cancelled",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_CATEGORIES = [
  "general",
  "packing",
  "cleaning",
  "cooking",
  "shopping",
  "transport",
  "booking",
  "other",
] as const;
export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export const FILE_CATEGORIES = [
  "receipt",
  "document",
  "meal",
  "idea",
  "discussion",
  "cover",
  "avatar",
  "other",
] as const;
export type FileCategory = (typeof FILE_CATEGORIES)[number];

export const NOTIFICATION_TYPES = [
  "trip_invite",
  "mention",
  "idea_created",
  "poll_created",
  "poll_closing",
  "meal_suggested",
  "task_assigned",
  "shopping_assigned",
  "expense_submitted",
  "discussion_reply",
  "trip_announcement",
  "settlement_recorded",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const ALLOWED_UPLOAD_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
] as const;

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
