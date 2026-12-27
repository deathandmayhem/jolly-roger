import BookmarkNotifications from "../../lib/models/BookmarkNotifications";
import dismissBookmarkNotification from "../../methods/dismissBookmarkNotification";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(dismissBookmarkNotification, {
  access: loggedIn,
  async run({ bookmarkNotificationId }, { user }) {
    await BookmarkNotifications.removeAsync({
      _id: bookmarkNotificationId,
      user: user._id,
    });
  },
});
