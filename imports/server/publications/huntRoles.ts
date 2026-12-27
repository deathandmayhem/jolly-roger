import { GLOBAL_SCOPE } from "../../lib/isAdmin";
import MeteorUsers from "../../lib/models/MeteorUsers";
import { userHasEffectiveRoleForHunt } from "../../lib/permission_stubs";
import huntRoles from "../../lib/publications/huntRoles";
import { loggedIn } from "../access";
import definePublication from "./definePublication";
import republishOnUserChange from "./republishOnUserChange";

definePublication(huntRoles, {
  // run checks hunt membership itself, because users can join the hunt while
  // they're subscribed
  access: loggedIn,
  async run({ huntId }) {
    await republishOnUserChange(this, ["hunts", "roles"], (u) => {
      // Publish roles to all hunt members, so everyone can see who the
      // operators and hunt owners are.
      if (!userHasEffectiveRoleForHunt(u, huntId, "member")) {
        return undefined;
      }

      return MeteorUsers.find(
        { hunts: huntId },
        {
          projection: {
            // Specifying sub-fields here is allowed, but will conflict with any other
            // concurrent publications for the same top-level field (roles). This
            // should be fine so long as we don't try to subscribe to huntRoles for
            // multiple hunts simultaneously.
            [`roles.${GLOBAL_SCOPE}`]: 1,
            [`roles.${huntId}`]: 1,
          },
        },
      );
    });
  },
});
