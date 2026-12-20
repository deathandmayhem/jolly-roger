import { check } from "meteor/check";
import { Meteor } from "meteor/meteor";
import Hunts from "../../lib/models/Hunts";
import MeteorUsers from "../../lib/models/MeteorUsers";
import { userMayUpdateHunt } from "../../lib/permission_stubs";
import destroyHunt from "../../methods/destroyHunt";
import defineMethod from "./defineMethod";

defineMethod(destroyHunt, {
  async run({ huntId }) {
    check(this.userId, String);
    const hunt = await Hunts.findOneAsync(huntId);
    if (!hunt) {
      throw new Meteor.Error(404, "Unknown hunt");
    }
    if (!userMayUpdateHunt(await MeteorUsers.findOneAsync(this.userId), hunt)) {
      throw new Meteor.Error(
        401,
        `User ${this.userId} may not modify hunt ${huntId}`,
      );
    }

    await Hunts.destroyAsync(huntId);
  },
});
