import MeteorUsers from "../../lib/models/MeteorUsers";
import displayNames from "../../lib/publications/displayNames";
import { loggedIn } from "../access";
import definePublication from "./definePublication";
import republishOnUserChange from "./republishOnUserChange";

definePublication(displayNames, {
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
        { projection: { displayName: 1 } },
      );
    });

    return undefined;
  },
});
