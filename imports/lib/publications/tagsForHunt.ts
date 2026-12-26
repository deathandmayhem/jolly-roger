import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "Tags.publications.forHunt",
  z.tuple([z.strictObject({ huntId: z.string() })]),
);
