import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import Expense, { CATEGORIES } from "../models/Expense.js";
import LlmUsage from "../models/LlmUsage.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { llmLimiter } from "../middleware/rateLimit.js";
import { AppError, asyncHandler } from "../utils/AppError.js";
import { parseExpenseText, chatAboutExpenses } from "../services/llm.js";

const router = Router();
router.use(requireAuth); // every route below needs a valid JWT

const expenseSchema = z.object({
  amount: z.coerce.number().positive("must be greater than 0"),
  category: z.enum(CATEGORIES).default("other"),
  note: z.string().max(200).default(""),
  date: z.coerce.date().optional(),
});
const parseSchema = z.object({ text: z.string().min(3).max(300) });
const chatSchema = z.object({ question: z.string().min(2).max(300) });

// ---- RESTful CRUD ----
// GET /api/expenses?month=2025-03&category=food
router.get("/", asyncHandler(async (req, res) => {
  const filter = { user: req.user.id };
  if (req.query.category && CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
  if (/^\d{4}-\d{2}$/.test(req.query.month || "")) {
    const [y, m] = req.query.month.split("-").map(Number);
    filter.date = { $gte: new Date(Date.UTC(y, m - 1, 1)), $lt: new Date(Date.UTC(y, m, 1)) };
  }
  const expenses = await Expense.find(filter).sort({ date: -1 });
  res.json({ expenses });
}));

router.post("/", validate(expenseSchema), asyncHandler(async (req, res) => {
  const expense = await Expense.create({ ...req.body, user: req.user.id });
  res.status(201).json({ expense });
}));

router.put("/:id", validate(expenseSchema), asyncHandler(async (req, res) => {
  // Filtering by user too means you can't edit someone else's expense (returns 404, not 403, to avoid leaking existence).
  const expense = await Expense.findOneAndUpdate({ _id: req.params.id, user: req.user.id }, req.body, { new: true });
  if (!expense) throw new AppError(404, "Expense not found");
  res.json({ expense });
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const expense = await Expense.findOneAndDelete({ _id: req.params.id, user: req.user.id });
  if (!expense) throw new AppError(404, "Expense not found");
  res.status(204).end();
}));

// ---- AI endpoints ----
router.post("/parse", llmLimiter, validate(parseSchema), asyncHandler(async (req, res) => {
  const parsed = await parseExpenseText(req.body.text, req.user.id);
  const expense = await Expense.create({
    user: req.user.id,
    amount: parsed.amount,
    category: parsed.category,
    note: parsed.note,
    date: new Date(parsed.date),
    source: "llm",
  });
  res.status(201).json({ expense });
}));

router.post("/chat", llmLimiter, validate(chatSchema), asyncHandler(async (req, res) => {
  const answer = await chatAboutExpenses(req.body.question, req.user.id);
  res.json({ answer });
}));

// ---- Aggregation: monthly summary + token usage ----
router.get("/summary", asyncHandler(async (req, res) => {
  const month = /^\d{4}-\d{2}$/.test(req.query.month || "") ? req.query.month : new Date().toISOString().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const byCategory = await Expense.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(req.user.id), date: { $gte: new Date(Date.UTC(y, m - 1, 1)), $lt: new Date(Date.UTC(y, m, 1)) } } },
    { $group: { _id: "$category", total: { $sum: "$amount" }, count: { $sum: 1 } } },
    { $sort: { total: -1 } },
  ]);
  const total = byCategory.reduce((s, r) => s + r.total, 0);
  res.json({ month, total, byCategory: byCategory.map((r) => ({ category: r._id, total: r.total, count: r.count })) });
}));

router.get("/usage", asyncHandler(async (req, res) => {
  const [row] = await LlmUsage.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(req.user.id) } },
    { $group: { _id: null, calls: { $sum: 1 }, promptTokens: { $sum: "$promptTokens" }, completionTokens: { $sum: "$completionTokens" }, totalTokens: { $sum: "$totalTokens" } } },
  ]);
  res.json({ usage: row || { calls: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 } });
}));

export default router;
