import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "Users.publications.displayNamesForHunt",
  z.tuple([
    z.strictObject({
      huntId: z.string(),
    }),
  ]),
);
