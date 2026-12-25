import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "Mediasoup.publications.transports",
  z.tuple([
    z.strictObject({
      peerId: z.string(),
      rtpCapabilities: z.string(),
    }),
  ]),
);
