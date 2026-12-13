import crypto from "node:crypto";
import type mongoose from "mongoose";
import { connectDB } from "./mongodb";
import { ActivityLog } from "@/models/ActivityLog";

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "tokenhash",
  "secret",
  "apisecret",
  "cloudinary_api_secret",
  "smtp_password",
  "auth_secret",
  "cookie",
  "authorization",
  "verificationtokenhash",
  "resettokenhash",
]);

export function sanitizeAuditPayload(
  value: unknown,
  depth = 0
): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || depth > 5) {
    return undefined;
  }

  const input = value as Record<string, unknown>;
  const sanitized: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(input)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      sanitized[key] = "[REDACTED]";
      continue;
    }

    if (val === undefined) continue;

    if (val === null || typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
      sanitized[key] = val;
    } else if (val instanceof Date) {
      sanitized[key] = val.toISOString();
    } else if (Array.isArray(val)) {
      sanitized[key] = val.slice(0, 50).map((item) =>
        typeof item === "object" && item !== null
          ? sanitizeAuditPayload(item, depth + 1) ?? String(item)
          : item
      );
    } else if (typeof val === "object") {
      if ("toHexString" in val && typeof (val as { toHexString: () => string }).toHexString === "function") {
        sanitized[key] = (val as { toHexString: () => string }).toHexString();
      } else {
        sanitized[key] = sanitizeAuditPayload(val, depth + 1);
      }
    }
  }

  return sanitized;
}

export interface AuditLogInput {
  tripId?: string;
  actorId: string;
  actorNameSnapshot: string;
  actionType: string;
  entityType: string;
  entityId?: string;
  description: string;
  metadata?: Record<string, unknown>;
  previousValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  correlationId?: string;
  session?: mongoose.ClientSession | null;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  await connectDB();

  const doc = {
    tripId: input.tripId || undefined,
    actorId: input.actorId,
    actorNameSnapshot: input.actorNameSnapshot,
    actionType: input.actionType,
    entityType: input.entityType,
    entityId: input.entityId,
    description: input.description,
    metadata: sanitizeAuditPayload(input.metadata),
    previousValues: sanitizeAuditPayload(input.previousValues),
    newValues: sanitizeAuditPayload(input.newValues),
    correlationId: input.correlationId ?? crypto.randomUUID(),
  };

  if (input.session) {
    await ActivityLog.create([doc], { session: input.session });
  } else {
    await ActivityLog.create(doc);
  }
}
