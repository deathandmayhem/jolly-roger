import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "subscribers.fetch",
  z.tuple([
    z.strictObject({
      puzzleId: z.string(),
    }),
  ]),
);
