import { z } from "zod";

// The parts that many answers have in common. A strict object: a field that is not written down here fails the test that
// got it (checkAnswers.ts), so the documentation always names every field.
export const idField = z.string().meta({ example: "6720b1b2c3d4e5f601234568" });
export const dateField = z.iso.datetime().meta({ example: "2026-10-27T03:05:00.000Z" });

// A saved document as the API sends it. version: how often it was changed (core/db/version.ts).
export const document = <Shape extends z.ZodRawShape>(shape: Shape) =>
  z.strictObject({ _id: idField, ...shape, version: z.number().int().meta({ example: 0 }), createdAt: dateField, updatedAt: dateField });

export const deleted = z.strictObject({ _id: idField });

const notAfter = "Not in an answer to `after`";
export const paged = z.strictObject({
  page: z.number().int().optional().meta({ description: notAfter, example: 1 }),
  limit: z.number().int().meta({ example: 20 }),
  total: z.number().int().optional().meta({ description: notAfter, example: 45 }),
  totalPages: z.number().int().optional().meta({ description: notAfter, example: 3 }),
  next: z.string().nullable().optional().meta({
    description: "Only in an answer to `after`: what to send as `after` for the next page, or null when this was the last one",
    example: "WyItZGF0ZSwtY3JlYXRlZEF0LC1faWQiXQ",
  }),
});
