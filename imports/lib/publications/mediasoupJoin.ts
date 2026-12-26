import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "Mediasoup.publications.join",
  z.tuple([
    z.strictObject({
      huntId: z.string(),
      callId: z.string(),
      tabId: z.string(),
    }),
  ]),
);
