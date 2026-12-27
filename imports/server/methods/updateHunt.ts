import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import type { HuntType } from "../../lib/models/Hunts";
import Hunts, { EditableHunt } from "../../lib/models/Hunts";
import MeteorUsers from "../../lib/models/MeteorUsers";
import updateHunt from "../../methods/updateHunt";
import { huntOwner } from "../access";
import addUsersToDiscordRole from "../addUsersToDiscordRole";
import { ensureHuntFolder, huntFolderName, renameDocument } from "../gdrive";
import defineMethod from "./defineMethod";

defineMethod(updateHunt, {
  access: huntOwner,
  async run({ huntId, value }, { hunt: oldHunt }) {
    Logger.info("Updating hunt settings", { hunt: huntId, ...value });

    // $set will not remove keys from a document.  For that, we must specify
    // $unset on the appropriate key(s).  Split out which keys we must set and
    // unset to achieve the desired final state.
    const toSet: { [key in keyof HuntType]?: any } = {};
    const toUnset: { [key in keyof HuntType]?: "" } = {};
    Object.keys(EditableHunt.shape).forEach((key: string) => {
      const typedKey = key as keyof typeof EditableHunt.shape;
      if (value[typedKey] === undefined) {
        toUnset[typedKey] = "";
      } else {
        toSet[typedKey] = value[typedKey];
      }
    });

    await Hunts.updateAsync(
      { _id: huntId },
      {
        $set: toSet,
        $unset: toUnset,
      },
    );

    Meteor.defer(() => {
      (async () => {
        // Sync discord roles
        const userIds = (
          await MeteorUsers.find({ hunts: huntId }).fetchAsync()
        ).map((u) => u._id);
        await addUsersToDiscordRole(userIds, huntId, { force: false });

        if (oldHunt.name !== value.name) {
          const folderId = await ensureHuntFolder({
            _id: huntId,
            name: value.name,
          });
          await renameDocument(folderId, await huntFolderName(value.name));
        }
      })().catch((error) => {
        Logger.error("Error syncing updated hunt", { hunt: huntId, error });
      });
    });
  },
});
