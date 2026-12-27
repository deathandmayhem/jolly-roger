import MeteorUsers from "../../lib/models/MeteorUsers";
import unlinkUserDiscordAccount from "../../methods/unlinkUserDiscordAccount";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(unlinkUserDiscordAccount, {
  access: loggedIn,
  async run({ user }) {
    // TODO: tell Discord to revoke the token?

    // Remove token (secret) from the user object in the database.
    await MeteorUsers.updateAsync(user._id, {
      $unset: { "services.discord": "" },
    });

    // Remove display name from user's profile object.
    await MeteorUsers.updateAsync(user._id, {
      $unset: { discordAccount: 1 },
    });
  },
});
