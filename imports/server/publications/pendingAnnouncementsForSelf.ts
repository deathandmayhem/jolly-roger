import Announcements from "../../lib/models/Announcements";
import MeteorUsers from "../../lib/models/MeteorUsers";
import PendingAnnouncements from "../../lib/models/PendingAnnouncements";
import pendingAnnouncementsForSelf from "../../lib/publications/pendingAnnouncementsForSelf";
import { loggedIn } from "../access";
import publishJoinedQuery from "../publishJoinedQuery";
import definePublication from "./definePublication";

definePublication(pendingAnnouncementsForSelf, {
  access: loggedIn,
  async run({ user }) {
    await publishJoinedQuery(
      this,
      {
        model: PendingAnnouncements,
        foreignKeys: [
          {
            field: "announcement",
            join: {
              model: Announcements,
              foreignKeys: [
                {
                  field: "createdBy",
                  join: {
                    model: MeteorUsers,
                    projection: { displayName: 1 },
                  },
                },
              ],
            },
          },
        ],
      },
      { user: user._id },
    );
    this.ready();

    return undefined;
  },
});
