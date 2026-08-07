import { z } from "zod";

export const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  // Login accepts whatever the user happens to have. We cap length at 128 to
  // prevent multi-MB payloads from being fed into argon2.verify — the
  // expected strong-password ceiling from RegisterSchema.
  password: z.string().min(1, "Password is required").max(128, "Password too long"),
  // Controls refresh-token cookie persistence:
  //   true  → Max-Age: 15 days (survives browser restart)
  //   false → Session cookie (cleared when browser closes)
  rememberMe: z.boolean().optional().default(false),
});

export type LoginDto = z.infer<typeof LoginSchema>;
