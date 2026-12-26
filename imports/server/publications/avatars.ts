import MeteorUsers from "../../lib/models/MeteorUsers";
import avatars from "../../lib/publications/avatars";
import definePublication from "./definePublication";
import republishOnUserChange from "./republishOnUserChange";

definePublication(avatars, {
  async run({ huntId }) {
    if (!this.userId) {
      return [];
    }

    await republishOnUserChange(this, ["hunts"], (u) => {
      if (!u.hunts?.includes(huntId)) {
        return undefined;
      }

      return MeteorUsers.find(
        { hunts: huntId },
        { projection: { discordAccount: 1, customAvatar: 1 } },
      );
    });

    return undefined;
  },
});
