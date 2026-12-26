import Flags from "../../Flags";
import ChatNotifications from "../../lib/models/ChatNotifications";
import Hunts from "../../lib/models/Hunts";
import MeteorUsers from "../../lib/models/MeteorUsers";
import Puzzles from "../../lib/models/Puzzles";
import chatNotificationsForSelf from "../../lib/publications/chatNotificationsForSelf";
import publishJoinedQuery from "../publishJoinedQuery";
import definePublication from "./definePublication";

definePublication(chatNotificationsForSelf, {
  async run() {
    if (!this.userId) {
      return [];
    }

    if (await Flags.activeAsync("disable.dingwords")) {
      return [];
    }

    await publishJoinedQuery(
      this,
      {
        model: ChatNotifications,
        foreignKeys: [
          {
            field: "hunt",
            join: { model: Hunts },
          },
          {
            field: "puzzle",
            join: { model: Puzzles },
          },
          {
            field: "sender",
            join: {
              model: MeteorUsers,
              projection: { displayName: 1 },
            },
          },
        ],
      },
      { user: this.userId },
    );
    this.ready();

    return undefined;
  },
});
