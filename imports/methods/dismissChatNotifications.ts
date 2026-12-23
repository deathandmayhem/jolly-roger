import z from "zod";
import TypedMethod from "./TypedMethod";

export default new TypedMethod(
  "ChatNotifications.methods.dismiss",
  z.tuple([
    z.strictObject({
      chatNotificationIds: z.string().array(),
    }),
  ]),
  z.void(),
);
