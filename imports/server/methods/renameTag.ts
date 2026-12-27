import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import Tags from "../../lib/models/Tags";
import renameTag from "../../methods/renameTag";
import { huntMember, loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(renameTag, {
  async access(maybeUser, { tagId }) {
    const { user } = loggedIn(maybeUser);
    const tag = await Tags.findOneAsync(tagId);
    if (!tag) {
      throw new Meteor.Error(404, `Tag ${tagId} not found`);
    }
    huntMember(user, { huntId: tag.hunt });
  },
  async run({ tagId, name }) {
    Logger.info("Renaming tag", { tag: tagId, name });
    await Tags.updateAsync({ _id: tagId }, { $set: { name } });
  },
});
