import { check } from "meteor/check";
import ChatNotifications from "../../lib/models/ChatNotifications";
import dismissChatNotifications from "../../methods/dismissChatNotifications";
import defineMethod from "./defineMethod";

defineMethod(dismissChatNotifications, {
  validate(arg) {
    check(arg, { chatNotificationIds: [String] });

    return arg;
  },

  async run({ chatNotificationIds }) {
    check(this.userId, String);

    await ChatNotifications.removeAsync({
      _id: { $in: chatNotificationIds },
      user: this.userId,
    });
  },
});
