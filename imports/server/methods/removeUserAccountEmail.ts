import { Meteor } from "meteor/meteor";
import Logger from "../../Logger";
import MeteorUsers from "../../lib/models/MeteorUsers";
import { primaryEmail } from "../../lib/models/User";
import removeUserAccountEmail from "../../methods/removeUserAccountEmail";
import { loggedIn } from "../access";
import defineMethod from "./defineMethod";

defineMethod(removeUserAccountEmail, {
  access: loggedIn,
  async run({ email }, { user }) {
    Logger.info("Removing email from user account", {
      user: user._id,
      email,
    });

    // Use an atomic update to avoid races between parallel callers.
    // The query enforces all preconditions:
    //   - the email belongs to this user
    //   - it is not the primary email (index 0)
    //   - there are at least 2 emails
    const result = await MeteorUsers.updateAsync(
      {
        _id: user._id,
        "emails.address": email,
        "emails.0.address": { $ne: email },
        "emails.1": { $exists: true },
      },
      { $pull: { emails: { address: email } } },
    );

    if (result === 0) {
      // Re-read to provide a specific error message
      const currentUser = await MeteorUsers.findOneAsync(user._id);
      if (!currentUser?.emails?.some((e) => e.address === email)) {
        throw new Meteor.Error(400, "Email not found on this account");
      }
      if (primaryEmail(currentUser) === email) {
        throw new Meteor.Error(400, "Cannot remove primary email");
      }
      throw new Meteor.Error(400, "Cannot remove last email");
    }
  },
});
