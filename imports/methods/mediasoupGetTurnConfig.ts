import z from "zod";
import TypedMethod from "./TypedMethod";

export default new TypedMethod(
  "Mediasoup.methods.getTurnConfig",
  z.tuple([]),
  z
    .object({
      urls: z.string(),
      username: z.string(),
      credential: z.string(),
    })
    .optional(),
);
