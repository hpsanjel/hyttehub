import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IActivityLog extends Document {
  _id: mongoose.Types.ObjectId;
  tripId?: mongoose.Types.ObjectId;
  actorId: mongoose.Types.ObjectId;
  actorNameSnapshot: string;
  actionType: string;
  entityType: string;
  entityId?: string;
  description: string;
  metadata?: Record<string, unknown>;
  previousValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  correlationId?: string;
  createdAt: Date;
}

const ActivityLogSchema = new Schema<IActivityLog>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", index: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actorNameSnapshot: { type: String, required: true, trim: true, maxlength: 120 },
    actionType: { type: String, required: true, trim: true, maxlength: 80 },
    entityType: { type: String, required: true, trim: true, maxlength: 80 },
    entityId: { type: String, trim: true },
    description: { type: String, required: true, trim: true, maxlength: 600 },
    metadata: { type: Schema.Types.Mixed },
    previousValues: { type: Schema.Types.Mixed },
    newValues: { type: Schema.Types.Mixed },
    correlationId: { type: String, trim: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Append-only enforcement at application layer + helpful query indexes
ActivityLogSchema.index({ tripId: 1, createdAt: -1 });
ActivityLogSchema.index({ tripId: 1, actorId: 1, createdAt: -1 });
ActivityLogSchema.index({ tripId: 1, actionType: 1, createdAt: -1 });

export const ActivityLog: Model<IActivityLog> =
  mongoose.models.ActivityLog ||
  mongoose.model<IActivityLog>("ActivityLog", ActivityLogSchema);
