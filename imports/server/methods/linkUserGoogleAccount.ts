import { Meteor } from "meteor/meteor";
import { z } from "zod";
import Flags from "../../Flags";
import Logger from "../../Logger";
import MeteorUsers from "../../lib/models/MeteorUsers";
import linkUserGoogleAccount from "../../methods/linkUserGoogleAccount";
import { loggedIn } from "../access";
import { ensureHuntFolderPermission } from "../gdrive";
import retrieveOAuthCredential from "../retrieveOAuthCredential";
import defineMethod from "./defineMethod";

const GoogleIdentity = z.object({
  id: z.string(),
  email: z.string(),
  picture: z.string().optional(),
});

defineMethod(linkUserGoogleAccount, {
  access: loggedIn,
  async run({ key, secret }, { user }) {
    // We don't care about actually capturing the credential - we're
    // not going to do anything with it (and with only identity
    // scopes, I don't think you can do anything with it), but we do
    // want to validate it.
    const identity = await retrieveOAuthCredential(
      "google",
      key,
      secret,
      GoogleIdentity,
    );
    if (!identity) {
      // The pending credential was already consumed, likely because
      // Meteor retried this method after a connection drop. If the
      // user already has a Google account linked, this is a no-op.
      const currentUser = await MeteorUsers.findOneAsync(user._id);
      if (currentUser?.googleAccount) {
        return;
      }
      throw new Meteor.Error(
        400,
        "Google credential not found. Please try linking your account again.",
      );
    }
    const { email, id, picture } = identity;
    Logger.info("Linking user to Google account", {
      email,
      id,
      picture,
    });

    await MeteorUsers.updateAsync(user._id, {
      $set: {
        googleAccount: email,
        googleAccountId: id,
        googleProfilePicture: picture,
      },
    });

    if (
      !(await Flags.activeAsync("disable.google")) &&
      !(await Flags.activeAsync("disable.gdrive_permissions"))
    ) {
      const hunts = (await Meteor.userAsync())!.hunts;
      for (const huntId of hunts ?? []) {
        await ensureHuntFolderPermission(huntId, user._id, email);
      }
    }
  },
});
