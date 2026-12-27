import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "Mediasoup.publications.metadata",
  z.tuple([
    z.strictObject({
      callId: z.string(),
    }),
  ]),
);
