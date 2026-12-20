import { check } from "meteor/check";
import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import MeteorUsers from "../../lib/models/MeteorUsers";
import Tags from "../../lib/models/Tags";
import { userIsInHunt } from "../../lib/permission_stubs";
import renameTag from "../../methods/renameTag";
import defineMethod from "./defineMethod";

defineMethod(renameTag, {
  async run({ tagId, name }) {
    check(this.userId, String);
    const user = await MeteorUsers.findOneAsync(this.userId);
    if (!user) {
      throw new Meteor.Error(500, "Logged-in user not found");
    }

    const tag = await Tags.findOneAsync(tagId);
    if (tag) {
      if (!userIsInHunt(user, tag.hunt)) {
        throw new Meteor.Error(
          403,
          `You are not a member of the hunt ${tag.hunt} and thus cannot rename tags in that hunt`,
        );
      }

      Logger.info("Renaming tag", { tag: tagId, name });
      await Tags.updateAsync({ _id: tagId }, { $set: { name } });
    }
  },
});
