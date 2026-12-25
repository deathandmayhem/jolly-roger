import z from "zod";
import { FirehoseSearchTerm } from "../firehoseSearch";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "ChatMessages.publications.forFirehose",
  z.tuple([
    z.strictObject({
      huntId: z.string(),
      since: z.date(),
      before: z.date().optional(),
      search: FirehoseSearchTerm.array().default([]),
    }),
  ]),
);
