import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "ChatMessages.publications.firehosePageStart",
  z.tuple([
    z.strictObject({
      huntId: z.string(),
      before: z.date(),
    }),
  ]),
);
