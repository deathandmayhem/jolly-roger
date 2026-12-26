import z from "zod";
import TypedPublication from "./TypedPublication";

export default new TypedPublication(
  "Mediasoup.publications.producer",
  z.tuple([
    z.strictObject({
      transportId: z.string(),
      trackId: z.string(),
      kind: z.enum(["audio", "video"]),
      rtpParameters: z.string(),
      paused: z.boolean(),
    }),
  ]),
);
