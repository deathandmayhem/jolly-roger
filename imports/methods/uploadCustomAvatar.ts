import z from "zod";
import TypedMethod from "./TypedMethod";

export default new TypedMethod(
  "Users.methods.uploadCustomAvatar",
  z.tuple([
    z.strictObject({
      data: z.custom<Uint8Array>((x) => x instanceof Uint8Array),
      mimeType: z.literal("image/jpeg"),
    }),
  ]),
  z.object({ customAvatar: z.string() }),
);
