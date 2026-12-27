import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import MeteorUsers from "../../lib/models/MeteorUsers";
import updateProfile from "../../methods/updateProfile";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(updateProfile, {
  async access(maybeUser, { enrollmentToken }) {
    if (!enrollmentToken) {
      return loggedIn(maybeUser);
    }

    // enrollmentToken is only for the unauthenticated enrollment path.
    // A logged-in user must not be able to use a token to target a
    // different user's profile.
    if (maybeUser) {
      throw new Meteor.Error(
        400,
        "Cannot use enrollment token while logged in",
      );
    }

    // Look up the user by their enrollment token. This supports calling
    // updateProfile before Accounts.resetPassword consumes the token,
    // making enrollment resilient to method retries on connection drops.
    const user = await MeteorUsers.findOneAsync({
      "services.password.enroll.token": enrollmentToken,
    });
    if (!user) {
      throw new Meteor.Error(403, "Token expired");
    }
    return { user };
  },
  async run({ displayName, phoneNumber, dingwords }, { user }) {
    if (!displayName || /^\s/.test(displayName)) {
      throw new Meteor.Error(
        400,
        "Display name is required and cannot begin with whitespace",
      );
    }

    Logger.info("Updating profile for user", { displayName });
    await MeteorUsers.updateAsync(user._id, {
      $set: {
        displayName,
        dingwords,
        ...(phoneNumber ? { phoneNumber } : {}),
      },
      ...(phoneNumber ? {} : { $unset: { phoneNumber: 1 } }),
    });
  },
});
