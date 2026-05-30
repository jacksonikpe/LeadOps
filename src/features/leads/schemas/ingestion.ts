import { z } from "zod";

export const ingestionPayloadSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  email: z.string().email().optional(),
  message: z.string().min(1).max(5000),
  source: z.string().max(100).optional(),
});

export type IngestionPayload = z.infer<typeof ingestionPayloadSchema>;
