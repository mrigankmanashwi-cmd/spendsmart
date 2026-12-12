import rateLimit from "express-rate-limit";
import { keyByUser } from "../utils/closures.js";

// Rate limiting: LLM calls cost money, so cap them per user.
export const llmLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: keyByUser("llm"),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many AI requests. Try again in a minute." },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts. Try again later." },
});
