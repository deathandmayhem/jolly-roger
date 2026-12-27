import { Meteor } from "meteor/meteor";
import Hunts from "../../lib/models/Hunts";
import { userMayUpdateHunt } from "../../lib/permission_stubs";
import undestroyHunt from "../../methods/undestroyHunt";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(undestroyHunt, {
  async access(maybeUser, { huntId }) {
    const { user } = loggedIn(maybeUser);
    const hunt = await Hunts.findOneAllowingDeletedAsync(huntId);
    if (!hunt) {
      throw new Meteor.Error(404, "Unknown hunt");
    }
    if (!userMayUpdateHunt(user, hunt)) {
      throw new Meteor.Error(
        401,
        `User ${user._id} may not modify hunt ${huntId}`,
      );
    }
    return { user, hunt };
  },
  async run({ huntId }) {
    await Hunts.undestroyAsync(huntId);
  },
});
