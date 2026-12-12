import { AppError } from "../utils/AppError.js";

// Middleware #3: request body validation with a Zod schema.
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const msg = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    return next(new AppError(400, msg));
  }
  req.body = result.data;
  next();
};
