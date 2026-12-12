import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import User from "../models/User.js";
import { config } from "../config.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { AppError, asyncHandler } from "../utils/AppError.js";

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6, "must be at least 6 characters"),
});
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

const signToken = (user) => jwt.sign({ sub: user._id.toString() }, config.jwtSecret, { expiresIn: "7d" });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email });

router.post("/register", authLimiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const passwordHash = await bcrypt.hash(password, 10); // Password hashing
  const user = await User.create({ name, email, passwordHash }); // duplicate email -> 409 via error handler
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

router.post("/login", authLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  const ok = user && (await bcrypt.compare(req.body.password, user.passwordHash));
  if (!ok) throw new AppError(401, "Invalid email or password"); // same message for both cases
  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.get("/me", requireAuth, asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new AppError(401, "User no longer exists");
  res.json({ user: publicUser(user) });
}));

export default router;
