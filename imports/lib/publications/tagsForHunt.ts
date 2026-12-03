import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "tagsForHunt",
  z.tuple([z.strictObject({ huntId: z.string() })]),
);
