import { z } from "zod";

/**
 * PATCH /auth/me — partial self-profile update.
 * All fields are optional; the endpoint only persists what is supplied.
 */
export const UpdateProfileSchema = z
  .object({
    firstName: z
      .string()
      .min(1, "First name cannot be empty")
      .max(100)
      .optional(),
    lastName: z
      .string()
      .min(1, "Last name cannot be empty")
      .max(100)
      .optional(),
    phone: z
      .string()
      .regex(/^\+?[0-9\s\-().]{7,20}$/, "Invalid phone number")
      .optional()
      .nullable(),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be in YYYY-MM-DD format")
      .optional()
      .nullable(),
  })
  .strict();

export type UpdateProfileDto = z.infer<typeof UpdateProfileSchema>;
