import z from "zod";
import TypedMethod from "./TypedMethod";

export default new TypedMethod(
  "ChatMessages.methods.delete",
  z.tuple([
    z.strictObject({
      chatMessageId: z.string(),
    }),
  ]),
  z.void(),
);
