import z from "zod";
import TypedMethod from "./TypedMethod";

export default new TypedMethod(
  "ChatMessages.methods.edit",
  z.tuple([
    z.strictObject({
      chatMessageId: z.string(),
      content: z.string(),
    }),
  ]),
  z.void(),
);
