import TypedMethod from "./TypedMethod";

export default new TypedMethod<{ chatNotificationIds: string[] }, void>(
  "ChatNotifications.methods.dismiss",
);
