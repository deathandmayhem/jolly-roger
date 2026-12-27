import BookmarkNotifications from "../../lib/models/BookmarkNotifications";
import Hunts from "../../lib/models/Hunts";
import Puzzles from "../../lib/models/Puzzles";
import bookmarkNotificationsForSelf from "../../lib/publications/bookmarkNotificationsForSelf";
import { loggedIn } from "../access";
import publishJoinedQuery from "../publishJoinedQuery";
import definePublication from "./definePublication";

definePublication(bookmarkNotificationsForSelf, {
  access: loggedIn,
  async run({ user }) {
    await publishJoinedQuery(
      this,
      {
        model: BookmarkNotifications,
        foreignKeys: [
          {
            field: "puzzle",
            join: { model: Puzzles, allowDeleted: true },
          },
          {
            field: "hunt",
            join: { model: Hunts },
          },
        ],
      },
      { user: user._id },
    );
    this.ready();

    return undefined;
  },
});
