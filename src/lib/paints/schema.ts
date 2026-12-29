import { z } from "zod";
import { PAINT_TYPES } from "./types";

/**
 * Zod schema for a single paint record in `data/paints/*.json`.
 * Used by the data validation script and can be reused at load time.
 */
const paintSchema = z.object({
  id: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/, "id must be a lowercase slug (a-z, 0-9, -)"),
  name: z.string().min(1),
  brand: z.string().min(1),
  range: z.string().min(1),
  ranges: z.array(z.string().min(1)).optional(),
  type: z.enum(PAINT_TYPES),
  hex: z.string().regex(/^#[0-9A-F]{6}$/, "hex must be uppercase #RRGGBB"),
  code: z.string().min(1).nullable().optional(),
  /** The code before the brand renumbered it. */
  oldCode: z.string().min(1).optional(),
  discontinued: z.boolean(),
  /**
   * Whether the paint has a metallic finish — the only metallic marker, since
   * `type` says what a paint does. Absent is treated as false.
   */
  metallic: z.boolean().optional(),
});

export const paintsFileSchema = z.array(paintSchema);
