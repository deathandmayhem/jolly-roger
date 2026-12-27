import Logger from "../../Logger";
import Announcements from "../../lib/models/Announcements";
import MeteorUsers from "../../lib/models/MeteorUsers";
import PendingAnnouncements from "../../lib/models/PendingAnnouncements";
import postAnnouncement from "../../methods/postAnnouncement";
import { huntAction } from "../access";
import GlobalHooks from "../GlobalHooks";
import defineMethod from "./defineMethod";

defineMethod(postAnnouncement, {
  access: huntAction("sendAnnouncements"),
  async run({ huntId, message }) {
    Logger.info("Creating an announcement", { hunt: huntId, message });
    const id = await Announcements.insertAsync({
      hunt: huntId,
      message,
    });

    for await (const user of MeteorUsers.find({ hunts: huntId })) {
      await PendingAnnouncements.insertAsync({
        hunt: huntId,
        announcement: id,
        user: user._id,
      });
    }

    await GlobalHooks.runAnnouncementHooks(id);
  },
});
