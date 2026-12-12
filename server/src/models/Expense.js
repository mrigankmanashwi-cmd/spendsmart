import mongoose from "mongoose";

export const CATEGORIES = ["food", "travel", "shopping", "bills", "entertainment", "health", "other"];

// Schema modeling: each expense REFERENCES its owner (one user -> many expenses).
// Referencing (not embedding) because expenses grow unbounded and are queried on their own.
const expenseSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    category: { type: String, enum: CATEGORIES, default: "other" },
    note: { type: String, default: "", trim: true },
    date: { type: Date, default: Date.now },
    source: { type: String, enum: ["manual", "llm"], default: "manual" },
  },
  { timestamps: true }
);

// Compound index speeds up "my expenses in a date range" and summaries.
expenseSchema.index({ user: 1, date: -1 });

export default mongoose.model("Expense", expenseSchema);
