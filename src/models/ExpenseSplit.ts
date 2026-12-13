import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IExpenseSplit extends Document {
  _id: mongoose.Types.ObjectId;
  tripId: mongoose.Types.ObjectId;
  expenseId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  amountMinor: number;
  percentage?: number;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseSplitSchema = new Schema<IExpenseSplit>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: "Trip", required: true },
    expenseId: { type: Schema.Types.ObjectId, ref: "Expense", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    amountMinor: { type: Number, required: true, min: 0 },
    percentage: { type: Number, min: 0, max: 100 },
  },
  { timestamps: true }
);

ExpenseSplitSchema.index({ expenseId: 1, userId: 1 }, { unique: true });
ExpenseSplitSchema.index({ tripId: 1, userId: 1 });

export const ExpenseSplit: Model<IExpenseSplit> =
  mongoose.models.ExpenseSplit ||
  mongoose.model<IExpenseSplit>("ExpenseSplit", ExpenseSplitSchema);
