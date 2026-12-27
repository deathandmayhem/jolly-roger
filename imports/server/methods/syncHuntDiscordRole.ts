import MeteorUsers from "../../lib/models/MeteorUsers";
import syncHuntDiscordRole from "../../methods/syncHuntDiscordRole";
import { admin } from "../access";
import addUsersToDiscordRole from "../addUsersToDiscordRole";
import defineMethod from "./defineMethod";

defineMethod(syncHuntDiscordRole, {
  access: admin,
  async run({ huntId }) {
    const userIds = (
      await MeteorUsers.find({ hunts: huntId }).fetchAsync()
    ).map((u) => u._id);
    await addUsersToDiscordRole(userIds, huntId, { force: false });
  },
});
