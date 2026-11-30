import { z } from "zod";
import { updateProfileSchema } from "./auth.schema.js";

export const updateUserRoleSchema = z.object({
  role: z.enum(["ADMIN", "GUEST"]),
});

export const createUserSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: z.string().trim().min(1, "Last name is required"),
  email: z.email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["ADMIN", "GUEST"]),
});

export const updateUserSchema = updateProfileSchema.extend({
  role: z.enum(["ADMIN", "GUEST"]).optional(),
  password: z.string().min(8, "Password must be at least 8 characters").optional(),
});
