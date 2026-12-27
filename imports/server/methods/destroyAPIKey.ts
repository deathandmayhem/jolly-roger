import { Meteor } from "meteor/meteor";
import isAdmin from "../../lib/isAdmin";
import APIKeys from "../../lib/models/APIKeys";
import destroyAPIKey from "../../methods/destroyAPIKey";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(destroyAPIKey, {
  async access(maybeUser, { apiKeyId, forUser }) {
    const { user } = loggedIn(maybeUser);
    if (forUser && !isAdmin(user)) {
      throw new Meteor.Error(
        403,
        "Only server admins can fetch other users' keys",
      );
    }

    const apiKey = await APIKeys.findOneAsync({
      _id: apiKeyId,
      user: forUser ?? user._id,
    });

    if (!apiKey) {
      throw new Meteor.Error(403, `No API key owned by with id ${apiKeyId}`);
    }

    return { user, apiKey };
  },
  async run(_args, { apiKey }) {
    await APIKeys.destroyAsync({ _id: apiKey._id });
  },
});
