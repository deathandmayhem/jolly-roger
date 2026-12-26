import MeteorUsers from "../../lib/models/MeteorUsers";
import displayNames from "../../lib/publications/displayNames";
import definePublication from "./definePublication";
import republishOnUserChange from "./republishOnUserChange";

definePublication(displayNames, {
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
        { projection: { displayName: 1 } },
      );
    });

    return undefined;
  },
});
