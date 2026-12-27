import ChatNotifications from "../../lib/models/ChatNotifications";
import dismissChatNotifications from "../../methods/dismissChatNotifications";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(dismissChatNotifications, {
  access: loggedIn,
  async run({ chatNotificationIds }, { user }) {
    await ChatNotifications.destroyAsync({
      _id: { $in: chatNotificationIds },
      user: user._id,
    });
  },
});
