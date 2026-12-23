import { check } from "meteor/check";
import ChatNotifications from "../../lib/models/ChatNotifications";
import dismissChatNotifications from "../../methods/dismissChatNotifications";
import defineMethod from "./defineMethod";

defineMethod(dismissChatNotifications, {
  async run({ chatNotificationIds }) {
    check(this.userId, String);

    await ChatNotifications.destroyAsync({
      _id: { $in: chatNotificationIds },
      user: this.userId,
    });
  },
});
