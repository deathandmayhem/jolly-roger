import MeteorUsers from "../../lib/models/MeteorUsers";
import avatars from "../../lib/publications/avatars";
import { loggedIn } from "../access";
import definePublication from "./definePublication";
import republishOnUserChange from "./republishOnUserChange";

definePublication(avatars, {
  // run checks hunt membership itself, because users can join the hunt while
  // they're subscribed
  access: loggedIn,
  async run({ huntId }) {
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
