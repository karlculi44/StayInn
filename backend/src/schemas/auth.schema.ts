import { z } from "zod";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import {
  MINIMUM_REGISTRATION_AGE,
  calculateAge,
  parseDateOnly,
} from "../utils/age.js";

const phoneNumberSchema = z
  .string("Phone number is required")
  .trim()
  .transform((value, ctx) => {
    const parsed = parsePhoneNumberFromString(value);

    if (!value.startsWith("+") || !parsed?.isValid()) {
      ctx.addIssue({ code: "custom", message: "Invalid phone number" });
      return z.NEVER;
    }

    return {
      e164: parsed.number,
      countryCode: `+${parsed.countryCallingCode}`,
    };
  });

const birthdateSchema = z
  .string("Birthdate is required")
  .trim()
  .transform((value, ctx) => {
    const date = parseDateOnly(value);

    if (!date) {
      ctx.addIssue({ code: "custom", message: "Invalid birthdate" });
      return z.NEVER;
    }

    if (date.getTime() > Date.now()) {
      ctx.addIssue({
        code: "custom",
        message: "Birthdate cannot be in the future",
      });
      return z.NEVER;
    }

    if (calculateAge(date) < MINIMUM_REGISTRATION_AGE) {
      ctx.addIssue({
        code: "custom",
        message: `You must be at least ${MINIMUM_REGISTRATION_AGE} years old to register`,
      });
      return z.NEVER;
    }

    return date;
  });

export const registerSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required"),
  middleName: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  lastName: z.string().trim().min(1, "Last name is required"),
  birthdate: birthdateSchema,
  phoneNumber: phoneNumberSchema,
  email: z.email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const loginSchema = z.object({
  email: z.email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").optional(),
  middleName: z
    .string()
    .optional()
    .transform((value) => {
      if (typeof value === "undefined") {
        return undefined;
      }

      const trimmedValue = value.trim();
      return trimmedValue.length > 0 ? trimmedValue : null;
    }),
  lastName: z.string().trim().min(1, "Last name is required").optional(),
  birthdate: birthdateSchema.optional(),
  phoneNumber: phoneNumberSchema.optional(),
  email: z
    .string()
    .trim()
    .pipe(z.email("Invalid email address"))
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});
