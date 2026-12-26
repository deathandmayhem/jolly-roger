import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "subscribers.inc",
  z.tuple([
    z.strictObject({
      puzzleId: z.string(),
    }),
  ]),
);
