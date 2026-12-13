import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
} from "@/constants";

export interface ITask extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  assignedTo?: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  dueDate?: Date;
  priority: TaskPriority;
  status: TaskStatus;
  category: TaskCategory;
  isPackingItem: boolean;
  packed: boolean;
  quantity?: number;
  linkedMealId?: mongoose.Types.ObjectId;
  linkedShoppingItemId?: mongoose.Types.ObjectId;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const TaskSchema = new Schema<ITask>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: "", trim: true, maxlength: 3000 },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    dueDate: { type: Date },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: "medium",
      required: true,
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: "todo",
      required: true,
    },
    category: {
      type: String,
      enum: TASK_CATEGORIES,
      default: "general",
      required: true,
    },
    isPackingItem: { type: Boolean, default: false },
    packed: { type: Boolean, default: false },
    quantity: { type: Number, default: 1, min: 1 },
    linkedMealId: { type: Schema.Types.ObjectId, ref: "Meal" },
    linkedShoppingItemId: { type: Schema.Types.ObjectId, ref: "ShoppingItem" },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

TaskSchema.index({ tripId: 1, isPackingItem: 1, status: 1 });
TaskSchema.index({ tripId: 1, assignedTo: 1 });
TaskSchema.index({ tripId: 1, dueDate: 1 });

export const Task: Model<ITask> =
  mongoose.models.Task || mongoose.model<ITask>("Task", TaskSchema);
