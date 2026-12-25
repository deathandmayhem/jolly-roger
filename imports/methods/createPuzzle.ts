import z from "zod";
import GdriveMimeTypes from "../lib/GdriveMimeTypes";
import TypedMethod from "./TypedMethod";

// Everything but huntId is also the request body for the API endpoint.
export const CreatePuzzleArgs = z.strictObject({
  huntId: z.string(),
  title: z.string(),
  url: z.string().optional(),
  tags: z.string().array(),
  expectedAnswerCount: z.number(),
  docType: z.enum(
    Object.keys(GdriveMimeTypes) as (keyof typeof GdriveMimeTypes)[],
  ),
  allowDuplicateUrls: z.boolean().optional(),
  completedWithNoAnswer: z.boolean().optional(),
});

export default new TypedMethod(
  "Puzzles.methods.create",
  z.tuple([CreatePuzzleArgs]),
  z.string(),
);
