import { check } from "meteor/check";
import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import Hunts from "../../lib/models/Hunts";
import MeteorUsers from "../../lib/models/MeteorUsers";
import { addUserToRoles, checkAdmin } from "../../lib/permission_stubs";
import createHunt from "../../methods/createHunt";
import addUsersToDiscordRole from "../addUsersToDiscordRole";
import { ensureHuntFolder } from "../gdrive";
import getOrCreateTagByName from "../getOrCreateTagByName";
import defineMethod from "./defineMethod";

const DEFAULT_TAGS = [
  "is:meta",
  "is:metameta",
  "is:runaround",
  "priority:high",
  "priority:low",
  "type:crossword",
  "type:duck-konundrum",
  "group:events",
  "needs:extraction",
  "needs:onsite",
];

defineMethod(createHunt, {
  async run(arg) {
    check(this.userId, String);
    checkAdmin(await MeteorUsers.findOneAsync(this.userId));

    Logger.info("Creating a new hunt", arg);

    const huntId = await Hunts.insertAsync(arg);
    // Make the creator a member
    await MeteorUsers.updateAsync(this.userId, {
      $addToSet: { hunts: huntId },
    });
    // Make the creator hunt_owner/operator
    await addUserToRoles(this.userId, huntId, ["hunt_owner", "operator"]);

    for (const tag of DEFAULT_TAGS) {
      await getOrCreateTagByName(huntId, tag);
    }

    Meteor.defer(() => {
      (async () => {
        // Sync discord roles
        const userIds = (
          await MeteorUsers.find({ hunts: huntId }).fetchAsync()
        ).map((u) => u._id);
        await addUsersToDiscordRole(userIds, huntId);
        await ensureHuntFolder({ _id: huntId, name: arg.name });
      })().catch((error) => {
        Logger.error("Error setting up new hunt", { hunt: huntId, error });
      });
    });

    return huntId;
  },
});
