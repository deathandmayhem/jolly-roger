import FixtureHunt from "../../FixtureHunt";
import MeteorUsers from "../../lib/models/MeteorUsers";
import { addUserToRoles } from "../../lib/permission_stubs";
import createFixtureHunt from "../../methods/createFixtureHunt";
import { admin } from "../access";
import makeFixtureHunt from "../makeFixtureHunt";
import defineMethod from "./defineMethod";

defineMethod(createFixtureHunt, {
  access: admin,
  async run({ user }) {
    await makeFixtureHunt(user._id);

    // Make the creator a member
    await MeteorUsers.updateAsync(user._id, {
      $addToSet: { hunts: FixtureHunt._id },
    });
    // Make the creator hunt_owner/operator
    await addUserToRoles(user._id, FixtureHunt._id, ["hunt_owner", "operator"]);
  },
});
