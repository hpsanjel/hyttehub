import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  DEFAULT_CURRENCY,
  EXPENSE_CATEGORIES,
  EXPENSE_SCOPES,
  SPLIT_METHODS,
  SUPPORTED_CURRENCIES,
  type ExpenseCategory,
  type ExpenseScope,
  type SplitMethod,
  type SupportedCurrency,
} from "@/constants";

export interface IExpense extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  amountMinor: number;
  currency: SupportedCurrency;
  paidBy: mongoose.Types.ObjectId;
  expenseDate: Date; // Date-only UTC midnight
  category: ExpenseCategory;
  expenseScope: ExpenseScope;
  splitMethod: SplitMethod;
  receiptFileId?: mongoose.Types.ObjectId;
  receiptUrl?: string;
  notes: string;
  linkedShoppingItemIds: mongoose.Types.ObjectId[];
  linkedMealIds: mongoose.Types.ObjectId[];
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseSchema = new Schema<IExpense>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    amountMinor: { type: Number, required: true, min: 1 },
    currency: {
      type: String,
      enum: SUPPORTED_CURRENCIES,
      default: DEFAULT_CURRENCY,
      required: true,
    },
    paidBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    expenseDate: { type: Date, required: true },
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      default: "other",
      required: true,
    },
    expenseScope: {
      type: String,
      enum: EXPENSE_SCOPES,
      default: "shared_pool",
      required: true,
    },
    splitMethod: {
      type: String,
      enum: SPLIT_METHODS,
      default: "equal",
      required: true,
    },
    receiptFileId: { type: Schema.Types.ObjectId, ref: "File" },
    receiptUrl: { type: String, trim: true },
    notes: { type: String, default: "", trim: true, maxlength: 2000 },
    linkedShoppingItemIds: [{ type: Schema.Types.ObjectId, ref: "ShoppingItem" }],
    linkedMealIds: [{ type: Schema.Types.ObjectId, ref: "Meal" }],
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

ExpenseSchema.index({ tripId: 1, expenseDate: -1 });
ExpenseSchema.index({ tripId: 1, paidBy: 1 });
ExpenseSchema.index({ tripId: 1, category: 1 });

export const Expense: Model<IExpense> =
  mongoose.models.Expense || mongoose.model<IExpense>("Expense", ExpenseSchema);
