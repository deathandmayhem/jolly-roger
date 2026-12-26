import z from "zod";
import { EditablePuzzle } from "../lib/models/Puzzles";
import TypedMethod from "./TypedMethod";

export default new TypedMethod(
  "Puzzles.methods.update",
  z.tuple([
    z.strictObject({
      puzzleId: z.string(),
      ...EditablePuzzle.shape,
      tags: z.string().array(),
      // We accept this argument since it's provided by the form, but it's not
      // checked here - only during puzzle creation, to avoid duplicates when
      // creating new puzzles.
      allowDuplicateUrls: z.boolean().optional(),
    }),
  ]),
  z.void(),
);
