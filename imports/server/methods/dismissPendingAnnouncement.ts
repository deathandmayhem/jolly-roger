import PendingAnnouncements from "../../lib/models/PendingAnnouncements";
import dismissPendingAnnouncement from "../../methods/dismissPendingAnnouncement";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(dismissPendingAnnouncement, {
  access: loggedIn,
  async run({ pendingAnnouncementId }, { user }) {
    await PendingAnnouncements.removeAsync({
      _id: pendingAnnouncementId,
      user: user._id,
    });
  },
});
