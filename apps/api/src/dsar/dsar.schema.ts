import { z } from "zod";

export const DsarRequestSchema = z.object({
  type: z.enum(["access", "erasure", "rectification", "objection", "portability"]),
  notes: z.string().max(2000).optional(),
});

export type DsarRequestDto = z.infer<typeof DsarRequestSchema>;
