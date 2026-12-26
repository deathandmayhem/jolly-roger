import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "Subscribers.publications.fetch",
  z.tuple([
    z.strictObject({
      puzzleId: z.string(),
    }),
  ]),
);
