import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "Users.publications.profile",
  z.tuple([
    z.strictObject({
      userId: z.string(),
    }),
  ]),
);
