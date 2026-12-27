import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import Hunts from "../../lib/models/Hunts";
import MeteorUsers from "../../lib/models/MeteorUsers";
import {
  addUserToRoles,
  huntRolesUserMayAssign,
  ROLES_FOR_HUNT_ROLE,
  removeUserFromRoles,
} from "../../lib/permission_stubs";
import type { DefinedRole } from "../../lib/permissions";
import setHuntRole from "../../methods/setHuntRole";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(setHuntRole, {
  async access(maybeUser, { targetUserId, huntId, role }) {
    const { user } = loggedIn(maybeUser);

    const hunt = await Hunts.findOneAsync(huntId);
    if (!hunt) {
      throw new Meteor.Error(404, "No such hunt");
    }
    const targetUser = await MeteorUsers.findOneAsync(targetUserId);
    if (!targetUser) {
      throw new Meteor.Error(404, "User not found");
    }
    if (user._id === targetUserId) {
      throw new Meteor.Error(400, "Cannot change your own role");
    }

    if (!huntRolesUserMayAssign(user, hunt, targetUser).includes(role)) {
      throw new Meteor.Error(
        401,
        `You may not give this user the ${role} role in this hunt`,
      );
    }
  },
  async run({ targetUserId, huntId, role }) {
    Logger.info("Setting hunt role", {
      user: targetUserId,
      setter: this.userId,
      hunt: huntId,
      role,
    });
    // Add before removing, and only remove what the new level lacks, so that
    // e.g. moving between operator and hunt owner never drops operator.
    const newRoles = ROLES_FOR_HUNT_ROLE[role];
    const allRoles: DefinedRole[] = ["hunt_owner", "operator"];
    const staleRoles = allRoles.filter((r) => !newRoles.includes(r));
    if (newRoles.length > 0) {
      await addUserToRoles(targetUserId, huntId, newRoles);
    }
    if (staleRoles.length > 0) {
      await removeUserFromRoles(targetUserId, huntId, staleRoles);
    }
  },
});
